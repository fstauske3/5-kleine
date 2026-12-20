"use strict";
// Kurze Klänge, direkt im Browser erzeugt, ohne Audiodateien.
// Jede Note: [Start in s, Frequenz in Hz, Dauer in s, Lautstärke]
const KLANG = {
  richtig: [[0, 659, .16, .5], [.09, 988, .34, .5]],
  falsch: [[0, 262, .2, .5], [.13, 220, .34, .45]],
  paar: [[0, 784, .14, .35]],
  // Abschluss: alles richtig, mindestens 60 %, darunter
  perfekt: [[0, 523, .2, .42], [.12, 659, .2, .42], [.24, 784, .2, .42], [.36, 1047, .75, .42], [.36, 784, .75, .25], [.36, 659, .75, .22], [.62, 1319, .6, .22]],
  gut: [[0, 523, .22, .45], [.14, 659, .22, .45], [.28, 784, .6, .45]],
  weiter: [[0, 392, .26, .45], [.18, 440, .26, .45], [.36, 523, .55, .42]],
  socki: [[0, 392, .16, .42], [.12, 523, .16, .42], [.24, 659, .16, .42], [.36, 784, .3, .42], [.58, 659, .16, .4], [.7, 1047, .9, .42], [.7, 784, .9, .25], [.7, 659, .9, .22]]
};
function spieleNoten(ctx, name, ab = ctx.currentTime) {
  for (const [start, hz, dauer, laut] of KLANG[name]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ab + start;
    o.type = "triangle";
    o.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(laut * .5, t + .012);
    g.gain.exponentialRampToValueAtTime(.0005, t + dauer);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dauer + .02);
  }
}
let tonAn = true, tonWerk = null;
function klang(name) {
  if (!tonAn) return;
  try { // Ohne Ton läuft die App einfach weiter
    tonWerk ??= new (window.AudioContext || window.webkitAudioContext)();
    if (tonWerk.state === "running") spieleNoten(tonWerk, name);
    else tonWerk.resume().then(() => spieleNoten(tonWerk, name)).catch(() => {});
  } catch { /* kein Ton möglich */ }
}
const tonBild = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/>${tonAn ? '<path d="M15.500 9c1.600 1.800 1.600 4.200 0 6M18.200 6.500c3 3.200 3 7.800 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`;
const tonKnopf = () => `<button class="ton" aria-label="${tonAn ? "Ton ausschalten" : "Ton einschalten"}">${tonBild()}</button>`;
