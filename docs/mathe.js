// Kleiner Formelsatz (TeX-Teilmenge -> MathML) und Funktionsgraphen. Keine externen Bibliotheken.
// Unterstützt: ^ _ {} \frac \sqrt[n]{} \int \sum \lim \cdot \to \infty \pi \approx \le \ge \ne \, \text{} \circ \times \vec{u} \vektor{1;2;3} \matrix{1&2&5;0&1&3} (letzte Spalte = rechte Seite) \binom{n}{k} \overline{A} \cap \cup \sigma \mu \Omega
"use strict";

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function tex(s) {
  const zeichen = { cdot: "·", to: "→", infty: "∞", pi: "π", approx: "≈", le: "≤", ge: "≥", ne: "≠", pm: "±", circ: "∘", times: "×", cap: "∩", cup: "∪", sigma: "σ", mu: "μ", Omega: "Ω", ldots: "…", sim: "∼", alpha: "α", beta: "β", gamma: "γ" };
  let i = 0;
  // Zeichen, die es in der Handschrift nicht gibt, bekommen class="z" und bleiben in der Formelschrift. Safari zeichnet ∫ und ∑ sonst gar nicht
  const mo = (z, a = "") => `<mo${/^[\w.,:;!?=+<>()[\]|/%{}*±·×…−′]+$/.test(z) ? "" : ' class="z"'}${a}>${esc(z)}</mo>`;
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
      if ("%{}".includes(s[i])) return mo(s[i++], ' stretchy="false" lspace="0" rspace="0"');
      const n = /^[a-zA-Z]+/.exec(s.slice(i));
      if (!n) throw new Error("Formel: " + s);
      i += n[0].length;
      switch (n[0]) {
        case "frac": { const a = arg(), b = arg(); return `<mfrac>${a}${b}</mfrac>`; }
        case "sqrt":
          if (s[i] === "[") { i++; const g = gruppe("]"); i++; return `<mroot>${arg()}<mrow>${g}</mrow></mroot>`; }
          return `<msqrt>${arg()}</msqrt>`;
        case "vec": return `<mover accent="true">${arg()}<mo class="z" stretchy="true">→</mo></mover>`;
        case "overline": return `<mover accent="true">${arg()}<mo class="z" stretchy="true">‾</mo></mover>`;
        case "binom": { const a = arg(), b = arg(); return `<mtable class="binom"><mtr><mtd>${a}</mtd></mtr><mtr><mtd>${b}</mtd></mtr></mtable>`; }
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
        case "sin": case "cos": case "tan": case "ln": return `<mi>${n[0]}</mi>`;
        case "text": { const e = s.indexOf("}", i), t = s.slice(i + 1, e); i = e + 1; return `<mtext>${esc(t)}</mtext>`; }
      }
      const z = zeichen[n[0]];
      if (!z) throw new Error("Unbekannter Befehl \\" + n[0]);
      return /[π∞σμΩαβγ]/.test(z) ? `<mi>${z}</mi>` : mo(z);
    }
    const zahl = /^\d+(,\d+)?/.exec(s.slice(i));
    if (zahl) { i += zahl[0].length; return `<mn>${zahl[0]}</mn>`; }
    i++;
    if (/[a-zA-Zα-ωΔ]/.test(c)) return `<mi>${c}</mi>`;
    if (c === "'") return mo("′");
    // Vorzeichen stehen eng an der Zahl (x = −2), Rechenzeichen mit Abstand (x − 2). Ein | öffnet beim ersten Mal, schließt beim zweiten
    if (c === "-") { const v = s.slice(0, i - 1).trimEnd(); return mo("−", !v || /[=<>(\[;&{,:]$/.test(v) || /\\(cdot|circ|to|le|ge|ne|approx|pm)$/.test(v) || (v.endsWith("|") && v.split("|").length % 2 === 0) ? ' form="prefix"' : ' form="infix"'); }
    if (c === "|" && s.split("|").length % 2) return mo(c, ' stretchy="false" lspace="0.06em" rspace="0.06em"'); // Betragsstriche stehen eng
    return mo(c, /[()[\]|]/.test(c) ? ' stretchy="false"' : "");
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
// Jede Formel steckt samt folgendem Satzzeichen in einer Box, die nie umbricht. Zahl und Einheit bleiben zusammen.
const EINHEIT = "(?:m³|m²|cm³|cm²|km|cm|mm|m|kg|g|l|LE|FE|VE|s|h|min|€|%|°C|Stunden|Minuten|Sekunden|Tage)(?![\\wäöüß])";
const satz = t => String(t).split("$").map((x, k) => k % 2 ? tex(x) : esc(x).replace(/(^|[\s(„])([A-Za-z]-[A-Za-zÄÖÜäöüß]+)/g, '$1<span class="nb">$2</span>')).join("")
  .replace(new RegExp(`([„(]*)(<math>(?:(?!</math>).)*</math>)([.,:;?!)“]*)(-[A-Za-zÄÖÜäöüß]*[.,:;?!)“]*| ${EINHEIT}[.,:;?!)“]*)?`, "g"), (_, v, m, n, w) => { const f = `<span class="f">${m}${n}</span>`; return v || w ? `<span class="nb">${v}${f}${(w || "").replace(" ", "\u00a0")}</span>` : f; })
  .replace(new RegExp(`(\\d) (?=${EINHEIT})`, "g"), "$1\u00a0");

// Rechnet einen Term wie "a*(x-2)^2+1" oder "2e^(0.5x)" aus. Erlaubt: + - * / ^, Klammern, Zahlen mit Punkt,
// einbuchstabige Namen, auch griechisch (x und Reglerwerte; e und pi sind vorbelegt), sqrt exp ln sin cos abs. Malpunkte darf man weglassen.
function rechne(t, w = {}) {
  const s = String(t).replace(/\s+/g, "");
  let i = 0;
  const F = { sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, sin: Math.sin, cos: Math.cos, abs: Math.abs };
  const summe = () => { let v = produkt(); while (s[i] === "+" || s[i] === "-") v = s[i++] === "+" ? v + produkt() : v - produkt(); return v; };
  const produkt = () => {
    let v = potenz();
    for (;;) {
      const o = s[i];
      if (o === "*" || o === "/") i++; else if (!/[a-zα-ω(\d.]/i.test(o || "")) return v;
      const r = potenz();
      v = o === "/" ? v / r : v * r;
    }
  };
  const potenz = () => { const b = einzeln(); if (s[i] !== "^") return b; i++; return b ** potenz(); };
  function einzeln() {
    if (s[i] === "-") { i++; return -potenz(); }
    if (s[i] === "(") { i++; const v = summe(); if (s[i++] !== ")") throw new Error("Klammer fehlt: " + t); return v; }
    const z = /^\d*\.?\d+/.exec(s.slice(i));
    if (z) { i += z[0].length; return +z[0]; }
    const n = /^(sqrt|exp|ln|sin|cos|abs|pi|[a-zα-ω])/i.exec(s.slice(i));
    if (!n) throw new Error("Term: " + t);
    i += n[0].length;
    if (F[n[0]]) return F[n[0]](einzeln());
    if (n[0] === "pi") return Math.PI;
    if (n[0] in w) return w[n[0]];
    if (n[0] === "e") return Math.E;
    throw new Error("Unbekannt: " + n[0] + " in " + t);
  }
  const v = summe();
  if (i < s.length) throw new Error("Term: " + t);
  return v;
}
// Zahl oder Term mit den Reglerwerten
const zahlVon = (v, w) => typeof v === "number" ? v : rechne(v, w);

// plot: {x:[von,bis], y:[von,bis], graphen:[{poly:[a0,a1,..], exp:k} | {punkte:[[x,y],..]}], flaeche:[von,bis], xname, yname}
// Statt punkte geht glocke:[mu,sigma] (Normalverteilung, Gipfel bei 1). ohney: ohne Zahlen an der y-Achse.
// Eigene Darstellungen: tafel (Zeilen mit Formeln, erste Zeile und Spalte sind Köpfe), saeulen (Histogramm ab k = ab, farbig:[von,bis]), baum (zwei Stufen)
// flaeche färbt zwischen Graph 1 und Graph 2 (oder der x-Achse, wenn es nur einen gibt).
// Graphen mit term:"a*x^2" rechnen mit den Reglerwerten p.werte. gestrichelt:true zeichnet eine gelbe, gestrichelte Vorlage.
// klein:true (Bildwahl): weniger, größere Achsenzahlen und dickere Linien. tangente:"t" zeichnet die Tangente an Graph 1 bei x = t. marken:[[x, y, "P"]] setzt Punkte. Pfeile, Marken und die Punkte eines Graphen dürfen Terme enthalten.
function wert(g, x, w = {}) {
  if (g.term) return rechne(g.term, { ...w, x });
  if (g.glocke) { const [m, s] = g.glocke.map(v => zahlVon(v, w)); return Math.exp(-(((x - m) / s) ** 2) / 2); }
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
// Tabelle, zum Beispiel Vierfeldertafel oder Wahrscheinlichkeitsverteilung. Ein Fragezeichen wird hervorgehoben.
// notiz: leere Felder lassen sich antippen und ausfüllen, bewertet werden sie nicht
const tafel = (z, notiz) => `<table class="tafel${notiz ? " notiz" : ""}">${z.map((r, i) => `<tr>${r.map((c, k) => { const art = i && k ? "td" : "th"; return `<${art}${c === "?" ? ' class="gesucht"' : ""}>${c === "" ? notiz && i && k ? `<button aria-label="Notizfeld Zeile ${i}, Spalte ${k}" aria-pressed="false">&nbsp;</button>` : "" : satz("$" + c + "$")}</${art}>`; }).join("")}</tr>`).join("")}</table>`;
// Histogramm: Säulen der Breite 1 um jeden Wert k
function saeulen(p) {
  const w = p.saeulen, ab = p.ab || 0, B = 340, H = 240, l = 46, u = 34, o = 30, st = Math.max(...w) > .3 ? .1 : .05, max = Math.ceil(Math.max(...w) / st - 1e-9) * st;
  const b = (B - l - 26) / w.length, Y = v => H - u - v / max * (H - u - o);
  let s = "";
  for (let k = 1; k * st <= max + 1e-9; k++) s += `<path d="M${l} ${Y(k * st).toFixed(1)}H${B - 14}" stroke="var(--linie)"/><text x="${l - 6}" y="${(Y(k * st) + 5).toFixed(1)}" text-anchor="end">${(k * st).toFixed(2).replace(/0$/, "").replace(".", ",")}</text>`;
  w.forEach((v, i) => {
    const k = ab + i, f = (p.farbig || []).map(v => zahlVon(v, p.werte || {})), an = p.farbig && k >= f[0] && k <= f[1];
    s += `<rect x="${(l + i * b).toFixed(1)}" y="${Y(v).toFixed(1)}" width="${b.toFixed(1)}" height="${(H - u - Y(v)).toFixed(1)}" fill="${an ? "var(--gelb)" : "var(--blau)"}" stroke="var(--ink)" stroke-width="1.6"/><text x="${(l + (i + .5) * b).toFixed(1)}" y="${H - u + 17}" text-anchor="middle">${k}</text>`;
  });
  s += `<path d="M${l} ${o - 14}V${H - u}H${B - 8}" fill="none" stroke="var(--ink)" stroke-width="1.8"/><text x="${B - 6}" y="${H - u + 17}" text-anchor="end">k</text><text x="${l + 6}" y="16">P(X=k)</text>`;
  return `<svg class="plot" viewBox="0 0 ${B} ${H}" role="img" aria-label="Histogramm zur Aufgabe">${s}</svg>`;
}
// Baumdiagramm: namen [A, B], p [P(A), P(nicht A)], q [P_A(B), P_A(nicht B), P_nichtA(B), P_nichtA(nicht B)], und [vier Und-Wahrscheinlichkeiten]
function baum(p) {
  const [a, b] = p.namen, X = [20, 128, 236], y1 = [66, 186], y2 = [32, 94, 158, 220];
  const name = (x, y, n, quer) => `<text class="name" x="${x}" y="${y + 7}" text-anchor="middle"${quer ? ' text-decoration="overline"' : ""}>${esc(n)}</text>`;
  const ast = (x0, ya, x1, yb, t) => `<path d="M${x0} ${ya}L${x1} ${yb}" stroke="var(--ink)" stroke-width="1.8"/>${t === undefined || t === "" ? "" : `<text class="ast" x="${(x0 + x1) / 2}" y="${(ya + yb) / 2 + 5}" text-anchor="middle"${t === "?" ? ' font-weight="bold"' : ""}>${esc(t)}</text>`}`;
  let s = y1.map((y, i) => ast(X[0], 126, X[1] - 16, y, p.p[i]) + name(X[1], y, a, i)).join("");
  s += y2.map((y, i) => ast(X[1] + 16, y1[i >> 1], X[2] - 16, y, p.q[i]) + name(X[2], y, b, i % 2)).join("");
  if (p.und) s += y2.map((y, i) => `<rect x="262" y="${y - 17}" width="68" height="34" rx="6" fill="${p.und[i] === "?" ? "var(--gelb)" : "none"}" stroke="var(--link)" stroke-width="1.8"/><text x="296" y="${y + 6}" text-anchor="middle">${esc(p.und[i])}</text>`).join("");
  return `<svg class="plot baum" viewBox="0 0 340 252" role="img" aria-label="Baumdiagramm zur Aufgabe">${s}</svg>`;
}
// Streifen, in gleiche Teile zerlegt: balken [[Teile, davon farbig, Beschriftung, Text je Teil]]
function balken(p) {
  let s = "";
  p.balken.forEach(([n, an, name, je], z) => {
    const y = 34 + z * 74, b = 304 / n;
    s += `<text class="name" x="18" y="${y - 9}">${esc(name)}</text>`;
    for (let k = 0; k < n; k++) s += `<rect x="${(18 + k * b).toFixed(1)}" y="${y}" width="${b.toFixed(1)}" height="32" fill="${k < an ? "var(--gelb)" : "var(--papier)"}" stroke="var(--ink)" stroke-width="1.8"/>${je ? `<text x="${(18 + (k + .5) * b).toFixed(1)}" y="${y + 22}" text-anchor="middle">${esc(je)}</text>` : ""}`;
  });
  return `<svg class="plot" viewBox="0 0 340 ${p.balken.length * 74 + 8}" role="img" aria-label="Streifen, in gleiche Teile zerlegt">${s}</svg>`;
}
// Zahlenstrahl mit Sprüngen [[von, bis, Name]]
function strahl(p) {
  const { von, bis, spruenge } = p.strahl, X = x => 22 + (x - von) / (bis - von) * 296;
  let s = `<path d="M8 78H332" stroke="var(--ink)" stroke-width="1.8"/>`;
  for (let x = von; x <= bis; x++) s += `<path d="M${X(x)} 72v12" stroke="var(--ink)" stroke-width="1.6"/>${x % 2 ? "" : `<text x="${X(x)}" y="103" text-anchor="middle">${String(x).replace("-", "−")}</text>`}`;
  spruenge.forEach(([a, b, name], k) => {
    const q = X(a), r = X(b), f = k % 2 ? "var(--gelb-tief)" : "var(--link)";
    s += `<path d="M${q} 70Q${(q + r) / 2} 14 ${r} 64" fill="none" stroke="${f}" stroke-width="3.5"/><path d="M${r} 72l-11 -9l10 -7z" fill="${f}"/><text class="name" x="${(q + r) / 2}" y="29" text-anchor="middle">${esc(name)}</text>`;
  });
  return `<svg class="plot" viewBox="0 0 340 112" role="img" aria-label="Zahlenstrahl mit Sprüngen">${s}</svg>`;
}
// Zwei Mengen als Kreise: zahlen [nur A, in beiden, nur B, außerhalb]
function mengen(p) {
  const { namen, zahlen } = p.mengen, t = (x, y, v) => v.split("|").map((z, k, a) => `<text class="name" x="${x}" y="${y + 7 + (k - (a.length - 1) / 2) * 24}" text-anchor="middle">${esc(z)}</text>`).join("");
  return `<svg class="plot" viewBox="0 0 340 200" role="img" aria-label="Mengenbild zu ${esc(namen[0])} und ${esc(namen[1])}"><path d="M170 40.200A72 72 0 0 1 170 151.800A72 72 0 0 1 170 40.200z" fill="var(--gelb)"/><g fill="none" stroke-width="3"><circle cx="124" cy="96" r="72" stroke="var(--link)"/><circle cx="216" cy="96" r="72" stroke="var(--gelb-tief)"/></g>${t(46, 24, namen[0])}${t(294, 24, namen[1])}${t(94, 96, zahlen[0])}${t(170, 96, zahlen[1])}${t(246, 96, zahlen[2])}${t(170, 182, zahlen[3])}</svg>`;
}
// Alle 36 Würfe mit zwei Würfeln: hervorgehobene Felder [[erster, zweiter]], zweite in Blau
function wuerfel(p) {
  const drin = (l, a, b) => (l || []).some(q => q[0] === a && q[1] === b);
  let s = "";
  for (let a = 1; a <= 6; a++) {
    s += `<text x="${66 + a * 32}" y="24" text-anchor="middle">${a}</text><text x="66" y="${20 + a * 32}" text-anchor="middle">${a}</text>`;
    for (let b = 1; b <= 6; b++) s += `<rect x="${50 + a * 32}" y="${b * 32 - 1}" width="32" height="32" fill="${drin(p.wuerfel, a, b) ? "var(--gelb)" : drin(p.zweite, a, b) ? "var(--link)" : "var(--papier)"}" stroke="var(--ink)" stroke-width="1.6"/>`;
  }
  return `<svg class="plot" viewBox="0 0 340 234" role="img" aria-label="Feld mit allen 36 Würfen zweier Würfel">${s}</svg>`;
}
// Zusätzlich für Bilder im Lösungsweg: skizze (ohne Achsen), ohnezahlen, vielecke [[Ecken, "blau"|"leer"]], kreise [[x, y, r]], scheiben [[x, r]] (Kreis von der Seite, für Drehkörper),
// stufen [von, bis, Anzahl] (Rechtecke unter Graph 1), strecken [[x0, y0, x1, y1, Name, "fest"|"oben"|"links"]] (gestrichelt, außer "fest"), winkel [[x, y, Radius, von, bis, Name]], texte [[x, y, Text]].
// marken [[x, y, Name, dx, dy]]: mit dx, dy steht der Name mittig an dieser Stelle. Graphen: von, bis, farbe (0 oder 1). grob: wenige, größere Achsenzahlen
function plot(p) {
  if (p.balken) return balken(p);
  if (p.strahl) return strahl(p);
  if (p.mengen) return mengen(p);
  if (p.wuerfel) return wuerfel(p);
  if (p.tafel) return tafel(p.tafel, p.notiz);
  if (p.saeulen) return saeulen(p);
  if (p.baum) return baum(p.baum);
  if (p.raum) return raum(p.raum, p.name || "P");
  const B = 340, H = 240, r = 26, [x0, x1] = p.x, [y0, y1] = p.y;
  const X = x => r + (x - x0) / (x1 - x0) * (B - 2 * r), Y = y => H - r - (y - y0) / (y1 - y0) * (H - 2 * r);
  const f2 = v => v.toFixed(1), farben = ["var(--link)", "var(--gelb-tief)"];
  const schritt = p.klein || p.grob ? d => d <= 5 || p.grob && d <= 7 ? 1 : d <= 10 || p.grob && d <= 14 ? 2 : d <= 25 ? 5 : d <= 50 ? 10 : d <= 120 ? 20 : 50 : d => d <= 10 ? 1 : d <= 20 ? 2 : d <= 50 ? 5 : 10;
  const sx = schritt(x1 - x0), sy = schritt(y1 - y0);
  let s = "";
  if (!p.skizze) for (let x = Math.ceil(x0 / sx) * sx; x <= x1; x += sx) s += `<path d="M${X(x)} ${r}V${H - r}" stroke="var(--linie)"/>` + (x && !p.ohnezahlen ? `<text x="${X(x)}" y="${Math.min(H - 8, Y(Math.max(y0, 0)) + 15)}" text-anchor="middle">${x}</text>` : "");
  if (!p.skizze) for (let y = Math.ceil(y0 / sy) * sy; y <= y1; y += sy) s += `<path d="M${r} ${Y(y)}H${B - r}" stroke="var(--linie)"/>` + (y && !p.ohney && !p.ohnezahlen ? `<text x="${X(Math.max(x0, 0)) - 6}" y="${Y(y) + 4}" text-anchor="end">${y}</text>` : "");
  const w = p.werte || {}, Z = v => zahlVon(v, w);
  const reihe = (g, a, b) => Array.from({ length: 241 }, (_, k) => a + (b - a) * k / 240).map(x => [x, wert(g, x, w)]);
  if (p.flaeche) {
    const [a, b] = p.flaeche.map(Z), oben = reihe(p.graphen[0], a, b);
    const unten = p.graphen[1] ? reihe(p.graphen[1], a, b).reverse() : [[b, 0], [a, 0]];
    s += `<polygon points="${[...oben, ...unten].map(q => f2(X(q[0])) + "," + f2(Y(q[1]))).join(" ")}" fill="var(--gelb)" opacity=".45"/>`;
  }
  (p.vielecke || []).forEach(([ecken, art]) => s += `<polygon points="${ecken.map(q => f2(X(q[0])) + "," + f2(Y(q[1]))).join(" ")}" fill="${art === "leer" ? "none" : art === "blau" ? "var(--blau)" : "var(--gelb)"}" fill-opacity=".6" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round"/>`);
  if (p.stufen) {
    const [a, b, n] = p.stufen, d = (b - a) / n;
    for (let k = 0; k < n; k++) { const l = a + k * d, h = Math.min(wert(p.graphen[0], l, w), wert(p.graphen[0], l + d, w)); s += `<rect x="${f2(X(l))}" y="${f2(Y(h))}" width="${f2(X(l + d) - X(l))}" height="${f2(Y(0) - Y(h))}" fill="var(--gelb)" fill-opacity=".6" stroke="var(--ink)" stroke-width="1.4"/>`; }
  }
  (p.kreise || []).forEach(([a, b, k]) => s += `<circle cx="${f2(X(a))}" cy="${f2(Y(b))}" r="${f2(X(k) - X(0))}" fill="var(--gelb)" fill-opacity=".6" stroke="var(--ink)" stroke-width="2.2"/>`);
  (p.scheiben || []).forEach(([a, k]) => s += `<ellipse cx="${f2(X(a))}" cy="${f2(Y(0))}" rx="11" ry="${f2(Y(0) - Y(k))}" fill="var(--blau)" fill-opacity=".8" stroke="var(--ink)" stroke-width="1.8"/>`);
  if (!p.skizze) s += `<path d="M${r} ${Y(0)}H${B - r + 8}M${X(0)} ${H - r}V${r - 8}" stroke="var(--ink)" stroke-width="1.6"/>`;
  (p.strecken || []).forEach(([a, b, c, d, name, art]) => {
    const [ax, ay, bx, by] = [X(a), Y(b), X(c), Y(d)], mx = (ax + bx) / 2, my = (ay + by) / 2, waagerecht = Math.abs(by - ay) < 1, senkrecht = Math.abs(bx - ax) < 1;
    s += `<path d="M${f2(ax)} ${f2(ay)}L${f2(bx)} ${f2(by)}" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round"${art === "fest" ? "" : ' stroke-dasharray="7 6"'}/>`;
    if (name) s += senkrecht ? `<text class="name" x="${f2(mx + (art === "links" ? -8 : 8))}" y="${f2(my + 7)}" text-anchor="${art === "links" ? "end" : "start"}">${esc(name)}</text>`
      : `<text class="name" x="${f2(mx - (waagerecht ? 0 : 14 * Math.sign((by - ay) * (bx - ax)) * -1))}" y="${f2(my + (waagerecht && art !== "oben" ? 21 : -9))}" text-anchor="middle">${esc(name)}</text>`;
  });
  (p.winkel || []).forEach(([a, b, k, von, bis, name]) => {
    const P = (g, k) => f2(X(a) + k * Math.cos(g * Math.PI / 180)) + " " + f2(Y(b) - k * Math.sin(g * Math.PI / 180)), m = (von + bis) / 2;
    s += `<path d="M${P(von, k)}A${k} ${k} 0 0 0 ${P(bis, k)}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
    if (name === "·") { const [q, t] = P(m, k * .55).split(" "); s += `<circle cx="${q}" cy="${t}" r="2.4" fill="var(--ink)"/>`; }
    else if (name) { const [q, t] = P(m, k + 19).split(" "); s += `<text class="name" x="${q}" y="${+t + 7}" text-anchor="middle">${esc(name)}</text>`; }
  });
  (p.pfeile || []).forEach(([a, b, c, d, name], k) => s += pfeil(X(Z(a)), Y(Z(b)), X(Z(c)), Y(Z(d)), name, farben[k % 2]));
  (p.graphen || []).forEach((g, k) => {
    const a = g.punkte ? g.punkte[0][0] : g.von ?? x0, b = g.punkte ? g.punkte[g.punkte.length - 1][0] : g.bis ?? x1;
    const pts = g.punkte ? g.punkte.map(q => q.map(Z)) : reihe(g, a, b), farbe = g.gestrichelt ? "var(--gelb-tief)" : farben[(g.farbe ?? k) % 2];
    let d = "", an = false;
    for (const [x, y] of pts) { const drin = y >= y0 - .01 && y <= y1 + .01; if (drin) d += (an ? "L" : "M") + f2(X(x)) + " " + f2(Y(y)); an = drin; }
    s += `<path d="${d}" fill="none" stroke="${farbe}" stroke-width="${(g.gestrichelt ? 3 : 3.5) * (p.klein ? 1.6 : 1)}"${g.gestrichelt ? ' stroke-dasharray="9 7"' : ""} stroke-linejoin="round" stroke-linecap="round"/>`;
  });
  if (p.tangente !== undefined && p.graphen) {
    const g = p.graphen[0], t = Z(p.tangente), h = 1e-4, m = (wert(g, t + h, w) - wert(g, t - h, w)) / 2 / h, yt = wert(g, t, w);
    const ta = x => yt + m * (x - t);
    s += `<path d="M${f2(X(x0))} ${f2(Y(ta(x0)))}L${f2(X(x1))} ${f2(Y(ta(x1)))}" stroke="var(--gelb-tief)" stroke-width="2.5"/><circle cx="${f2(X(t))}" cy="${f2(Y(yt))}" r="6" fill="var(--gelb-tief)"/>`;
  }
  (p.marken || []).forEach(([a, b, name, dx, dy]) => {
    const mx = X(Z(a)), my = Y(Z(b));
    s += `<circle cx="${f2(mx)}" cy="${f2(my)}" r="5.5" fill="var(--ink)"/>${name ? `<text class="name" x="${f2(mx + (dx ?? 9))}" y="${f2(my + (dy ?? -9))}"${dx === undefined ? "" : ' text-anchor="middle"'}>${esc(name)}</text>` : ""}`;
  });
  (p.texte || []).forEach(([a, b, t]) => s += `<text class="name" x="${f2(X(a))}" y="${f2(Y(b) + 7)}" text-anchor="middle">${esc(t)}</text>`);
  if (!p.skizze) s += `<text x="${B - 4}" y="${Y(0) - 8}" text-anchor="end">${esc(p.xname || "x")}</text><text x="${X(0) + 8}" y="14">${esc(p.yname || "y")}</text>`;
  return `<svg class="plot" viewBox="0 0 ${B} ${H}" role="img" aria-label="Graph zur Aufgabe"><svg width="${B}" height="${H}" overflow="hidden">${s}</svg></svg>`;
}
// Antippen: Punkt im SVG (viewBox-Maße) als Koordinaten des Graphen, beim Histogramm [k, null] der getroffenen Säule
const SAEULE = p => ({ l: 46, b: (340 - 46 - 26) / p.saeulen.length });
function plotKoord(p, sx, sy) {
  if (p.saeulen) { const { l, b } = SAEULE(p), i = Math.floor((sx - l) / b); return i >= 0 && i < p.saeulen.length ? [(p.ab || 0) + i, null] : null; }
  const r = 26, [x0, x1] = p.x, [y0, y1] = p.y;
  return [x0 + (sx - r) / (340 - 2 * r) * (x1 - x0), y0 + (240 - r - sy) / (240 - 2 * r) * (y1 - y0)];
}
function plotPunkt(p, x, y) {
  if (p.saeulen) { const { l, b } = SAEULE(p); return [l + (x - (p.ab || 0) + .5) * b, null]; }
  const r = 26, [x0, x1] = p.x, [y0, y1] = p.y;
  return [r + (x - x0) / (x1 - x0) * (340 - 2 * r), y === null ? null : 240 - r - (y - y0) / (y1 - y0) * (240 - 2 * r)];
}
