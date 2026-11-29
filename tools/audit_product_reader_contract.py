#!/usr/bin/env python3
"""Cross-check localized product text, privacy links, and HTML discovery signals."""
from collections import Counter
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re

from ensure_product_privacy_links import inspect, ROUTE_OVERRIDES

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://www.rawmaterialstrade.com/"
LOCALES = {"en": "en", "hu": "hu-HU", "de-at": "de-AT"}
products = json.loads((ROOT / "products-multilingual.json").read_text(encoding="utf-8"))
missing_notices, errors = inspect()
errors += [f"{path.name}: missing localized static privacy link" for path, _ in missing_notices]
counts = {lang: Counter() for lang in LOCALES}
blanket = re.compile(r"\b(?:SDS always|SDS stets|mindig SDS|stets SDS|immer SDS)\b", re.I)

class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.alternates = {}
        self.duplicate_alternates = False

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "link" and values.get("rel") == "alternate" and values.get("hreflang"):
            key = values["hreflang"]
            self.duplicate_alternates |= key in self.alternates
            self.alternates[key] = values.get("href")

for product in products:
    pid = product["id"]
    routes = {lang: ROUTE_OVERRIDES.get(pid, {}).get(lang, f"{lang}-{pid}.html") for lang in LOCALES}
    expected = {LOCALES[lang]: BASE + name for lang, name in routes.items()}
    expected["x-default"] = expected["en"]
    for lang, name in routes.items():
        source = (ROOT / name).read_text(encoding="utf-8")
        parser = Head()
        parser.feed(source)
        if parser.duplicate_alternates or parser.alternates != expected:
            errors.append(f"{name}: HTML hreflang cluster mismatch: {parser.alternates}")
        if blanket.search(source):
            errors.append(f"{name}: unconditional SDS claim")
        leads = re.findall(r'<p class="lead">(.*?)</p>', source, flags=re.S)
        if len(leads) != 1:
            errors.append(f"{name}: expected exactly one main product summary")
        else:
            counts[lang][" ".join(html.unescape(leads[0]).split())] += 1

for lang, by_summary in counts.items():
    for summary, copies in by_summary.items():
        if copies > 1:
            errors.append(f"{lang}: identical product summaries on {copies} pages: {summary[:100]}")

print(f"Product reader contract: {len(products)} × {len(LOCALES)} pages; errors={len(errors)}")
for error in errors[:30]:
    print("ERROR:", error)
raise SystemExit(bool(errors))
