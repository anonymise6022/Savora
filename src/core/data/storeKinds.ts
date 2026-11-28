import type { Ingredient, StoreKind } from "../types";

type Category = Ingredient["category"];

export interface KindInfo {
  label: string;
  short: string;
  color: string;
  /** Price relative to the Ontario average, per category (missing = `all`). */
  index: Partial<Record<Category, number>> & { all: number };
  /** Categories this kind of shop stocks (others are not carried). */
  carries: Category[] | "all";
  /** For specialty grocers: the niche they're known for. */
  niche?: Ingredient["niche"];
}

/**
 * Price model assumptions. These are ESTIMATES built on typical Ontario
 * patterns (discount banners undercut conventional ones; Asian and South Asian
 * grocers are usually cheapest for produce, rice, spices and their own
 * specialties; greengrocers for produce). They are not measured store prices.
 */
export const KINDS: Record<StoreKind, KindInfo> = {
  discount: { label: "Discount grocer", short: "Discount", color: "#ffd200", index: { all: 0.9 }, carries: "all" },
  supermarket: { label: "Supermarket", short: "Supermarket", color: "#e4002b", index: { all: 1.05 }, carries: "all" },
  premium: { label: "Premium grocer", short: "Premium", color: "#c9a7ff", index: { all: 1.22, produce: 1.15 }, carries: "all" },
  wholesale: { label: "Warehouse club", short: "Wholesale", color: "#5ab0ff", index: { all: 0.86 }, carries: "all" },
  asian: {
    label: "Asian grocer",
    short: "Asian",
    color: "#ff6a4d",
    index: { all: 1.0, produce: 0.8, pantry: 0.88, spice: 0.8, protein: 0.92, dairy: 1.1, bakery: 1.05, frozen: 0.95 },
    carries: "all",
    niche: "asian",
  },
  south_asian: {
    label: "South Asian grocer",
    short: "South Asian",
    color: "#ff9f1c",
    index: { all: 1.0, produce: 0.84, pantry: 0.85, spice: 0.62, protein: 0.95, dairy: 1.0, bakery: 1.05 },
    carries: "all",
    niche: "south_asian",
  },
  middle_eastern: {
    label: "Middle Eastern grocer",
    short: "Middle Eastern",
    color: "#2ec4b6",
    index: { all: 0.98, produce: 0.84, pantry: 0.9, spice: 0.7, bakery: 0.8, dairy: 0.95 },
    carries: "all",
    niche: "middle_eastern",
  },
  caribbean_african: { label: "Caribbean & African grocer", short: "Caribbean/African", color: "#9bdc5a", index: { all: 1.0, produce: 0.9, spice: 0.8 }, carries: "all", niche: "caribbean_african" },
  latin: { label: "Latin American grocer", short: "Latin", color: "#f15bb5", index: { all: 1.0, produce: 0.9, pantry: 0.92 }, carries: "all", niche: "latin" },
  european: { label: "European deli & grocer", short: "European", color: "#8ecae6", index: { all: 1.08, dairy: 0.98, protein: 1.0 }, carries: "all", niche: "european" },
  produce: { label: "Fruit & veg market", short: "Produce", color: "#7cf29c", index: { all: 1.0, produce: 0.74 }, carries: ["produce"] },
  butcher: { label: "Butcher", short: "Butcher", color: "#e07a5f", index: { all: 1.05, protein: 0.97 }, carries: ["protein"] },
  seafood: { label: "Fish market", short: "Seafood", color: "#48cae4", index: { all: 1.0 }, carries: [] },
  bulk_health: { label: "Bulk & health foods", short: "Bulk", color: "#b5838d", index: { all: 1.1, spice: 0.6, pantry: 0.88 }, carries: ["pantry", "spice"] },
};

export const KIND_ORDER: StoreKind[] = [
  "discount",
  "supermarket",
  "asian",
  "south_asian",
  "middle_eastern",
  "caribbean_african",
  "latin",
  "european",
  "produce",
  "premium",
  "wholesale",
  "butcher",
  "bulk_health",
  "seafood",
];

/** Store kinds a spoken or typed filter refers to ("Chinese stores" → asian). */
export function kindsFromText(q: string): StoreKind[] {
  const t = q.toLowerCase();
  const out = new Set<StoreKind>();
  if (/asian|chinese|korean|japanese|vietnam|filipin|thai|oriental|h mart|t&t/.test(t)) out.add("asian");
  if (/indian|south asian|desi|pakistan|bangla|sri lank|tamil|punjabi|afghan/.test(t)) out.add("south_asian");
  if (/middle east|arab|persian|iran|turk|lebanes|halal|mediterran/.test(t)) out.add("middle_eastern");
  if (/caribbean|jamaica|african|west indian|trini/.test(t)) out.add("caribbean_african");
  if (/latin|mexican|spanish|brazil|portug/.test(t)) out.add("latin");
  if (/europe|italian|polish|ukrain|russian|greek|german/.test(t)) out.add("european");
  if (/discount|cheap chain|no frills|freshco|food basics|walmart/.test(t)) out.add("discount");
  if (/supermarket|regular|big chain|chain/.test(t)) out.add("supermarket");
  if (/fruit|veg|produce|greengrocer/.test(t)) out.add("produce");
  if (/butcher|meat/.test(t)) out.add("butcher");
  if (/bulk|health/.test(t)) out.add("bulk_health");
  if (/premium|organic|fancy/.test(t)) out.add("premium");
  if (/costco|wholesale|warehouse/.test(t)) out.add("wholesale");
  return [...out];
}
