#!/usr/bin/env python3
"""Pull remote listings from public job-board APIs/RSS (Remotive, RemoteOK, Himalayas, WeWorkRemotely, Arbeitnow).
Usage: python3 boards.py OUT.json  — discovery only; open the canonical listing before scoring."""
import json, sys, re, urllib.request, xml.etree.ElementTree as ET
UA={'User-Agent':'job-gtm/1.0 (personal job search)','Accept':'application/json,text/html,*/*'}
def get(url): return urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=40).read()
KW=re.compile(r'\b(ai|llm|agent|agentic|machine learning|ml|full[- ]?stack|fullstack|product consultant|solutions? (architect|engineer|consultant)|founding engineer|forward deployed|principal|staff|lead|senior|architect|typescript|node|react|next\.?js|python|rag)\b',re.I)
EXC=re.compile(r'\b(intern|junior|jr\.?|entry|graduate|recruiter|sales|marketing|designer|qa |tester)\b',re.I)

# Optional overrides from <workspace>/search.json: titleRegex, excludeRegex, locationRegex.
import json as _json, os as _os, pathlib as _pl
_ws=_pl.Path(_os.environ.get("JOB_GTM_WORKSPACE") or _pl.Path(__file__).resolve().parents[2]/"workspace")
_search=_json.loads((_ws/"search.json").read_text()) if (_ws/"search.json").exists() else {}
def _rx(key, default): return re.compile(_search[key], re.I) if _search.get(key) else default
KW=_rx("titleRegex",KW)
EXC=_rx("excludeRegex",EXC)
out=[]
def add(src,title,company,loc,url,date='',sal='',tags=''):
    if not title or EXC.search(title) or not KW.search(title+' '+tags): return
    out.append(dict(src=src,title=title.strip(),company=(company or '').strip(),loc=(loc or '').strip(),url=url,date=str(date)[:10],sal=sal,tags=tags[:120]))
def safe(fn):
    try: fn()
    except Exception as e: print('warn', e, file=sys.stderr)
def remotive():
    for j in json.loads(get('https://remotive.com/api/remote-jobs?category=software-dev&limit=400'))['jobs']:
        add('remotive',j['title'],j['company_name'],j.get('candidate_required_location',''),j['url'],j['publication_date'],j.get('salary',''),' '.join(j.get('tags',[])))
def remoteok():
    for j in json.loads(get('https://remoteok.com/api'))[1:]:
        add('remoteok',j.get('position'),j.get('company'),j.get('location',''),j.get('url'),j.get('date'),f"{j.get('salary_min','')}-{j.get('salary_max','')}",' '.join(j.get('tags',[])))
def himalayas():
    for j in json.loads(get('https://himalayas.app/jobs/api?limit=200')).get('jobs',[]):
        add('himalayas',j.get('title'),j.get('companyName'),','.join(j.get('locationRestrictions',[]) or ['Worldwide']),j.get('applicationLink') or j.get('guid'),j.get('pubDate'),'',' '.join(j.get('categories',[])))
def wwr():
    for feed in ['https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss','https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss','https://weworkremotely.com/remote-jobs.rss']:
        for it in ET.fromstring(get(feed)).iter('item'):
            t=it.findtext('title') or ''; comp,_,title=t.partition(':')
            add('wwr',title or t,comp,it.findtext('region') or '',it.findtext('link'),it.findtext('pubDate') or '')
def arbeitnow():
    for p in range(1,4):
        for j in json.loads(get(f'https://www.arbeitnow.com/api/job-board-api?page={p}')).get('data',[]):
            if j.get('remote'): add('arbeitnow',j['title'],j['company_name'],j.get('location',''),j['url'],'',' '.join(j.get('tags',[])))
for fn in (remotive,remoteok,himalayas,wwr,arbeitnow): safe(fn)
seen=set(); ded=[]
for o in out:
    k=(o['company'].lower(),o['title'].lower())
    if k not in seen: seen.add(k); ded.append(o)
json.dump(ded,open(sys.argv[1] if len(sys.argv)>1 else 'boards.json','w'),indent=1)
print('boards total',len(ded))
