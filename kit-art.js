// ============================================================
//  kit-art.js — draws every kit as a freezer bag (inline SVG).
//  The picture comes from the kit data: each nutKey in `bag` has a small
//  drawing here, so a new kit gets its picture without extra work.
//  A nutKey without a drawing is simply not shown. `image` in the kit
//  replaces the drawing with a photo.
//  Globals: kitBag(kit), kitTone(kit), freezerScene(kits)
// ============================================================
(function (root) {
  "use strict";
  let uid = 0; // clip path ids must be unique per page

  const has = (list, key) => (list || []).some((i) => i.nutKey === key);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // Ground colour behind the bag: "chili" | "butter" | "herb" (see style.css).
  function kitTone(kit) {
    const all = [].concat(kit.bag || [], kit.sauce || []);
    if (has(all, "gochujang")) return "chili";
    if (has(all, "passata") || has(all, "tomato-paste")) return "butter";
    return "herb";
  }

  const cube = (x, y, s, r, top, side) =>
    `<g transform="translate(${x} ${y}) rotate(${r})"><rect width="${s}" height="${s}" rx="4" fill="${side}"/><rect width="${s - 5}" height="${s - 5}" rx="4" fill="${top}"/></g>`;

  // One chunk of meat: angular outline, lit top face, darker underside.
  const CHUNKS = ["M4 14 18 2 44 0 60 12 56 30 34 38 10 32Z", "M2 10 24 0 52 6 58 24 42 38 14 36 0 24Z", "M8 4 36 0 58 10 54 32 30 36 4 30Z"];
  const chunk = (x, y, r, i, fill, shade) => {
    const d = CHUNKS[i % 3];
    return `<g transform="translate(${x} ${y}) rotate(${r})" stroke-linejoin="round" stroke-width="7"><path d="${d}" transform="translate(1 6)" fill="${shade}" stroke="${shade}"/><path d="${d}" fill="${fill}" stroke="${fill}"/><path d="M12 13l12-7 18 0M20 25l16-3" stroke="#fff" stroke-opacity=".38" stroke-width="3.5" stroke-linecap="round" fill="none"/></g>`;
  };

  // Drawn back to front in this order.
  const DRAW = [
    ["enoki", () => {
      let s = "";
      for (let i = 0; i < 8; i++) {
        const x = 150 + i * 7, top = 84 + ((i * 13) % 22);
        s += `<path d="M${168 + i * 2} 190Q${x + 4} 140 ${x} ${top}" stroke="${i % 2 ? "#fbf3dc" : "#eadfbd"}" stroke-width="5" fill="none"/><ellipse cx="${x}" cy="${top}" rx="7" ry="5.5" fill="${i % 2 ? "#fffaf0" : "#f3e8c8"}"/>`;
      }
      return s;
    }],
    ["bok-choy", () => [[52, 0, -12], [88, 8, 7]].map(([x, y, r]) =>
      `<g transform="translate(${x} ${y + 76}) rotate(${r})"><path d="M0 34C-26 18-22-6 2-8s32 20 14 42Z" fill="#2f7d3b"/><path d="M8 34C-4 20 0 2 10-2s18 18 6 36Z" fill="#4fa04a"/><path d="M-6 30C-4 60-10 84 6 108h12c10-30 0-54 0-78Z" fill="#eef4dd"/><path d="M6 6v96" stroke="#c9ddae" stroke-width="3"/></g>`).join("")],
    ["udon", () => {
      let s = "";
      for (let i = 0; i < 6; i++) {
        const y = 196 + i * 12, d = `M14 ${y}c22-22 40 16 64 0s40-18 62 0 44 16 86-4`;
        s += `<path d="${d}" stroke="#d9c694" stroke-width="13" fill="none" stroke-linecap="round"/><path d="${d}" transform="translate(0 -1.5)" stroke="#f8edcb" stroke-width="9" fill="none" stroke-linecap="round"/>`;
      }
      return s;
    }],
    ["tofu", () => cube(38, 160, 34, -10, "#fffdf6", "#ddd6c2") + cube(84, 172, 32, 12, "#fffdf6", "#ddd6c2") + cube(132, 158, 34, -5, "#fffdf6", "#ddd6c2") + cube(64, 208, 30, 18, "#fffdf6", "#ddd6c2") + cube(150, 212, 32, -14, "#fffdf6", "#ddd6c2")],
    ["tofu-fried", () => cube(112, 206, 30, 24, "#e2a13c", "#b06f1c") + cube(178, 178, 28, 8, "#e2a13c", "#b06f1c") + cube(26, 226, 26, -8, "#e2a13c", "#b06f1c")],
    ["scallion", () => [[60, 152], [120, 146], [176, 160], [100, 236], [196, 226], [44, 200], [140, 198]].map(([x, y], i) =>
      `<ellipse cx="${x}" cy="${y}" rx="8" ry="${i % 2 ? 7 : 5}" fill="#e6f3c8" stroke="#4c9a3f" stroke-width="3.5"/>`).join("")],
  ];
  const MEAT = ["chicken-thigh", "chicken-breast", "turkey-breast", "beef-lean", "pork-tenderloin"];
  const MARINADE = { butter: ["#e8862b", "#b9560f", "#d9711c"], chili: ["#d9542f", "#9c2c12", "#c23c1b"], herb: ["#b9793f", "#74421c", "#8d5424"] }; // meat, shade, liquid

  function contents(kit) {
    const items = [kit.base].concat(kit.bag || []);
    let s = "";
    if (MEAT.includes(kit.base.nutKey)) {
      const [fill, shade, liquid] = MARINADE[kitTone(kit)];
      s += `<path d="M0 128c40-14 70 12 118 2s80-10 122 2v170H0Z" fill="${liquid}"/>`;
      [[24, 136, -8], [96, 130, 10], [164, 146, -12], [30, 190, 12], [104, 184, -9], [170, 200, 8], [22, 242, -6], [94, 238, 7], [164, 250, -8]].forEach(([x, y, r], i) => (s += chunk(x, y, r, i, fill, shade)));
      [[70, 168], [150, 142], [88, 200], [196, 188], [150, 232], [44, 238]].forEach(([x, y]) => (s += `<circle cx="${x}" cy="${y}" r="3.5" fill="#ffe9b0"/>`)); // ginger, garlic
    }
    DRAW.forEach(([key, draw]) => (s += has(items, key) ? draw() : ""));
    return s;
  }

  // The sauce lies next to the bag: as ice cubes or in its own small bag.
  function extra(kit) {
    if (!(kit.sauce || []).length) return "";
    const c = { chili: ["#c4351a", "#8c200c"], butter: ["#e2701f", "#a94a0d"], herb: ["#8d5424", "#5c3310"] }[kitTone(kit)];
    if (kit.packSteps.some((t) => /Eiswürfel/.test(t))) return cube(196, 244, 46, -9, c[0], c[1]) + cube(232, 226, 42, 13, c[0], c[1]) +
      `<path d="M206 252l16-3M241 237l13 3" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>`;
    return `<g transform="translate(178 176) rotate(7)"><rect width="92" height="112" rx="10" fill="#fff" fill-opacity=".55"/><path d="M5 40c26-9 50 8 82 0v60a8 8 0 0 1-8 8H13a8 8 0 0 1-8-8Z" fill="${c[0]}"/><path d="M5 88h82v12a8 8 0 0 1-8 8H13a8 8 0 0 1-8-8Z" fill="${c[1]}" fill-opacity=".5"/><rect y="8" width="92" height="8" fill="#2d7f8c"/><path d="M16 50v40" stroke="#fff" stroke-opacity=".6" stroke-width="5" stroke-linecap="round"/></g>`;
  }

  function bagInner(kit) {
    const id = "bag" + ++uid;
    const size = Math.min(27, Math.round(330 / kit.title.length));
    return `<ellipse cx="136" cy="300" rx="122" ry="9" fill="#000" fill-opacity=".16"/>
      <clipPath id="${id}"><path d="M18 22h204l6 262a14 14 0 0 1-14 14H26a14 14 0 0 1-14-14Z"/></clipPath>
      <g clip-path="url(#${id})">
        <path d="M0 0h240v310H0Z" fill="#fff" fill-opacity=".5"/>
        ${contents(kit)}
        <path d="M22 60l-6 220" stroke="#fff" stroke-opacity=".7" stroke-width="9" stroke-linecap="round"/>
        <path d="M206 76c10 60 8 120 4 200h30V76Z" fill="#fff" fill-opacity=".28"/>
        <path d="M0 22h240v26H0Z" fill="#fff" fill-opacity=".75"/>
        <path d="M0 36h240v7H0Z" fill="#2d7f8c"/>
      </g>
      <path d="M18 22h204l6 262a14 14 0 0 1-14 14H26a14 14 0 0 1-14-14Z" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="3"/>
      <g transform="rotate(-3 120 78)"><path d="M26 58l188 0-4 10 4 9-3 9 3 11H26l3-10-3-10 4-9Z" fill="#ffe27a"/><text x="120" y="${77 + size * 0.34}" text-anchor="middle" font-family="'Caveat Brush','Barlow Condensed',sans-serif" font-size="${size}" fill="#1c2420">${esc(kit.title)}</text></g>
      ${extra(kit)}`;
  }

  function kitBag(kit) {
    if (kit.image) return `<img class="kit-photo" src="${esc(kit.image)}" alt="${esc(kit.title)}" loading="lazy">`;
    return `<svg class="bag" viewBox="${(kit.sauce || []).length ? 0 : -22} 0 284 312" role="img" aria-label="Gefrierbeutel mit ${esc(kit.title)}">${bagInner(kit)}</svg>`;
  }

  // Hero picture: an open freezer drawer with up to three kits in it.
  function freezerScene(kits) {
    const place = [[34, 66, -7], [400, 62, 7], [214, 34, 0]];
    const order = [kits[1], kits[2], kits[0]];
    return `<svg class="scene" viewBox="0 0 700 420" aria-hidden="true">
      <path d="M0 24a24 24 0 0 1 24-24h652a24 24 0 0 1 24 24v396H0Z" fill="#dcefee"/>
      <path d="M26 44a18 18 0 0 1 18-18h612a18 18 0 0 1 18 18v376H26Z" fill="#a9cfd0"/>
      <path d="M26 44a18 18 0 0 1 18-18h612a18 18 0 0 1 18 18v26c-20 22-34-4-56 6s-30 26-58 8-52 8-84 2-44-20-78-4-56-6-92 0-50 18-84 4-46 4-76 2-46-20-76-2-40-2-44-10Z" fill="#fff"/>
      <path d="M26 300h648v120H26Z" fill="#82b3b6"/>
      ${order.map((k, i) => (k ? `<g transform="translate(${place[i][0]} ${place[i][1]}) rotate(${place[i][2]} 130 150) scale(.98)">${bagInner(k)}</g>` : "")).join("")}
      <path d="M0 330h700v90H0Z" fill="#f4fbfa"/><path d="M0 330h700v10H0Z" fill="#fff"/><path d="M0 340h700v7H0Z" fill="#c4dfdf"/>
      <rect x="270" y="368" width="160" height="20" rx="10" fill="#9cc3c5"/><rect x="270" y="366" width="160" height="14" rx="7" fill="#d5e9e9"/>
    </svg>`;
  }

  Object.assign(root, { kitBag, kitTone, freezerScene });
})(window);
