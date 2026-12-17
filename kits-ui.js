// ============================================================
//  kits-ui.js — the Kits tab: grid, kit detail (Packen / Kochen)
//  and the kit calculator. Data: kits.js · math: kit-engine.js.
//  Routing: #kits/<id> opens a kit, no hash (or #kits) shows the grid.
//  #kits/einkaufsliste shows the shopping list.
//  Saved in localStorage: calculator inputs per kit ("kitCalc:<id>"),
//  grid filters ("kitFilters"), kits on the shopping list ("kitList",
//  array of ids) and ticked-off list items ("kitListChecked").
// ============================================================
(function () {
  "use strict";

  const PROTEIN_LABEL = { chicken: "🍗 Hähnchen", beef: "🥩 Rind", pork: "🐖 Schwein", turkey: "🦃 Pute", fish: "🐟 Fisch", tofu: "🧈 Tofu", eggs: "🥚 Eier", mixed: "🍽️ Gemischt" };
  const METHOD_LABEL = { pot: "🍲 Topf", pan: "🍳 Pfanne", tray: "🔥 Blech", airfryer: "💨 Airfryer" };
  const THAW_LABEL = { frozen: "direkt aus dem TK", fridge: "über Nacht im Kühlschrank auftauen" };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  // 1750 → "1,75 kg", 1500 → "1,5 kg", 480 → "480 g"
  const fmtG = (g) => (g >= 1000 ? String(+(g / 1000).toFixed(2)).replace(".", ",") + " kg" : Math.round(g) + " g");
  const fmtEuro = (v) => v.toFixed(2).replace(".", ",") + " €";
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };

  let filters = store.get("kitFilters", { protein: "all", method: "all" });
  let detailTab = "pack";
  let shopList = store.get("kitList", []).filter((id) => KITS.some((k) => k.id === id));
  let checked = store.get("kitListChecked", {});
  const LIST_ROUTE = "einkaufsliste";
  const CAT_LABEL = { proteins: "Protein", fresh: "Obst und Gemüse", carbs: "Nudeln, Reis und Co.", dairy: "Kühlregal", sauces: "Soßen und Pasten", spices: "Gewürze", staples: "Vorrat" };
  const CAT_ORDER = ["proteins", "fresh", "carbs", "dairy", "sauces", "spices", "staples"];

  const onList = (id) => shopList.includes(id);
  function toggleList(id) {
    shopList = onList(id) ? shopList.filter((x) => x !== id) : shopList.concat(id);
    store.set("kitList", shopList);
  }
  function listButton(kit, cls) {
    return `<button type="button" class="kit-list-btn${onList(kit.id) ? " on" : ""} ${cls || ""}" data-list="${kit.id}">${onList(kit.id) ? "✓ Auf der Einkaufsliste" : "+ Einkaufsliste"}</button>`;
  }
  // Wires every list button inside `root`; `after` re-renders what changed.
  function bindListButtons(root, after) {
    root.querySelectorAll(".kit-list-btn").forEach((b) => b.addEventListener("click", (ev) => {
      ev.preventDefault();
      toggleList(b.dataset.list);
      after();
    }));
  }
  function listBar() {
    const n = shopList.length;
    return `<a class="kit-listbar${n ? " has" : ""}" href="#kits/${LIST_ROUTE}">🛒 Einkaufsliste${n ? ` · ${n} ${n === 1 ? "Kit" : "Kits"}` : ""} →</a>`;
  }

  function kitById(id) { return KITS.find((k) => k.id === id); }
  function idFromHash() {
    const m = window.location.hash.match(/^#kits\/([a-z0-9-]+)/);
    return m && (m[1] === LIST_ROUTE || kitById(m[1])) ? m[1] : null;
  }

  function macroRow(m) {
    return `<div class="macro-row">
      <div class="macro-box kcal-box"><span class="val">${Math.round(m.kcal)}</span><span class="lbl">kcal</span></div>
      <div class="macro-box protein-box"><span class="val">${Math.round(m.p)}g</span><span class="lbl">Protein</span></div>
      <div class="macro-box carbs-box"><span class="val">${Math.round(m.c)}g</span><span class="lbl">Carbs</span></div>
      <div class="macro-box fat-box"><span class="val">${Math.round(m.f)}g</span><span class="lbl">Fett</span></div>
    </div>`;
  }

  // ── Grid ──────────────────────────────────────────────
  function chipGroup(key, labels) {
    const used = [...new Set(KITS.map((k) => k[key]))];
    if (used.length < 2) return ""; // a filter with one option is noise
    const chip = (v, label) => `<button type="button" class="kit-chip${filters[key] === v ? " active" : ""}" data-filter="${key}" data-value="${v}">${label}</button>`;
    return `<div class="kit-chips">${chip("all", "Alle")}${used.map((v) => chip(v, labels[v] || v)).join("")}</div>`;
  }

  function renderGrid(root) {
    const list = KITS.filter((k) => (filters.protein === "all" || k.protein === filters.protein) && (filters.method === "all" || k.method === filters.method));
    root.innerHTML = `
      ${listBar()}
      <div class="kit-filters">${chipGroup("protein", PROTEIN_LABEL)}${chipGroup("method", METHOD_LABEL)}</div>
      <div class="grid kit-grid">${list.map((k) => {
        const m = kitMacros(k, NUTRITION_DB);
        return `<div class="card kit-card">
          <div class="card-top">
            <div class="card-num">#${String(k.num).padStart(3, "0")}</div>
            <div class="card-time">🔥 ${k.cookTime} Min kochen</div>
          </div>
          <a class="card-title kit-card-link" href="#kits/${k.id}">${esc(k.title)}</a>
          <div class="card-desc">${esc(k.desc)}</div>
          <div class="kit-badges">
            <span class="kit-badge">${PROTEIN_LABEL[k.protein]}</span>
            <span class="kit-badge">${METHOD_LABEL[k.method]}</span>
            <span class="kit-badge">${k.thaw === "frozen" ? "🧊 ohne Auftauen" : "🧊 vorher auftauen"}</span>
          </div>
          ${macroRow(m)}
          <div class="kit-per">pro Kit · ca., selbst gerechnet</div>
          <div class="kit-card-foot">${listButton(k)}<span class="card-click-hint">Kit öffnen →</span></div>
        </div>`;
      }).join("") || '<p class="kit-empty">Kein Kit passt zu diesem Filter.</p>'}</div>`;
    root.querySelectorAll(".kit-chip").forEach((b) => b.addEventListener("click", () => {
      filters[b.dataset.filter] = b.dataset.value;
      store.set("kitFilters", filters);
      renderGrid(root);
    }));
    bindListButtons(root, () => renderGrid(root));
  }

  // ── Detail ────────────────────────────────────────────
  function calcState(kit) {
    const s = store.get("kitCalc:" + kit.id, null);
    return s && s.total > 0 && s.kits >= 1 ? s : { total: kit.base.gPerKit * kit.defaultKits, kits: kit.defaultKits };
  }

  function renderDetail(root, kit) {
    root.innerHTML = `
      <div class="kit-topbar"><a class="kit-back" href="#kits">← Alle Kits</a>${listBar()}</div>
      <div class="kit-head">
        <div class="card-num">#${String(kit.num).padStart(3, "0")}</div>
        <h2 class="kit-title">${esc(kit.title)}</h2>
        <p class="kit-desc">${esc(kit.desc)}</p>
        <div class="kit-badges">
          <span class="kit-badge">${PROTEIN_LABEL[kit.protein]}</span>
          <span class="kit-badge">${METHOD_LABEL[kit.method]}</span>
          <span class="kit-badge">📦 ${kit.packTime} Min packen</span>
          <span class="kit-badge">🔥 ${kit.cookTime} Min kochen</span>
          <span class="kit-badge">🧊 ${THAW_LABEL[kit.thaw]}</span>
          <span class="kit-badge">❄️ ${kit.freezerMonths} Monate haltbar</span>
          <span class="kit-badge">💶 ca. ${fmtEuro(kit.costPerKit)} pro Kit</span>
          <span class="kit-badge">${kit.carbMode === "bag" ? "🍜 Carbs im Beutel" : "🍚 Carbs frisch dazu"}</span>
        </div>
      </div>

      <section class="kit-calc">
        <div class="kit-calc-title">Kit-Rechner</div>
        <div class="kit-calc-inputs">
          <label>${esc(kit.base.name)} gesamt (roh)
            <span class="kit-input-wrap"><input type="number" id="kitTotal" min="1" step="50" inputmode="numeric"><span>g</span></span>
          </label>
          <label>Anzahl Kits
            <span class="kit-stepper"><button type="button" data-step="-1" aria-label="Ein Kit weniger">−</button><input type="number" id="kitCount" min="1" max="30" inputmode="numeric"><button type="button" data-step="1" aria-label="Ein Kit mehr">+</button></span>
          </label>
        </div>
        <div id="kitCalcOut"></div>
      </section>

      <div class="kit-tabs">
        <button type="button" class="kit-tab" data-tab="pack">📦 Packen</button>
        <button type="button" class="kit-tab" data-tab="cook">🔥 Kochen</button>
      </div>
      <div id="kitTabBody"></div>
      ${kit.hacks.length ? `<section class="kit-hacks"><div class="kit-section-title">Hacks</div><ul>${kit.hacks.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></section>` : ""}`;

    const total = root.querySelector("#kitTotal");
    const count = root.querySelector("#kitCount");
    const s = calcState(kit);
    total.value = s.total;
    count.value = s.kits;

    const update = () => {
      const t = Math.max(1, +total.value || 0);
      const n = Math.min(30, Math.max(1, Math.round(+count.value || 1)));
      store.set("kitCalc:" + kit.id, { total: t, kits: n });
      const r = kitCalc(kit, NUTRITION_DB, t, n);
      const sug = r.suggestedKits && r.suggestedKits !== n
        ? `<button type="button" class="kit-suggest" data-kits="${r.suggestedKits}">Für ~${PROTEIN_TARGET} g Protein pro Kit reichen deine ${fmtG(t)} für <b>${r.suggestedKits} Kits</b>, übernehmen</button>`
        : "";
      root.querySelector("#kitCalcOut").innerHTML = `
        <div class="kit-calc-result">${fmtG(r.baseGPerKit)} ${esc(kit.base.name)} pro Kit</div>
        ${macroRow(r.perKit)}
        <div class="kit-per">pro Kit · ca., selbst gerechnet</div>
        ${sug}
        ${listButton(kit, "wide")}`;
      bindListButtons(root.querySelector("#kitCalcOut"), () => { root.querySelector(".kit-listbar").outerHTML = listBar(); update(); });
      const b = root.querySelector(".kit-suggest");
      b && b.addEventListener("click", () => { count.value = b.dataset.kits; update(); });
      renderTab(root, kit, r);
    };
    total.addEventListener("input", update);
    count.addEventListener("input", update);
    root.querySelectorAll(".kit-stepper button").forEach((b) => b.addEventListener("click", () => {
      count.value = Math.min(30, Math.max(1, (+count.value || 1) + +b.dataset.step));
      update();
    }));
    root.querySelectorAll(".kit-tab").forEach((b) => b.addEventListener("click", () => { detailTab = b.dataset.tab; update(); }));
    update();
  }

  // Ingredient table: amount per kit and for the whole batch.
  function itemRows(items, kits, baseGPerKit) {
    return items.map((it) => {
      const g = it.isBase ? baseGPerKit : it.g;
      const per = it.isBase ? fmtG(g) : it.amt || fmtG(g);
      return `<tr><td>${esc(it.name)}</td><td>${esc(per)}</td><td>${g ? fmtG(g * kits) : ""}</td></tr>`;
    }).join("");
  }

  function renderTab(root, kit, r) {
    root.querySelectorAll(".kit-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === detailTab));
    const body = root.querySelector("#kitTabBody");
    const head = `<tr><th>Zutat</th><th>pro Kit</th><th>für ${r.kits} Kits</th></tr>`;
    const steps = (list) => `<ol class="kit-steps">${list.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`;
    if (detailTab === "pack") {
      const base = Object.assign({}, kit.base, { isBase: true });
      body.innerHTML = `
        <div class="kit-section-title">Einkauf und Beutel</div>
        <table class="kit-table">${head}${itemRows([base].concat(kit.bag), r.kits, r.baseGPerKit)}</table>
        <div class="kit-section-title">Soße (kommt mit in den Beutel)</div>
        <table class="kit-table">${head}${itemRows(kit.sauce, r.kits, r.baseGPerKit)}</table>
        <div class="kit-section-title">So packst du ${r.kits} Kits</div>
        ${steps(kit.packSteps)}`;
    } else {
      body.innerHTML = `
        <div class="kit-section-title">Am Kochtag dazu</div>
        <table class="kit-table"><tr><th>Zutat</th><th>pro Kit</th><th></th></tr>${kit.cookDay.map((it) => `<tr><td>${esc(it.name)}</td><td>${esc(it.amt || fmtG(it.g))}</td><td></td></tr>`).join("")}</table>
        <div class="kit-section-title">So kochst du ein Kit</div>
        ${steps(kit.cookSteps)}`;
    }
  }

  // ── Shopping list ─────────────────────────────────────
  // Sums every kit on the list (with the amounts from its calculator) by
  // nutrition key, grouped by store section. Cooking-day items without
  // grams are listed as text ("× N Kits").
  function buildList() {
    const rows = {}, extras = {}, kits = [];
    for (const id of shopList) {
      const kit = kitById(id);
      const s = calcState(kit);
      const r = kitCalc(kit, NUTRITION_DB, s.total, s.kits);
      kits.push({ kit, r });
      kitItems(kit, r.baseGPerKit).forEach((it) => {
        const key = it.nutKey;
        const row = rows[key] || (rows[key] = { key, name: it.name, g: 0, cat: (NUTRITION_DB[key] || {}).category || "staples" });
        row.g += it.g * r.kits;
      });
      // Same item in several kits (e.g. "Sesam") → one line with the kit count.
      kit.cookDay.filter((it) => !it.nutKey && !it.noShop).forEach((it) => {
        const x = extras[it.name] || (extras[it.name] = { key: "x:" + it.name, name: it.name, per: it.amt, n: 0 });
        x.n += r.kits;
      });
    }
    const extraList = Object.values(extras).map((x) => Object.assign(x, { amt: `${x.per} · für ${x.n} Kits` }));
    return { kits, rows: Object.values(rows), extras: extraList };
  }

  function listText(data) {
    const lines = ["Einkaufsliste (" + data.kits.map((k) => `${k.r.kits}× ${k.kit.title}`).join(", ") + ")"];
    for (const cat of CAT_ORDER) {
      const rows = data.rows.filter((r) => r.cat === cat);
      if (rows.length) lines.push("", CAT_LABEL[cat] + ":", ...rows.map((r) => `- ${r.name}: ${fmtG(r.g)}`));
    }
    if (data.extras.length) lines.push("", "Für die Kochtage:", ...data.extras.map((e) => `- ${e.name}: ${e.amt}`));
    return lines.join("\n");
  }

  function renderList(root) {
    const data = buildList();
    const item = (key, name, amt) => `<label class="kit-check${checked[key] ? " done" : ""}"><input type="checkbox" data-key="${esc(key)}"${checked[key] ? " checked" : ""}><span class="kit-check-name">${esc(name)}</span><span class="kit-check-amt">${esc(amt)}</span></label>`;
    root.innerHTML = `
      <a class="kit-back" href="#kits">← Alle Kits</a>
      <div class="kit-head"><h2 class="kit-title">Einkaufsliste</h2></div>
      ${!data.kits.length ? `<p class="kit-empty">Noch keine Kits auf der Liste. Tipp bei einem Kit auf „+ Einkaufsliste“. Die Mengen kommen aus dem Kit-Rechner des Kits.</p>` : `
      <section class="kit-calc">
        <div class="kit-calc-title">Deine Kits</div>
        ${data.kits.map(({ kit, r }) => `<div class="kit-list-kit">
          <a href="#kits/${kit.id}">${esc(kit.title)}</a>
          <span>${r.kits} Kits · ${fmtG(r.baseGPerKit * r.kits)} ${esc(kit.base.name)}</span>
          <button type="button" class="kit-list-remove" data-list="${kit.id}" aria-label="${esc(kit.title)} entfernen">✕</button>
        </div>`).join("")}
        <p class="kit-per" style="text-align:left;margin:8px 0 0">Mengen ändern: Kit öffnen und im Kit-Rechner anpassen.</p>
      </section>
      ${CAT_ORDER.map((cat) => {
        const rows = data.rows.filter((r) => r.cat === cat);
        return rows.length ? `<div class="kit-section-title">${CAT_LABEL[cat]}</div><div class="kit-checks">${rows.map((r) => item(r.key, r.name, fmtG(r.g))).join("")}</div>` : "";
      }).join("")}
      ${data.extras.length ? `<div class="kit-section-title">Für die Kochtage</div><div class="kit-checks">${data.extras.map((e) => item(e.key, e.name, e.amt)).join("")}</div>` : ""}
      <div class="kit-list-actions">
        <button type="button" class="kit-tab active" id="kitListCopy">📋 Liste kopieren</button>
        <button type="button" class="kit-tab" id="kitListReset">Haken zurücksetzen</button>
      </div>`}`;
    root.querySelectorAll(".kit-check input").forEach((c) => c.addEventListener("change", () => {
      c.checked ? (checked[c.dataset.key] = 1) : delete checked[c.dataset.key];
      store.set("kitListChecked", checked);
      c.closest(".kit-check").classList.toggle("done", c.checked);
    }));
    root.querySelectorAll(".kit-list-remove").forEach((b) => b.addEventListener("click", () => { toggleList(b.dataset.list); renderList(root); }));
    const copy = root.querySelector("#kitListCopy");
    copy && copy.addEventListener("click", () => {
      const done = () => { copy.textContent = "✓ Kopiert"; setTimeout(() => (copy.textContent = "📋 Liste kopieren"), 1500); };
      navigator.clipboard ? navigator.clipboard.writeText(listText(data)).then(done, () => {}) : null;
    });
    const reset = root.querySelector("#kitListReset");
    reset && reset.addEventListener("click", () => { checked = {}; store.set("kitListChecked", checked); renderList(root); });
  }

  // ── Entry point (called by switchTab and on hash changes) ──
  function renderKits() {
    const root = document.getElementById("kitsRoot");
    if (!root || typeof KITS === "undefined") return;
    const id = idFromHash();
    if (id) {
      if (root.dataset.kit !== id) { detailTab = "pack"; window.scrollTo(0, 0); }
      root.dataset.kit = id;
      id === LIST_ROUTE ? renderList(root) : renderDetail(root, kitById(id));
    } else {
      root.dataset.kit = "";
      renderGrid(root);
    }
  }

  window.renderKits = renderKits;
  window.addEventListener("hashchange", () => { if (/^#?(kits|$)/.test(window.location.hash.replace(/^#/, "") || "")) renderKits(); });
  renderKits();
})();
