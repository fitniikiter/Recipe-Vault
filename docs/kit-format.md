# Kit-Format — Plan (agreed with Nick, 2026-12-17)

The root site is rebuilt around **Meal-Prep-Kits** (see `memory/brand.md` in
fitniikiter/life-os). A kit = one complete meal, packed raw into a freezer bag,
cooked fresh later in 10–15 minutes. The old site is frozen under `/alt`.

Content (titles, steps, notes) is German. Code, comments and data keys are English.

## Decisions
1. **Carb per kit:** field `carbMode` = `"bag"` (packed raw with the kit, e.g. udon)
   or `"fresh"` (cooked on cooking day, e.g. rice, potatoes).
2. **Kit calculator** replaces the old protein/carb sliders (see below).
3. **Only kits.** The 198 recipes in `recipes-archive.js` stay as a pool that kits
   are built from step by step. No new recipes in the old format.
4. **Calorie calculator stays.** The Randomizer comes back later as
   "Was koche ich heute aus meinem Gefrierfach?".

## Source of the kits (2026-12-18)
The kits live **once**, in the private life-os repo: `memory/rezepte/rezept-<name>-kit.md`,
written by the fitniikiter-meal-kits skill. A kit goes on the site only when its YAML
front matter has `web: ja`; the site data is the fenced ```` ```json kit ```` block in
that file (the kit object below, amounts per kit). `node tools/sync-kits.js` turns
those blocks into `kits.js`; `tools/check.js` fails when kits.js is stale. Keys outside
the format are refused, so nothing private can slip into the public repo.

## Pages
| Page | Content |
|---|---|
| Kits | grid, filters: protein, cooking method, time |
| Kit detail | tab **Packen** (series *Vorbereitung*) · tab **Kochen** (series *Abendessen in 10 Minuten*) · kit calculator · macros always visible |
| Einkaufsliste | pick kits + count → combined, summed shopping list |
| Mein Gefrierfach | counter per kit: packed / cooked / left (localStorage only) |
| Kalorienrechner | kept from the old site |

## Data: `const KITS = [...]` (one object per kit)
```js
{
  id: "scharfe-udon-ramen",
  num: 1,                          // display number, no gaps
  title: "Scharfe Udon-Ramen",
  desc: "…",
  protein: "tofu",                 // chicken|beef|pork|turkey|fish|tofu|eggs|mixed
  method: "pot",                   // pot|pan|tray|airfryer
  carbMode: "bag",                 // bag|fresh
  packTime: 15,                    // minutes for the WHOLE batch
  cookTime: 10,                    // minutes for ONE kit
  thaw: "frozen",                  // frozen (straight from freezer) | fridge (overnight)
  freezerMonths: 3,
  costPerKit: 1.0,                 // €, approx.
  defaultKits: 5,
  base: {                          // the main protein — drives the calculator
    name: "Tofu (natur)", nutKey: "tofu", gPerKit: 200
  },
  bag: [                           // packed raw, amounts PER KIT
    { name: "Udon-Nudeln", nutKey: "udon", g: 200, amt: "1 Packung" }, // amt = display text
    { name: "Pak Choi", g: 80, nutKey: "pak_choi" }
  ],
  sauce: [ /* same shape, goes into the bag */ ],
  cookDay: [                       // added fresh on cooking day — acids, dairy, herbs
    { name: "Wasser", amt: "350 ml" }   // counts for macros only with nutKey + g
  ],
  packSteps: ["…"],
  cookSteps: ["…"],
  hacks: ["…"],
  image: "", video: ""
}
```
Macros are **never typed in**: they are computed from `base` + `bag` + `sauce`
(+ `cookDay` where it has a `nutKey`) via `nutrients.js`, so they always match the
amounts. Shown as "ca., selbst gerechnet". `nutKey` = a key from
`data/nutrients.csv`, the single nutrition source shared with the
fitniikiter-macro-check skill (carbs without fiber, like German labels). A missing
ingredient is added there first, then `node tools/sync-nutrients.js`.

### Validator rules (new `tools/validate-kits.js`)
- every `nutKey` exists in NUTRITION_DB
- **no acid / dairy in `bag` or `sauce`** (lemon, lime, vinegar*, yoghurt, cream …)
  → must be in `cookDay` (brand rule "keine Säure mit einfrieren").
  *Exception list for tested cases, e.g. rice vinegar in tofu kits.
- `carbMode: "fresh"` → no carb item in `bag`
- warning if protein per kit < 35 g (target ~40 g)

## Kit calculator (replaces the sliders)
Solves: "I have this much meat — how many kits, and what are the macros per kit?"

Inputs (on every kit page):
- **Proteinmenge gesamt** (g raw), e.g. 1500 g chicken
- **Anzahl Kits**, e.g. 5

Output, live:
- grams of protein source per kit (1500 / 5 = 300 g)
- macros per kit (kcal · P · C · F), recomputed with that amount
- all other ingredients scaled to the batch (shopping amounts × kits)
- suggestion: "Für ~40 g Protein pro Kit reichen deine 1500 g für **N** Kits"
  (N = total protein in the meat / 40, rounded down)

Only the base protein changes per kit; the rest of the kit stays at its per-kit
amount. Inputs are remembered per kit in localStorage.

## Order of work
1. ✅ `kits.js` + `kit-engine.js` + `tools/validate-kits.js` + Ramen-Kit (2026-12-17)
2. ✅ Kit grid + kit detail (Packen / Kochen) + kit calculator, `kits-ui.js` (2026-12-17)
3. ✅ Einkaufsliste at `#kits/einkaufsliste`: amounts come from each kit's calculator, summed by nutKey, grouped by store section, tick-off + copy as text (2026-12-17)
4. ✅ Mein Gefrierfach at `#kits/gefrierfach`: "gepackt" adds a batch with date, "1 gekocht" takes from the oldest (first in, first out), best-before from freezerMonths with warnings, counter of kits cooked (2026-12-17)
5. ✅ Old tabs removed from the nav (Recipes, Nutrition, Randomizer → /alt), Kalorienrechner kept, head/manifest/footer rebranded to German, sitemap trimmed (2026-12-17)

6. ✅ Kits come from life-os: `tools/sync-kits.js`, Ramen-Kit moved there (2026-12-18)

## Next (not started)
- Remove the dead Recipes/Nutrition/Randomizer code + recipes.js from the root
- New og-image.png for the kit brand
- More kits (live: Ramen, Butter Chicken, Soja-Knoblauch-Hähnchen); the Randomizer comes back as "Was koche ich heute aus meinem Gefrierfach?"
