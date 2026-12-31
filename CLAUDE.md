# Recipe Vault — FIT NIIKITER Agent Brain

## Project
Static single-page app. GitHub Pages + Cloudflare custom domain (fitniikiter.com).
NO backend. NO framework. NO external code dependencies. Always free.

## Files (see .claude/map.md for a "where is X" guide)
- index.html — shell: header + menu, calculator form, footer. Loads the files below.
- style.css — ALL CSS of the root site (redesign 2026-12). Colours are tokens on
  `:root`; dark mode = same tokens again (device setting or `data-theme="dark"`).
- site.js — theme, menu state, toast with undo, calorie calculator.
- kit-art.js — draws every kit as a freezer bag from its `nutKey`s. New ingredient
  without a drawing = just not shown; add one in `DRAW`. `image` in a kit = photo instead.
- app.js (~236KB) — OLD app logic, NOT loaded by the site any more. Kept because
  tools/check-*.js read the macro engine and ingredient maps out of it.
- recipes.js (~48KB) — GENERATED test set (16 recipes), not loaded any more (tools only):
  `const R` (recipe cards) and `const RECIPE_DETAILS` (full details).
- recipes-archive.js (~600KB) — the FULL catalog (198 recipes), NOT loaded by the
  site. Source of truth for recipe content. `node tools/build-testset.js`
  rebuilds recipes.js from it (`--all` restores the full catalog).
