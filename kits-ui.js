// ============================================================
//  kits-ui.js — kits: start page, kit page (Packen / Kochen), shopping
//  list and freezer. Data: kits.js · math: kit-engine.js · drawings:
//  kit-art.js · toast and menu numbers: site.js.
//  Routes: #kits (start) · #kits/<id> · #kits/<id>/kochen ·
//  #kits/einkaufsliste · #kits/gefrierfach
//  localStorage (do not rename, visitors have data in it):
//  "kitCalc:<id>" { total, kits, base } · "kitList" [ids] · "kitListChecked" ·
//  "kitFreezer" { <id>: [{ d: "YYYY-MM-DD", n }] }, oldest first · "kitCooked"
// ============================================================
(function () {
  "use strict";

  const PROTEIN = { chicken: "Hähnchen", beef: "Rind", pork: "Schwein", turkey: "Pute", fish: "Fisch", tofu: "Tofu", eggs: "Eier", mixed: "Gemischt" };
  const METHOD = { pot: "ein Topf", pan: "eine Pfanne", tray: "ein Blech", airfryer: "Airfryer" };
  const CAT_LABEL = { proteins: "Protein", fresh: "Obst und Gemüse", carbs: "Nudeln, Reis und Co.", dairy: "Kühlregal", sauces: "Soßen und Pasten", spices: "Gewürze", staples: "Vorrat" };
  const CAT_ORDER = ["proteins", "fresh", "carbs", "dairy", "sauces", "spices", "staples"];
  const LIST_ROUTE = "einkaufsliste", FREEZER_ROUTE = "gefrierfach";
  const FILTER_FROM = 6; // with fewer kits a filter is only noise

  const root = document.getElementById("kitsRoot");
  const $ = (sel) => root.querySelector(sel);
  const on = (sel, type, fn) => root.querySelectorAll(sel).forEach((el) => el.addEventListener(type, () => fn(el)));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  // 1750 → "1,75 kg", 480 → "480 g", 2.5 → "2,5 g"
  const num = (n, d) => n.toLocaleString("de-DE", { maximumFractionDigits: d });
  const fmtG = (g) => (g >= 1000 ? num(g / 1000, 2) + " kg" : num(g, g < 10 ? 1 : 0) + " g");
  const fmtEuro = (v) => v.toFixed(2).replace(".", ",") + " €";
  const kitsN = (n) => `${n} ${n === 1 ? "Kit" : "Kits"}`;
  const thawText = (k) => (k.thaw === "frozen" ? "ohne Auftauen" : "vorher auftauen");
  const kitById = (id) => KITS.find((k) => k.id === id);
  const store = {
    // Saved data of another type than the default counts as damaged: use the default.
    get(k, d) {
      try {
        const v = JSON.parse(localStorage.getItem(k));
        return v == null || (d != null && (typeof v !== typeof d || Array.isArray(v) !== Array.isArray(d))) ? d : v;
      } catch (e) { return d; }
    },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };

  // ── State ─────────────────────────────────────────────
  const okBatches = (f) => Object.fromEntries(Object.entries(f).filter(([, l]) => Array.isArray(l) && l.every((b) => b && b.n > 0 && b.d)));
  let shopList = store.get("kitList", []).filter(kitById);
  let checked = store.get("kitListChecked", {});
  let freezer = okBatches(store.get("kitFreezer", {}));
  let cooked = store.get("kitCooked", 0);
  let filter = "all";
  // Another tab may have changed the saved data: read it again before every
  // change. Without storage (private mode) the values in memory stay.
  function reload() {
    shopList = store.get("kitList", shopList).filter(kitById);
    checked = store.get("kitListChecked", checked);
    freezer = okBatches(store.get("kitFreezer", freezer));
    cooked = store.get("kitCooked", cooked);
  }
  const doneSteps = {}; // ticked steps, until the page is reloaded

  const onList = (id) => shopList.includes(id);
  const stock = (id) => (freezer[id] || []).reduce((a, b) => a + b.n, 0);
  const inFreezer = () => KITS.filter((k) => stock(k.id));
  const counts = () => site.counts(shopList.length, inFreezer().reduce((a, k) => a + stock(k.id), 0));

  // Returns the ticks that went with the kit, so undo can bring them back.
  function toggleList(id) {
    const want = !onList(id); // what the button on screen promised
    reload();
    if (onList(id) !== want) shopList = want ? shopList.concat(id) : shopList.filter((x) => x !== id);
    store.set("kitList", shopList);
    // Forget ticks of ingredients that left the list, the next shopping trip starts fresh.
    const keys = new Set(buildList().groups.flatMap((g) => g.rows.map((r) => r.key)));
    const gone = {};
    Object.keys(checked).forEach((k) => { if (!keys.has(k)) { gone[k] = checked[k]; delete checked[k]; } });
    store.set("kitListChecked", checked);
    counts();
    return gone;
  }
  // Runs a change to one kit's batches, saves it, redraws and offers to undo it.
  // Undo touches only this kit: another tab may have packed something else.
  function changeFreezer(id, text, change) {
    reload();
    const before = JSON.stringify(freezer[id] || []), cookedBefore = cooked;
    const save = () => { store.set("kitFreezer", freezer); store.set("kitCooked", cooked); counts(); render(true); };
    change();
    save();
    const added = cooked - cookedBefore;
    site.toast(text, () => {
      reload();
      freezer[id] = JSON.parse(before);
      if (!freezer[id].length) delete freezer[id];
      cooked = Math.max(0, cooked - added);
      save();
    });
  }
  function today() {
    const t = new Date(), p = (n) => String(n).padStart(2, "0");
    return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
  }
  const packKits = (id, n) => changeFreezer(id, `${kitsN(n)} im Gefrierfach`, () => {
    const list = freezer[id] || (freezer[id] = []), last = list[list.length - 1];
    last && last.d === today() ? (last.n += n) : list.push({ d: today(), n });
  });
  // Cooking takes from the oldest packing day first (first in, first out).
  const cookKit = (id) => changeFreezer(id, "Guten Appetit! 1 Kit weniger im Gefrierfach", () => {
    const list = freezer[id];
    if (!list || !list.length) return;
    if (--list[0].n <= 0) list.shift();
    if (!list.length) delete freezer[id];
    cooked++;
  });
  function bestBefore(kit, d) {
    const t = new Date(d + "T23:59:59"), day = t.getDate(); // good until the end of that day
    t.setMonth(t.getMonth() + kit.freezerMonths);
    if (t.getDate() !== day) t.setDate(0); // 30 Nov + 3 months = end of Feb, not 2 March
    return t;
  }
  const fmtDate = (t) => t.toLocaleDateString("de-DE", { day: "numeric", month: "long" });

  // `base` is the recipe's amount when this was saved. If the recipe changed
  // since, keep the number of kits and take the new amount per kit.
  function calcState(kit) {
    const s = store.get("kitCalc:" + kit.id, null), g = kit.base.gPerKit;
    if (!(s && s.total > 0 && s.kits >= 1)) return { total: g * kit.defaultKits, kits: kit.defaultKits };
    return s.base === g ? s : { total: g * s.kits, kits: s.kits };
  }
  const saveCalc = (kit, total, kits) => store.set("kitCalc:" + kit.id, { total, kits, base: kit.base.gPerKit });
  const calc = (kit) => { const s = calcState(kit); return kitCalc(kit, NUTRIENTS, s.total, s.kits); };
  const clampKits = (n) => Math.min(30, Math.max(1, Math.round(n) || 1));

  // ── Shared pieces ─────────────────────────────────────
  const macros = (m) => `<dl class="macros">
    <div><dd>${Math.round(m.kcal)}</dd><dt>kcal</dt></div>
    <div class="p"><dd>${Math.round(m.p)} g</dd><dt>Protein</dt></div>
    <div><dd>${Math.round(m.c)} g</dd><dt>Carbs</dt></div>
    <div><dd>${Math.round(m.f)} g</dd><dt>Fett</dt></div></dl>`;
  const listLabel = (id) => (onList(id) ? "✓ Auf der Einkaufsliste" : "Auf die Einkaufsliste");
  const listBtn = (kit) => `<button type="button" class="btn ghost" data-list="${kit.id}" aria-pressed="${onList(kit.id)}">${listLabel(kit.id)}</button>`;
  // One listener for every list button, on any page.
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-list]");
    if (!b) return;
    toggleList(b.dataset.list);
    b.setAttribute("aria-pressed", onList(b.dataset.list));
    b.textContent = listLabel(b.dataset.list);
  });
  const stepper = (id, n, name) => `<span class="stepper" data-kit="${id}"><button type="button" data-step="-1" aria-label="${esc(name)}: ein Kit weniger">−</button><output>${n}</output><button type="button" data-step="1" aria-label="${esc(name)}: ein Kit mehr">+</button></span>`;

  // ── Start page ────────────────────────────────────────
  function renderStart() {
    const ready = inFreezer();
    const chips = KITS.length < FILTER_FROM ? [] : [["all", "Alle"], ["frozen", "Ohne Auftauen"]].concat([...new Set(KITS.map((k) => k.protein))].map((p) => [p, PROTEIN[p]]));
    const list = KITS.filter((k) => !chips.length || filter === "all" || k.thaw === filter || k.protein === filter);
    root.innerHTML = `
      <section class="hero"><div class="wrap">
        <div><h1>Meal Prep, aber frisch</h1>
        <p>Einmal packen, roh einfrieren und abends in 15 Minuten frisch kochen. Ein Beutel ist eine Portion.</p>
        <a class="btn" href="#kits" id="toKits">Kits ansehen</a></div>
        ${freezerScene(KITS)}
      </div></section>
      ${ready.length ? `<section class="tonight"><div class="wrap"><h2>Heute Abend aus deinem Gefrierfach</h2>
        <div class="rows">${ready.map((k) => `<a href="#kits/${k.id}/kochen"><b>${esc(k.title)}</b><span>${k.cookTime} Min, ${thawText(k)}, noch ${stock(k.id)}</span><em>Kochen</em></a>`).join("")}</div></div></section>` : ""}
      <section class="wrap" id="allKits">
        <h2>Such dir ein Kit aus</h2>
        ${chips.length ? `<div class="chips">${chips.map(([v, l]) => `<button type="button" data-filter="${v}" aria-pressed="${filter === v}">${l}</button>`).join("")}</div>` : ""}
        <div class="cards">${list.map((k) => {
          const m = kitMacros(k, NUTRIENTS);
          return `<article class="card"><a href="#kits/${k.id}">
            <div class="pic ${kitTone(k)}">${kitBag(k)}</div>
            <h3>${esc(k.title)}</h3>
            <p class="facts"><b>${k.cookTime} Min kochen</b> · ${thawText(k)} · ca. ${fmtEuro(k.costPerKit)}</p>
            <p class="facts"><b>${Math.round(m.p)} g Protein</b> · ${Math.round(m.kcal)} kcal</p></a>
            ${listBtn(k)}</article>`;
        }).join("") || "<p>Kein Kit passt zu diesem Filter.</p>"}</div>
      </section>
      <section class="how"><div class="wrap"><h2>So funktioniert ein Kit</h2><ol>
        <li><h3>Packen</h3><p>Alles roh in Beutel, gleich mehrere auf einmal. Die Einkaufsliste rechnet die Mengen aus.</p></li>
        <li><h3>Einfrieren</h3><p>Flach ins Gefrierfach, dort hält es bis zu 3 Monate. Die Seite merkt sich, was noch da ist.</p></li>
        <li><h3>Kochen</h3><p>Nach der Arbeit Beutel auf, ab in Topf oder Pfanne. Höchstens 15 Minuten Arbeit.</p></li>
      </ol></div></section>
      <section class="wrap me"><img src="avatar.jpg?v=20260904" alt="Nick" width="112" height="112">
        <div><h2>Ich bin Nick</h2><p>Kein Koch und kein Coach. Ich esse gern gut, hasse aber Schneiden und Waschen nach der Arbeit. Deshalb packe ich vor und koche abends frisch. Auf Instagram und TikTok siehst du, was klappt und was nicht.</p>
        <p class="links"><a href="https://www.instagram.com/fitniikiter/" target="_blank" rel="noopener">Instagram</a><a href="https://www.tiktok.com/@fitniikiter" target="_blank" rel="noopener">TikTok</a></p></div></section>`;
    $("#toKits").addEventListener("click", (e) => { e.preventDefault(); $("#allKits").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
    on("[data-filter]", "click", (b) => { filter = b.dataset.filter; render(true); });
  }

  // ── Kit page ──────────────────────────────────────────
  function renderDetail(kit, cooking) {
    const s = calcState(kit);
    root.innerHTML = `
      <section class="kit-top ${kitTone(kit)}"><div class="wrap">
        <div class="kit-text"><a class="back" href="#kits">← Alle Kits</a>
          <h1>${esc(kit.title)}</h1><p>${esc(kit.desc)}</p>
          <p class="facts"><span><b>${kit.packTime} Min</b> packen</span><span><b>${kit.cookTime} Min</b> kochen</span><span><b>${kit.freezerMonths} Monate</b> haltbar</span><span><b>${fmtEuro(kit.costPerKit)}</b> ca. pro Kit</span></p></div>
        ${kitBag(kit)}
      </div></section>
      <div class="wrap">
        <div id="kitMacros"></div>
        <nav class="tabs" aria-label="Packen oder kochen"><a href="#kits/${kit.id}"${cooking ? "" : ' aria-current="true"'}>Packen</a><a href="#kits/${kit.id}/kochen"${cooking ? ' aria-current="true"' : ""}>Kochen</a></nav>
        ${cooking ? "" : `<section class="batch"><h2>Wie viele Kits packst du?</h2>
          <div class="batch-in"><label for="kitCount">Anzahl Kits</label><span class="stepper"><button type="button" data-step="-1" aria-label="Ein Kit weniger">−</button><input type="number" id="kitCount" min="1" max="30" inputmode="numeric" value="${s.kits}"><button type="button" data-step="1" aria-label="Ein Kit mehr">+</button></span>
          <label for="kitTotal">${esc(kit.base.name)}, roh</label><span class="unit" data-u="g"><input type="number" id="kitTotal" min="1" step="50" inputmode="numeric" value="${Math.round(s.total)}"></span></div>
          <div id="kitHint"></div>${listBtn(kit)}</section>`}
        <div class="cols" id="kitBody"></div>
        ${kit.hacks.length ? `<section class="hacks"><h2>Gut zu wissen</h2><ul>${kit.hacks.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></section>` : ""}
      </div>`;
    if (cooking) { drawMacros(calc(kit).perKit); return drawCook(kit); }

    const total = $("#kitTotal"), count = $("#kitCount");
    // The field shows full grams, `exact` keeps the fraction: − and + end where they began.
    let exact = s.total;
    const kitsNow = () => (+count.value > 0 ? clampKits(+count.value) : calcState(kit).kits);
    const update = () => {
      // An empty field is someone typing: calculate with the usual amount, save nothing.
      const filled = +total.value > 0 && +count.value > 0;
      const n = kitsNow(), t = +total.value > 0 ? exact : kit.base.gPerKit * n;
      if (filled) saveCalc(kit, t, n);
      const r = kitCalc(kit, NUTRIENTS, t, n);
      drawMacros(r.perKit);
      $("#kitHint").innerHTML = `<p>Das sind <b>${fmtG(r.baseGPerKit)}</b> pro Kit.${r.suggestedKits && clampKits(r.suggestedKits) !== n ? ` Für ca. ${PROTEIN_TARGET} g Protein pro Kit reicht es für <button type="button" class="link" id="kitUse">${kitsN(clampKits(r.suggestedKits))}</button>.` : ""}</p>`;
      const use = $("#kitUse");
      use && use.addEventListener("click", () => { count.value = clampKits(r.suggestedKits); update(); });
      drawPack(kit, r);
    };
    // More or fewer kits keep the grams per kit, so the shopping amount follows.
    on(".batch [data-step]", "click", (b) => {
      const old = kitsNow(), n = clampKits(old + +b.dataset.step);
      exact = ((+total.value > 0 ? exact : kit.base.gPerKit * old) / old) * n;
      total.value = Math.round(exact);
      count.value = n;
      update();
    });
    total.addEventListener("input", () => { exact = +total.value; update(); });
    count.addEventListener("input", update);
    // Leaving a field: show the number the page already calculates with. No
    // redraw here, it would swallow the click that made the field lose focus.
    const tidy = () => {
      const n = kitsNow();
      count.value = n;
      if (!(+total.value > 0)) total.value = exact = kit.base.gPerKit * n;
      saveCalc(kit, exact, n);
    };
    total.addEventListener("change", tidy);
    count.addEventListener("change", tidy);
    update();
  }

  function drawMacros(m) {
    const p = site.plan();
    $("#kitMacros").innerHTML = macros(m) + `<p class="note">Pro Kit, ca. und selbst gerechnet.${p ? ` Das sind ${Math.round((m.kcal / p.kcal) * 100)} % deiner Kalorien und ${Math.round((m.p / p.p) * 100)} % deines Proteins am Tag.` : ""}</p>`;
  }

  // Steps can be ticked off, so you find your place again with wet hands.
  function steps(list, key) {
    const done = doneSteps[key] || (doneSteps[key] = {});
    return `<ol class="steps" data-key="${key}">${list.map((s, i) => `<li><label><input type="checkbox" data-i="${i}"${done[i] ? " checked" : ""}><span>${esc(s)}</span></label></li>`).join("")}</ol>`;
  }
  const bindSteps = () => on(".steps input", "change", (c) => { doneSteps[c.closest("ol").dataset.key][c.dataset.i] = c.checked; });

  function drawPack(kit, r) {
    const base = Object.assign({}, kit.base, { isBase: true });
    const table = (items) => `<table><thead><tr><th>Zutat</th><th>pro Kit</th><th>für ${kitsN(r.kits)}</th></tr></thead><tbody>${items.map((it) => {
      const g = it.isBase ? r.baseGPerKit : it.g;
      return `<tr><td>${esc(it.name)}</td><td>${esc(it.isBase ? fmtG(g) : it.amt || fmtG(g))}</td><td>${g ? fmtG(g * r.kits) : ""}</td></tr>`;
    }).join("")}</tbody></table>`;
    $("#kitBody").innerHTML = `
      <section><h2>In den Beutel</h2>${table([base].concat(kit.bag))}
        ${kit.sauce.length ? `<h2>Soße, auch einfrieren</h2>${table(kit.sauce)}` : ""}</section>
      <section><h2>So packst du</h2>${steps(kit.packSteps, kit.id + ":pack")}
        <button type="button" class="btn wide" id="kitPack">${kitsN(r.kits)} ins Gefrierfach legen</button>
        <p class="note">${stock(kit.id) ? `Gerade im Gefrierfach: ${kitsN(stock(kit.id))}.` : "Merkt sich Datum und Haltbarkeit, nur auf diesem Gerät."}</p></section>`;
    bindSteps();
    $("#kitPack").addEventListener("click", () => packKits(kit.id, r.kits));
  }

  function drawCook(kit) {
    const n = stock(kit.id);
    $("#kitBody").innerHTML = `
      <section><h2>Das brauchst du dazu</h2>
        <table><thead><tr><th>Zutat</th><th>für 1 Kit</th></tr></thead><tbody>${kit.cookDay.map((it) => `<tr><td>${esc(it.name)}</td><td>${esc(it.amt || fmtG(it.g))}</td></tr>`).join("")}</tbody></table></section>
      <section><h2>So kochst du</h2>
        <p class="thaw">${kit.thaw === "frozen" ? "Direkt aus dem Gefrierfach, kein Auftauen nötig." : "Der Beutel muss vorher im Kühlschrank auftauen."}</p>
        ${"wakeLock" in navigator ? '<button type="button" class="btn ghost" id="kitAwake" aria-pressed="false">Bildschirm anlassen</button>' : ""}
        ${steps(kit.cookSteps, kit.id + ":cook")}
        ${n ? `<button type="button" class="btn wide" id="kitCook">Gekocht, 1 Kit abziehen</button><p class="note">Noch ${kitsN(n)} im Gefrierfach.</p>` : ""}</section>`;
    bindSteps();
    const c = $("#kitCook"), a = $("#kitAwake");
    c && c.addEventListener("click", () => { delete doneSteps[kit.id + ":cook"]; cookKit(kit.id); });
    a && (showAwake(a), a.addEventListener("click", () => setAwake(!awake, a)));
  }

  // Screen stays on while cooking. The browser drops the lock on tab change.
  let awake = null;
  const showAwake = (b) => { b.setAttribute("aria-pressed", !!awake); b.textContent = awake ? "✓ Bildschirm bleibt an" : "Bildschirm anlassen"; };
  async function setAwake(want, btn) {
    try {
      if (want) {
        const lock = (awake = await navigator.wakeLock.request("screen"));
        lock.addEventListener("release", () => { if (awake === lock) awake = null; const b = $("#kitAwake"); b && showAwake(b); });
      } else if (awake) { const lock = awake; awake = null; await lock.release(); }
    } catch (e) { site.toast("Das erlaubt dein Gerät gerade nicht."); }
    btn && showAwake(btn);
  }

  // ── Shopping list ─────────────────────────────────────
  // Sums all kits on the list by nutrition key, grouped by store section.
  // These keys stand for several products in the store, so they also split by name.
  const SPLIT_KEYS = ["oil", "lemon-juice"];
  // Cooking-day items without grams are listed as text.
  function buildList() {
    const rows = {}, extras = {};
    const kits = shopList.map((id) => ({ kit: kitById(id), r: calc(kitById(id)) }));
    kits.forEach(({ kit, r }) => {
      kitItems(kit, r.baseGPerKit).forEach((it) => {
        const split = SPLIT_KEYS.includes(it.nutKey), name = split ? it.name.replace(/ zum Anbraten$/, "") : it.name;
        const key = split ? it.nutKey + ":" + name : it.nutKey;
        const row = rows[key] || (rows[key] = { key, name, g: 0, cat: (NUTRIENTS[it.nutKey] || {}).cat || "staples" });
        row.g += it.g * r.kits;
      });
      kit.cookDay.filter((it) => !it.nutKey && !it.noShop).forEach((it) => {
        const x = extras[it.name] || (extras[it.name] = { key: "x:" + it.name, name: it.name, per: it.amt, n: 0 });
        x.n += r.kits;
      });
    });
    const groups = CAT_ORDER.map((cat) => ({ title: CAT_LABEL[cat], rows: Object.values(rows).filter((r) => r.cat === cat).map((r) => ({ key: r.key, name: r.name, amt: fmtG(r.g), n: Math.round(r.g) })) }));
    groups.push({ title: "Für die Kochtage", rows: Object.values(extras).map((x) => ({ key: x.key, name: x.name, amt: `${x.per} · für ${kitsN(x.n)}`, n: x.n })) });
    return { kits, groups: groups.filter((g) => g.rows.length) };
  }
  const listText = (data) => [`Einkaufsliste (${data.kits.map((k) => `${k.r.kits}× ${k.kit.title}`).join(", ")})`]
    .concat(...data.groups.map((g) => ["", g.title + ":", ...g.rows.map((r) => `- ${r.name}: ${r.amt}`)])).join("\n");

  // A tick remembers the amount. Need more than that, and the item is open again.
  const ticked = (r) => checked[r.key] >= r.n;

  function renderList() {
    const data = buildList();
    const all = data.groups.flatMap((g) => g.rows);
    const left = () => { const n = all.filter((r) => !ticked(r)).length; return n ? `Noch ${n} von ${all.length} Zutaten` : "Alles im Wagen"; };
    const rest = KITS.filter((k) => !onList(k.id));
    root.innerHTML = `<div class="wrap page">
      <h1>Einkaufsliste</h1>
      <p class="lead">${data.kits.length ? `<span id="listLeft">${left()}</span>` : "Wähl ein Kit, die Mengen rechnet die Seite für dich zusammen."}</p>
      <div class="cols"><section>
        ${data.kits.length ? `<h2>Deine Kits</h2><div class="rows">${data.kits.map(({ kit, r }) => `<div><a href="#kits/${kit.id}">${esc(kit.title)}</a>${stepper(kit.id, r.kits, kit.title)}<button type="button" class="x" data-off="${kit.id}" aria-label="${esc(kit.title)} von der Liste nehmen">×</button></div>`).join("")}</div>` : ""}
        ${rest.length ? `<h2>${data.kits.length ? "Noch ein Kit dazu?" : "Was willst du packen?"}</h2><div class="add">${rest.map((k) => `<button type="button" data-add="${k.id}"><span class="pic ${kitTone(k)}">${kitBag(k)}</span><b>${esc(k.title)}</b><span>${kitsN(calcState(k).kits)} dazu</span></button>`).join("")}</div>` : ""}
      </section>
      ${data.kits.length ? `<section>${data.groups.map((g) => `<h2>${g.title}</h2><div class="checks">${g.rows.map((r) => `<label><input type="checkbox" data-key="${esc(r.key)}"${ticked(r) ? " checked" : ""}><span>${esc(r.name)}</span><b>${esc(r.amt)}</b></label>`).join("")}</div>`).join("")}
        <div class="actions"><button type="button" class="btn" id="listCopy">Liste kopieren</button><button type="button" class="btn ghost" id="listReset">Haken entfernen</button></div></section>` : ""}
      </div></div>`;
    on("[data-add]", "click", (b) => { toggleList(b.dataset.add); render(true); });
    on("[data-off]", "click", (b) => {
      const id = b.dataset.off, gone = toggleList(id);
      render(true);
      site.toast(`${kitById(id).title} entfernt`, () => {
        onList(id) || toggleList(id);
        checked = Object.assign({}, gone, checked);
        store.set("kitListChecked", checked);
        render(true);
      });
    });
    on("[data-step]", "click", (b) => {
      const kit = kitById(b.parentNode.dataset.kit), s = calcState(kit), n = clampKits(s.kits + +b.dataset.step);
      saveCalc(kit, (s.total / s.kits) * n, n);
      render(true);
    });
    on(".checks input", "change", (c) => {
      reload();
      c.checked ? (checked[c.dataset.key] = all.find((r) => r.key === c.dataset.key).n) : delete checked[c.dataset.key];
      store.set("kitListChecked", checked);
      $("#listLeft").textContent = left();
    });
    if (!data.kits.length) return;
    $("#listCopy").addEventListener("click", () => {
      const fail = () => site.toast("Kopieren hat nicht geklappt.");
      navigator.clipboard ? navigator.clipboard.writeText(listText(data)).then(() => site.toast("Liste kopiert"), fail) : fail();
    });
    $("#listReset").addEventListener("click", () => { checked = {}; store.set("kitListChecked", checked); render(true); });
  }

  // ── Freezer ───────────────────────────────────────────
  function renderFreezer() {
    const kits = inFreezer(), total = kits.reduce((a, k) => a + stock(k.id), 0);
    root.innerHTML = `<div class="wrap page">
      <h1>Mein Gefrierfach</h1>
      <p class="lead">${total ? `${kitsN(total)} ${total === 1 ? "wartet" : "warten"} auf dich.` : "Noch leer. Sobald du Kits gepackt hast, siehst du hier, was da ist und wie lange es hält."}${cooked ? ` Schon ${cooked} ${cooked === 1 ? "Abend" : "Abende"} selbst gekocht statt Lieferdienst.` : ""}</p>
      ${total ? "" : '<a class="btn" href="#kits">Kit zum Packen aussuchen</a>'}
      <div class="shelf">${kits.map((k) => `<article>
        <div class="pic ${kitTone(k)}">${kitBag(k)}<b class="n">${stock(k.id)}×</b></div>
        <div><h2><a href="#kits/${k.id}">${esc(k.title)}</a></h2>
        <p class="facts">${k.cookTime} Min kochen · ${thawText(k)}</p>
        <ul>${freezer[k.id].map((b) => {
          const t = bestBefore(k, b.d), days = (t - new Date()) / 864e5;
          return `<li${days < 14 ? ' class="soon"' : ""}>${b.n}× vom ${fmtDate(new Date(b.d + "T12:00:00"))}, ${days < 0 ? `war haltbar bis ${fmtDate(t)}` : `hält bis ${fmtDate(t)}`}${days >= 0 && days < 14 ? ", bald essen" : ""}</li>`;
        }).join("")}</ul>
        <div class="actions"><a class="btn" href="#kits/${k.id}/kochen">Jetzt kochen</a><button type="button" class="btn ghost" data-cook="${k.id}">1 abziehen</button><button type="button" class="link" data-clear="${k.id}">Alle entfernen</button></div></div>
      </article>`).join("")}</div></div>`;
    on("[data-cook]", "click", (b) => cookKit(b.dataset.cook));
    on("[data-clear]", "click", (b) => changeFreezer(b.dataset.clear, `${kitById(b.dataset.clear).title} entfernt`, () => { delete freezer[b.dataset.clear]; }));
  }

  // ── Router ────────────────────────────────────────────
  let lastPage = null, startY = 0;
  // A redraw replaces the focused button. Finds its twin, so the keyboard stays in place.
  function focusKey(el) {
    if (!el || el === root || !root.contains(el)) return null;
    if (el.closest(".tabs")) return ".tabs [aria-current]";
    if (el.dataset.step && el.closest("[data-kit]")) return `[data-kit="${el.closest("[data-kit]").dataset.kit}"] [data-step="${el.dataset.step}"]`;
    const d = ["cook", "clear", "off", "add", "filter", "list"].find((k) => el.dataset[k]);
    return d ? `[data-${d}="${el.dataset[d]}"]` : el.id ? "#" + el.id : "h1";
  }
  function render(keepScroll) {
    const [page, id, sub] = location.hash.slice(1).split("/");
    if (page && page !== "kits") { lastPage = null; return; } // #calc belongs to site.js
    const kit = kitById(id), view = kit || id === LIST_ROUTE || id === FREEZER_ROUTE ? id : "";
    const y = scrollY, focus = focusKey(document.activeElement);
    const cooking = !!kit && sub === "kochen";
    if (awake && !cooking) setAwake(false);
    if (view === LIST_ROUTE) renderList();
    else if (view === FREEZER_ROUTE) renderFreezer();
    else if (kit) renderDetail(kit, cooking);
    else renderStart();
    document.title = (kit ? kit.title + " | " : view === LIST_ROUTE ? "Einkaufsliste | " : view === FREEZER_ROUTE ? "Gefrierfach | " : "") + "Nick, Meal Prep aber frisch";
    if (focus) {
      let el = $(focus);
      if (!el) { el = $("h1"); el.tabIndex = -1; }
      el.focus({ preventScroll: true });
    }
    // Same kit, other tab: stay where you are, but never below the start of the
    // new content (thaw note, step 1). Back to the start page: old position.
    if (keepScroll === true) scrollTo(0, y);
    else if (lastPage === view && kit) {
      const tabs = $(".tabs"), first = $(cooking ? "#kitBody" : ".batch");
      scrollTo(0, Math.min(y, first.getBoundingClientRect().top + scrollY - tabs.offsetHeight - parseInt(getComputedStyle(tabs).top)));
    } else if (lastPage === view && view) scrollTo(0, y);
    else scrollTo(0, view || lastPage === null ? 0 : lastPage === "" ? 0 : startY);
    lastPage = view;
  }
  window.addEventListener("scroll", () => { if (lastPage === "" && !/^#(calc|kits\/)/.test(location.hash)) startY = scrollY; }, { passive: true });
  window.addEventListener("hashchange", () => render());
  // Another tab changed the list or the freezer: show it here too.
  window.addEventListener("storage", (e) => {
    const calc = /^kitCalc:/.test(e.key) && lastPage === LIST_ROUTE; // amounts on the open list
    if (e.key && !calc && !["kitList", "kitListChecked", "kitFreezer", "kitCooked"].includes(e.key)) return;
    reload();
    counts();
    const a = document.activeElement;
    if (!(a.type === "number" && root.contains(a))) render(true); // never pull the field away while typing
  });
  counts();
  render();
})();
