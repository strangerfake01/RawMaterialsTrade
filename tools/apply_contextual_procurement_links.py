#!/usr/bin/env python3
"""Reapply explicitly editorial-approved, localized procurement links after a page rebuild."""
import argparse,json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');args=parser.parse_args()
manifest=json.loads((ROOT/'config/procurement-context-links.json').read_text(encoding='utf-8'))
pat=r'<section class="product-sales-guidance product-related-procurement">.*?</section>'
count=0
for filename,block in manifest.items():
    p=ROOT/filename;source=p.read_text(encoding='utf-8');targets=re.findall(r'<a href="([^"]+)"',block)
    assert targets and all((ROOT/t).is_file() for t in targets),filename
    prefix='de-at-' if filename.startswith('de-at-') else filename.split('-',1)[0]+'-'
    assert all(t.startswith(prefix) for t in targets),filename
    assert filename not in targets and len(targets)==len(set(targets)),filename
    count+=len(targets)
    if args.check:
        assert re.findall(pat,source,re.S)==[block],filename
    else:
        source=re.sub(pat,'',source,flags=re.S);marker='<section class="related-section">';assert source.count(marker)==1,filename
        p.write_text(source.replace(marker,marker+block),encoding='utf-8')
assert len(manifest)==27 and count==30
print(f'Localized related procurement links: {count} on {len(manifest)} source pages; no substitutes asserted.')
