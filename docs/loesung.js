// Lösung Schritt für Schritt: Rechnungen stehen handgeschrieben im Heft, Merksätze spricht Socki in der Sprechblase.
// Die Schritte entstehen aus der Erklärung der Aufgabe, eigene Texte sind nicht nötig.
"use strict";

// Zerlegt an einem Muster, aber nie innerhalb einer Formel ($...$)
const teileText = (t, muster) => {
  const formeln = [], platz = t.replace(/\$[^$]*\$/g, f => `\u0001${formeln.push(f) - 1}\u0002`);
  return platz.split(muster).map(x => x.replace(/\u0001(\d+)\u0002/g, (_, k) => formeln[k]).trim()).filter(Boolean);
};
// Eine Gleichungskette a = b = c wird zu a = b und darunter = c
function kette(f) {
  const s = f.slice(1, -1), teile = [];
  if (/[<>]|\\(le|ge|ne|approx|to)(?![a-z])/.test(s)) return [f];
  let tiefe = 0, ab = 0, gleich = 0;
  for (let i = 0; i < s.length; i++) {
    if ("{([".includes(s[i])) tiefe++; else if ("})]".includes(s[i])) tiefe--;
    else if (s[i] === "=" && tiefe === 0 && i > 0 && gleich++) { teile.push(s.slice(ab, i)); ab = i; }
  }
  return [...teile, s.slice(ab)].map(x => `$${x.trim()}$`);
}
// Liefert [{ zeile, sagt }]. zeile: Text mit Formeln für das Heft, sagt: Kommentar von Socki (oder leer)
function loesungsschritte(erklaerung) {
  const schritte = []; let vorweg = [];
  for (const satzteil of teileText(erklaerung, /(?<=[.!?])\s+(?=[A-ZÄÖÜ„\u0001])/)) {
    const rechnung = /\$[^$]*([=<>]|\\(le|ge|ne|approx|to)(?![a-z]))[^$]*\$/.test(satzteil), ohne = satzteil.replace(/\$[^$]*\$/g, "");
    // Lange Sätze mit einer kleinen Formel darin sind Kommentare, keine Rechnung
    if (!rechnung || ohne.length > 62) {
      if (schritte.length) schritte.at(-1).sagt.push(satzteil); else vorweg.push(satzteil);
      continue;
    }
    let rest = satzteil.replace(/[.]$/, "");
    const kopf = /^([^$:]{4,70}):\s+(?=\$)/.exec(rest), sagt = [...vorweg];
    vorweg = [];
    if (kopf) { sagt.push(kopf[1] + "."); rest = rest.slice(kopf[0].length); }
    const zeilen = teileText(rest, /,\s+(?=also\s)|\s+(?=\u0001\d+\u0002)(?<=\u0002\s+)/).flatMap(z => /^\$[^$]*\$$/.test(z) ? kette(z) : [z]);
    zeilen.forEach((z, k) => schritte.push({ zeile: z, sagt: k ? [] : sagt }));
  }
  // Ohne Rechnung wird die Begründung selbst aufgeschrieben, den letzten von mehreren Sätzen sagt Socki
  if (!schritte.length) for (const s of vorweg.length > 1 ? vorweg.splice(0, vorweg.length - 1) : vorweg.splice(0)) schritte.push({ zeile: s, sagt: [] });
  return { schritte: schritte.map(s => ({ zeile: s.zeile, sagt: s.sagt.join(" ") })), vorweg: vorweg.join(" ") };
}

// Schreibt eine Zeile Wort für Wort von links nach rechts, ein Bleistift fährt mit. Liefert { fertig, sofort }.
function schreibe(zeile) {
  const woerter = [];
  const zerlege = k => {
    for (const n of [...k.childNodes]) {
      if (n.nodeType === 3) {
        const teile = n.data.split(/(\s+)/).filter(Boolean).map(t => {
          if (/^\s+$/.test(t)) return document.createTextNode(t);
          const w = document.createElement("span"); w.className = "wort"; w.textContent = t; woerter.push(w); return w;
        });
        n.replaceWith(...teile);
      } else if (n.nodeType === 1) { if (n.matches(".f, .marker")) woerter.push(n); else zerlege(n); }
    }
  };
  zerlege(zeile);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !zeile.animate) return { fertig: Promise.resolve(), sofort() {} };
  const rand = zeile.getBoundingClientRect(), kaesten = woerter.map(w => w.getBoundingClientRect());
  const breite = kaesten.reduce((s, r) => s + r.width, 0) || 1, tempo = Math.min(11, 3800 / breite), laeufe = [], weg = [];
  let t = 0;
  woerter.forEach((w, k) => {
    const r = kaesten[k], dauer = Math.max(110, r.width * tempo);
    laeufe.push(w.animate([{ clipPath: "inset(-30% 100% -30% -4%)" }, { clipPath: "inset(-30% -4% -30% -4%)" }], { duration: dauer, delay: t, fill: "backwards" }));
    // Der Stift wippt beim Schreiben, bei Brüchen und Vektoren über die ganze Höhe
    const n = Math.max(2, Math.round(r.width / 6));
    for (let i = 0; i <= n; i++) weg.push([t + dauer * i / n, r.left - rand.left + r.width * i / n, r.top - rand.top + r.height * (i % 2 ? .38 : .74)]);
    t += dauer + 60;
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