- kits.js — GENERATED Meal-Prep-Kits (`const KITS`), never edit by hand. **Source:
  the kit files in life-os** (memory/rezepte/rezept-*.md, front matter `web: ja`,
  data in a ```json kit block). Change the kit there, then `node tools/sync-kits.js`
  (needs life-os checked out next to this repo). Only `web: ja` kits and only
  whitelisted keys get copied: this repo is public, life-os is private.
  kit-engine.js — shared macro math + kit calculator (browser globals + Node).
  kits-ui.js — start page, kit page (Packen / Kochen at #kits/<id>/kochen), kit calculator,
  shopping list at #kits/einkaufsliste, freezer at #kits/gefrierfach).
  tools/validate-kits.js checks the kits (also run by tools/check.js).
- **data/nutrients.csv — THE single nutrition source** (per 100 g raw, EU label
  convention: c = available carbs without fiber, fib separate; German names,
  aliases, label_check, category). Shared with every skill: public URL
  https://raw.githubusercontent.com/fitniikiter/recipe-vault/main/data/nutrients.csv
  Edit ONLY this file, then run `node tools/sync-nutrients.js`: it validates and
  regenerates nutrients.js (site, const NUTRIENTS) and the copy in
  life-os/skills/fitniikiter-macro-check/references/nutrients.csv (when life-os is
  checked out next to this repo). tools/check.js fails if a copy is stale.
- nutrition.js (~46KB) — OLD USDA DB (NUTRITION_DB, carbs incl. fiber), only for
  the old app.js and the tools, not loaded by the site. Kits do NOT use it.
- manifest.json + sw.js + icon-192.png + icon-512.png + og-kits.jpg + avatar.jpg
  — PWA + social assets. og-kits.jpg = share preview of the root site; og-image.png
  is the old one, still used by /alt. /fonts + fonts.css = self-hosted fonts.
- Per-recipe share previews: /r/<id>/index.html stubs + /og/<id>.png images.
- Standalone pages (not part of the SPA): fat-loss-guide.html, trainingsplan.html,
  model.html.
- /alt — FROZEN copy of the old Recipe Vault (state 2026-12-16, English, 16 test
  recipes). Self-contained (own fonts, no service worker, noindex). Do NOT edit it;
  the root site is being rebuilt around Meal-Prep-Kits (see brand.md in the
  fitniikiter/life-os repo, memory/brand.md). Git backup: branch
  claude/recipe-vault-backup-2026-12-16.

To edit: style → style.css · kits, list, freezer → kits-ui.js · menu, calculator → site.js · recipes → recipes-archive.js.
Read only the file you need — that's the whole point of the split.

## Tabs
Kits (default, no hash; a kit opens at #kits/<id>) · Kalorienrechner (#calc,
German since 2026-12-17). Recipes, Nutrition and Randomizer were removed from
the nav in step 5 (2026-12-17): they live in /alt. An inline script in the <head>
of index.html sends ?recipe= links (incl. the /r/<id> stubs) and #recipes /
#nutrition / #randomizer to /alt. Menu: Kits · Einkauf · Gefrierfach · Kalorien
(bottom bar on phones, up to 860px).

Saved in the visitor's browser only (localStorage), never rename these keys: theme
(fitniikiter_theme), calculator inputs (calcInputs), kit calculator per kit
(kitCalc:<id>), shopping list (kitList, kitListChecked), freezer stock (kitFreezer)
and kits cooked (kitCooked).
Changed a css/js file? Raise its `?v=` in index.html, or visitors keep the old copy.

## Rules — ALWAYS FOLLOW
- Website agent rule (life-os agenten/agent-website.md): every push to main is live,
  so show Nick the change first and push after his yes. Only obvious small fixes
  (typos, broken links) go straight to main. Run `node tools/check.js` before every push.
- All code comments in English
- All recipe content in German (titles, descriptions, ingredients, steps, hacks, notes).
  Brand names stay as they are. Code, comments and data keys stay English.
- No external code dependencies ever (fonts/images are hosted content, not code deps)
- KIT PHASE: the site is being rebuilt around Meal-Prep-Kits. The plan (data
  format, pages, kit calculator, validator rules) is in docs/kit-format.md, read it
  first. No new recipes in the old R/RECIPE_DETAILS format; the archive is only a
  pool that kits are built from.
- Archive recipe count: 198 — displayNum runs 1–198 with no gaps, next new one is 199
  (the test set keeps the original displayNum, so it has gaps on screen)

## Recipe Structure
The schema is defined (and enforced) in `tools/validate-recipes.js` — read its
header before touching recipe data. Two objects, matched by the same `id`:

R (card, in `const R = [...]`):
{ id, protein, displayNum, carb, mealType, time, prepTime?, cookTime?, title, desc,
  tags[], flavor, hint, sideEgg? }
  time = total minutes; prepTime + cookTime (optional pair) must add up to time
  protein: chicken|beef|eggs|fish|tofu|none · carb: rice|potato|noodle|bread|none
  mealType: array of breakfast|main|snack|dip, e.g. ["breakfast", "main"] · flavor: savory|sweet

RECIPE_DETAILS (detail, in `const RECIPE_DETAILS = { <id>: {...} }`):
{ image, video, ingredients[{section, items[{name, amt}]}], steps[], hacks[], notes }

The adjustable base uses placeholders in `amt`, exactly one each:
`{{proteinG}}g raw` (or `{{eggCount}} pieces` for egg recipes) and `{{carbG}}g`.
The macro engine adds them — never also write the base as a fixed amount.

⚠ To add/edit a recipe, update BOTH R and RECIPE_DETAILS in recipes-archive.js,
run `node tools/check.js` (must pass), then `node tools/build-testset.js`
(recipes.js is generated — never edit it by hand).

## Later — after the foundation is finished (agreed with Nick, do not start early)
- Orphaned recipe data: `thai-basil-chicken-rice` has RECIPE_DETAILS but no card
  (validator warning). Decide: delete or add a card.
- Review the recipes flagged by `node tools/check-recipe-macros.js recipes-archive.js`
  (17 flagged — mostly "extras dominate": the sauce has more kcal than protein + carb).
- prepTime / cookTime exist only for the 16 test-set recipes (estimates from the
  steps). The other 182 show just the total until they are filled in.
- Review mealType assignments (auto-assigned; most egg dishes are ["breakfast", "main"]).

## Creator
FIT NIIKITER — TikTok + YouTube food content creator
