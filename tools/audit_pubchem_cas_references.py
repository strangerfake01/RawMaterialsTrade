#!/usr/bin/env python3
"""Validate the public CAS-source observations without promoting them to product identity."""
from collections import Counter
from datetime import date
import json, re
from pathlib import Path
from urllib.parse import quote
ROOT=Path(__file__).resolve().parents[1]
registry=json.loads((ROOT/'entity-registry.json').read_text(encoding='utf-8'))
rows=registry['entities']; assert len(rows)==len({r['id'] for r in rows})==127
states=Counter()
reference=re.compile(r'https://pubchem\.ncbi\.nlm\.nih\.gov/compound/([1-9]\d*)\Z')
allowed={'CAS_RECORDED_IN_EXISTING_CANDIDATE','CAS_SEARCH_FOUND_REFERENCE_ONLY','NO_SINGLE_CATALOGUE_CAS','NO_EXACT_CAS_REFERENCE_RETURNED','VARIABLE_FAMILY_NOT_EXACT_IDENTITY','SOURCE_FORM_CONTRADICTION'}
assert date.fromisoformat(registry['pubchem_cas_reviewed_on'])
assert 'commercial' in registry['pubchem_cas_review_policy'] and 'sameAs' in registry['pubchem_cas_review_policy']
for row in rows:
    pid=row['id']; r=row['pubchem_cas_review']; state=r['status']; states[state]+=1
    assert state in allowed,pid
    assert r['checked_on']==registry['pubchem_cas_reviewed_on'],pid
    assert r['commercial_identity']=='unverified' and r['sameAs']=='withheld',pid
    assert row.get('pubchem_cid') is None and row.get('pubchem_formula') is None and row.get('sameAs_status')!='verified',pid
    values=re.findall(r'\b\d{2,7}-\d{2}-\d\b',str(row.get('cas','')))
    if state=='NO_SINGLE_CATALOGUE_CAS':
        assert len(values)!=1 and not r.get('source_url'),pid
    else:
        assert len(values)==1 and r['cas']==values[0],pid
    if state=='CAS_RECORDED_IN_EXISTING_CANDIDATE':
        assert reference.fullmatch(r['source_url']) and int(reference.fullmatch(r['source_url']).group(1))==row['pubchem_candidate_cid'],pid
    else:
        assert row.get('pubchem_candidate_cid') is None and row.get('pubchem_candidate_formula') is None,pid
        if len(values)==1:
            assert r['lookup_url']=='https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/'+quote(values[0])+'/cids/JSON',pid
        if state=='CAS_SEARCH_FOUND_REFERENCE_ONLY':assert reference.fullmatch(r['source_url']),pid
        else:assert not r.get('source_url'),pid
print('CAS source review:',dict(states),'Commercial identities promoted: 0')
