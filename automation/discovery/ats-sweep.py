#!/usr/bin/env python3
"""Sweep company ATS boards directly (Greenhouse, Lever, Ashby public APIs) for on-lane remote roles.
These are the 'hidden' listings: many never reach LinkedIn. Usage: python3 ats-sweep.py OUT.json [tracker.csv]
Companies come from companies.txt (one 'ats:token' per line); unknown tokens are skipped silently."""
import json, sys, re, os, urllib.request, urllib.parse, concurrent.futures as cf
UA={'User-Agent':'job-gtm/1.0 (personal job search)'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30).read().decode('utf-8','ignore')
here=os.path.dirname(os.path.abspath(__file__))
tracker=open(sys.argv[2]).read() if len(sys.argv)>2 else ''
T=re.compile(r'(AI Engineer|Applied AI|LLM|Agent|Full.?Stack|Fullstack|Founding|Forward Deployed|Solutions? (Engineer|Architect|Consultant)|Product Engineer|AI Architect|Technical Consultant|Implementation Engineer|Customer Engineer|Software Engineer|Software Architect|Web3|Blockchain Engineer|Backend Engineer)',re.I)
BAD=re.compile(r'(payroll|sales engineer|success|data engineer|kubernetes|reliability|infrastructure|compiler|kernel|GPU|CUDA|research|scientist|intern\b|junior|graduate|manager|director|head of|accountant|specialist|analyst|writer|Golang|\bGo\b|Rust|\bJava\b|\.NET|C\+\+|Ruby|Rails|Elixir|PHP|iOS|Android|Flutter|Unity|Salesforce|SAP|Workday|ServiceNow|Shopify|Wordpress|security|QA|test|firmware|embedded|hardware|network|mobile|design|recruit|marketing|legal|finance)',re.I)
LOC=re.compile(r'(remote|anywhere|global|worldwide|distributed|emea|apac|apj|asia|international|australia|canada|new zealand|uk|united kingdom|europe|singapore|uae|dubai|middle east)',re.I)

# Optional overrides from <workspace>/search.json: titleRegex, excludeRegex, locationRegex.
import json as _json, os as _os, pathlib as _pl
_ws=_pl.Path(_os.environ.get("JOB_GTM_WORKSPACE") or _pl.Path(__file__).resolve().parents[2]/"workspace")
_search=_json.loads((_ws/"search.json").read_text()) if (_ws/"search.json").exists() else {}
def _rx(key, default): return re.compile(_search[key], re.I) if _search.get(key) else default
T=_rx("titleRegex",T)
BAD=_rx("excludeRegex",BAD)
LOC=_rx("locationRegex",LOC)
ONSITE=re.compile(r'(hybrid|on-?site|in[- ]office)',re.I)
rows=[]
def add(src,t,loc,url):
    if T.search(t) and not BAD.search(t) and LOC.search(loc) and not ONSITE.search(loc) and url not in tracker: rows.append((src,t,loc,url))
def gh(tok):
    try:
        for j in json.loads(get(f'https://boards-api.greenhouse.io/v1/boards/{tok}/jobs')).get('jobs',[]): add('gh:'+tok,j['title'],j.get('location',{}).get('name',''),j['absolute_url'])
    except Exception: pass
def lever(tok):
    try:
        for j in json.loads(get(f'https://api.lever.co/v0/postings/{tok}?mode=json')): add('lever:'+tok,j['text'],(j.get('categories',{}).get('location') or '')+' '+(j.get('workplaceType') or ''),j['hostedUrl'])
    except Exception: pass
def ashby(tok):
    try:
        for j in json.loads(get(f'https://api.ashbyhq.com/posting-api/job-board/{urllib.parse.quote(tok)}')).get('jobs',[]): add('ashby:'+tok,j['title'],(j.get('location') or '')+(' Remote' if j.get('isRemote') else ''),j['jobUrl'])
    except Exception: pass
comp=[l.strip() for l in open(os.path.join(here,'companies.txt')) if l.strip() and not l.startswith('#')]
fn={'gh':gh,'lever':lever,'ashby':ashby}
with cf.ThreadPoolExecutor(20) as ex: list(ex.map(lambda c: fn[c.split(':',1)[0]](c.split(':',1)[1]), comp))
seen=set(); out=[r for r in rows if not (r[3] in seen or seen.add(r[3]))]
json.dump(out,open(sys.argv[1],'w'),indent=1); print('ats rows',len(out),'from',len(comp),'boards')
