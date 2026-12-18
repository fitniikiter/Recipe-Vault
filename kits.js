// ============================================================
//  kits.js — FIT NIIKITER Meal-Prep-Kits (loaded by the site).
//  Format and rules: docs/kit-format.md · checked by tools/validate-kits.js
//  Content in German, keys in English. Amounts are PER KIT (one bag).
//  No macros in here: kit-engine.js computes them from grams + nutrients.js.
//  nutKey = a key from data/nutrients.csv (the single nutrition source).
// ============================================================
const KITS = [
  {
    id: "scharfe-udon-ramen",
    num: 1,
    title: "Scharfe Udon-Ramen",
    desc: "Alles roh in den Beutel, ab ins Gefrierfach. Am Abend nur Wasser kochen, Beutel rein, 10 Minuten. Schneller als der Lieferdienst den Fahrer gefunden hat.",
    protein: "tofu",
    method: "pot",
    carbMode: "bag",
    packTime: 15,
    cookTime: 10,
    thaw: "frozen",
    freezerMonths: 3,
    costPerKit: 2.5,
    defaultKits: 5,
    base: { name: "Tofu natur", nutKey: "tofu", gPerKit: 150 },
    bag: [
      { name: "Udon-Nudeln, vorgekocht", nutKey: "udon", g: 200, amt: "1 Packung (200 g)" },
      { name: "Pak Choi", nutKey: "bok-choy", g: 80 },
      { name: "Enoki-Pilze", nutKey: "enoki", g: 50 },
      { name: "Frittierter Tofu (TK)", nutKey: "tofu-fried", g: 30 },
      { name: "Frühlingszwiebeln (TK)", nutKey: "scallion", g: 10, amt: "1 Handvoll" },
    ],
    sauce: [
      { name: "Gochujang", nutKey: "gochujang", g: 15, amt: "knapp 1 EL" },
      { name: "Sojasauce", nutKey: "soy-sauce", g: 10, amt: "2 TL" },
      // Acid in the freezer: the "no acid" rule is about meat marinades
      // (texture). In a tofu/veg kit it is fine; Nick still wants to test it.
      { name: "Reisessig", nutKey: "rice-vinegar", g: 5, amt: "1 TL", acidOk: "Tofu-/Gemüse-Kit, kein Fleisch (noch einmal testen)" },
      { name: "Honig", nutKey: "honey", g: 5, amt: "knapp 1 TL" },
      { name: "Erdnussbutter", nutKey: "peanut-butter", g: 8, amt: "½ EL" },
      { name: "Miso", nutKey: "miso", g: 9, amt: "½ EL" },
      { name: "Ingwer, gerieben (TK)", nutKey: "ginger", g: 3, amt: "1 TL" },
      { name: "Knoblauch, gerieben", nutKey: "garlic", g: 4, amt: "1 Zehe" },
    ],
    cookDay: [
      { name: "Wasser", amt: "350 ml", noShop: true },
      // Optional toppings still count (macro-check rule), so it has grams + nutKey.
      { name: "Chiliöl oder Sesamöl", nutKey: "oil", g: 4, amt: "1 TL" },
    ],
    packSteps: [
      "5 Gefrierbeutel nebeneinander aufstellen, Ränder umklappen, dann bleiben sie offen stehen.",
      "In jeden Beutel 1 Packung Udon.",
      "Pak Choi in Streifen schneiden, Enoki unten abschneiden und auseinanderzupfen, beides verteilen.",
      "Tofu in Würfel schneiden, mit dem frittierten Tofu auf die Beutel verteilen.",
      "Überall eine Handvoll TK-Frühlingszwiebeln rein.",
      "Soße für alle 5 Kits in einer Schüssel verrühren (Mengen × 5) und gleichmäßig verteilen.",
      "Luft rausdrücken, verschließen, flach einfrieren. Flach friert schneller und stapelt sich besser.",
    ],
    cookSteps: [
      "350 ml Wasser im Topf aufkochen.",
      "Beutel direkt aus dem Gefrierfach aufschneiden und alles in den Topf geben. Kein Auftauen nötig.",
      "Bei mittlerer Hitze 8 bis 10 Minuten köcheln, ab und zu umrühren, bis alles heiß ist und die Enoki weich sind.",
      "Probieren, bei Bedarf mit etwas Sojasauce nachsalzen. Fertig.",
    ],
    hacks: [
      "Gefrorener Tofu wird schwammiger und saugt die Brühe besser auf. Das ist hier ein Vorteil.",
      "Erdnussbutter und Honig sind die Kalorienfallen der Soße: abwiegen, nicht nach Gefühl.",
      "Enoki immer richtig durchkochen, kurz aufkochen reicht nicht.",
    ],
    image: "",
    video: "",
  },
];
