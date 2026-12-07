#!/usr/bin/env python3
"""Hidden-listing discovery: sources that rarely reach LinkedIn.
 - Hacker News 'Who is hiring' (latest thread) REMOTE comments
 - Workable public job index (remote)
 - YC Work at a Startup style boards are login-gated; skipped.
Usage: python3 hidden-listings.py OUTDIR"""
import json, sys, re, html, urllib.request, urllib.parse
out=sys.argv[1] if len(sys.argv)>1 else '.'
UA={'User-Agent':'job-gtm/1.0 (personal job search)','Accept':'application/json'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read().decode('utf-8','ignore')
# --- HN who is hiring
try:
    s=json.loads(get('https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&query=%22who%20is%20hiring%22&hitsPerPage=5'))
    story=[h for h in s['hits'] if 'Who is hiring' in h['title']][0]
    print('HN thread:',story['title'],story['objectID'])
    rows=[]; page=0
    while True:
        d=json.loads(get(f"https://hn.algolia.com/api/v1/search?tags=comment,story_{story['objectID']}&hitsPerPage=1000&page={page}"))
        for c in d['hits']:
            if c.get('parent_id')!=int(story['objectID']): continue
            t=html.unescape(re.sub(r'<[^>]+>',' ',c.get('comment_text') or ''))
            if re.search(r'\bremote\b',t,re.I) and re.search(r'(worldwide|anywhere|global|international|any ?time ?zone|remote \(?(world|global|intl)|europe|emea|apac|asia|australia|canada)',t,re.I) and re.search(r'(full.?stack|AI engineer|LLM|agent|founding|typescript|react|python|node|solutions|forward deployed|product engineer)',t,re.I):
                if re.search(r'(US only|USA only|US-only|U\.S\. only|must be (in|based in) (the )?US|onsite only)',t,re.I): continue
                rows.append({'id':c['objectID'],'url':f"https://news.ycombinator.com/item?id={c['objectID']}",'head':t[:160],'text':t[:2500]})
        page+=1
        if page>=d['nbPages']: break
    json.dump(rows,open(f'{out}/hn.json','w'),indent=1); print('HN remote-global posts:',len(rows))
except Exception as e: print('HN ERR',e)
# --- Workable index
rows=[]
for q in ['ai engineer','full stack engineer','full stack developer','solutions architect','product consultant','founding engineer','llm engineer','forward deployed engineer']:
    try:
        d=json.loads(get('https://jobs.workable.com/api/v1/jobs?'+urllib.parse.urlencode({'query':q,'workplace':'remote'})))
        for j in d.get('jobs',[]):
            rows.append({'title':j.get('title'),'company':(j.get('company') or {}).get('title'),'loc':', '.join(filter(None,[ (j.get('location') or {}).get('city'),(j.get('location') or {}).get('countryName')])),'url':j.get('url'),'created':j.get('created','')[:10],'q':q,'desc':re.sub(r'<[^>]+>',' ',j.get('description') or '')[:3000]})
    except Exception as e: print('workable',q,'ERR',e)
seen=set(); ded=[r for r in rows if not (r['url'] in seen or seen.add(r['url']))]
json.dump(ded,open(f'{out}/workable.json','w'),indent=1); print('Workable remote:',len(ded))
