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
        quote = {"en": "quotation", "hu": "ajánlat", "de": "Angebot"}[lang]
        quote_hrefs = re.findall(r'href="([^"]*)"[^>]*>', html[:match.start()])
        known = [parse_qs(urlsplit(unescape(href)).query).get("product", [])
                 for href in quote_hrefs
                 if parse_qs(urlsplit(unescape(href)).query).get("docs") == [quote]]
        if not any(parse_qs(u.query).get("docs") == [quote]
                   and parse_qs(u.query).get("product") in known
                   and parse_qs(u.query).get("product") for u in localized):
            errors.append(f"{path.name}: buyer CTA does not preserve the page's product and quote intent")
        if expected_partnership[lang] not in section:
            errors.append(f"{path.name}: missing manufacturer partnership path")
        if not re.search(r'<details class="sub-accordion rich-accordion b2b-summary">', html):
            errors.append(f"{path.name}: missing material enquiry guidance")
        if not re.search(r'\b(?:SDS|TDS|CoA)\b', section):
            errors.append(f"{path.name}: missing document requirements")
# Catalogue cards and exported product data must present the same food-salt identity.
salt = next(p for p in products if p["id"] == "etkezesi-so-food")
catalogues = {
    "en": ("en-catalogue.html", "en-food-raw-materials.html"),
    "hu": ("hu-termekkatalogus.html", "hu-elelmiszeripari-alapanyagok.html"),
    "de": ("de-at-produktkatalog.html", "de-at-lebensmittelrohstoffe.html"),
}
feed_catalogues = {
    "en": ("en-feed-raw-materials.html", "GMP+ scope"),
    "hu": ("hu-takarmanyipari-alapanyagok.html", "GMP+ hatókört"),
    "de": ("de-at-futtermittelrohstoffe.html", "GMP+-Geltungsbereich"),
}

def product_card(file, route_name):
    text = (root / file).read_text(encoding="utf-8")
    return next((unescape(card) for card in re.findall(r'<article\b[^>]*>.*?</article>', text, re.S)
                 if f'href="{route_name}"' in card), "")

for lang, pages in catalogues.items():
    prefix = prefixes[lang]
    payload = json.loads((root / f"products-{prefix[:-1]}.json").read_text(encoding="utf-8"))
    salt_export = next(p for p in payload["products"] if p["id"] == salt["id"])
    if salt_export["description"] != salt[f"short_description_{lang}"] or salt_export["applications"] != salt[f"applications_{lang}"]:
        errors.append(f"{lang}: food salt export does not match canonical catalogue")
    for page in pages:
        card = product_card(page, prefix + salt["id"] + ".html")
        if salt[f"short_description_{lang}"] not in card or re.search(r'de-icing|road salt|water soften|Streusalz|Enteisung|Wasserenthärt|útszór|síkosság', card, re.I):
            errors.append(f"{page}: food salt card has incorrect description or search metadata")
    page, qualifier = feed_catalogues[lang]
    card = product_card(page, prefix + "magnezium-szulfat-industrial.html")
    if qualifier not in card or re.search(r'variants available|pharmaceutical|Abführmittel|hashajtó', card, re.I):
        errors.append(f"{page}: magnesium sulphate feed card lacks a qualified feed context")


print(f"Procurement pathways checked: {len(products)} families x {len(prefixes)} languages = {len(products)*len(prefixes)} pages")
for err in errors[:80]:
    print("ERROR:", err)
if len(errors) > 80:
    print(f"... plus {len(errors)-80} additional errors")
sys.exit(bool(errors))
