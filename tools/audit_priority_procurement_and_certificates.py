#!/usr/bin/env python3
"""Read-only checks for public FAQ parity, catalogue examples, and printed certificate expiry.
Does not certify current validity, approve a material, submit an enquiry or renew documents.
"""
from pathlib import Path
from datetime import date
import json, hashlib, re, html, argparse
root=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser()
p.add_argument('--as-of',type=date.fromisoformat,default=date.today())
args=p.parse_args()
overrides=json.loads((root/'config/procurement-faq-overrides.json').read_text())
for path,pairs in overrides.items():
 s=(root/path).read_text()
 visible=re.search(r'<section class="product-faq".*?</section>',s,re.S).group()
 got=[[html.unescape(q),html.unescape(a)] for q,a in re.findall(r'<summary>(.*?)</summary><p>(.*?)</p>',visible,re.S)]
 assert got==pairs,(path,'visible FAQ parity')
 g=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',s,re.S).group(1))['@graph']
 nodes=[n for n in g if n.get('@type')=='FAQPage']
 assert len(nodes)==1
 assert [[q['name'],q['acceptedAnswer']['text']] for q in nodes[0]['mainEntity']]==pairs,(path,'schema FAQ parity')
 assert not any('category' in x for x in g if x.get('@type') in ('ChemicalSubstance','DefinedTerm')),path
# Form-specific sources are general references, never supplier-grade proof.
sources=json.loads((root/'config/procurement-faq-sources.json').read_text())
assert len(sources)==3
from rmt_product_master_remediation_v2 import faq_reference_html
for path,item in sources.items():
 assert path in overrides
 assert [x['url'] for x in item['links']]==[
  'https://pubchem.ncbi.nlm.nih.gov/compound/517045',
  'https://pubchem.ncbi.nlm.nih.gov/compound/23665404']
 page=(root/path).read_text()
 assert page.count(faq_reference_html(path))==1,(path,'FAQ source projection')
 assert all(x in overrides[path][0][1] for x in ('127-09-3','6131-90-4','C₂H₃NaO₂','C₂H₃NaO₂·3H₂O'))
files=[('assets/images/certificates/cert-iso-9001-en.jpeg','16923aa73d90238746d58a6486bf7d28f135ea8a7c6306817e84348dc79dc379',date(2027,6,30),'ISO 9001:2015'),('assets/documents/certificates/cert-gmp-plus-2020.pdf','19b8e0b1bc01e3cda662a4f96d3e9a0541bc770dda928d76cf03cb6e061b5241',date(2027,7,3),'GMP+ multisite')]
for name,expected,end,label in files:
 assert hashlib.sha256((root/name).read_bytes()).hexdigest()==expected,(name,'document changed: reverify original')
 for page in ('ai-trust-center.html','hu-ai-bizalmi-kozpont.html','de-at-ai-vertrauenszentrum.html'):
  assert f'href="/{name}"' in (root/page).read_text(),(page,name)
 days=(end-args.as_of).days
 print(label,'printed expiry',end,'days remaining',days,'EXPIRED: RECHECK AND DO NOT CLAIM VALIDITY' if days<0 else 'EXPIRING: REVIEW' if days<=30 else 'printed date not elapsed; current validity not established')
print('Priority procurement FAQ parity and exact public certificate hashes: PASS')
