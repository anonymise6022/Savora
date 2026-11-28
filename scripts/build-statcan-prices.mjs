// Extracts Ontario average retail prices from Statistics Canada Table 18-10-0245-01
// ("Monthly average retail prices for selected products") into a small JSON file.
//   curl -o scripts/.cache/18100245.zip https://www150.statcan.gc.ca/n1/tbl/csv/18100245-eng.zip
//   unzip -o scripts/.cache/18100245.zip -d scripts/.cache
//   node scripts/build-statcan-prices.mjs
import { readFileSync, writeFileSync } from "node:fs";

const csv = readFileSync(new URL("./.cache/18100245.csv", import.meta.url), "utf8").replace(/^﻿/, "");
const lines = csv.split(/\r?\n/).filter(Boolean);
const parse = (line) => {
  const out = [];
  let cur = "", q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) (out.push(cur), (cur = ""));
    else cur += ch;
  }
  out.push(cur);
  return out;
};
const head = parse(lines[0]);
const idx = (k) => head.indexOf(k);
const [iDate, iGeo, iProd, iVal, iVec] = ["REF_DATE", "GEO", "Products", "VALUE", "VECTOR"].map(idx);

const latest = {};
for (const l of lines.slice(1)) {
  const r = parse(l);
  if (r[iGeo] !== "Ontario" || !r[iVal]) continue;
  const p = r[iProd].trim();
  if (!latest[p] || r[iDate] > latest[p].refDate) latest[p] = { value: Number(r[iVal]), refDate: r[iDate], vector: r[iVec] };
}
const refDate = Object.values(latest).reduce((m, x) => (x.refDate > m ? x.refDate : m), "");
const out = {
  source: "Statistics Canada. Table 18-10-0245-01 Monthly average retail prices for selected products",
  url: "https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810024501",
  geo: "Ontario",
  refDate,
  products: latest,
};
writeFileSync(new URL("../src/core/data/statcan-ontario.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(`Wrote ${Object.keys(latest).length} Ontario products, latest ${refDate}`);
