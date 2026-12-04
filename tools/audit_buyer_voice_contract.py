#!/usr/bin/env python3
"""Guard the customer-facing procurement promise, category parity and FAQ visibility."""
from collections import Counter
import html
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
def read(n): return (ROOT/n).read_text(encoding="utf-8")
def plain(s): return " ".join(html.unescape(re.sub(r"<[^>]*>", " ", s)).split())
master=json.loads(read("products-multilingual.json"))
counts=Counter(cat for p in master for cat in p["category_ids"])
routes={
    "en":("index.html","en-feed-raw-materials.html","en-catalogue.html","ai-trust-center.html"),
    "hu":("hu.html","hu-takarmanyipari-alapanyagok.html","hu-termekkatalogus.html","hu-ai-bizalmi-kozpont.html"),
    "de-at":("de-at.html","de-at-futtermittelrohstoffe.html","de-at-produktkatalog.html","de-at-ai-vertrauenszentrum.html"),
}
errors=[]
llms=read("llms.txt")
def nodes(source):
    for raw in re.findall(r'<script[^>]+type="application/ld\+json"[^>]*>(.*?)</script>',source,re.S):
        doc=json.loads(raw)
        yield from doc.get("@graph",[doc])
for lang,(home,feed,catalogue,trust) in routes.items():
    source=read(home)
    if not re.search(r'<section\b[^>]*id="quotation-principles"',source):
        errors.append(f"{home}: no buyer quotation section")
    feed_links=re.findall(r'<a\b[^>]*href="(?:/)?'+re.escape(feed)+r'"[^>]*>(.*?)</a>',source,re.S)
    # The card's link is short; inspect its enclosing markup.
    visible_category_section=re.search(r'<section\b[^>]*id="products"[^>]*>(.*?)</section>',source,re.S)
    cat_copy=plain(visible_category_section[1]) if visible_category_section else ""
    if not feed_links or not re.search(r'\b'+str(counts['feed'])+r'\s*(?:products|termék|Produkte)\b',cat_copy,re.I):
        errors.append(f"{home}: feed card count missing or stale")
    line=next((x for x in llms.splitlines() if f"/{feed})" in x and re.search(r", \d+",x)), "")
    if not re.search(r", "+str(counts["feed"])+r"\s",line):
        errors.append(f"{lang}: feed category count drift in llms.txt")
    q=[plain(x) for x in re.findall(r'<button\b[^>]*class="[^"]*faq-q[^"]*"[^>]*>(.*?)</button>',source,re.S)]
    schema=[plain(x.get('name','')) for n in nodes(source) if n.get('@type')=='FAQPage' for x in n.get('mainEntity',[])]
    if schema and (Counter(q)!=Counter(schema) or len(set(schema))!=len(schema)):
        errors.append(f"{home}: FAQ markup questions differ from visible FAQ")
    for f in (feed,catalogue):
        body=read(f)
        row=re.search(r'<a class="catalogue-category-link[^"]*" href="'+re.escape(feed)+r'"[^>]*>.*?<span>(\d+)',body,re.S)
        if not row or int(row[1])!=counts['feed']:
            errors.append(f"{f}: feed navigation count mismatch")
    tr=read(trust)
    if not re.search(r'main-office certificate|központi iroda tanúsítványától|Zertifikat der Hauptstelle',tr):
        errors.append(f"{trust}: missing GMP+ multisite validity caveat")
    if 'Futtermittleignung' in tr:
        errors.append(f"{trust}: untranslated typo in trust notice")
    exported=json.loads(read(f"products-{lang}.json"))["products"]
    for row in exported:
        path=row["pageUrl"].split("/")[-1]
        local=read(path)
        # One direct purchase-principles link per product; it must point to the matching locale.
        h="/#quotation-principles" if lang=="en" else f"/{home}#quotation-principles"
        if not re.search(r'href="(?:https://www\.rawmaterialstrade\.com)?'+re.escape(h)+'"',local):
            errors.append(f"{path}: missing direct buyer quotation principles link")
        if lang=="hu":
            main=re.search(r"<main\b[^>]*>(.*?)</main>",local,flags=re.S|re.I)
            vis=plain(main[1]) if main else ""
            if re.search(r"\b(?:add meg|írd le|nézd meg|küldd el|kérj ajánlatot)\b|\bA\(z\)",vis,re.I):
                errors.append(f"{path}: mixed address or mechanical (z) template")
for line in errors[:40]:
    print("ERROR:",line)
print(f"Buyer voice contract: {len(master)} families, {counts['feed']} feed memberships, 3 locales; {len(errors)} issues")
raise SystemExit(bool(errors))
