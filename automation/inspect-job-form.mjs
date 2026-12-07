#!/usr/bin/env node

import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = process.argv[2];
if (!url || !/^https:\/\//.test(url)) {
  console.error("Usage: node automation/inspect-job-form.mjs https://example.com/application");
  process.exit(2);
}

const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const profilePath = mkdtempSync(join(tmpdir(), "job-gtm-browser-"));

const chrome = spawn(chromePath, [
  "--headless=new",
  "--disable-gpu",
  "--disable-background-networking",
  "--disable-component-update",
  "--disable-sync",
  "--no-first-run",
  "--no-default-browser-check",
  "--remote-debugging-port=0",
  `--user-data-dir=${profilePath}`,
  url,
], { stdio: ["ignore", "ignore", "pipe"] });

let browserWebSocketUrl = "";
chrome.stderr.setEncoding("utf8");
chrome.stderr.on("data", (chunk) => {
  const match = chunk.match(/DevTools listening on (ws:\/\/[^\s]+)/);
  if (match) browserWebSocketUrl = match[1];
});

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
  return new Promise((resolve, reject) => {
    const listener = (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== id) return;
      socket.removeEventListener("message", listener);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    };
    socket.addEventListener("message", listener);
    socket.send(JSON.stringify({ id, method, params }));
  });
}

try {
  const browserWs = await waitForWebSocket();
  const debugHttp = browserWs.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "");
  await delay(500);
  const targets = await fetch(`${debugHttp}/json/list`).then((response) => response.json());
  const page = targets.find((target) => target.type === "page");
  if (!page?.webSocketDebuggerUrl) throw new Error("No browser page target found");

  const pageSocket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    pageSocket.addEventListener("open", resolve, { once: true });
    pageSocket.addEventListener("error", reject, { once: true });
  });

  await cdpRequest(pageSocket, "Page.navigate", { url });
  await delay(5000);
  const result = await cdpRequest(pageSocket, "Runtime.evaluate", {
    expression: `JSON.stringify({
      title: document.title,
      url: location.href,
      text: document.body?.innerText || "",
      buttons: [...document.querySelectorAll('button, input[type="submit"]')].map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          type: element.type || null,
          text: (element.innerText || element.value || "").trim(),
          id: element.id || null,
          className: typeof element.className === "string" ? element.className : null,
          disabled: element.disabled,
          visible: rect.width > 0 && rect.height > 0,
          html: element.outerHTML.slice(0, 1000)
        };
      }),
      fields: [...document.querySelectorAll("input, textarea, select")].map((element) => ({
        tag: element.tagName.toLowerCase(),
        type: element.type || null,
        name: element.name || null,
        required: element.required,
        placeholder: element.placeholder || null,
        label: element.labels?.[0]?.innerText?.trim() || element.getAttribute("aria-label") || null,
        value: element.value || null,
        context: (element.closest("fieldset")?.innerText || element.parentElement?.innerText || "").trim().slice(0, 500),
        html: (element.parentElement?.outerHTML || element.outerHTML).slice(0, 1000)
      }))
    })`,
    returnByValue: true,
  });

  console.log(JSON.stringify(JSON.parse(result.result.value), null, 2));
  pageSocket.close();
} finally {
  chrome.kill("SIGTERM");
  await delay(200);
  if (chrome.exitCode === null) chrome.kill("SIGKILL");
  rmSync(profilePath, { recursive: true, force: true });
}
