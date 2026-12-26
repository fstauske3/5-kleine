// Lösung Schritt für Schritt: Rechnungen stehen handgeschrieben im Heft, Socki erklärt in der Sprechblase die Idee dahinter.
// Jede Aufgabe bringt ihren Lösungsweg mit: "weg": [[Heftzeile, Erklärung, Bild], …]. Das Bild (Angaben wie bei plot) ist freiwillig und wird unter die Zeile gezeichnet.
"use strict";

// Liefert [{ zeilen, sagt }]. Zeilen ohne eigene Erklärung erscheinen zusammen mit der Zeile davor, am Anfang mit der danach.
function loesungsschritte(a) {
  const weg = a.weg?.length ? a.weg : [["", a.erklaerung]], folge = a.typ === "reihenfolge", schritte = [];
  // Bei Reihenfolge-Aufgaben stehen die geordneten Schritte im Heft: jeder mit eigener Erklärung oder alle auf einmal
  const zeilen = folge ? a.schritte.map((s, k) => [`${k + 1}. ${s}`, weg.length > 1 ? weg[k][1] : k ? "" : weg[0][1], weg.length > 1 ? weg[k][2] : null]) : weg;
  let vorweg = [];
  for (const [zeile, sagt, bild] of zeilen) {
    const neu = [...(zeile ? [zeile] : []), ...(bild ? [{ bild }] : [])];
    if (sagt) { schritte.push({ zeilen: [...vorweg, ...neu], sagt }); vorweg = []; }
    else if (schritte.length) schritte.at(-1).zeilen.push(...neu);
    else vorweg.push(...neu);
  }
  return schritte;
}

// Gleichungsumformungen: "<-5> $3x=15$" heißt, dass die Zeile durch -5 auf beiden Seiten aus der Zeile davor entsteht, "<>" steht für Umformen ohne Rechenbefehl.
// Macht aus diesen Zeilen { marke, links, rechts, strich, block }. Der Rechenbefehl gehört wie im Heft hinter die Zeile davor.
function gleichungen(schritte) {
  const alle = schritte.flatMap(s => s.zeilen).filter(z => !z?.bild), befehl = z => /^<(.*?)> /.exec(z || "")?.[1];
  let i = 0, block = 0;
  for (const s of schritte) s.zeilen = s.zeilen.map(z => {
    if (z?.bild) return z;
    const davor = befehl(z), danach = befehl(alle[++i]);
    if (davor === undefined && danach === undefined) return z;
    if (davor === undefined) block++;
    const t = davor === undefined ? z : z.slice(davor.length + 3), m = /^([IV]+: )?\$([^$=>≈]*?)((?:=|>|\\approx).*)$/.exec(t);
    return { marke: davor === undefined ? m[1]?.trim() || "" : null, links: `$${m[2].trim()}$`, rechts: "$" + m[3].replace(/ (oder|und) \$/g, " $1\u00a0$$"), strich: danach || "", block };
  });
}
const PFEIL = '<span class="pfeil" role="img" aria-label="äquivalent"><svg viewBox="0 0 34 20" aria-hidden="true"><path d="M11 2 Q5 7 1.500 10 Q6 13 11 18.500 M23 1.500 Q29 7 32.500 10 Q28 14 22.500 18 M6 7.500 Q17 6.500 28 7 M6.500 13 Q17 13.500 27.500 12.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
// Rechenbefehl hinter dem Strich. Eine Wurzel ohne Inhalt wird gezeichnet, im Formelsatz fiele sie in sich zusammen
const rechenbefehl = b => {
  const w = /^\\sqrt(?:\[(\d)\])?\{\}$/.exec(b);
  return w ? `<span class="f wurzel" role="img" aria-label="${w[1] ? w[1] + ". " : ""}Wurzel">${w[1] ? `<sup>${w[1]}</sup>` : ""}<svg viewBox="0 0 26 22" aria-hidden="true"><path d="M1.500 13 L5 11 L9.500 20 L14 2.500 Q19 1.500 24.500 2.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>` : satz(`$${b}$`);
};
// Macht eine gesetzte Heftzeile zur Handschrift: Buchstaben aufrecht, sonst fehlt die Schrift. Das Integralzeichen wird gezeichnet
// und steht zwischen zwei Formelteilen, denn auf manchen Handys fehlt es im Formelsatz der Handschrift.
const INTEGRAL = '<svg viewBox="0 0 17 44" role="img" aria-label="Integral"><path d="M15.500 7 Q13.500 1 10.500 4.500 Q8.500 8 8.500 21 Q8.500 35 6.500 39 Q4 43.500 1.500 37.500" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function handschrift(zeile) {
  zeile.querySelectorAll("mi").forEach(m => m.setAttribute("mathvariant", "normal"));
  const formel = teile => { const m = document.createElementNS("http://www.w3.org/1998/Math/MathML", "math"), r = document.createElementNS(m.namespaceURI, "mrow"); r.setAttribute("displaystyle", "true"); r.append(...teile); m.append(r); return m; };
  for (const zeichen of [...zeile.querySelectorAll("mo")].filter(m => m.textContent === "∫")) {
    const term = zeichen.parentNode.localName === "msubsup" ? zeichen.parentNode : zeichen, reihe = term.parentNode, math = reihe.parentNode;
    if (math.localName !== "math") continue; // steckt in einem Bruch oder Ähnlichem
    const alle = [...reihe.childNodes], k = alle.indexOf(term), davor = alle.slice(0, k), danach = alle.slice(k + 1), box = document.createElement("span");
    box.className = "integral"; box.innerHTML = INTEGRAL;
    if (term !== zeichen) { const g = document.createElement("span"), [, unten, oben] = term.children; g.append(formel([oben]), formel([unten])); box.append(g); }
    math.replaceWith(...(davor.length ? [formel(davor)] : []), box, ...(danach.length ? [formel(danach)] : []));
  }
}
const gleichung = g => `<span class="marke">${g.marke === null ? PFEIL : esc(g.marke)}</span><span class="links">${satz(g.links)}</span><span class="rechts">${satz(g.rechts)}</span>${g.strich ? `<span class="strich"><i>|</i> ${rechenbefehl(g.strich)}</span>` : ""}`;
// Gleichheitszeichen und Umformungsstriche eines Blocks stehen untereinander. Misst alle Zeilen vorab, damit später nichts verrutscht.
function spalten(heft, schritte) {
  const probe = document.createElement("li"), maße = {};
  probe.className = "zeile gleichung probe";
  heft.append(probe);
  for (const g of schritte.flatMap(s => s.zeilen)) if (g?.links) {
    probe.innerHTML = gleichung(g);
    handschrift(probe);
    const b = k => Math.ceil(probe.querySelector(k)?.getBoundingClientRect().width || 0), m = maße[g.block] ??= { links: 0, rechts: 0, strich: 0 };
    m.links = Math.max(m.links, b(".links")); m.strich = Math.max(m.strich, b(".strich"));
    if (g.strich) m.rechts = Math.max(m.rechts, b(".rechts"));
  }
  probe.remove();
  return maße;
}

