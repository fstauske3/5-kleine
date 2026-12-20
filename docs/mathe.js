// Kleiner Formelsatz (TeX-Teilmenge -> MathML) und Funktionsgraphen. Keine externen Bibliotheken.
// Unterstützt: ^ _ {} \frac \sqrt[n]{} \int \sum \lim \cdot \to \infty \pi \approx \le \ge \ne \, \text{} \circ \times \vec{u} \vektor{1;2;3} \matrix{1&2&5;0&1&3} (letzte Spalte = rechte Seite)
"use strict";

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function tex(s) {
  const zeichen = { cdot: "·", to: "→", infty: "∞", pi: "π", approx: "≈", le: "≤", ge: "≥", ne: "≠", pm: "±", circ: "∘", times: "×" };
  let i = 0;
  const mo = (z, a = "") => `<mo${a}>${esc(z)}</mo>`;
  const arg = () => {
    while (s[i] === " ") i++;
    if (s[i] === "{") { i++; const g = gruppe("}"); i++; return `<mrow>${g}</mrow>`; }
    return atom();
  };
  function atom() {
    const c = s[i];
    if (c === "{") return arg();
    if (c === "\\") {
      i++;
      if (s[i] === ",") { i++; return '<mspace width="0.17em"></mspace>'; }
      const n = /^[a-zA-Z]+/.exec(s.slice(i));
      if (!n) throw new Error("Formel: " + s);
      i += n[0].length;
      switch (n[0]) {
        case "frac": { const a = arg(), b = arg(); return `<mfrac>${a}${b}</mfrac>`; }
        case "sqrt":
          if (s[i] === "[") { i++; const g = gruppe("]"); i++; return `<mroot>${arg()}<mrow>${g}</mrow></mroot>`; }
          return `<msqrt>${arg()}</msqrt>`;
        case "vec": return `<mover accent="true">${arg()}<mo stretchy="true">→</mo></mover>`;
        case "vektor": { // die Klammern zeichnet style.css, weil viele Handyschriften sie nicht strecken
          let z = "";
          do { i++; z += `<mtr><mtd>${gruppe(";}")}</mtd></mtr>`; } while (s[i] === ";");
          i++;
          return `<mtable>${z}</mtable>`;
        }
        case "matrix": {
          let z = "<mtr>";
          do {
            if (s[i] === ";") z += "</mtr><mtr>";
            i++;
            z += `<mtd>${gruppe("&;}")}</mtd>`;
          } while (s[i] === "&" || s[i] === ";");
          i++;
          return `<mtable class="matrix">${z}</mtr></mtable>`;
        }
        case "int": return mo("∫", ' largeop="true"');
        case "sum": return mo("∑", ' largeop="true" movablelimits="false"');
        case "lim": return mo("lim", ' movablelimits="false"');
        case "text": { const e = s.indexOf("}", i), t = s.slice(i + 1, e); i = e + 1; return `<mtext>${esc(t)}</mtext>`; }
      }
      const z = zeichen[n[0]];
      if (!z) throw new Error("Unbekannter Befehl \\" + n[0]);
      return z === "π" || z === "∞" ? `<mi>${z}</mi>` : mo(z);
    }
    const zahl = /^\d+(,\d+)?/.exec(s.slice(i));
    if (zahl) { i += zahl[0].length; return `<mn>${zahl[0]}</mn>`; }
    i++;
    if (/[a-zA-Zα-ωΔ]/.test(c)) return `<mi>${c}</mi>`;
    if (c === "'") return mo("′");
    return mo(c === "-" ? "−" : c, /[()[\]|]/.test(c) ? ' stretchy="false"' : "");
  }
  function gruppe(ende = "") {
    let aus = "";
    while (i < s.length && !ende.includes(s[i])) {
      if (s[i] === " ") { i++; continue; }
      const start = i, basis = atom(), lim = s.startsWith("\\lim", start), summe = s.startsWith("\\sum", start);
      let tief, hoch;
      while (s[i] === "_" || s[i] === "^") { if (s[i++] === "_") tief = arg(); else hoch = arg(); }
      aus += lim && tief ? `<munder>${basis}${tief}</munder>`
        : summe && tief && hoch ? `<munderover>${basis}${tief}${hoch}</munderover>`
        : tief && hoch ? `<msubsup>${basis}${tief}${hoch}</msubsup>`
        : tief ? `<msub>${basis}${tief}</msub>`
        : hoch ? `<msup>${basis}${hoch}</msup>` : basis;
    }
    return aus;
  }
  const inhalt = gruppe();
  return `<math><mrow displaystyle="true">${inhalt}</mrow></math>`;
}

