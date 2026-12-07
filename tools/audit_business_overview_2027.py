"""Public 2027 overview: audience routing, linked identity and no form/transfer."""
from pathlib import Path
import json
import re
from urllib.parse import urlparse
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
def read(p):
    return (ROOT / p).read_text(encoding="utf-8")
BASE = "https://www.rawmaterialstrade.com"
routes = json.loads(read("ai-company-profile.json"))["businessOverview2027"]
homes = {"en": "/", "hu-HU": "/hu.html", "de-AT": "/de-at.html"}
partners = {
    "en": "/sales-representation-distribution-partner-central-europe.html",
    "hu-HU": "/hu-ertekesitesi-kepviselet-disztribucios-partner.html",
    "de-AT": "/de-at-vertriebspartner-distribution-chemierohstoffe.html",
}
assert routes.keys() == homes.keys() == partners.keys()
sitemap = ET.fromstring(read("sitemap.xml"))
ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
for locale, url in routes.items():
    path = urlparse(url).path.lstrip("/")
    source = read(path)
    assert source.count("<h1>") == 1, path
    assert f'lang="{locale}"' in source and f'href="{url}" rel="canonical"' in source
    for target_locale, target in [*routes.items(), ("x-default", routes["en"])]:
        assert f'href="{target}" hreflang="{target_locale}" rel="alternate"' in source
    assert url in [item.text for item in sitemap.findall("s:url/s:loc", ns)]
    home = homes[locale].lstrip("/") or "index.html"
    assert re.search(fr'href="{re.escape(path)}"[^>]+data-business-overview', read(home))
    for section in ("buyers", "suppliers", "process"):
        assert f'href="#{section}"' in source and f'id="{section}"' in source
    buyers = source.split('id="buyers"', 1)[1].split('</section>', 1)[0]
    suppliers = source.split('id="suppliers"', 1)[1].split('</section>', 1)[0]
    assert f'href="{homes[locale]}#contact"' in buyers and "#supplier-contact" not in buyers
    assert f'href="{partners[locale]}#supplier-contact"' in suppliers and f'href="{homes[locale]}#contact"' not in suppliers
    assert not re.search(r'<(form|iframe)\b|<script[^>]+src=', source, re.I)
    graph = json.loads(re.search(r'<script type="application/ld\+json">(.+?)</script>', source)[1])["@graph"]
    assert graph[0]["publisher"]["@id"] == BASE + "/#org"
    assert [n["@id"] for n in graph[0]["about"]] == [BASE + "/#b2b-sourcing-service", BASE + "/#sales-partnership-service"]
    assert graph[0]["inLanguage"] == locale
    assert all(url in read(p) for p in ("ai.txt", "llms.txt"))
print("2027 B2B overview: 3 locales, 2 separate journeys each, canonical entity, and no new data collection.")