// Schreibt mehrere Zeilen nacheinander. sofort() zeigt den Rest ohne Schreiben. eile < 1 schreibt schneller
function schreibeAlle(zeilen, eile = 1) {
  let lauf = null, abbruch = false;
  zeilen.slice(1).forEach(z => z.style.visibility = "hidden");
  (async () => { for (const z of zeilen) { z.style.visibility = ""; if (abbruch) continue; lauf = schreibe(z, eile); await lauf.fertig; } })();
  return { sofort() { abbruch = true; zeilen.forEach(z => z.style.visibility = ""); lauf?.sofort(); } };
}

// Schreibt eine Zeile Wort für Wort von links nach rechts, ein Bleistift fährt mit. Liefert { fertig, sofort }.
function schreibe(zeile, eile = 1) {
  if (zeile.matches(".bild")) { // Bilder werden von links nach rechts aufgedeckt
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !zeile.animate) return { fertig: Promise.resolve(), sofort() {} };
    const l = zeile.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 900 * eile, easing: "ease-in-out" });
    return { fertig: Promise.race([l.finished.catch(() => {}), new Promise(r => setTimeout(r, 900 * eile + 600))]), sofort() { l.finish(); } };
  }
  const woerter = [];
  const zerlege = k => {
    for (const n of [...k.childNodes]) {
      if (n.nodeType === 3) {
        const teile = n.data.split(/(\s+)/).filter(Boolean).map(t => {
          if (/^\s+$/.test(t)) return document.createTextNode(t);
          const w = document.createElement("span"); w.className = "wort"; w.textContent = t; woerter.push(w); return w;
        });
        n.replaceWith(...teile);
      } else if (n.nodeType === 1) { if (n.matches(".strich")) continue; if (n.matches(".f, .marker, .pfeil")) woerter.push(n); else zerlege(n); }
    }
  };
  zerlege(zeile);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !zeile.animate) return { fertig: Promise.resolve(), sofort() {} };
  const rand = zeile.getBoundingClientRect(), kaesten = woerter.map(w => w.getBoundingClientRect());
  const breite = kaesten.reduce((s, r) => s + r.width, 0) || 1, tempo = Math.min(11, 3800 / breite) * eile, laeufe = [], weg = [];
  let t = 0;
  woerter.forEach((w, k) => {
    const r = kaesten[k], dauer = Math.max(110 * eile, r.width * tempo);
    laeufe.push(w.animate([{ clipPath: "inset(-30% 100% -30% -4%)" }, { clipPath: "inset(-30% -4% -30% -4%)" }], { duration: dauer, delay: t, fill: "backwards" }));
    // Der Stift wippt beim Schreiben, bei Brüchen und Vektoren über die ganze Höhe
    const n = Math.max(2, Math.round(r.width / 6));
    for (let i = 0; i <= n; i++) weg.push([t + dauer * i / n, r.left - rand.left + r.width * i / n, r.top - rand.top + r.height * (i % 2 ? .38 : .74)]);
    t += dauer + 60 * eile;
  });
  const stift = document.createElement("span");
  stift.className = "stift"; stift.setAttribute("aria-hidden", "true");
  stift.innerHTML = '<svg viewBox="0 0 40 40"><path d="M2 38 L6 26 L28 4 L36 12 L14 34 Z" fill="#fff06a" stroke="#111" stroke-width="2.4" stroke-linejoin="round"/><path d="M6 26 L14 34 M23 9 L31 17" fill="none" stroke="#111" stroke-width="2.4"/><path d="M2 38 L4 32 L8 36 Z" fill="#111"/></svg>';
  zeile.append(stift);
  laeufe.push(stift.animate(weg.map(([z, x, y]) => ({ offset: Math.min(1, z / t), transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` })), { duration: t, fill: "both" }));
  const sofort = () => laeufe.forEach(l => { try { l.finish(); } catch { /* schon weg */ } });
  // Im Hintergrund hält der Browser Animationen an, die Zeile steht trotzdem irgendwann da
  const fertig = Promise.race([Promise.allSettled(laeufe.map(l => l.finished)), new Promise(r => setTimeout(r, t + 600))]).then(() => { sofort(); stift.remove(); });
  return { fertig, sofort };
}
