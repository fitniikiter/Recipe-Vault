#!/usr/bin/env node
// Validates kits.js against the kit format (docs/kit-format.md) and prints the
// computed macros per kit. Exit code 1 on errors, warnings never fail.
//
//   node tools/validate-kits.js
//
// Rules:
//   - schema: required keys, enums, types, unique id, num runs 1..N without gaps
//   - every nutKey exists in NUTRITION_DB (nutrition.js)
//   - no acid or dairy in bag/sauce (brand rule "keine Säure mit einfrieren"):
//     those belong in cookDay. A tested exception sets acidOk: "<reason>".
//   - carbMode "fresh" → no carb (category "carbs") in the bag
//   - warning when a kit has less than ~35 g protein (target ~40 g)
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const REPO = path.join(__dirname, "..");
const { kitMacros, PROTEIN_TARGET } = require(path.join(REPO, "kit-engine.js"));

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(REPO, "nutrition.js"), "utf8") + ";this.DB=NUTRITION_DB;", ctx);
vm.runInContext(fs.readFileSync(path.join(REPO, "kits.js"), "utf8") + ";this.KITS=KITS;", ctx);
const DB = ctx.DB, KITS = ctx.KITS;

const PROTEINS = ["chicken", "beef", "pork", "turkey", "fish", "tofu", "eggs", "mixed"];
const METHODS = ["pot", "pan", "tray", "airfryer"];
const CARB_MODES = ["bag", "fresh"];
const THAW = ["frozen", "fridge"];
const KIT_KEYS = ["id", "num", "title", "desc", "protein", "method", "carbMode", "packTime", "cookTime", "thaw",
  "freezerMonths", "costPerKit", "defaultKits", "base", "bag", "sauce", "cookDay", "packSteps", "cookSteps", "hacks", "image", "video"];
const ITEM_KEYS = ["name", "nutKey", "g", "amt", "acidOk", "noShop"]; // noShop: leave off the shopping list (e.g. water)
// nutKeys that count as acid; dairy is detected by category.
const ACIDS = new Set(["lemon", "lime", "rice_vinegar", "apple_cider_vinegar", "red_wine_vinegar", "white_vinegar", "balsamic", "vinegar"]);

const errors = [], warnings = [];
const err = (k, m) => errors.push(`${k}: ${m}`);
const warn = (k, m) => warnings.push(`${k}: ${m}`);
const str = (v) => typeof v === "string" && v.trim() !== "";
const num = (v) => typeof v === "number" && v > 0;

if (!Array.isArray(KITS)) { console.error("KITS is not an array"); process.exit(1); }
const ids = new Set();

