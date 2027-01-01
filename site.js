// ============================================================
//  site.js — theme, menu state, page switch, toast, calorie calculator.
//  Loaded before kits-ui.js. Globals: site.toast(), site.counts(), site.plan()
//  localStorage: "fitniikiter_theme", "calcInputs" (same format as before).
// ============================================================
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const de = (n, d = 0) => n.toLocaleString("de-DE", { maximumFractionDigits: d });

  // ── Theme ─────────────────────────────────────────────
  $("themeBtn").addEventListener("click", () => {
    const root = document.documentElement;
    const now = root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    root.dataset.theme = now === "dark" ? "light" : "dark";
    try { localStorage.setItem("fitniikiter_theme", root.dataset.theme); } catch (e) {}
  });

  // ── Toast with optional undo ──────────────────────────
  // After a keyboard action the focus moves to "Rückgängig" and the toast
  // waits there. Escape closes it and goes back.
  let timer, byKey = false, back = null;
  addEventListener("keydown", () => (byKey = true), true);
  addEventListener("pointerdown", () => (byKey = false), true);
  function closeToast() {
    const el = $("toast"), had = el.contains(document.activeElement);
    clearTimeout(timer);
    el.hidden = true;
    if (had && back && back.isConnected) back.focus({ preventScroll: true });
  }
  $("toast").addEventListener("keydown", (e) => { if (e.key === "Escape") closeToast(); });
  $("toast").addEventListener("focusout", () => { if (!$("toast").hidden) { clearTimeout(timer); timer = setTimeout(closeToast, 2500); } });
  function toast(text, undo) {
    const el = $("toast");
    if (!el.contains(document.activeElement)) back = document.activeElement;
    el.textContent = text;
    if (undo) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "Rückgängig";
      b.addEventListener("click", () => {
        closeToast();
        undo();
        const h = document.querySelector("main h1"); // the old button is often gone
        if (byKey && h && document.activeElement === document.body) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
      });
      el.append(b);
    }
    el.hidden = false;
    clearTimeout(timer);
    if (undo && byKey) el.querySelector("button").focus({ preventScroll: true });
    else timer = setTimeout(closeToast, undo ? 7000 : 2500);
  }

  // Numbers on the menu entries.
  function counts(list, freezer) {
    [["navList", list], ["navFreezer", freezer]].forEach(([id, n]) => { $(id).textContent = n; $(id).hidden = !n; });
  }

  // ── Pages (#calc, everything else belongs to kits-ui.js) ──
  function route() {
    const h = location.hash.slice(1);
    const calc = /^calc(\/|$)/.test(h);
    $("page-calc").hidden = !calc;
    $("page-kits").hidden = calc;
    const sub = (h.match(/^kits\/(einkaufsliste|gefrierfach)/) || [])[1];
    const active = calc ? "calc" : sub || "kits";
    document.querySelectorAll("[data-nav]").forEach((a) => (a.dataset.nav === active ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    if (calc) { document.title = "Kalorienrechner | Nick, Meal Prep aber frisch"; window.scrollTo(0, 0); }
  }
  window.addEventListener("hashchange", route);

  // ── Calorie calculator ────────────────────────────────
  const form = $("calcForm");
  const FIELDS = [
    { id: "c2Age", key: "age", label: "Alter", min: 14, max: 90, unit: "Jahren" },
    { id: "c2Weight", key: "weight", label: "Gewicht", min: 30, max: 300, unit: "kg" },
    { id: "c2Height", key: "height", label: "Größe", min: 100, max: 250, unit: "cm" },
    { id: "c2BF", key: "bf", label: "Körperfett", min: 3, max: 60, unit: "%", optional: true },
  ];

  // Pure math. d = the saved inputs. Protein counts body weight only up to a
  // BMI of 30, otherwise heavy people get absurd amounts.
  function plan(d) {
    const age = parseFloat(d.age), kg = parseFloat(d.weight), cm = parseFloat(d.height), bf = parseFloat(d.bf);
    const raw = !isNaN(bf) ? 370 + 21.6 * (kg * (1 - bf / 100)) : 10 * kg + 6.25 * cm - 5 * age + (d.gender === "m" ? 5 : -161);
    const tdee = Math.round(raw * d.activity);
    const loss = d.goal === "fat_loss";
    const diff = loss ? Math.min(Math.round(0.2 * tdee), 700) : Math.round(0.12 * tdee);
    const kcal = loss ? tdee - diff : tdee + diff;
    const perKg = loss ? 2 : 1.8;
    const p = Math.round(Math.min(kg, 30 * (cm / 100) ** 2) * perKg), fatKcal = Math.round(0.25 * kcal);
    return { bmr: Math.round(raw), tdee, diff, kcal, loss, perKg, kg, p, f: Math.round(fatKcal / 9), c: Math.max(0, Math.round((kcal - 4 * p - fatKcal) / 4)), week: Math.round(((7 * diff) / 7700) * 10) / 10 };
  }
  // No weight-loss plan where a deficit belongs in a doctor's hands. Returns the reason.
  function noDeficit(d) {
    if (d.goal !== "fat_loss") return "";
    if (parseFloat(d.age) < 18) return "Unter 18 rechne ich kein Defizit aus. Dein Körper wächst noch. Wenn du abnehmen willst, sprich bitte mit einer Ärztin oder einem Arzt.";
    if (parseFloat(d.weight) / (parseFloat(d.height) / 100) ** 2 < 18.5) return "Nach diesen Angaben bist du schon im Untergewicht. Deshalb rechne ich hier kein Defizit aus. Sprich bitte mit einer Ärztin oder einem Arzt.";
    if (plan(d).kcal < 800) return "Das Ergebnis läge unter 800 kcal am Tag. So wenig gehört in ärztliche Begleitung, deshalb zeige ich hier keinen Plan.";
    return "";
  }
  function problem(d) {
    for (const f of FIELDS) {
      const s = d[f.key], v = parseFloat(s);
      if (s === "" || s == null) { if (f.optional) continue; return { empty: true }; }
      if (isNaN(v) || v < f.min || v > f.max) return { id: f.id, text: `${f.label} muss zwischen ${f.min} und ${f.max} ${f.unit} liegen.` };
    }
    return null;
  }
  function saved() {
    try { return JSON.parse(localStorage.getItem("calcInputs")); } catch (e) { return null; }
  }
  const read = () => ({
    age: $("c2Age").value, weight: $("c2Weight").value, height: $("c2Height").value, bf: $("c2BF").value,
    goal: form.elements.goal.value, gender: form.elements.gender.value, activity: parseFloat(form.elements.activity.value),
  });

  function renderCalc() {
    const d = read(), bad = problem(d), err = $("calcError"), out = $("calcResult");
    FIELDS.forEach((f) => $(f.id).toggleAttribute("aria-invalid", !!bad && bad.id === f.id));
    err.hidden = true;
    if (bad) {
      out.innerHTML = `<h2>Dein Tagesziel</h2><p>${bad.empty ? "Trag Alter, Gewicht und Größe ein, dann steht hier dein Plan." : bad.text}</p>`;
      return bad;
    }
    try { localStorage.setItem("calcInputs", JSON.stringify(d)); } catch (e) {}
    const stop = noDeficit(d);
    if (stop) { out.innerHTML = `<h2>Dein Tagesziel</h2><p>${stop}</p>`; return null; }
    const r = plan(d), low = r.loss && r.kcal < (d.gender === "m" ? 1500 : 1200);
    const kcal = { p: r.p * 4, c: r.c * 4, f: r.f * 9 }, sum = kcal.p + kcal.c + kcal.f;
    const row = (k, label) => `<div class="bar"><span>${label}</span><b>${r[k]} g</b><i class="${k}" style="--w:${((kcal[k] / sum) * 100).toFixed(1)}%"></i></div>`;
    out.innerHTML = `<h2>Dein Tagesziel</h2>
      <p class="big">${de(r.kcal)} <small>kcal am Tag</small></p>
      ${low ? '<p class="low">Das ist sehr wenig. Besser weniger Defizit und mehr Bewegung, oder ärztlich abklären lassen.</p>' : ""}
      ${row("p", "Protein")}${row("c", "Carbs")}${row("f", "Fett")}
      <dl><dt>Grundumsatz</dt><dd>${de(r.bmr)} kcal</dd><dt>Erhaltung</dt><dd>${de(r.tdee)} kcal</dd>
      <dt>${r.loss ? "Defizit" : "Überschuss"}</dt><dd>${r.loss ? "−" : "+"}${de(r.diff)} kcal</dd>
      <dt>Rechnerisch pro Woche</dt><dd>ca. ${r.loss ? "−" : "+"}${de(r.week, 1)} kg</dd></dl>
      <p>${r.loss ? "Die Waage schwankt trotzdem. Am wichtigsten ist dein Protein-Ziel." : "Damit daraus Muskeln werden, brauchst du hartes Training und genug Protein."} Ein Kit mit ca. 40 g Protein deckt davon etwa ${Math.round((40 / r.p) * 100)} %.</p>
      <a class="btn" href="#kits">Passendes Kit aussuchen</a>`;
    return null;
  }
  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("input", renderCalc);
  // The error shows once a field is left, not while the number is being typed.
  form.addEventListener("change", () => {
    const bad = renderCalc();
    if (bad && bad.text) { $("calcError").textContent = bad.text; $("calcError").hidden = false; }
  });

  const d0 = saved();
  if (d0) {
    FIELDS.forEach((f) => ($(f.id).value = d0[f.key] || ""));
    ["goal", "gender", "activity"].forEach((n) => {
      const el = [...form.elements[n]].find((o) => o.value === String(d0[n]));
      el && (el.checked = true);
    });
  }
  renderCalc();
  route();

  // The saved plan, or null. Used by the kit page ("x % deines Tagesziels").
  window.site = { toast, counts, plan() { const d = saved(); return d && !problem(d) && !noDeficit(d) ? plan(d) : null; } };
})();
