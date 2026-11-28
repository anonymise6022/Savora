"""
Fetch grocery-type places in Ontario from Overture Maps Places (CDLA-Permissive-2.0)
and write them in the same element format as the OpenStreetMap download, so
scripts/build-stores.mjs can merge both sources.

  python3 -m venv .venv && .venv/bin/pip install duckdb
  .venv/bin/python scripts/fetch-overture-stores.py [release]

Only the row groups overlapping Ontario's bounding box are read from S3.
"""
import json
import os
import sys
import urllib.request
import re

import duckdb

OUT = os.path.join(os.path.dirname(__file__), ".cache", "overture-ontario.json")

def latest_release() -> str:
    xml = urllib.request.urlopen("https://overturemaps-us-west-2.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/").read().decode()
    return sorted(re.findall(r"<Prefix>release/([^<]+)/</Prefix>", xml))[-1]

release = sys.argv[1] if len(sys.argv) > 1 else latest_release()
src = f"s3://overturemaps-us-west-2/release/{release}/theme=places/type=place/*.parquet"

# Overture taxonomy → OSM-style shop tag (+ cuisine hint)
CATS = {
    "grocery_store": ("supermarket", None),
    "supermarket": ("supermarket", None),
    "organic_grocery_store": ("supermarket", None),
    "international_grocery_store": ("supermarket", "international"),
    "imported_food_store": ("supermarket", "international"),
    "asian_grocery_store": ("supermarket", "asian"),
    "chinese_grocery_store": ("supermarket", "chinese"),
    "korean_grocery_store": ("supermarket", "korean"),
    "japanese_grocery_store": ("supermarket", "japanese"),
    "filipino_grocery_store": ("supermarket", "filipino"),
    "indian_grocery_store": ("supermarket", "indian"),
    "middle_eastern_grocery_store": ("supermarket", "arab"),
    "mexican_grocery_store": ("supermarket", "mexican"),
    "latin_american_grocery_store": ("supermarket", "latin_american"),
    "african_grocery_store": ("supermarket", "african"),
    "caribbean_grocery_store": ("supermarket", "caribbean"),
    "european_grocery_store": ("supermarket", "polish"),
    "produce_store": ("greengrocer", None),
    "butcher_shop": ("butcher", None),
    "seafood_market": ("seafood", None),
    "health_food_store": ("health_food", None),
    "health_market": ("health_food", None),
    "wholesale_grocer": ("wholesale", None),
}
BIG_BOX = r"^(walmart supercentre|walmart|real canadian superstore|giant tiger|costco( wholesale)?|wholesale club|the wholesale club)\b"

con = duckdb.connect()
con.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
cats = ",".join(f"'{c}'" for c in CATS)
rows = con.execute(
    f"""
    SELECT id, names."primary", brand.names."primary", confidence, taxonomy."primary",
           addresses[1].freeform, addresses[1].locality, addresses[1].region,
           (bbox.xmin+bbox.xmax)/2, (bbox.ymin+bbox.ymax)/2
    FROM read_parquet('{src}', hive_partitioning=0)
    WHERE bbox.xmin BETWEEN -95.2 AND -74.3 AND bbox.ymin BETWEEN 41.6 AND 57
      AND addresses[1].region IN ('ON', 'CA-ON')
      AND coalesce(operating_status, 'open') <> 'permanently_closed'
      AND (
        (taxonomy."primary" IN ({cats}) AND confidence >= 0.5)
        OR (regexp_matches(lower(names."primary"), '{BIG_BOX}') AND confidence >= 0.5)
      )
    """
).fetchall()

elements = []
for (pid, name, brand, conf, cat, street, city, region, lng, lat) in rows:
    if not name:
        continue
    shop, cuisine = CATS.get(cat, ("supermarket", None))
    if re.match(BIG_BOX, name.lower()):
        shop = "wholesale" if re.match(r"^(costco|wholesale club|the wholesale club)", name.lower()) else "supermarket"
    tags = {"name": name, "shop": shop}
    if brand:
        tags["brand"] = brand
    if cuisine:
        tags["origin"] = cuisine
    if street:
        tags["addr:street"] = street
    if city:
        tags["addr:city"] = city
    tags["source:overture"] = cat or ""
    elements.append({"type": "overture", "id": pid, "lat": lat, "lon": lng, "tags": tags})

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w") as f:
    json.dump({"release": release, "elements": elements}, f)
print(f"Overture {release}: {len(elements)} Ontario grocery places → {OUT}")