// Text mit $Formeln$ zu sicherem HTML
// Satzzeichen direkt nach einer Formel bleiben in derselben Zeile.
const satz = t => String(t).split("$").map((x, k) => k % 2 ? tex(x) : esc(x)).join("")
  .replace(/(<math>(?:(?!<\/math>).)*<\/math>)([.,:?!)]+)/g, '<span class="fest">$1$2</span>');

// plot: {x:[von,bis], y:[von,bis], graphen:[{poly:[a0,a1,..], exp:k} | {punkte:[[x,y],..]}], flaeche:[von,bis], xname, yname}
// flaeche färbt zwischen Graph 1 und Graph 2 (oder der x-Achse, wenn es nur einen gibt).
function wert(g, x) {
  if (g.punkte) {
    const p = g.punkte, k = Math.max(1, p.findIndex(q => q[0] >= x));
    const [a, b] = [p[k - 1], p[k]];
    return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
  }
  return g.poly.reduceRight((s, c) => s * x + c, 0) * Math.exp((g.exp || 0) * x);
}
// Pfeil mit Spitze und Namen, für Vektoren im Koordinatensystem
function pfeil(x0, y0, x1, y1, name, farbe) {
  const l = Math.hypot(x1 - x0, y1 - y0), a = (x1 - x0) / l, b = (y1 - y0) / l, f = v => v.toFixed(1), bx = x1 - 13 * a, by = y1 - 13 * b;
  return `<path d="M${f(x0)} ${f(y0)}L${f(bx)} ${f(by)}" stroke="${farbe}" stroke-width="3.5" stroke-linecap="round"/><path d="M${f(x1)} ${f(y1)}L${f(bx - 6 * b)} ${f(by + 6 * a)}L${f(bx + 6 * b)} ${f(by - 6 * a)}z" fill="${farbe}"/>
  <text class="name" x="${f((x0 + x1) / 2 + (a < 0 ? -16 : 16) * b)}" y="${f((y0 + y1) / 2 - 16 * Math.abs(a) + 6)}" text-anchor="middle">${esc(name)}</text>`;
}
// Punkt im Schrägbild mit gestricheltem Weg: erst x1, dann x2, dann x3
function raum([a, b, c], name) {
  const O = [150, 132], P = (x, y, z) => [O[0] - 17 * x + 34 * y, O[1] + 17 * x - 34 * z], von = (p, q) => `M${p}L${q}`;
  const achse = (p, q, t, dx, dy) => `<path d="${von(p, q)}" stroke="var(--ink)" stroke-width="1.8"/><text x="${q[0] + dx}" y="${q[1] + dy}" text-anchor="middle">${t}</text>`;
  const z = P(a, b, c);
  let s = `<path d="${von(P(0, 0, 0), P(a, 0, 0))}L${P(a, b, 0)}L${z}" fill="none" stroke="var(--link)" stroke-width="3" stroke-dasharray="7 5"/>` + achse(P(-2, 0, 0), P(5.2, 0, 0), "x₁", -2, 18) + achse(P(0, -2.5, 0), P(0, 5, 0), "x₂", 4, -8) + achse(P(0, 0, -1.5), P(0, 0, 3.4), "x₃", 16, 8);
  for (let k = 1; k <= 4; k++) {
    const [p, q, r] = [P(k, 0, 0), P(0, k, 0), P(0, 0, k)];
    s += `<path d="M${p[0] - 3} ${p[1] - 4}l6 8M${q[0]} ${q[1] - 4}v8${k < 4 ? `M${r[0] - 4} ${r[1]}h8` : ""}" stroke="var(--ink)" stroke-width="1.6"/><text x="${p[0] - 12}" y="${p[1]}" text-anchor="middle">${k}</text><text x="${q[0] + 1}" y="${q[1] - 8}" text-anchor="middle">${k}</text>${k < 4 ? `<text x="${r[0] - 13}" y="${r[1] + 5}" text-anchor="middle">${k}</text>` : ""}`;
  }
  s += `<path d="M${z[0] - 6} ${z[1] - 6}l12 12m0 -12l-12 12" stroke="var(--gelb-tief)" stroke-width="3.5"/><text class="name" x="${z[0] + 16}" y="${z[1] - 4}">${esc(name)}</text>`;
  return `<svg class="plot raum" viewBox="0 0 340 240" role="img" aria-label="Schrägbild mit Punkt ${esc(name)}">${s}</svg>`;
}
function plot(p) {
  if (p.raum) return raum(p.raum, p.name || "P");
  const B = 340, H = 240, r = 26, [x0, x1] = p.x, [y0, y1] = p.y;
  const X = x => r + (x - x0) / (x1 - x0) * (B - 2 * r), Y = y => H - r - (y - y0) / (y1 - y0) * (H - 2 * r);
  const f2 = v => v.toFixed(1), farben = ["var(--link)", "var(--gelb-tief)"];
  const schritt = d => d <= 10 ? 1 : d <= 20 ? 2 : d <= 50 ? 5 : 10;
  const sx = schritt(x1 - x0), sy = schritt(y1 - y0);
  let s = "";
  for (let x = Math.ceil(x0 / sx) * sx; x <= x1; x += sx) s += `<path d="M${X(x)} ${r}V${H - r}" stroke="var(--linie)"/>` + (x ? `<text x="${X(x)}" y="${Math.min(H - 8, Y(Math.max(y0, 0)) + 15)}" text-anchor="middle">${x}</text>` : "");
  for (let y = Math.ceil(y0 / sy) * sy; y <= y1; y += sy) s += `<path d="M${r} ${Y(y)}H${B - r}" stroke="var(--linie)"/>` + (y ? `<text x="${X(Math.max(x0, 0)) - 6}" y="${Y(y) + 4}" text-anchor="end">${y}</text>` : "");
  const reihe = (g, a, b) => Array.from({ length: 121 }, (_, k) => a + (b - a) * k / 120).map(x => [x, wert(g, x)]);
  if (p.flaeche) {
    const [a, b] = p.flaeche, oben = reihe(p.graphen[0], a, b);
    const unten = p.graphen[1] ? reihe(p.graphen[1], a, b).reverse() : [[b, 0], [a, 0]];
    s += `<polygon points="${[...oben, ...unten].map(q => f2(X(q[0])) + "," + f2(Y(q[1]))).join(" ")}" fill="var(--gelb)" opacity=".45"/>`;
  }
  s += `<path d="M${r} ${Y(0)}H${B - r + 8}M${X(0)} ${H - r}V${r - 8}" stroke="var(--ink)" stroke-width="1.6"/>`;
  (p.pfeile || []).forEach(([a, b, c, d, name], k) => s += pfeil(X(a), Y(b), X(c), Y(d), name, farben[k % 2]));
  (p.graphen || []).forEach((g, k) => {
    const a = g.punkte ? g.punkte[0][0] : x0, b = g.punkte ? g.punkte[g.punkte.length - 1][0] : x1;
    const pts = g.punkte || reihe(g, a, b);
    let d = "", an = false;
    for (const [x, y] of pts) { const drin = y >= y0 - .01 && y <= y1 + .01; if (drin) d += (an ? "L" : "M") + f2(X(x)) + " " + f2(Y(y)); an = drin; }
    s += `<path d="${d}" fill="none" stroke="${farben[k % 2]}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  });
  s += `<text x="${B - 4}" y="${Y(0) - 8}" text-anchor="end">${esc(p.xname || "x")}</text><text x="${X(0) + 8}" y="14">${esc(p.yname || "y")}</text>`;
  return `<svg class="plot" viewBox="0 0 ${B} ${H}" role="img" aria-label="Graph zur Aufgabe">${s}</svg>`;
}
