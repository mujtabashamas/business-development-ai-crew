#!/usr/bin/env node

import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { basename } from "node:path";

const planPath = process.argv[2];
const submitArgument = process.argv.find((argument) => argument.startsWith("--submit-approved="));
const assistArgument = process.argv.find((argument) => argument.startsWith("--assist-approved="));
if (submitArgument && assistArgument) throw new Error("Choose either automated submit or visible assist mode, not both");
const assistMode = Boolean(assistArgument);
const approvedJobId = submitArgument?.slice("--submit-approved=".length)
  || assistArgument?.slice("--assist-approved=".length)
  || null;
if (!planPath) {
  console.error("Usage: node automation/dry-run-application.mjs path/to/form-plan.json [--submit-approved=JOB_ID | --assist-approved=JOB_ID]");
  process.exit(2);
}

const absolutePlanPath = resolve(planPath);
const plan = JSON.parse(readFileSync(absolutePlanPath, "utf8"));
if (!plan.url || !plan.screenshot || !plan.resume || !plan.fields) {
  throw new Error("Plan requires url, screenshot, resume, and fields");
}

const planDirectory = dirname(absolutePlanPath);
const resumePath = isAbsolute(plan.resume) ? plan.resume : resolve(planDirectory, plan.resume);
const screenshotPath = isAbsolute(plan.screenshot) ? plan.screenshot : resolve(planDirectory, plan.screenshot);
import { existsSync } from "node:fs";
const chromeCandidates = [
  process.env.CHROME_PATH,
  "/opt/google/chrome/chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);
const chromePath = chromeCandidates.find((candidate) => existsSync(candidate));
if (!chromePath) throw new Error("No Chrome binary found; set CHROME_PATH");
const profilePath = mkdtempSync(join(tmpdir(), "job-gtm-dry-run-"));
const chromeArguments = [
  ...(assistMode ? ["--start-maximized"] : ["--headless=new"]),
  "--disable-gpu",
  "--disable-background-networking",
  "--disable-component-update",
  "--disable-sync",
  "--no-first-run",
  "--no-default-browser-check",
  "--remote-debugging-port=0",
  `--user-data-dir=${profilePath}`,
];
const chrome = spawn(chromePath, chromeArguments, { stdio: ["ignore", "ignore", "pipe"] });

let browserWebSocketUrl = "";
chrome.stderr.setEncoding("utf8");
chrome.stderr.on("data", (chunk) => {
  const match = chunk.match(/DevTools listening on (ws:\/\/[^\s]+)/);
  if (match) browserWebSocketUrl = match[1];
});

const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms));

async function waitForWebSocket() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (browserWebSocketUrl) return browserWebSocketUrl;
    if (chrome.exitCode !== null) throw new Error(`Chrome exited with code ${chrome.exitCode}`);
    await delay(100);
  }
  throw new Error("Chrome DevTools endpoint did not become available");
}

async function cdpRequest(socket, method, params = {}) {
  const id = Math.floor(Math.random() * 1_000_000_000);
  return new Promise((resolveRequest, reject) => {
    const timer = setTimeout(() => {
      socket.removeEventListener("message", listener);
      reject(new Error(`Timed out waiting for ${method}`));
    }, 30_000);
    const listener = (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== id) return;
      clearTimeout(timer);
      socket.removeEventListener("message", listener);
      if (message.error) reject(new Error(message.error.message));
      else resolveRequest(message.result);
    };
    socket.addEventListener("message", listener);
    socket.send(JSON.stringify({ id, method, params }));
  });
}

