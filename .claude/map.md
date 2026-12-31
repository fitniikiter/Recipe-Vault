# Code map

Static site, no backend, no build step. Read only the file that owns your change.

| File | What lives here |
|------|-----------------|
| `index.html` | Shell: `<head>`, header + menu, calculator form, footer |
| `style.css` | ALL CSS, sections in the order of the pages, tokens on `:root` |
| `site.js` | Theme, menu state, `site.toast(text, undo)`, calorie calculator (`plan` = the math) |
| `kits-ui.js` | `renderStart`, `renderDetail` (`drawPack` / `drawCook`), `renderList`, `renderFreezer`, router `render` |
| `kit-art.js` | Drawn freezer bags: `DRAW` (ingredient → drawing), `kitTone` (ground colour), `freezerScene` (hero) |
| `kit-engine.js` | Macro math + kit calculator (shared with the tools) |
| `kits.js` | GENERATED from life-os by `tools/sync-kits.js` |
| `nutrients.js` | GENERATED from `data/nutrients.csv` by `tools/sync-nutrients.js` |
| `sw.js` | Offline copy: precache list + fetch strategy |
| `recipes-archive.js` | Full 198-recipe catalog, not loaded. Rebuild the test set with `node tools/build-testset.js` |
| `app.js`, `recipes.js`, `nutrition.js` | OLD app, not loaded by the site, only read by `tools/check-*.js` |

- Per-recipe stubs `/r/<id>/index.html` and old hashes redirect to `/alt` (frozen old site).
- Fonts: self-hosted in `/fonts` + `fonts.css` (Barlow Condensed, DM Sans, Caveat Brush).