KITS.forEach((kit, i) => {
  const k = kit.id || `#${i}`;
  for (const key of Object.keys(kit)) if (!KIT_KEYS.includes(key)) err(k, `unknown key "${key}"`);
  for (const key of ["id", "title", "desc"]) if (!str(kit[key])) err(k, `${key} missing`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(kit.id || "")) err(k, "id must be kebab-case");
  if (["einkaufsliste", "gefrierfach"].includes(kit.id)) err(k, `id "${kit.id}" is reserved for a route of the Kits tab`);
  if (ids.has(kit.id)) err(k, "duplicate id"); ids.add(kit.id);
  if (kit.num !== i + 1) err(k, `num should be ${i + 1} (no gaps, in order)`);
  if (!PROTEINS.includes(kit.protein)) err(k, `protein "${kit.protein}" not in ${PROTEINS.join("|")}`);
  if (!METHODS.includes(kit.method)) err(k, `method "${kit.method}" not in ${METHODS.join("|")}`);
  if (!CARB_MODES.includes(kit.carbMode)) err(k, `carbMode "${kit.carbMode}" not in ${CARB_MODES.join("|")}`);
  if (!THAW.includes(kit.thaw)) err(k, `thaw "${kit.thaw}" not in ${THAW.join("|")}`);
  for (const key of ["packTime", "cookTime", "freezerMonths", "costPerKit", "defaultKits"]) if (!num(kit[key])) err(k, `${key} must be a positive number`);
  for (const key of ["packSteps", "cookSteps"]) if (!Array.isArray(kit[key]) || !kit[key].length || !kit[key].every(str)) err(k, `${key} must be a non-empty list of text`);
  if (!Array.isArray(kit.hacks) || !kit.hacks.every(str)) err(k, "hacks must be a list of text");
  for (const key of ["image", "video"]) if (typeof kit[key] !== "string") err(k, `${key} must be a string ("" if none)`);

  // Base protein
  const b = kit.base || {};
  if (!str(b.name) || !DB[b.nutKey] || !num(b.gPerKit)) err(k, "base needs name, a known nutKey and gPerKit");
  else if (DB[b.nutKey].category !== "proteins" && DB[b.nutKey].category !== "dairy") warn(k, `base "${b.nutKey}" is not in category proteins`);

  // Items
  for (const list of ["bag", "sauce", "cookDay"]) {
    if (!Array.isArray(kit[list])) { err(k, `${list} must be a list`); continue; }
    kit[list].forEach((it) => {
      const where = `${list} "${it.name || "?"}"`;
      for (const key of Object.keys(it)) if (!ITEM_KEYS.includes(key)) err(k, `${where}: unknown key "${key}"`);
      if (!str(it.name)) err(k, `${where}: name missing`);
      if (list !== "cookDay") {
        if (!DB[it.nutKey]) err(k, `${where}: unknown nutKey "${it.nutKey}"`);
        if (!num(it.g)) err(k, `${where}: g (grams per kit) missing`);
      } else {
        if (it.nutKey && !DB[it.nutKey]) err(k, `${where}: unknown nutKey "${it.nutKey}"`);
        if (it.nutKey && !num(it.g)) err(k, `${where}: nutKey without g`);
        if (!it.nutKey && !str(it.amt)) err(k, `${where}: needs amt (or nutKey + g)`);
      }
      if (list === "cookDay") return;
      const n = DB[it.nutKey];
      const frozenBad = ACIDS.has(it.nutKey) || (n && n.category === "dairy");
      if (frozenBad && !str(it.acidOk)) err(k, `${where}: acid/dairy must not be frozen, move it to cookDay (or set acidOk: "<reason>")`);
      if (it.acidOk !== undefined && !frozenBad) warn(k, `${where}: acidOk set but item is not acid/dairy`);
      if (list === "bag" && kit.carbMode === "fresh" && n && n.category === "carbs") err(k, `${where}: carbMode is "fresh", the carb must not be in the bag`);
    });
  }

  // Fiber: needed so the engine can show available carbs (EU labels).
  [b].concat(kit.bag || [], kit.sauce || [], (kit.cookDay || []).filter((i) => i.nutKey))
    .filter((it) => DB[it.nutKey] && DB[it.nutKey].fiber == null)
    .forEach((it) => warn(k, `"${it.nutKey}" has no fiber value in nutrition.js, its carbs include fiber`));

  // Macros
  if (!errors.some((e) => e.startsWith(k + ":"))) {
    const m = kitMacros(kit, DB);
    if (m.p < PROTEIN_TARGET - 5) warn(k, `only ${m.p.toFixed(0)} g protein per kit (target ~${PROTEIN_TARGET} g)`);
    console.log(`  ${String(kit.num).padStart(3)} ${kit.id.padEnd(28)} ${Math.round(m.kcal)} kcal · ${m.p.toFixed(0)} P · ${m.c.toFixed(0)} C · ${m.f.toFixed(0)} F  (per kit, ${kit.base.gPerKit} g ${kit.base.name})`);
  }
});

for (const w of warnings) console.log("  ⚠ " + w);
for (const e of errors) console.log("  ✗ " + e);
console.log(`\n${KITS.length} kits · ${errors.length} errors · ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
