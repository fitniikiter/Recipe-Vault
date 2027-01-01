// ============================================================
//  kit-engine.js — macro math for the Meal-Prep-Kits.
//  Shared by the site (browser, globals) and the Node tools
//  (module.exports), so the numbers on screen and in the validator
//  always come from the same code. Format: docs/kit-format.md.
//
//  Macros are never typed into kits.js: they are computed here from
//  the ingredient grams and NUTRIENTS (nutrients.js, generated from the
//  single source data/nutrients.csv, per 100 g raw).
// ============================================================
(function (root) {
  "use strict";

  const PROTEIN_TARGET = 40; // g protein per kit the calculator aims for

  // All items whose macros count: the base protein, the bag, the sauce and
  // cooking-day items that carry grams + a nutrition key (e.g. yoghurt).
  function kitItems(kit, baseG) {
    const base = Object.assign({}, kit.base, { g: baseG != null ? baseG : kit.base.gPerKit, isBase: true });
    return [base].concat(kit.bag || [], kit.sauce || [], (kit.cookDay || []).filter((i) => i.nutKey && i.g));
  }

  // Macros (kcal, p, c, f) of one kit. `baseG` overrides the base protein's
  // grams per kit (the calculator's job); everything else stays per kit.
  // Carbs are AVAILABLE carbs like on German/EU labels: in NUTRIENTS, c is
  // already without fiber (fib is listed separately).
  function kitMacros(kit, db, baseG) {
    const sum = { kcal: 0, p: 0, c: 0, f: 0, fib: 0 };
    for (const it of kitItems(kit, baseG)) {
      const n = db[it.nutKey];
      if (!n) throw new Error(`kit "${kit.id}": unknown nutKey "${it.nutKey}" (${it.name})`);
      const x = it.g / 100;
      sum.kcal += (n.kcal || 0) * x;
      sum.p += (n.p || 0) * x;
      sum.c += (n.c || 0) * x;
      sum.f += (n.f || 0) * x;
      sum.fib += (n.fib || 0) * x;
    }
    return sum;
  }

  // The kit calculator: "I have totalBaseG of my protein and want `kits`
  // bags — how much per bag, what are the macros, how many bags would
  // hit the protein target?"
  function kitCalc(kit, db, totalBaseG, kits) {
    kits = Math.max(1, Math.round(kits));
    const baseGPerKit = totalBaseG / kits;
    const perKit = kitMacros(kit, db, baseGPerKit);
    // Protein the rest of the kit brings, independent of the base amount.
    const restP = kitMacros(kit, db, 0).p;
    const baseP = totalBaseG * (db[kit.base.nutKey].p || 0) / 100;
    // null = no suggestion: the rest covers the target, or the base is too small for one kit.
    const suggestedKits = restP >= PROTEIN_TARGET ? null : Math.floor(baseP / (PROTEIN_TARGET - restP)) || null;
    const shopping = kitItems(kit, baseGPerKit).map((it) => ({ name: it.name, g: it.g * kits, isBase: !!it.isBase }));
    return { kits, baseGPerKit, perKit, suggestedKits, shopping };
  }

  const api = { PROTEIN_TARGET, kitItems, kitMacros, kitCalc };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else Object.assign(root, api);
})(this);
