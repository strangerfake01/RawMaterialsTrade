#!/usr/bin/env python3
"""Check all catalogue projections and regenerate the vetted RFQ locale map explicitly."""
from collections import Counter
from html import unescape
import json
from pathlib import Path
import re
import sys
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://www.rawmaterialstrade.com/'
LANGS = {'en': 'en', 'hu': 'hu', 'de-at': 'de'}
QUOTE = {'en': 'quotation', 'hu': 'ajánlat', 'de-at': 'Angebot'}
CATS = {
    'en': ('catalogue','industrial-chemicals','food-raw-materials','feed-raw-materials','deicing-materials'),
    'hu': ('termekkatalogus','ipari-vegyipari-alapanyagok','elelmiszeripari-alapanyagok','takarmanyipari-alapanyagok','teli-utszorasi-anyagok'),
    'de-at': ('produktkatalog','industriechemikalien','lebensmittelrohstoffe','futtermittelrohstoffe','winterdienst-streumittel'),
}
GROUPS = (None,'industrial','food','feed','deicing')
FORM_SENSITIVE = {
    'mangan-oxid-feed','cink-szulfat-monohidrat-feed',
    'cink-szulfat-monohidrat-heptahidrat-industrial','citromsav-monohidrat-anhidrat-food',
    'kalcium-klorid-dihidrat-7880-pikkelyes-deicing',
}
def read(name): return (ROOT / name).read_text(encoding='utf-8')
def load(name): return json.loads(read(name))
def norm(text): return ' '.join(unescape(text).split())
def entities(page):
    for raw in re.findall(r'<script[^>]+type="application/ld\+json"[^>]*>(.*?)</script>',page,re.S):
        doc=json.loads(raw)
        yield from doc.get('@graph',[doc])

master={p['id']:p for p in load('products-multilingual.json')}
map_rows={k:{'id':k} for k in master}
issues=[]
for prefix, language in LANGS.items():
    records=load(f'products-{prefix}.json')['products']
    data={p['id']:p for p in records}
    if set(data)!=set(master) or len(records)!=len(data):
        issues.append(f'{prefix}: missing or duplicate data records')
    for pid, row in data.items():
        p=master[pid]
        filename=row['pageUrl'].removeprefix(BASE)
        page=read(filename)
        entity=next((x for x in entities(page) if x.get('@type') in ('ChemicalSubstance','DefinedTerm')), {})
        for key, expected in {
            'name':p[f'name_{language}'],
            'description':p[f'short_description_{language}'],
            'applications':p[f'applications_{language}'],
            'entityType':entity.get('@type'),
        }.items():
            if row.get(key)!=expected:issues.append(f'{filename}: export {key} mismatch')
        exported_formula=row.get('identity',{}).get('formula')
        if pid in FORM_SENSITIVE and not exported_formula:
            issues.append(f'{filename}: missing compound/form in export')
        if exported_formula:
            source_formula=p['technical_identity'].get('formula')
            if source_formula and 'confirm' not in source_formula.lower() and norm(row['identity']['formula'])!=norm(source_formula):
                issues.append(f'{filename}: exported formula is not the master compound/form text')
        heading=re.search(r'<h1\b[^>]*>(.*?)</h1>',page,re.S)
        if not heading or norm(heading[1])!=norm(row['name']) or norm(entity.get('name',''))!=norm(row['name']):
            issues.append(f'{filename}: export/heading/material-entity name mismatch')
        anchor=re.search(r'<section class="product-dual-path"[^>]*>.*?<a class="btn btn-primary" href="([^"]+)"',page,re.S)
        if not anchor: issues.append(f'{filename}: missing primary buyer path'); continue
        u=urlsplit(unescape(anchor[1]))
        args=parse_qs(u.query)
        names=args.get('product',[])
        if len(names)!=1 or args.get('docs')!=[QUOTE[prefix]] or u.fragment!='contact':
            issues.append(f'{filename}: invalid primary buyer product context')
        else:map_rows[pid][prefix]=names[0]
    for group, slug in zip(GROUPS,CATS[prefix]):
        filename=f'{prefix}-{slug}.html';page=read(filename)
        expected={row['pageUrl']: row['name'] for pid,row in data.items() if not group or group in master[pid]['category_ids']}
        cards=re.findall(r'<article\b[^>]*\bclass="[^"]*\bproduct-card\b[^"]*"[^>]*>.*?</article>',page,re.S)
        present=[]
        for card in cards:
            m=re.search(r'<h3><a href="([^"]+)">(.*?)</a></h3>',card,re.S)
            if not m:issues.append(f'{filename}: card without product link');continue
            present.append(BASE+m[1])
            if norm(m[2])!=norm(expected.get(BASE+m[1],'')):issues.append(f'{filename}: card {m[1]} name mismatch')
        listing=next(x for x in entities(page) if x.get('@type')=='ItemList')
        rows=listing['itemListElement']
        json_items=[x['url'] for x in rows]
        if Counter(present)!=Counter(expected.keys()) or Counter(json_items)!=Counter(expected.keys()):
            issues.append(f'{filename}: visible or schema category membership mismatch')
        if any(x['name']!=expected.get(x['url']) or x['position']!=i+1 for i,x in enumerate(rows)) or listing['numberOfItems']!=len(expected):
            issues.append(f'{filename}: structured list labels, positions or count mismatch')

rows=list(map_rows.values())
for lang in LANGS:
    names=[r.get(lang) for r in rows]
    if None in names or len(set(names))!=len(names):
        issues.append(f'{lang}: ambiguous or missing RFQ names')
output=json.dumps({'products':rows},ensure_ascii=False,separators=(',',':'))+'\n'
path=ROOT/'data/quotation-context.json'
if '--write' in sys.argv and not issues:
    path.write_text(output,encoding='utf-8')
elif not path.is_file() or path.read_text(encoding='utf-8')!=output:
    issues.append('RFQ locale map is outdated; regenerate with --write after reviewing product data')
print(f'Catalogue projections: {len(master)} families, {len(master)*len(LANGS)} export/page identities, {sum(map(len,CATS.values()))} listings, {len(issues)} issues')
for issue in issues[:60]:print('ERROR:',issue)
raise SystemExit(bool(issues))