try {
  const browserWs = await waitForWebSocket();
  const debugHttp = browserWs.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "");
  const created = await fetch(`${debugHttp}/json/new?${encodeURIComponent(plan.url)}`, { method: "PUT" }).then((response) => response.json());
  const pageSocket = new WebSocket(created.webSocketDebuggerUrl);
  await new Promise((resolveOpen, reject) => {
    pageSocket.addEventListener("open", resolveOpen, { once: true });
    pageSocket.addEventListener("error", reject, { once: true });
  });

  const readySelector = plan.readySelector || Object.keys(plan.fields)[0];
  let pageReady = false;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const ready = await cdpRequest(pageSocket, "Runtime.evaluate", {
        expression: `Boolean(document.querySelector(${JSON.stringify(readySelector)}))`,
        returnByValue: true,
      });
      if (ready.result.value) {
        pageReady = true;
        break;
      }
    } catch {
      // Navigation can replace the execution context while the application loads.
    }
    await delay(500);
  }
  if (!pageReady) throw new Error(`Application form did not become ready: ${readySelector}`);
  await delay(1000);
  const fillExpression = `(() => {
    const entries = ${JSON.stringify(Object.entries(plan.fields))};
    const results = [];
    for (const [selector, value] of entries) {
      const element = document.querySelector(selector);
      if (!element) {
        results.push({ selector, found: false });
        continue;
      }
      const prototype = element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
      if (setter) setter.call(element, value);
      else element.value = value;
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
      results.push({ selector, found: true, valueLength: String(value).length });
    }
    return results;
  })()`;
  const filled = await cdpRequest(pageSocket, "Runtime.evaluate", {
    expression: fillExpression,
    returnByValue: true,
  });

  const autocompleteResults = [];
  for (const entry of plan.autocomplete || []) {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const present = await cdpRequest(pageSocket, "Runtime.evaluate", {
        expression: `Boolean(document.querySelector(${JSON.stringify(entry.selector)}))`,
        returnByValue: true,
      });
      if (present.result.value) break;
      await delay(250);
    }
    const typed = await cdpRequest(pageSocket, "Runtime.evaluate", {
      expression: `(() => {
        const element = document.querySelector(${JSON.stringify(entry.selector)});
        if (!element) return { selector: ${JSON.stringify(entry.selector)}, found: false };
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
        if (setter) setter.call(element, "");
        else element.value = "";
        element.dispatchEvent(new Event("input", { bubbles: true }));
        element.scrollIntoView({ block: "center", inline: "nearest" });
        const rect = element.getBoundingClientRect();
        return { selector: ${JSON.stringify(entry.selector)}, found: true, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      })()`,
      returnByValue: true,
    });
    if (typed.result.value?.found) {
      const { x, y } = typed.result.value;
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
      await cdpRequest(pageSocket, "Input.insertText", { text: entry.query });
    }
    await delay(2500);
    const selected = await cdpRequest(pageSocket, "Runtime.evaluate", {
      expression: `(() => {
        const input = document.querySelector(${JSON.stringify(entry.selector)});
        const controlledId = input?.getAttribute("aria-controls");
        const controlledList = controlledId ? document.getElementById(controlledId) : null;
        const candidates = controlledList
          ? [...controlledList.querySelectorAll('[role="option"], button, [data-value]')]
          : [...document.querySelectorAll('[role="listbox"] [role="option"]')]
              .filter((element) => !element.closest('.iti__country-list'));
        const needle = ${JSON.stringify(entry.optionText.toLowerCase())};
        const visibleCandidates = candidates.filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
        const option = visibleCandidates.find((element) => (element.innerText || element.textContent || "").trim().toLowerCase().includes(needle));
        if (!option) return { selected: false, options: candidates.map((element) => (element.innerText || element.textContent || "").trim()).filter(Boolean).slice(0, 20) };
        const rect = option.getBoundingClientRect();
        return { matched: true, text: (option.innerText || option.textContent || "").trim(), x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      })()`,
      returnByValue: true,
    });
    if (selected.result.value?.matched) {
      const { x, y } = selected.result.value;
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
      await delay(300);
    }
    autocompleteResults.push({
      selector: entry.selector,
      found: Boolean(typed.result.value?.found),
      selected: Boolean(selected.result.value?.matched),
      text: selected.result.value?.text,
      options: selected.result.value?.options,
    });
  }

  const clickOptionResults = [];
  for (const entry of plan.clickOptions || []) {
    const target = await cdpRequest(pageSocket, "Runtime.evaluate", {
      expression: `(() => {
        const element = document.querySelector(${JSON.stringify(entry.selector)});
        if (!element || element.disabled) return { selector: ${JSON.stringify(entry.selector)}, found: false };
        const initialRect = element.getBoundingClientRect();
        if (initialRect.width <= 0 || initialRect.height <= 0) return { selector: ${JSON.stringify(entry.selector)}, found: true, visible: false };
        element.scrollIntoView({ block: "center", inline: "nearest" });
        const rect = element.getBoundingClientRect();
        return {
          selector: ${JSON.stringify(entry.selector)},
          found: true,
          visible: true,
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          text: (element.innerText || element.value || "").trim()
        };
      })()`,
      returnByValue: true,
    });
    if (target.result.value?.visible) {
      const { x, y } = target.result.value;
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
      await delay(300);
    }
    const selected = await cdpRequest(pageSocket, "Runtime.evaluate", {
      expression: `(() => {
        const element = document.querySelector(${JSON.stringify(entry.selector)});
        if (!element) return false;
        return element.getAttribute("aria-pressed") === "true"
          || element.getAttribute("aria-selected") === "true"
          || element.checked === true;
      })()`,
      returnByValue: true,
    });
    clickOptionResults.push({
      selector: entry.selector,
      found: Boolean(target.result.value?.found),
      visible: Boolean(target.result.value?.visible),
      selected: Boolean(selected.result.value),
      text: target.result.value?.text,
    });
  }

  const { root } = await cdpRequest(pageSocket, "DOM.getDocument", { depth: 1 });
  const { nodeId } = await cdpRequest(pageSocket, "DOM.querySelector", {
    nodeId: root.nodeId,
    selector: plan.resumeSelector || 'input[type="file"]',
  });
  if (!nodeId) throw new Error(`Resume input not found: ${plan.resumeSelector || 'input[type="file"]'}`);
  await cdpRequest(pageSocket, "DOM.setFileInputFiles", { nodeId, files: [resumePath] });
  await cdpRequest(pageSocket, "Runtime.evaluate", {
    expression: `(() => {
      const element = document.querySelector(${JSON.stringify(plan.resumeSelector || 'input[type="file"]')});
      if (!element) return false;
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`,
    returnByValue: true,
  });

  await delay(3000);
  const audit = await cdpRequest(pageSocket, "Runtime.evaluate", {
    expression: `JSON.stringify({
      title: document.title,
      url: location.href,
      submitButtons: [...document.querySelectorAll('button, input[type="submit"]')]
        .map((element) => (element.innerText || element.value || "").trim())
        .filter(Boolean),
      requiredMissing: [...document.querySelectorAll('input[required], textarea[required], select[required]')]
        .filter((element) => element.type !== "file" && !element.value)
        .map((element) => element.labels?.[0]?.innerText?.trim()
          || element.closest('.select__container, .ashby-application-form-field-entry')?.querySelector('label')?.innerText?.trim()
          || document.getElementById(element.getAttribute('aria-labelledby') || '')?.innerText?.trim()
          || element.name
          || element.type),
      fileAttached: [...document.querySelectorAll('input[type="file"]')]
        .some((element) => element.files?.length > 0),
      resumeVisible: document.body.innerText.includes(${JSON.stringify(basename(resumePath))}),
      resumeAttached: [...document.querySelectorAll('input[type="file"]')]
        .some((element) => element.files?.length > 0)
        || document.body.innerText.includes(${JSON.stringify(basename(resumePath))})
    })`,
    returnByValue: true,
  });
  const auditData = JSON.parse(audit.result.value);

  let submission = { attempted: false, status: "dry_run" };
  if (approvedJobId) {
    if (!plan.allowSubmit) throw new Error("Plan is not marked allowSubmit=true");
    if (approvedJobId !== plan.jobId) throw new Error("Approved job ID does not match the plan");
    if (plan.approvedPacketVersion !== plan.packetVersion) throw new Error("Approved packet version does not match the plan");
    const missingSelectors = filled.result.value.filter((entry) => !entry.found).map((entry) => entry.selector);
    const missingAutocomplete = autocompleteResults.filter((entry) => !entry.found || !entry.selected).map((entry) => entry.selector);
    const missingClickOptions = clickOptionResults.filter((entry) => !entry.found || !entry.visible || !entry.selected).map((entry) => entry.selector);
    if (missingSelectors.length) throw new Error(`Prepared fields not found: ${missingSelectors.join(", ")}`);
    if (missingAutocomplete.length) throw new Error(`Prepared selections not completed: ${missingAutocomplete.join(", ")}`);
    if (missingClickOptions.length) throw new Error(`Prepared button selections not completed: ${missingClickOptions.join(", ")}`);
    if (auditData.requiredMissing.length) throw new Error(`Required fields are missing: ${auditData.requiredMissing.join(", ")}`);
    if (!auditData.resumeAttached) throw new Error("Resume is not attached");

    const observePage = async () => {
      const observed = await cdpRequest(pageSocket, "Runtime.evaluate", {
        expression: `JSON.stringify((() => {
          const text = document.body?.innerText || "";
          const lowerText = text.toLowerCase();
          const visibleCaptcha = [...document.querySelectorAll('iframe[src*="captcha" i]')]
            .some((element) => {
              const rect = element.getBoundingClientRect();
              const title = (element.title || "").toLowerCase();
              return rect.width > 40 && rect.height > 40 && (title.includes("challenge") || title.includes("captcha"));
            });
          return {
            url: location.href,
            title: document.title,
            text: text.slice(0, 12000),
            visibleCaptcha,
            verificationPrompt: lowerText.includes("security code") || lowerText.includes("verification code was sent")
          };
        })())`,
        returnByValue: true,
      });
      return JSON.parse(observed.result.value);
    };
    const successPatterns = plan.successPatterns || ["thank you for applying", "application submitted", "application has been submitted", "thanks for applying"];
    const failurePatterns = plan.failurePatterns || [
      "we couldn't submit your application",
      "submission was flagged as possible spam",
      "there was an error submitting your application",
      "invalid security code"
    ];
    const classifyState = (state) => {
      if (successPatterns.some((pattern) => state.text.toLowerCase().includes(pattern.toLowerCase())) || /\/thanks(?:[/?#]|$)/i.test(state.url)) {
        return { status: "confirmed" };
      }
      const failure = failurePatterns.find((pattern) => state.text.toLowerCase().includes(pattern.toLowerCase()));
      if (failure) return { status: "blocked_anti_automation", failure };
      if (state.verificationPrompt) return { status: "blocked_verification" };
      if (state.visibleCaptcha) return { status: "blocked_captcha" };
      return null;
    };

    if (assistMode) {
      submission = { attempted: false, status: "awaiting_manual_completion", confirmationUrl: plan.url };
      process.stdout.write(`${JSON.stringify({
        event: "form_ready_for_manual_review",
        jobId: plan.jobId,
        packetVersion: plan.packetVersion,
        instructions: "Review the visible form, complete protected steps yourself, then click Submit. This process will watch for confirmation."
      })}\n`);
      for (let attempt = 0; attempt < 2400; attempt += 1) {
        await delay(500);
        if (chrome.exitCode !== null) {
          submission = { ...submission, status: "manual_window_closed" };
          break;
        }
        let state;
        try {
          state = await observePage();
        } catch {
          continue;
        }
        const classification = classifyState(state);
        if (classification?.status === "confirmed") {
          submission = { attempted: true, ...classification, confirmationUrl: state.url, confirmationTitle: state.title };
          break;
        }
        if (classification?.status === "blocked_anti_automation") {
          submission = { attempted: true, ...classification, confirmationUrl: state.url };
          break;
        }
        submission = { ...submission, confirmationUrl: state.url };
      }
      if (submission.status === "awaiting_manual_completion") submission.status = "manual_timeout";
    } else {
      const submitTarget = await cdpRequest(pageSocket, "Runtime.evaluate", {
        expression: `(() => {
          const expectedText = ${JSON.stringify((plan.submitText || "").toLowerCase())};
          const controls = [...document.querySelectorAll(${JSON.stringify(plan.submitSelector || 'button[type="submit"], input[type="submit"]')})]
            .filter((candidate) => {
              const rect = candidate.getBoundingClientRect();
              return !candidate.disabled && rect.width > 0 && rect.height > 0;
            });
          const element = expectedText
            ? controls.find((candidate) => (candidate.innerText || candidate.value || "").trim().toLowerCase().includes(expectedText))
            : controls[0];
          if (!element) return null;
          element.scrollIntoView({ block: "center", inline: "nearest" });
          const rect = element.getBoundingClientRect();
          return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, text: (element.innerText || element.value || "").trim() };
        })()`,
        returnByValue: true,
      });
      if (!submitTarget.result.value) throw new Error("Enabled submit control was not found");
      const { x, y, text: submitText } = submitTarget.result.value;
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
      await cdpRequest(pageSocket, "Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });

      submission = { attempted: true, status: "awaiting_confirmation", submitText };
      for (let attempt = 0; attempt < 40; attempt += 1) {
        await delay(500);
        let state;
        try {
          state = await observePage();
        } catch {
          continue;
        }
        const classification = classifyState(state);
        submission = { ...submission, confirmationUrl: state.url };
        if (classification) {
          submission = { ...submission, ...classification, confirmationTitle: state.title };
          break;
        }
      }
    }
  }

  const finalScreenshotPath = approvedJobId
    ? (plan.submissionScreenshot ? resolve(planDirectory, plan.submissionScreenshot) : screenshotPath.replace(/\.png$/i, "-submission.png"))
    : screenshotPath;
  let screenshotSaved = false;
  try {
    const screenshot = await cdpRequest(pageSocket, "Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: true,
      fromSurface: true,
    });
    writeFileSync(finalScreenshotPath, Buffer.from(screenshot.data, "base64"));
    screenshotSaved = true;
  } catch {
    // A candidate may close the visible assisted browser after finishing.
  }

  console.log(JSON.stringify({
    jobId: plan.jobId,
    packetVersion: plan.packetVersion,
    submitted: submission.status === "confirmed",
    submission,
    filled: filled.result.value,
    autocomplete: autocompleteResults,
    clickOptions: clickOptionResults,
    audit: auditData,
    screenshot: screenshotSaved ? finalScreenshotPath : null,
  }, null, 2));
  pageSocket.close();
} finally {
  chrome.kill("SIGTERM");
  await delay(200);
  if (chrome.exitCode === null) chrome.kill("SIGKILL");
  rmSync(profilePath, { recursive: true, force: true });
}
