// Lösung Schritt für Schritt: Rechnungen stehen handgeschrieben im Heft, Socki erklärt in der Sprechblase die Idee dahinter.
// Jede Aufgabe bringt ihren Lösungsweg mit: "weg": [[Heftzeile, Erklärung], …]
"use strict";

// Liefert [{ zeilen, sagt }]. Zeilen ohne eigene Erklärung erscheinen zusammen mit der Zeile davor, am Anfang mit der danach.
function loesungsschritte(a) {
  const weg = a.weg?.length ? a.weg : [["", a.erklaerung]], folge = a.typ === "reihenfolge", schritte = [];
  // Bei Reihenfolge-Aufgaben stehen die geordneten Schritte im Heft: jeder mit eigener Erklärung oder alle auf einmal
  const zeilen = folge ? a.schritte.map((s, k) => [`${k + 1}. ${s}`, weg.length > 1 ? weg[k][1] : k ? "" : weg[0][1]]) : weg;
  let vorweg = [];
  for (const [zeile, sagt] of zeilen) {
    const neu = zeile ? [zeile] : [];
    if (sagt) { schritte.push({ zeilen: [...vorweg, ...neu], sagt }); vorweg = []; }
    else if (schritte.length) schritte.at(-1).zeilen.push(...neu);
    else vorweg.push(...neu);
  }
  return schritte;
}

// Schreibt mehrere Zeilen nacheinander. sofort() zeigt den Rest ohne Schreiben
function schreibeAlle(zeilen) {
  let lauf = null, abbruch = false;
  zeilen.slice(1).forEach(z => z.style.visibility = "hidden");
  (async () => { for (const z of zeilen) { z.style.visibility = ""; if (abbruch) continue; lauf = schreibe(z); await lauf.fertig; } })();
  return { sofort() { abbruch = true; zeilen.forEach(z => z.style.visibility = ""); lauf?.sofort(); } };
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
