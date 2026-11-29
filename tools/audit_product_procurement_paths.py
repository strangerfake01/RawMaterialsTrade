#!/usr/bin/env python3
"""Ensure every localized product connects buyer and supplier to actionable paths."""
from pathlib import Path
from html import unescape
from urllib.parse import parse_qs, urlsplit
import json
import re
import sys

root = Path(__file__).resolve().parents[1]
products = json.loads((root / "products-multilingual.json").read_text(encoding="utf-8"))
prefixes = {"en": "en-", "hu": "hu-", "de": "de-at-"}
expected_partnership = {
    "en": "sales-representation-distribution-partner-central-europe.html",
    "hu": "hu-ertekesitesi-kepviselet-disztribucios-partner.html",
    "de": "de-at-vertriebspartner-distribution-chemierohstoffe.html",
}
expected_home = {"en": "/#contact", "hu": "hu.html#contact", "de": "de-at.html#contact"}
ROUTE_OVERRIDES = {"copper-oxide-feed": {"en": "en-copper-oxide-feed.html", "hu": "hu-rez-oxid-feed.html", "de": "de-at-kupferoxid-futtermittel.html"}}
errors = []
for product in products:
    slug = product["id"]
    for lang, prefix in prefixes.items():
        path = root / ROUTE_OVERRIDES.get(slug, {}).get(lang, prefix + slug + ".html")
        if not path.is_file():
            errors.append(f"{path.name}: missing")
            continue
        html = path.read_text(encoding="utf-8")
        match = re.search(r'<section class="product-dual-path"[^>]*>(.*?)</section>', html, re.S)
        if not match:
            errors.append(f"{path.name}: missing buyer/supplier section")
            continue
        section = match.group(1)
        cards = re.findall(r'<div class="dual-path-card">', section)
        if len(cards) != 2:
            errors.append(f"{path.name}: expected buyer and supplier cards, got {len(cards)}")
        buyer = section.split('<div class="dual-path-card">', 2)[1] if len(cards) == 2 else ''
        home = urlsplit(expected_home[lang])
        links = [urlsplit(unescape(href)) for href in re.findall(r'href="([^"]+)"', buyer)]
        localized = [u for u in links if not u.scheme and not u.netloc
                     and u.path.lstrip('/') == home.path.lstrip('/') and u.fragment == home.fragment]
        if slug == 'glicerin-99-5-food':
            localized = [u for u in localized if len(parse_qs(u.query).get('product', [])) == 1
                         and '56-81-5' in parse_qs(u.query)['product'][0]
                         and parse_qs(u.query).get('docs') == [{'en': 'quotation', 'hu': 'ajánlat', 'de': 'Angebot'}[lang]]]
        if not localized:
            errors.append(f"{path.name}: missing buyer contact path")
        if expected_partnership[lang] not in section:
            errors.append(f"{path.name}: missing manufacturer partnership path")
        if not re.search(r'<details class="sub-accordion rich-accordion b2b-summary">', html):
            errors.append(f"{path.name}: missing material enquiry guidance")
        if not re.search(r'\b(?:SDS|TDS|CoA)\b', section):
            errors.append(f"{path.name}: missing document requirements")
print(f"Procurement pathways checked: {len(products)} families x {len(prefixes)} languages = {len(products)*len(prefixes)} pages")
for err in errors[:80]:
    print("ERROR:", err)
if len(errors) > 80:
    print(f"... plus {len(errors)-80} additional errors")
sys.exit(bool(errors))
