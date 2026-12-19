"use strict";
{
const app = document.getElementById("app");
const $ = (s, w = app) => w.querySelector(s), $$ = (s, w = app) => [...w.querySelectorAll(s)];

/* ---------- Login-Codes: Kursbuchstabe + 4 Zufallszeichen + Prüfzeichen ---------- */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const KURS = { E: "E", G: "Q1gA", A: "Q1eA", Q: "Q2gA" };
const pruef = r => ALPHABET[[...r].reduce((s, c, k) => s + ALPHABET.indexOf(c) * (k + 2), 0) % 31];
function leseCode(t) {
  const c = t.toUpperCase().replace(/[^0-9A-Z]/g, "");
  return c.length === 6 && [...c].every(z => ALPHABET.includes(z)) && KURS[c[0]] && pruef(c.slice(0, 5)) === c[5] ? c : null;
}

/* ---------- Speicher: nur auf diesem Gerät ---------- */
const lies = (k, sonst) => { try { return JSON.parse(localStorage.getItem(k)) ?? sonst; } catch { return sonst; } };
const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privater Modus */ } };
let code = leseCode(lies("5k-code", "") || ""), stand, verzeichnis;
const ladeStand = () => stand = lies("5k-stand-" + code, { xp: 0, sets: {}, tage: [] });
const sichere = () => schreib("5k-stand-" + code, stand);

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const heute = () => iso(new Date());
const datum = s => { const [j, m, t] = s.split("-").map(Number); return new Date(j, m - 1, t); };
function serie() {
  const t = new Set(stand.tage), d = new Date();
  if (!t.has(iso(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (t.has(iso(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const mische = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

async function hole(pfad) {
  const r = await fetch("aufgaben/" + pfad, { cache: "no-cache" });
  if (!r.ok) throw new Error(pfad + ": " + r.status);
  return r.json();
}

const flamme = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 1c1 5 7 7 7 14a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 2 4 2-3 1-6 3-10z" fill="#ffa23d" stroke="#111" stroke-width="1.4"/><path d="M12 12c2 2 4 3 4 6a4 4 0 0 1-8 0c0-3 3-3 4-6z" fill="#ffe08a"/></svg>`;
const stern = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l3.3 7 7.7.9-5.700 5.200 1.500 7.600L12 18l-6.800 3.700 1.500-7.600L1 8.900 8.700 8z" fill="#fff06a" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

/* ---------- Anmeldung ---------- */
function zeigeLogin() {
  app.innerHTML = `<form class="login"><h1><span class="marker">5-Kleine</span></h1><p>Jeden Tag fünf kleine Matheaufgaben, passend zum Unterricht.</p>
  ${figur()}<div class="zettel"><label for="code">Dein Login-Code</label><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" placeholder="XXXX-XX">
  <p class="fehler" role="alert"></p><button class="knopf">Los geht’s</button>
  <p class="klein">Dein Fortschritt bleibt nur auf diesem Gerät. Gib hier nie deinen Namen ein.</p></div></form>`;
  $("form").onsubmit = e => {
    e.preventDefault();
    const c = leseCode($("#code").value);
    if (!c) { $(".fehler").textContent = "Dieser Code stimmt nicht. Prüfe ihn noch einmal."; return; }
    code = c; schreib("5k-code", c); start();
  };
}

/* ---------- Startseite ---------- */
async function start() {
  if (!code) return zeigeLogin();
  ladeStand();
  try { verzeichnis = await hole("index.json"); }
  catch { return meldung("Die Aufgaben lassen sich gerade nicht laden. Prüfe deine Internetverbindung."); }
  zeigeStart();
}
function meldung(t) {
  app.innerHTML = `<div class="ende"><h2>${esc(t)}</h2>${figur("oje")}<button class="knopf">Nochmal versuchen</button></div>`;
  $("button").onclick = start;
}
function zeigeStart(alleZeigen = false) {
  const k = verzeichnis.kurse[KURS[code[0]]], jetzt = heute();
  const alle = k.tage.filter(t => t.datum <= jetzt).sort((a, b) => b.datum.localeCompare(a.datum));
  const tage = alleZeigen ? alle : alle.slice(0, 7);
  // Solange es kaum vergangene Tage gibt, zeigt der Pfad die nächsten als gesperrt an.
  const bald = tage.length < 2 ? k.tage.filter(t => t.datum > jetzt).sort((a, b) => a.datum.localeCompare(b.datum)).slice(0, 2) : [];
  const versatz = [0, 46, 78, 46, 0, 46, 78];
  const gestern = new Date(); gestern.setDate(gestern.getDate() - 1);
  const tagname = d => d === jetzt ? "Heute" : d === iso(gestern) ? "Gestern" : datum(d).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  app.innerHTML = `<header class="kopf"><div class="reihe"><div class="werte"><span title="Serie">${flamme}${serie()} ${serie() === 1 ? "Tag" : "Tage"}</span><span title="Punkte">${stern}${stand.xp} XP</span></div><button id="abmelden">Abmelden</button></div>
  <div class="reihe"><div><h1>${esc(k.name)}</h1><p><span class="marker">${esc(k.thema)}</span></p></div>${figur()}</div></header>
  <ul class="pfad">${tage.map((t, i) => { const s = stand.sets[t.datum]; return `<li class="${i ? "" : "heute"} ${s ? "fertig" : ""}" style="--v:${versatz[i % 7]}">
    <button class="punkt" data-d="${esc(t.datum)}" aria-label="${esc(t.titel)} starten">${s ? "✓" : "5"}</button><div><b>${esc(t.titel)}</b><span class="leise">${tagname(t.datum)}${s ? `, ${s.richtig} von ${s.von} auf Anhieb` : ""}</span></div></li>`; }).join("")}${bald.map((t, i) => `<li class="bald" style="--v:${versatz[tage.length + i]}"><span class="punkt" aria-hidden="true"><svg viewBox="0 0 24 24" width="26"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="3"/><rect x="4" y="10" width="16" height="12" rx="3" fill="currentColor"/></svg></span><div><b>${esc(t.titel)}</b><span class="leise">Ab ${tagname(t.datum)}</span></div></li>`).join("")}</ul>
  ${tage.length < alle.length ? '<button class="aeltere">Ältere Tage anzeigen</button>' : ""}
  <div class="mix">${tage.length ? `<button class="knopf" id="mix">Wiederholungsmix starten</button><p class="leise" style="text-align:center">Fünf zufällige Aufgaben aus allen bisherigen Tagen</p>` : "<p>Für deinen Kurs gibt es noch keine Aufgaben.</p>"}</div>`;
  if (!alleZeigen) scrollTo(0, 0);
  if ($(".aeltere")) $(".aeltere").onclick = () => zeigeStart(true);
  const lade = async f => { try { await f(); } catch (e) { console.error(e); meldung("Diese Aufgaben lassen sich gerade nicht laden."); } };
  const pfad = t => `${KURS[code[0]]}/${t}.json`;
  $$("button.punkt").forEach(b => b.onclick = () => lade(async () => uebung((await hole(pfad(b.dataset.d))).aufgaben, b.dataset.d)));
  if ($("#mix")) $("#mix").onclick = () => lade(async () => uebung(await mix(alle.map(t => pfad(t.datum))), null));
  $("#abmelden").onclick = () => frage("Abmelden?", "Merke dir vorher deinen Code: " + code.slice(0, 4) + "-" + code.slice(4) + ". Mit ihm findest du deinen Fortschritt auf diesem Gerät wieder.", "Abmelden", () => { code = null; schreib("5k-code", ""); zeigeLogin(); });
}
// Fünf Aufgaben aus möglichst verschiedenen Tagen. Tage, die offline fehlen, werden übersprungen.
async function mix(pfade) {
  const aus = [], proTag = Math.ceil(5 / pfade.length);
  for (const p of mische(pfade)) {
    if (aus.length >= 5) break;
    try { aus.push(...mische((await hole(p)).aufgaben).slice(0, proTag)); } catch (e) { console.warn(e); }
  }
  if (!aus.length) throw new Error("Keine Aufgaben für den Mix");
  return mische(aus.slice(0, 5));
}
function frage(titel, text, ja, tun) {
  const d = document.createElement("dialog");
  d.innerHTML = `<h2>${esc(titel)}</h2><p>${esc(text)}</p><button class="knopf" id="nein">Zurück</button><button class="knopf still" id="ja">${esc(ja)}</button>`;
  document.body.append(d);
  d.onclose = () => d.remove();
  $("#nein", d).onclick = () => d.close();
  $("#ja", d).onclick = () => { d.close(); tun(); };
  d.showModal();
}

/* ---------- Übung ---------- */
function zahlAus(t) {
  t = t.replace(/−/g, "-").replace(/,/g, ".");
  if (!/^-?\d*\.?\d+(\/\d*\.?\d+)?$/.test(t)) return NaN;
  const [a, b] = t.split("/").map(Number);
  return b === undefined ? a : a / b;
}
const alsText = v => String(Math.round(v * 1000) / 1000).replace(".", ",").replace("-", "−");

function uebung(aufgaben, set) {
  const schlange = aufgaben.map(a => ({ a, neu: true })), von = aufgaben.length;
  let fertig = 0, richtig = 0, xp = 0, taste = null;

  function weiter() {
    if (!schlange.length) return schluss();
    const { a, neu } = schlange[0];
    let pruefe = null, geprueft = false;
    app.innerHTML = `<div class="leiste"><button aria-label="Übung verlassen">✕</button><div class="balken" role="progressbar" aria-valuemin="0" aria-valuemax="${von}" aria-valuenow="${fertig}"><i style="width:${fertig / von * 100}%"></i></div></div>
    <main class="aufgabe">${neu ? "" : '<p class="leise">Noch einmal, jetzt klappt es!</p>'}<div class="frage">${satz(a.frage)}</div>${a.plot ? plot(a.plot) : ""}<div class="feld" style="display:contents"></div></main>
    <footer class="fuss"><button class="knopf" disabled>Prüfen</button></footer>`;
    scrollTo(0, 0);
    $(".leiste button").onclick = () => frage("Übung verlassen?", "Dein Fortschritt in dieser Übung geht verloren.", "Verlassen", () => { taste = null; zeigeStart(); });
    const feld = $(".feld"), knopf = $(".fuss .knopf");
    const bereit = f => { pruefe = f; knopf.disabled = !f; };

    function auswertung(ok, loesung) {
      geprueft = true;
      schlange.shift();
      if (ok) { fertig++; xp += neu ? 10 : 5; if (neu) richtig++; } else schlange.push({ a, neu: false });
      $(".balken i").style.width = fertig / von * 100 + "%";
      $$("button", feld).forEach(b => b.disabled = true);
      const f = $(".fuss");
      f.className = "fuss " + (ok ? "ok" : "nein");
      f.innerHTML = `${figur(ok ? "jubel" : "oje")}<div role="status"><h2><span class="marker">${ok ? "Richtig!" : "Noch nicht ganz"}</span></h2>${!ok && loesung ? `<p><b>Lösung:</b> ${loesung}</p>` : ""}<p>${satz(a.erklaerung)}</p></div><button class="knopf ${ok ? "gut" : "schlecht"}">Weiter</button>`;
      $("button", f).onclick = weiter;
      $("button", f).focus({ preventScroll: true });
    }
    knopf.onclick = () => pruefe && pruefe();
    taste = null;

    if (a.typ === "wahl") {
      feld.innerHTML = `<div class="optionen">${mische(a.optionen.map((o, i) => [o, i])).map(([o, i]) => `<button class="karte" aria-pressed="false" data-i="${i}">${satz(o)}</button>`).join("")}</div>`;
      const karten = $$(".karte", feld);
      karten.forEach(b => b.onclick = () => {
        karten.forEach(x => x.setAttribute("aria-pressed", x === b));
        bereit(() => {
          const ok = +b.dataset.i === a.richtig;
          b.classList.add(ok ? "ok" : "nein");
          karten.find(x => +x.dataset.i === a.richtig).classList.add("ok");
          auswertung(ok, satz(a.optionen[a.richtig]));
        });
      });
    } else if (a.typ === "zahl") {
      let t = "";
      feld.innerHTML = `<div class="anzeige" aria-live="polite"><span>&nbsp;</span>${a.einheit ? `<small>${satz(a.einheit)}</small>` : ""}</div>
      <div class="tasten">${["7", "8", "9", "−", "⌫", "4", "5", "6", ",", "/", "1", "2", "3", "0"].map(z => `<button class="${z === "0" ? "doppelt" : ""}" aria-label="${{ "⌫": "Löschen", "/": "Bruchstrich", "−": "Minus", ",": "Komma" }[z] || z}" data-z="${z}">${z}</button>`).join("")}</div>`;
      taste = z => {
        if (geprueft) return;
        if (z === "⌫") t = t.slice(0, -1); else if (t.length < 10) t += z;
        $(".anzeige span").textContent = t || "\u00a0";
        bereit(Number.isFinite(zahlAus(t)) ? () => auswertung(Math.abs(zahlAus(t) - a.antwort) <= (a.toleranz ?? 0.005) + 1e-9, satz(a.loesung || "$" + alsText(a.antwort).replace("−", "-") + "$") + (a.einheit ? " " + satz(a.einheit) : "")) : null);
      };
      $$(".tasten button", feld).forEach(b => b.onclick = () => taste(b.dataset.z));
    } else if (a.typ === "reihenfolge") {
      const soll = a.schritte, gelegt = [], vorrat = mische(soll.map((_, i) => i));
      const male = () => {
        const karte = i => `<button class="karte" data-i="${i}">${satz(soll[i])}</button>`;
        feld.innerHTML = `<div class="ablage" aria-label="Deine Reihenfolge">${gelegt.map(karte).join("") || '<span class="leise">Tippe die Schritte in der richtigen Reihenfolge an.</span>'}</div><div class="vorrat">${vorrat.filter(i => !gelegt.includes(i)).map(karte).join("")}</div>`;
        $$(".karte", feld).forEach(b => b.onclick = () => { const i = +b.dataset.i, p = gelegt.indexOf(i); p < 0 ? gelegt.push(i) : gelegt.splice(p, 1); male(); });
        bereit(gelegt.length < soll.length ? null : () => {
          // gleichlautende Schritte dürfen vertauscht sein
          const ok = gelegt.every((i, k) => soll[i] === soll[k]);
          $$(".ablage .karte", feld).forEach((b, k) => b.classList.add(soll[gelegt[k]] === soll[k] ? "ok" : "nein"));
          auswertung(ok, soll.map((s, k) => `<span class="schritt">${k + 1}. ${satz(s)}</span>`).join(""));
        });
      };
      male();
    } else if (a.typ === "paare") {
      const L = mische(a.paare.map((_, i) => i)), R = mische(a.paare.map((_, i) => i));
      feld.innerHTML = `<div class="paare">${L.map((l, k) => `<button class="karte" aria-pressed="false" data-s="0" data-i="${l}">${satz(a.paare[l][0])}</button><button class="karte" aria-pressed="false" data-s="1" data-i="${R[k]}">${satz(a.paare[R[k]][1])}</button>`).join("")}</div>`;
      let wahl = null, fehler = 0, offen = a.paare.length;
      $$(".karte", feld).forEach(b => b.onclick = () => {
        if (!wahl || wahl.dataset.s === b.dataset.s) {
          if (wahl) wahl.setAttribute("aria-pressed", false);
          wahl = wahl === b ? null : b;
          if (wahl) b.setAttribute("aria-pressed", true);
          return;
        }
        const w = wahl; wahl = null;
        w.setAttribute("aria-pressed", false);
        if (w.dataset.i === b.dataset.i) {
          [w, b].forEach(x => { x.classList.add("ok", "weg"); x.disabled = true; });
          if (!--offen) auswertung(fehler === 0, fehler ? "Alle Paare gefunden, aber mit Fehlversuch. Die Aufgabe kommt noch einmal." : "");
        } else {
          fehler++;
          [w, b].forEach(x => { x.classList.add("nein"); setTimeout(() => x.classList.remove("nein"), 600); });
        }
      });
      knopf.hidden = true;
    } else throw new Error("Unbekannter Aufgabentyp: " + a.typ);
  }

  function schluss() {
    taste = null;
    const perfekt = richtig === von;
    if (perfekt) xp += 10;
    const schon = set && stand.sets[set];
    if (schon) xp = Math.ceil(xp / 2); // Wiederholung bringt halbe Punkte
    stand.xp += xp;
    if (set && (!schon || schon.richtig < richtig)) stand.sets[set] = { richtig, von };
    if (!stand.tage.includes(heute())) stand.tage.push(heute());
    sichere();
    app.innerHTML = `<div class="ende"><h1><span class="marker">${perfekt ? "Alles auf Anhieb!" : "Geschafft!"}</span></h1>${figur("jubel")}
    <div class="ergebnis"><div><b>+${xp}</b>Punkte</div><div><b>${richtig}/${von}</b>auf Anhieb</div><div><b>${serie()}</b>${serie() === 1 ? "Tag" : "Tage"} Serie</div></div><button class="knopf">Fertig</button></div>`;
    $("button").onclick = () => zeigeStart();
    scrollTo(0, 0);
  }
  document.onkeydown = e => {
    if (!taste || document.querySelector("dialog") || e.ctrlKey || e.metaKey) return;
    const z = { Backspace: "⌫", "-": "−", ".": "," }[e.key] || e.key;
    if (/^[0-9,/−⌫]$/.test(z)) { e.preventDefault(); taste(z); }
    else if (e.key === "Enter" && document.activeElement === document.body) $(".fuss .knopf")?.click();
  };
  weiter();
}

start();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
