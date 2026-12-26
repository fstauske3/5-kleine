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
let code = leseCode(lies("5k-code", "") || ""), stand, verzeichnis, sockis = [], plan = {};
// sets: Ergebnisse im Lernpfad, taeglich: Ergebnisse der 5 Kleinen, tage: Übungstage für die Serie, merk: Merkliste,
// nochmal: eigene Fehler, die später noch einmal kommen, eigene: welche davon heute dran sind
tonAn = lies("5k-ton", true);
const ladeStand = () => stand = { sets: {}, tage: [], taeglich: {}, merk: [], nochmal: [], ...lies("5k-stand-" + code, {}) };
// 1 XP je Aufgabe der 5 Kleinen, die auf Anhieb richtig war. Lernpfade und Mix zählen nicht.
const xp = () => Object.values(stand.taeglich).reduce((s, t) => s + t.richtig, 0);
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
  // Nach 10 Sekunden aufgeben, sonst wartet die App ohne Ende
  const stopp = new AbortController(), uhr = setTimeout(() => stopp.abort(), 10000);
  try {
    const r = await fetch("aufgaben/" + pfad, { cache: "no-cache", signal: stopp.signal });
    if (!r.ok) throw new Error(pfad + ": " + r.status);
    const d = await r.json();
    // Jede Aufgabe weiß, aus welcher Datei sie kommt. Das braucht die Merkliste
    if (Array.isArray(d.aufgaben)) d.aufgaben.forEach(a => a.ort = pfad.replace(".json", ""));
    return d;
  } finally { clearTimeout(uhr); }
}

const flamme = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 1c1 5 7 7 7 14a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 2 4 2-3 1-6 3-10z" fill="#ffa23d" stroke="#111" stroke-width="1.4"/><path d="M12 12c2 2 4 3 4 6a4 4 0 0 1-8 0c0-3 3-3 4-6z" fill="#ffe08a"/></svg>`;
const stern = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l3.3 7 7.7.9-5.700 5.200 1.500 7.600L12 18l-6.800 3.700 1.500-7.600L1 8.900 8.700 8z" fill="#fff06a" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

/* ---------- Anmeldung ---------- */
function zeigeLogin() {
  anzug = "";
  app.innerHTML = `<form class="login"><h1><span class="marker">5-Kleine</span></h1><p>Jeden Tag fünf kleine Matheaufgaben, passend zum Unterricht.</p>
  ${figur()}<div class="zettel"><label for="code">Dein Login-Code</label><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" placeholder="XXXX-XX">
  <p class="fehler" role="alert"></p><button class="knopf">Los geht’s</button>
  <p class="klein">Dein Fortschritt bleibt nur auf diesem Gerät. Gib hier nie deinen Namen ein.</p></div><button type="button" class="nachsehen holen" id="holen">Neues Gerät? Fortschritt wiederherstellen</button></form>`;
  $("#holen").onclick = sicherungEinfuegen;
  $("form").onsubmit = e => {
    e.preventDefault();
    const c = leseCode($("#code").value);
    if (!c) { $(".fehler").textContent = "Dieser Code stimmt nicht. Prüfe ihn noch einmal."; return; }
    code = c; schreib("5k-code", c); start();
  };
}

/* ---------- Startseite mit den Reitern Heute, Lernpfade und Profil ---------- */
let reiter = "heute", bereich = null, gezeigt = "";
async function start() {
  if (!code) return zeigeLogin();
  ladeStand();
  const planung = hole("plan.json").catch(() => ({}));
  try { verzeichnis = await hole("index.json"); }
  catch { return meldung("Die Aufgaben lassen sich gerade nicht laden. Prüfe deine Internetverbindung."); }
  sockis = await hole("../sockis/index.json").catch(() => []);
  plan = await planung;
  zieheAn(stand.socki);
  zeigeStart();
}
/* ---------- Sockis: Wer in einer Woche an allen 7 Tagen die 5 Kleinen macht, bekommt den Socki dieser Woche ---------- */
// farbe: klassischer Socki mit anderem Shirt, sonst ein gemaltes Bild. frei: ohne Wochenaufgabe für alle da
const sockiBild = s => s.farbe || `sockis/${s.id}.png`;
// wochen: Socki steht mehrere Wochen hintereinander bereit, eine volle davon genügt
const sockiWochen = s => Array.from({ length: s.wochen || 1 }, (_, i) => plusTage(s.woche, 7 * i));
const sockiEnde = s => plusTage(sockiWochen(s).pop(), 6);
const sockiTage = mo => stand.tage.filter(t => t >= mo && t <= plusTage(mo, 6)).length;
// start: Die App beginnt mitten in der Woche ab diesem Montag, dann genügen so viele Tage wie bei "tage" steht, z. B. { "ab": "2027-01-04", "tage": 4 }
const sockiSoll = (s, mo) => s.start?.ab === mo ? s.start.tage : 7;
const istFrei = s => !!s.frei || sockiWochen(s).some(mo => sockiTage(mo) >= sockiSoll(s, mo));
function zieheAn(id) {
  const s = sockis.find(s => s.id === id && istFrei(s));
  anzug = s ? esc(sockiBild(s)) : "";
}
const langesDatum = d => datum(d).toLocaleDateString("de-DE", { day: "numeric", month: "long" });
function sockiStatus(s, tag) {
  if (s.frei) return "Für alle da";
  if (istFrei(s)) return "Freigeschaltet";
  const wochen = sockiWochen(s), mo = wochen.filter(w => w <= tag).pop() || s.woche, n = sockiTage(mo), ende = plusTage(mo, 6), weiter = wochen.find(w => w > tag), soll = sockiSoll(s, mo);
  if (tag < s.woche) return `${s.woche === plusTage(tag, 1) ? "Ab morgen" : "Ab " + langesDatum(s.woche)}: ${soll} Tage mitmachen`;
  if (tag > ende) return "Woche bis " + langesDatum(ende);
  const rest = tagNummer(ende) - tagNummer(tag) + (stand.tage.includes(tag) ? 0 : 1);
  return n + rest < soll ? `${n} von ${soll} Tagen. ${weiter ? `Neue Chance ab ${langesDatum(weiter)}.` : "Diese Woche reicht es leider nicht mehr."}` : `${n} von ${soll} Tagen geschafft`;
}
function belohnung(tag) {
  const bald = sockis.filter(s => s.woche && sockiEnde(s) >= tag).sort((a, b) => a.woche.localeCompare(b.woche))[0];
  if (!bald) return "";
  return `<button class="belohnung"><span class="${istFrei(bald) ? "" : "schatten"}">${figur("", esc(sockiBild(bald)))}</span><span><b>${esc(bald.name)}</b><span class="leise">${sockiStatus(bald, tag)}</span></span></button>`;
}
// Alle Sockis zum Auswählen: freigeschaltete farbig, gesperrte als Schatten
function regal() {
  const tag = heute();
  const karte = (id, name, status, skin, frei) => `<button class="karte" data-id="${esc(id)}" aria-pressed="${frei && anzug === skin}" ${frei ? "" : "disabled"}><span class="${frei ? "" : "schatten"}">${figur("", skin)}</span><b>${esc(name)}</b><span class="leise">${status}</span></button>`;
  return karte("", "Socki", "Von Anfang an dabei", "", true) + sockis.filter(s => s.frei || s.woche <= plusTage(tag, 7)).map(s => karte(s.id, s.name, sockiStatus(s, tag), esc(sockiBild(s)), istFrei(s))).join("");
}
function zeigeGewinn(s) {
  klang("socki");
  app.innerHTML = `<div class="ende"><h1><span class="marker">Neuer Socki!</span></h1>${figur("jubel", esc(sockiBild(s)))}
  <div class="zettel"><h2>${esc(s.name)}</h2><p>${sockiWochen(s).some(mo => sockiTage(mo) >= 7) ? "Du warst die ganze Woche jeden Tag dabei." : "Du warst in der Startwoche fleißig dabei."} Dieser Socki gehört jetzt dir.</p></div><button class="knopf">Anziehen</button><button class="knopf still">Später</button></div>`;
  const [ja, nein] = $$("button");
  ja.onclick = () => { stand.socki = s.id; sichere(); zieheAn(s.id); zeigeStart(); };
  nein.onclick = () => zeigeStart();
  scrollTo(0, 0);
}
function meldung(t) {
  app.innerHTML = `<div class="ende"><h2>${esc(t)}</h2>${figur("oje")}<button class="knopf">Nochmal versuchen</button></div>`;
  $("button").onclick = start;
}
const pfad = (t, kurs = KURS[code[0]]) => `${kurs}/${t}.json`;
// Lernpfade je Kurs: erst die früheren Jahrgänge, am Ende der eigene
const PFADE = { E: ["Basics", "E"], Q1gA: ["Basics", "E", "Q1gA"], Q1eA: ["Basics", "E", "Q1eA"], Q2gA: ["Basics", "E", "Q1gA", "Q2gA"] };
// Basics: Grundlagen aus der Sekundarstufe 1 am Anfang jedes Lernpfads, ohne Skriptseiten
const jahrVon = kurs => kurs === "Basics" ? kurs : kurs.slice(0, 2);
const lade = async f => { try { await f(); } catch (e) { console.error(e); meldung("Diese Aufgaben lassen sich gerade nicht laden."); } };
const plusTage = (s, n) => { const d = datum(s); d.setDate(d.getDate() + n); return iso(d); };

// Alle Sets bis zu einem Tag, das älteste zuerst. Fehlt der Themenbereich, gilt der des vorigen Sets.
function setsBis(tag, kurs = KURS[code[0]]) {
  let b = "Analysis";
  return [...verzeichnis.kurse[kurs].tage].sort((x, y) => x.datum.localeCompare(y.datum))
    .map(t => ({ ...t, bereich: b = t.bereich || b })).filter(t => t.datum <= tag);
}

/* Die 5 Kleinen des Tages: 2 Aufgaben zum aktuellen Thema und 3 Wiederholungen, je eine aus
   Analysis, Analytischer Geometrie und Stochastik. Wiederholt wird alles, was schon behandelt ist: frühere
   Jahrgänge ganz, der eigene laut Lehrkraft, ohne das aktuelle Thema und die Bausteine der letzten
   Aufgabenwoche. Im E-Jahrgang (und wo sonst nichts da ist) kommen die Basics dazu.
   Was an welchem Tag kommt, steht in plan.json (dort ist auch geprüft, dass sich aufeinanderfolgende Tage unterscheiden).
   Die Auswahl hier unten ist nur der Ersatz, falls ein Tag im Plan fehlt. Beides ist für den ganzen Kurs gleich. */
const streuwert = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ h >>> 13) >>> 0; };
const tagNummer = s => { const [j, m, t] = s.split("-").map(Number); return Math.round(Date.UTC(j, m - 1, t) / 864e5) - 20788; };
const BEREICHE = ["Analysis", "Analytische Geometrie", "Stochastik"];
// Sets der letzten Aufgabenwoche: alle bis 6 Tage vor dem jüngsten
function letzteWoche(tag) {
  const sets = setsBis(tag), ende = sets.at(-1)?.datum;
  return ende ? sets.filter(s => s.datum >= plusTage(ende, -6) && s.bereich === sets.at(-1).bereich) : [];
}
const aktuellerBaustein = tag => verzeichnis.kurse[KURS[code[0]]].aktuell || letzteWoche(tag).at(-1)?.bausteine?.[0];
function wiederholung(tag) {
  const kurs = KURS[code[0]], jahre = PFADE[kurs].filter(j => j !== "Basics" || kurs === "E"), eigen = jahre.at(-1), eintrag = verzeichnis.kurse[kurs];
  const gesehen = new Set(setsBis(tag).flatMap(s => s.bausteine || [])), frisch = new Set([aktuellerBaustein(tag), ...letzteWoche(tag).flatMap(s => s.bausteine || [])]);
  const behandelt = jahre.flatMap(j => bausteineVon(j).filter((b, _, l) => {
    if (j !== eigen) return true;
    if (eintrag.behandelt) return eintrag.behandelt.includes(b.id); // laut Lehrkraft erarbeitet
    const gleich = l.filter(x => x.bereich === b.bereich);
    return gleich.indexOf(b) <= Math.max(-1, ...gleich.map((x, k) => gesehen.has(x.id) ? k : -1));
  }));
  return BEREICHE.flatMap(ber => {
    let liste = behandelt.filter(b => b.bereich === ber && !frisch.has(b.id));
    if (!liste.length) liste = bausteineVon("Basics").filter(b => b.bereich === ber);
    // Feste Reihenfolge: jeder Baustein gleichmäßig verteilt und nie an Tagen kurz hintereinander, eine Aufgabe erst nach einem ganzen Umlauf wieder
    let rest = liste.flatMap(b => Array.from({ length: b.anzahl }, (_, i) => ({ b, i, w: streuwert(kurs + b.id + i) })).sort((x, y) => x.w - y.w)
      .map((x, k) => ({ ...x, w: (k + (streuwert(kurs + b.id) % 1000) / 1000) / b.anzahl }))).sort((x, y) => x.w - y.w);
    const folge = [], abstand = Math.min(4, liste.length - 1);
    while (rest.length) {
      const zuletzt = abstand ? folge.slice(-abstand).map(x => x.b.id) : [];
      const x = rest.find(x => !zuletzt.includes(x.b.id)) || rest.find(x => x.b.id !== zuletzt.at(-1)) || rest[0];
      folge.push(x); rest = rest.filter(y => y !== x);
    }
    return folge.length ? [folge[(tagNummer(tag) % folge.length + folge.length) % folge.length]] : [];
  });
}
const titelVon = b => (b.seiten?.length ? "" : "Basics ") + (b.nr != null ? b.nr + ": " : "") + b.titel;
// Eingestellte Aufgaben eines Tages: die 2, die gezeigt werden, zuerst
async function setVon(tag) {
  const z = i => streuwert(KURS[code[0]] + tag + i);
  return (await hole(pfad(tag))).aufgaben.filter(a => a.typ).map((a, i) => ({ a, w: z(i) })).sort((x, y) => x.w - y.w).map(x => x.a);
}
// Nichts eingestellt (Ferien, Lücke): 2 Aufgaben aus dem Baustein, der gerade dran ist
async function ersatzAktuell(tag) {
  const id = aktuellerBaustein(tag), b = Object.values(verzeichnis.bausteine).flat().find(b => b.id === id);
  if (!b) return [];
  const l = (await hole(`skript/${id}.json`)).aufgaben.map((a, i) => ({ a, w: streuwert(id + i) })).sort((x, y) => x.w - y.w).map(x => x.a), n = tagNummer(tag) * 2;
  return [0, 1].map(k => ({ ...l[((n + k) % l.length + l.length) % l.length], skript: b.seiten?.length ? id : undefined }));
}
const allePfade = () => PFADE[KURS[code[0]]].filter(j => j !== "Basics" || KURS[code[0]] === "E").flatMap(j => bausteineVon(j));
const ohneTag = tag => !setsBis(tag).some(s => s.datum === tag);
// Verweise aus dem Plan: "f3#4" ist Aufgabe 4 im Baustein f3, "E/2026-12-21#0" kommt aus der Tagesdatei,
// "kleine/f3#2" ist eine Extra-Aufgabe zu f3, die es nur in den 5 Kleinen gibt
async function ausPlan(liste) {
  return Promise.all(liste.map(async (v, k) => {
    const [ort, i] = v.split("#"), id = ort.replace("kleine/", ""), b = id.includes("/") ? null : Object.values(verzeichnis.bausteine).flat().find(b => b.id === id);
    const a = (await hole((b && id === ort ? "skript/" : "") + ort + ".json")).aufgaben.filter(a => a.typ);
    return { ...a[i % a.length], ...(b && { skript: b.seiten?.length ? id : undefined }), rueckblick: k < 2 ? "" : titelVon(b) };
  }));
}
async function tagesKleine(tag) {
  const liste = plan[KURS[code[0]]]?.[tag], ea = new Set(Object.values(verzeichnis.bausteine).flat().filter(b => b.ea).map(b => b.id));
  // Grundkurse bekommen nie eA-Aufgaben. Stünde doch eine im Plan, gilt der Ersatz unten
  const erlaubt = liste?.length === 5 && !(KURS[code[0]].endsWith("gA") && liste.some(v => ea.has(v.replace("kleine/", "").split("#")[0])));
  if (erlaubt) try { return await ausPlan(liste); } catch (e) { console.warn(e); }
  const neu = (ohneTag(tag) ? await ersatzAktuell(tag) : (await setVon(tag)).slice(0, 2)).map(a => ({ ...a, rueckblick: "" }));
  const alt = (await Promise.all(wiederholung(tag).map(async ({ b, i }) => {
    try { const a = (await hole(`skript/${b.id}.json`)).aufgaben; return { ...a[i % a.length], skript: b.seiten?.length ? b.id : undefined, rueckblick: titelVon(b) }; }
    catch (e) { console.warn(e); return null; }
  }))).filter(Boolean);
  const aus = [...neu, ...alt];
  if (!aus.length) throw new Error("Keine Aufgaben für " + tag);
  return aus;
}

/* ---------- Persönliche Wiederholung: Was falsch war, kommt nach 2 Tagen, einer Woche und drei Wochen noch einmal ----------
   Gespeichert wird nur auf diesem Gerät und nur ein Verweis: { id, ort, frage, stufe, am }. am ist der Tag, ab dem die Aufgabe wieder dran ist.
   Bis zu 2 der 3 Wiederholungen in den 5 Kleinen werden dadurch ersetzt. Es bleiben immer 5 Aufgaben, 2 davon aktuell. */
const ABSTAND = [2, 7, 21];
function lerne(a, ok) {
  if (!a.ort) return;
  const id = merkId(a), tag = heute(), e = stand.nochmal.find(x => x.id === id);
  if (!ok) stand.nochmal = [...stand.nochmal.filter(x => x !== e), { id, ort: a.ort, frage: a.frage, stufe: 0, am: plusTage(tag, ABSTAND[0]) }].slice(-80);
  else if (e && e.am <= tag) { // rechtzeitig wieder gekonnt: der nächste Abstand ist größer, nach dem dritten Mal sitzt es
    if (++e.stufe < ABSTAND.length) e.am = plusTage(tag, ABSTAND[e.stufe]); else stand.nochmal = stand.nochmal.filter(x => x !== e);
  } else return;
  sichere();
}
// Eigene Fehler, die an einem Tag dran sind. Grundkurse bekommen auch hier keine eA-Aufgaben
const faellig = tag => stand.nochmal.filter(m => m.am <= tag && !(merkBaustein(m)?.ea && KURS[code[0]].endsWith("gA"))).sort((x, y) => x.am.localeCompare(y.am));
async function meineKleinen(tag, beginnt) {
  const liste = await tagesKleine(tag);
  if (liste.length < 5) return liste;
  // Wer die Übung verlässt und neu beginnt, bekommt am selben Tag dieselben Aufgaben
  const dran = stand.eigene?.tag === tag ? stand.eigene.liste : faellig(tag), genommen = [];
  for (const m of dran) {
    if (genommen.length === 2) break;
    if (liste.some(a => merkId(a) === m.id)) continue; // kommt heute ohnehin
    const b = merkBaustein(m), a = b && await holeGemerkt(m).catch(() => null);
    if (!a) continue;
    // möglichst die Wiederholung aus demselben Themenbereich ersetzen
    const frei = [2, 3, 4].filter(k => !liste[k].eigen), k = frei.find(k => Object.values(verzeichnis.bausteine).flat().find(x => titelVon(x) === liste[k].rueckblick)?.bereich === b.bereich) ?? frei.at(-1);
    liste[k] = { ...a, skript: b.seiten?.length ? b.id : undefined, rueckblick: titelVon(b), eigen: true };
    genommen.push(m);
  }
  if (beginnt) { stand.eigene = { tag, liste: genommen.map(({ id, ort, frage }) => ({ id, ort, frage })) }; sichere(); }
  return liste;
}
const mischung = liste => {
  const e = liste.filter(a => a.eigen).length, w = liste.length - 2 - e;
  return e ? `2 aktuelle Aufgaben, ${e} aus deinen Fehlern und ${w} zur Wiederholung` : "";
};

// Im Lernpfad verteilen sich Sockis Rechnungen mit Fehler (sie stehen in der Datei hinten) zwischen den anderen Aufgaben, die ersten bleiben zum Einstieg
function verteilt(liste) {
  const aus = liste.filter(a => a.typ !== "fehler"), f = liste.filter(a => a.typ === "fehler"), n = aus.length;
  f.forEach((a, k) => aus.splice(Math.round(n * (.3 + .7 * (k + 1) / (f.length + 1))) + k, 0, a));
  return aus;
}

// Von Rot (nichts richtig) bis Grün (alles richtig)
const STUFEN = ["#ff8f8f", "#ffb07c", "#ffd071", "#fff06a", "#d2ef7b", "#8ce38a"];
const kreis = s => `style="background:${STUFEN[Math.floor(s.richtig * 5 / s.von)]}"`;
const prozent = s => Math.round(s.richtig / s.von * 100) + "\u202f%";

const kopf = mitFigur => {
  const k = verzeichnis.kurse[KURS[code[0]]];
  return `<header class="kopf"><div class="reihe"><div class="werte"><span title="Serie">${flamme}${serie()} ${serie() === 1 ? "Tag" : "Tage"}</span><span title="Richtige Aufgaben in den 5 Kleinen">${stern}${xp()} XP</span></div><div class="rechts">${tonKnopf()}</div></div>
  <div class="reihe"><div><h1>${esc(k.name)}</h1><p><span class="marker">${esc(k.thema)}</span></p></div>${mitFigur ? figur() : ""}</div></header>`;
};
const leisteUnten = () => `<nav class="reiter" aria-label="Bereiche der App">${[
  ["heute", "Heute", '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13 7l4 4"/>'],
  ["pfade", "Lernpfade", '<circle cx="6" cy="19" r="2.600"/><circle cx="18" cy="5" r="2.600"/><path d="M9 19h7a3.500 3.500 0 0 0 0-7H8a3.500 3.500 0 0 1 0-7h7"/>'],
  ["profil", "Profil", '<circle cx="12" cy="8" r="4.200"/><path d="M4 21c.500-5 3.500-7.500 8-7.500s7.500 2.500 8 7.500"/>']
].map(([id, name, bild]) => `<button data-r="${id}"${reiter === id ? ' aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${bild}</svg>${name}</button>`).join("")}</nav>`;

function zeigeStart() {
  gezeigt = heute();
  ({ heute: zeigeHeute, pfade: zeigePfade, profil: zeigeProfil })[reiter]();
  scrollTo(0, 0);
  $$(".reiter button").forEach(b => b.onclick = () => { reiter = b.dataset.r; zeigeStart(); });
}

function zeigeHeute() {
  const tag = heute(), s = stand.taeglich[tag], alt = wiederholung(tag).length;
  const montag = plusTage(tag, -((datum(tag).getDay() + 6) % 7));
  const woche = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((name, i) => {
    const d = plusTage(montag, i), da = stand.tage.includes(d);
    return `<li class="${da ? "da" : ""} ${d === tag ? "jetzt" : ""}"><i role="img" aria-label="${da ? "geübt" : "nicht geübt"}">${da ? "✓" : ""}</i>${name}</li>`;
  }).join("");
  app.innerHTML = `${kopf(false)}<main class="tag">${figur(s ? "jubel" : "")}<div class="zettel">${s
    ? `<div class="tagesstand"><span class="punkt" ${kreis(s)}>${s.richtig}</span><div><h2>Geschafft!</h2><p>${s.richtig} von ${s.von} auf Anhieb. Morgen warten neue Aufgaben auf dich.</p></div></div>${merkWahl("")}<button class="knopf blau" id="weiter">Zu den Lernpfaden</button>`
    : aktuellerBaustein(tag) || !ohneTag(tag) ? `<h2><span class="marker">Deine 5 Kleinen für heute</span></h2><p id="mischung">2 aktuelle Aufgaben${alt ? ` und ${alt} zur Wiederholung` : ""}</p><button class="knopf" id="los">${stand.merk.length ? "5 Kleine starten" : "Los geht’s"}</button>${merkWahl("hell")}`
    : `<p>Für deinen Kurs gibt es noch keine Aufgaben.</p>${merkWahl("")}`}</div>
  <ol class="woche" aria-label="Diese Woche">${woche}</ol>${belohnung(tag)}</main>${leisteUnten()}`;
  if ($("#los")) $("#los").onclick = () => lade(async () => { const t = heute(); uebung(await meineKleinen(t, true), { tag: t }); });
  if ($("#mischung") && faellig(tag).length) meineKleinen(tag).then(l => { if ($("#mischung") && mischung(l)) $("#mischung").textContent = mischung(l); }, () => {});
  if ($(".belohnung")) $(".belohnung").onclick = () => { reiter = "profil"; zeigeStart(); $("#sockis").scrollIntoView(); };
  if ($("#merkloesen")) $("#merkloesen").onclick = merkLoesen;
  if ($("#weiter")) $("#weiter").onclick = () => { reiter = "pfade"; zeigeStart(); };
  // Heute und morgen schon laden, damit es unterwegs auch ohne Netz klappt
  if (navigator.serviceWorker?.controller) [tag, plusTage(tag, 1)].forEach(t => meineKleinen(t).catch(() => {}));
}

/* ---------- Merkliste: Aufgaben, nach denen man im Unterricht fragen möchte ----------
   Gespeichert wird nur ein Verweis: { id, ort, frage, am }. id hängt allein am Inhalt der Aufgabe, nicht an ihrem Platz in der Datei.
   auto: Falsche Aufgaben landen von selbst hier und verschwinden, sobald man sie richtig löst. Selbst Gemerktes bleibt, bis man es entfernt.
   zuletzt: wann die Aufgabe von der Merkliste aus geübt wurde, damit bei einer langen Liste nicht immer dieselben kommen. */
const merkId = a => streuwert(JSON.stringify([a.frage, a.optionen, a.paare, a.schritte, a.bilder, a.plot, a.antwort, a.ziel, ...(a.rechnung ? [a.rechnung] : [])]));
const gemerkt = a => stand.merk.some(m => m.id === merkId(a));
const lesezeichen = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.500c4-.700 8-.700 12 0 .400 5.500.300 11.500 0 17.500L12 16l-6 5c-.400-6-.400-12 0-17.500z"/></svg>';
let merkOffen = false;
function merke(a) {
  const id = merkId(a);
  stand.merk = gemerkt(a) ? stand.merk.filter(m => m.id !== id) : [...stand.merk, { id, ort: a.ort || "", frage: a.frage, am: heute() }];
  sichere();
}
// Erster Versuch einer Aufgabe, egal in welcher Übung. Liefert true, wenn sie dadurch von der Merkliste verschwindet
function merkeErgebnis(a, ok) {
  const id = merkId(a), m = stand.merk.find(x => x.id === id), fort = !!(ok && m?.auto);
  if (m) m.zuletzt = Date.now();
  if (fort) stand.merk = stand.merk.filter(x => x !== m);
  else if (!ok && !m) {
    stand.merk = [...stand.merk, { id, ort: a.ort || "", frage: a.frage, am: heute(), auto: true }];
    if (stand.merk.length > 60) { const alt = stand.merk.findIndex(x => x.auto); stand.merk.splice(alt, 1); }
  }
  sichere();
  return fort;
}
const MERKMENGE = 5; // so viele Aufgaben der Merkliste kommen auf einmal
const merkText = () => { const n = stand.merk.length; return `${n > MERKMENGE ? `${MERKMENGE} von ${n} Aufgaben` : n === 1 ? "1 Aufgabe" : n + " Aufgaben"} von deiner Merkliste`; };
const merkLoesen = () => lade(async () => {
  const aus = [];
  for (const m of [...stand.merk].sort((x, y) => (x.zuletzt || 0) - (y.zuletzt || 0))) {
    if (aus.length === MERKMENGE) break;
    const a = m.ort && await holeGemerkt(m).catch(() => null), b = merkBaustein(m);
    if (a) aus.push({ ...a, skript: b?.seiten?.length ? b.id : undefined });
  }
  if (!aus.length) return hinweis("Gerade nicht möglich", "Die Aufgaben auf deiner Merkliste lassen sich gerade nicht laden. Versuch es später noch einmal.");
  uebung(aus, { merk: true });
});
const merkWahl = art => stand.merk.length ? `<button class="knopf ${art}" id="merkloesen">Fehler abarbeiten</button><p class="leise">${merkText()}</p>` : "";
const merkBaustein = m => {
  // Eine Tagesdatei wie "E/2026-12-21" gehört zu dem Baustein, der dort eingetragen ist
  const [kurs, tag] = m.ort.split("/"), id = kurs === "skript" || kurs === "kleine" ? tag : verzeichnis.kurse[kurs]?.tage.find(t => t.datum === tag)?.bausteine?.[0];
  return Object.values(verzeichnis.bausteine || {}).flat().find(b => b.id === id);
};
const merkHerkunft = m => { const b = merkBaustein(m); return b ? titelVon(b) : "5 Kleine"; };
// Aufgabe zu einem gespeicherten Verweis, auch wenn sie inzwischen etwas geändert wurde
const holeGemerkt = async m => { const l = (await hole(m.ort + ".json")).aufgaben; return l.find(a => merkId(a) === m.id) || l.find(a => a.frage === m.frage); };
// Ganze Aufgabe zum Zeigen und Nochmalrechnen. Zählt wie der Mix nicht für XP und Serie
async function zeigeGemerkt(m) {
  const a = await holeGemerkt(m);
  if (!a) return hinweis("Aufgabe geändert", "Diese Aufgabe gibt es in der App nicht mehr. Die Frage bleibt aber auf deiner Merkliste stehen.");
  const b = merkBaustein(m);
  uebung([{ ...a, skript: b?.seiten?.length ? b.id : undefined }], { merk: true });
}
function zeigeMerkliste() {
  const n = stand.merk.length, wo = $("#merkliste");
  wo.innerHTML = `<details${merkOffen ? " open" : ""}><summary><h2>Merkliste</h2><span>${n === 1 ? "1 Aufgabe" : n ? n + " Aufgaben" : "noch leer"}</span></summary>${n
    ? `<p class="leise">Frag im Unterricht nach diesen Aufgaben oder löse sie noch einmal. Was falsch war, verschwindet von hier, sobald du es richtig löst. Was du selbst gemerkt hast, bleibt.</p><button class="knopf" id="merkloesen">Fehler abarbeiten</button>${n > MERKMENGE ? `<p class="leise">Es kommen immer ${MERKMENGE} Aufgaben auf einmal.</p>` : ""}<ul>${stand.merk.map((m, i) => `<li><button class="karte" data-i="${i}"><span class="leise">${esc(merkHerkunft(m))}</span><span class="text">${satz(m.frage)}</span></button><button class="weg" data-i="${i}" aria-label="Von der Merkliste entfernen">✕</button></li>`).join("")}</ul>`
    : `<p class="leise">Hier ist noch nichts. Falsche Aufgaben landen von selbst hier. Andere merkst du dir mit dem Lesezeichen ${lesezeichen} oben in der Aufgabe.</p>`}</details>`;
  const d = $("details", wo), passe = () => { if (d.open) setze(d); };
  d.ontoggle = () => { merkOffen = d.open; passe(); };
  $$("li .karte", wo).forEach(k => k.onclick = () => lade(() => zeigeGemerkt(stand.merk[k.dataset.i])));
  if ($("#merkloesen", wo)) $("#merkloesen", wo).onclick = merkLoesen;
  $$(".weg", wo).forEach(k => k.onclick = () => { stand.merk.splice(k.dataset.i, 1); sichere(); zeigeMerkliste(); $("summary", wo).focus({ preventScroll: true }); });
  passe();
}

/* ---------- Profil: Merkliste, Code, Statistik, Sockis, Abmelden ---------- */
function laengsteSerie() {
  let best = 0, n = 0, vor = null;
  for (const t of [...new Set(stand.tage)].map(tagNummer).sort((a, b) => a - b)) { n = t - 1 === vor ? n + 1 : 1; vor = t; best = Math.max(best, n); }
  return best;
}
const mitStrich = c => c.slice(0, 4) + "-" + c.slice(4);
function zeigeProfil() {
  const tage = Object.keys(stand.taeglich).sort(), alle = { richtig: 0, von: 0 };
  for (const t of tage) { alle.richtig += stand.taeglich[t].richtig; alle.von += stand.taeglich[t].von; }
  const eigener = KURS[code[0]], pfade = [];
  for (const kurs of PFADE[eigener]) for (const b of new Set(bausteineVon(kurs).map(x => x.bereich))) {
    const liste = bausteineVon(kurs).filter(x => x.bereich === b), fertig = liste.map(x => stand.sets["skript/" + x.id]).filter(Boolean);
    const summe = fertig.reduce((s, x) => ({ richtig: s.richtig + x.richtig, von: s.von + x.von }), { richtig: 0, von: 0 });
    pfade.push({ kurs, b, n: fertig.length, von: liste.length, quote: fertig.length ? prozent(summe) : "" });
  }
  app.innerHTML = `${kopf(true)}<main class="profil">
  <section class="zettel" id="merkliste"></section>
  <section><h2>Deine 5 Kleinen</h2>
    <div class="ergebnis"><div><b>${alle.von ? prozent(alle) : "–"}</b>auf Anhieb</div><div><b>${new Set(stand.tage).size}</b>${new Set(stand.tage).size === 1 ? "Tag" : "Tage"} geübt</div><div><b>${laengsteSerie()}</b>längste Serie</div></div>
    ${tage.length ? `<p class="leise">${alle.richtig} von ${alle.von} Aufgaben auf Anhieb richtig. Deine letzten Tage:</p><ol class="letzte">${tage.slice(-7).map(t => `<li><span class="punkt" ${kreis(stand.taeglich[t])}>${stand.taeglich[t].richtig}</span>${datum(t).toLocaleDateString("de-DE", { day: "numeric", month: "numeric" })}</li>`).join("")}</ol>` : `<p class="leise">Sobald du deine ersten 5 Kleinen gemacht hast, siehst du hier deine Quote.</p>`}${stand.nochmal.length ? `<p class="leise">${stand.nochmal.length === 1 ? "Eine Aufgabe, die noch nicht geklappt hat, kommt" : `${stand.nochmal.length} Aufgaben, die noch nicht geklappt haben, kommen`} später noch einmal. Wenn du eine davon dreimal mit Abstand kannst, sitzt sie.</p>` : ""}</section>
  <section><h2>Deine Lernpfade</h2>${pfade.map((p, i) => `<button class="karte fortschritt" data-i="${i}"><span class="zeile"><b>${jahrVon(p.kurs)}: ${esc(p.b)}</b><span>${p.n} von ${p.von}</span></span><span class="balken"><i style="width:${p.n / p.von * 100}%"></i></span>${p.n ? `<span class="leise">${p.quote} der Aufgaben auf Anhieb richtig</span>` : ""}</button>`).join("")}</section>
  <section id="sockis"><h2>Dein Socki</h2><p class="leise">Mach eine Woche lang jeden Tag deine 5 Kleinen, von Montag bis Sonntag. Dann gehört dir der Socki dieser Woche.${sockis.filter(s => s.start && heute() >= s.start.ab && heute() <= plusTage(s.start.ab, 6)).map(s => ` In der Startwoche reichen ${s.start.tage} Tage.`).join("")}</p><div class="regal"></div></section>
  <section class="zettel code"><h2>Dein Login-Code</h2><p class="nummer">${mitStrich(code)}</p><p class="leise">Schreib ihn dir auf. Mit ihm findest du deinen Fortschritt auf diesem Gerät wieder.</p></section>
  <section><h2>Fortschritt sichern</h2><p class="leise">Für einen Handywechsel: Schick dir die Sicherung selbst, zum Beispiel als Nachricht oder Notiz. Auf dem neuen Gerät fügst du sie unter „Wiederherstellen“ ein. Die Sicherung entsteht beim Tippen aus deinem aktuellen Stand. Eine früher verschickte Sicherung bleibt auf ihrem alten Stand, schick dir also ab und zu eine neue.</p><p class="leise">${stand.gesichert ? "Zuletzt gesichert am " + langesDatum(stand.gesichert) + "." : "Noch nicht gesichert."}</p><div class="zwei"><button class="knopf" id="sichern">Sicherung teilen</button><button class="knopf hell" id="einfuegen">Wiederherstellen</button></div></section>
  <button class="knopf hell" id="abmelden">Abmelden</button></main>${leisteUnten()}`;
  const male = () => {
    $(".regal").innerHTML = regal();
    $$(".regal .karte").forEach(k => k.onclick = () => {
      stand.socki = k.dataset.id; sichere(); zieheAn(stand.socki);
      $(".kopf .figur").outerHTML = figur("jubel");
      male();
      $$(".regal .karte").find(x => x.dataset.id === stand.socki).focus({ preventScroll: true });
    });
  };
  male();
  zeigeMerkliste();
  $("#sichern").onclick = sicherungTeilen;
  $("#einfuegen").onclick = sicherungEinfuegen;
  $$(".fortschritt").forEach(k => k.onclick = () => { const p = pfade[k.dataset.i]; bereich = p.b; reiter = "pfade"; zeigeStart(); });
  $("#abmelden").onclick = () => frage("Abmelden?", "Merke dir vorher deinen Code: " + mitStrich(code) + ". Mit ihm findest du deinen Fortschritt auf diesem Gerät wieder.", "Abmelden", () => { code = null; reiter = "heute"; bereich = null; schreib("5k-code", ""); zeigeLogin(); });
}

// Skriptseiten und Videos zu einem Baustein, auch während einer Übung
const baustein = id => Object.values(verzeichnis.bausteine || {}).flat().find(b => b.id === id && b.seiten?.length);
function zeigeSkript(b, danach) {
  const d = document.createElement("dialog");
  d.className = "skript";
  d.innerHTML = `<header><h2>${esc((b.nr != null ? b.nr + ": " : "") + b.titel)}</h2><button aria-label="Schließen">✕</button></header>
  <p class="leise">Tippe auf die Seite, um sie zu vergrößern.</p>
  ${b.seiten.map((s, i) => `<button class="blatt" aria-label="Skriptseite ${i + 1} vergrößern oder verkleinern"><img src="skript/${esc(s)}.jpg" alt="Skriptseite ${i + 1} zu ${esc(b.titel)}"></button>`).join("")}
  ${b.videos ? `<h2>Videos</h2><p class="leise">Die Videos kommen von YouTube. Erst beim Antippen verbindet sich die App damit.</p>${b.videos.map(v => v.extern
    ? `<a class="karte" href="https://www.youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener">▶ ${esc(v.titel)} <span class="leise">(öffnet YouTube)</span></a>`
    : `<button class="karte film" data-v="${esc(v.id)}">▶ ${esc(v.titel)}</button>`).join("")}` : ""}
  ${(b.links || []).map(l => `<a class="karte" href="${esc(l.url)}" target="_blank" rel="noopener">↗ ${esc(l.titel)}</a>`).join("")}`;
  document.body.append(d);
  d.onclose = () => { d.remove(); danach?.(); };
  $("header button", d).onclick = () => d.close();
  $$(".blatt", d).forEach(k => k.onclick = e => {
    const r = k.getBoundingClientRect(), x = e.detail ? (e.clientX - r.left + k.scrollLeft) / k.scrollWidth : 0, y = e.detail ? (e.clientY - r.top + k.scrollTop) / k.scrollHeight : 0;
    if (k.classList.toggle("gross")) { k.scrollLeft = x * k.scrollWidth - k.clientWidth / 2; k.scrollTop = y * k.scrollHeight - k.clientHeight / 2; k.scrollIntoView({ block: "nearest" }); }
  });
  $$(".film", d).forEach(k => k.onclick = () => {
    const v = k.dataset.v, f = document.createElement("div");
    f.className = "video";
    f.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${v}?autoplay=1&rel=0&playsinline=1" title="${esc(k.textContent)}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><a href="https://www.youtube.com/watch?v=${v}" target="_blank" rel="noopener">Bei YouTube öffnen</a>`;
    k.replaceWith(f);
  });
  d.showModal();
}

// Nur die Bausteine zum Skript, je Nummer einer. Die Tages-Sets gibt es allein in den 5 Kleinen.
// Frühere Jahrgänge ganz, der eigene nur bis zum Lernstand der Lehrkraft (behandelt und stand im Index). Was danach kommt, ist nirgends zu sehen.
// Im Lernpfad sieht jeder Kurs auch die eA-Bausteine (markiert). Zufallsaufgaben, Mix und Fortschritt im Profil
// nutzen in grundlegenden Kursen nur die Bausteine ohne eA.
const erreicht = (kurs, b) => { const e = verzeichnis.kurse[KURS[code[0]]]; return kurs !== KURS[code[0]] || !e.stand || b.id === e.stand || e.behandelt.includes(b.id); };
const bausteineVon = (kurs, alle) => (verzeichnis.bausteine?.[jahrVon(kurs)] || []).filter(b => erreicht(kurs, b) && (alle || !b.ea || !KURS[code[0]].endsWith("gA")));
// Ein durchgehender Lernpfad je Themenbereich über alle Jahrgänge des Kurses: das Neueste oben,
// gestrichelte Linien zeigen, welcher Jahrgang beginnt.
function zeigePfade() {
  const jahre = PFADE[KURS[code[0]]], skript = allePfade();
  const bereiche = [...new Set(jahre.flatMap(j => bausteineVon(j, true)).map(b => b.bereich))];
  if (!bereiche.includes(bereich)) bereich = bereiche[0];
  const versatz = [0, 46, 78, 46, 0, 46, 78];
  const gruppen = [...jahre].reverse().map(j => ({ jahr: jahrVon(j), liste: bausteineVon(j, true).filter(b => b.bereich === bereich).reverse() })).filter(g => g.liste.length);
  const punkte = gruppen.flatMap(g => g.liste).map(b => ({ b, set: "skript/" + b.id, datei: `skript/${b.id}.json`, titel: (b.nr != null ? b.nr + ": " : "") + b.titel, unter: b.anzahl + " Aufgaben" }));
  let i = 0;
  const eintrag = p => { const s = stand.sets[p.set], k = i++; return `<li style="--v:${versatz[k % 7]}">
    <button class="punkt ${s ? "" : "leer"}" ${s ? kreis(s) : ""} data-k="${k}" aria-label="${esc(p.titel)}, ${s ? `${prozent(s)} richtig` : "noch nicht gemacht"}">${s ? prozent(s) : ""}</button><div><b>${esc(p.titel).replace("Exponentialf", "Exponential&shy;f")}${p.b.ea ? ' <span class="ea">eA</span>' : ""}</b><span class="leise">${p.unter}</span>${p.b.seiten?.length ? `<button class="nachsehen" data-k="${k}">${p.b.videos ? "Skript und Videos" : "Skript ansehen"}</button>` : ""}</div></li>`; };
  app.innerHTML = `${kopf(true)}<div class="bereiche" role="group" aria-label="Themenbereich">${bereiche.map(b => `<button aria-pressed="${b === bereich}">${esc(b).replace(" ", "<br>")}</button>`).join("")}</div>
  <ul class="pfad">${gruppen.map(g => `<li class="trenner" role="separator"><span>${g.jahr}</span></li>${g.liste.map(b => eintrag(punkte[i])).join("")}`).join("")}</ul>
  <div class="mix">${skript.length ? `<button class="knopf blau" id="mix">Wiederholungsmix starten</button><p class="leise">Fünf zufällige Aufgaben aus allen Themenbereichen</p>` : "<p>Hier gibt es noch keine Bausteine.</p>"}</div>${leisteUnten()}`;
  $$(".bereiche button").forEach((b, i) => b.onclick = () => { bereich = bereiche[i]; zeigeStart(); });
  $$("button.punkt").forEach((k, i) => k.onclick = () => lade(async () => uebung(verteilt((await hole(punkte[i].datei)).aufgaben), { set: punkte[i].set, hilfe: punkte[i].b.seiten?.length ? punkte[i].b : undefined })));
  $$(".nachsehen").forEach(k => k.onclick = () => zeigeSkript(punkte[k.dataset.k].b));
  if ($("#mix")) $("#mix").onclick = () => lade(async () => uebung(await mix(skript.map(b => `skript/${b.id}.json`)), {}));
}
// Bleibt die App über Nacht offen, gibt es beim nächsten Hinsehen die neuen Aufgaben.
document.addEventListener("visibilitychange", () => { if (!document.hidden && code && $(".reiter") && gezeigt !== heute()) start(); });
// Fünf Aufgaben aus möglichst verschiedenen Bausteinen. Dateien, die offline fehlen, werden übersprungen.
async function mix(pfade) {
  const aus = [], proTag = Math.ceil(5 / pfade.length);
  for (const p of mische(pfade)) {
    if (aus.length >= 5) break;
    try { aus.push(...mische((await hole(p)).aufgaben).slice(0, proTag).map(a => ({ ...a, skript: p.slice(7, -5) }))); } catch (e) { console.warn(e); }
  }
  if (!aus.length) throw new Error("Keine Aufgaben für den Mix");
  return mische(aus.slice(0, 5));
}
/* ---------- Sicherung für den Handywechsel ----------
   Der Text ist nur verpackt (Base64), nicht verschlüsselt: Login-Code und Ergebnisse, keine Namen.
   Er geht nie an einen Server; man schickt ihn sich selbst. Er zeigt den Stand beim Erstellen. */
const SICHERUNG = "5K1-";
function sicherungstext() {
  const { gesichert, ...s } = stand, roh = new TextEncoder().encode(JSON.stringify({ c: code, s }));
  let b = ""; for (const z of roh) b += String.fromCharCode(z);
  return SICHERUNG + btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") + "."; // Punkt als Ende
}
function leseSicherung(t) {
  const m = new RegExp(SICHERUNG + "([A-Za-z0-9_-]+)\\.").exec(t.replace(/\s+/g, ""));
  if (!m) return null;
  try {
    const roh = atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), d = JSON.parse(new TextDecoder().decode(Uint8Array.from(roh, z => z.charCodeAt(0))));
    const c = leseCode(d.c || "");
    return c && d.s && typeof d.s === "object" ? { c, s: d.s } : null;
  } catch { return null; }
}
// Führt die Sicherung mit dem Stand auf diesem Gerät zusammen: Es zählt jeweils das bessere Ergebnis.
function stelleWiederHer(b) {
  code = b.c; schreib("5k-code", code); ladeStand();
  const besser = (x, y) => !x ? y : !y ? x : y.richtig / y.von > x.richtig / x.von ? y : x;
  for (const [k, v] of Object.entries(b.s.sets || {})) stand.sets[k] = besser(stand.sets[k], v);
  for (const [k, v] of Object.entries(b.s.taeglich || {})) stand.taeglich[k] = !stand.taeglich[k] || v.richtig > stand.taeglich[k].richtig ? v : stand.taeglich[k];
  stand.tage = [...new Set([...stand.tage, ...(b.s.tage || [])])].sort();
  const neu = (Array.isArray(b.s.merk) ? b.s.merk : []).filter(m => m && typeof m.frage === "string" && typeof m.ort === "string" && !stand.merk.some(x => x.id === m.id));
  stand.merk = [...stand.merk, ...neu];
  const offen = (Array.isArray(b.s.nochmal) ? b.s.nochmal : []).filter(m => m && typeof m.frage === "string" && typeof m.ort === "string" && /^\d{4}-\d\d-\d\d$/.test(m.am) && ABSTAND[m.stufe] && !stand.nochmal.some(x => x.id === m.id));
  stand.nochmal = [...stand.nochmal, ...offen];
  stand.socki ??= b.s.socki;
  sichere();
}
function sicherungTeilen() {
  const t = sicherungstext(), fertig = () => { stand.gesichert = heute(); sichere(); zeigeStart(); };
  if (navigator.share) navigator.share({ title: "5-Kleine-Sicherung", text: t }).then(fertig, () => {});
  else navigator.clipboard.writeText(t).then(() => { fertig(); frage("Kopiert", "Die Sicherung ist kopiert. Füge sie in eine Nachricht an dich selbst oder in eine Notiz ein.", "OK", () => {}); }, () => {});
}
function sicherungEinfuegen() {
  const d = document.createElement("dialog");
  d.innerHTML = `<h2>Fortschritt wiederherstellen</h2><p>Füge hier die Sicherung ein, die du dir vom alten Gerät geschickt hast.</p><textarea rows="4" spellcheck="false" autocapitalize="off" placeholder="5K1-…"></textarea><p class="fehler" role="alert"></p><button class="knopf" id="nein">Zurück</button><button class="knopf still" id="ja">Wiederherstellen</button>`;
  document.body.append(d);
  d.onclose = () => d.remove();
  $("#nein", d).onclick = () => d.close();
  $("#ja", d).onclick = () => {
    const b = leseSicherung($("textarea", d).value);
    if (!b) { $(".fehler", d).textContent = "Das ist keine vollständige Sicherung. Kopiere den ganzen Text noch einmal."; return; }
    d.close(); stelleWiederHer(b); reiter = "profil"; start();
  };
  d.showModal();
}
function hinweis(titel, text) {
  const d = document.createElement("dialog");
  d.innerHTML = `<h2>${esc(titel)}</h2><p>${esc(text)}</p><button class="knopf">OK</button>`;
  document.body.append(d);
  d.onclose = () => d.remove();
  $("button", d).onclick = () => d.close();
  d.showModal();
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
// Formeln setzen: In der Frage stehen breite Formeln am Ende und Formeln nach einem Doppelpunkt in eigener Zeile. Mitten im Satz fließen sie mit, solange sie passen.
// Was dann noch zu breit ist, wird kleiner, bis es passt. Ein Umbruch mitten in einer Formel ist nicht möglich (.f).
function setze(wo) {
  const breite = e => { const c = getComputedStyle(e); return e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight); };
  for (const f of $$(".frage .f", wo)) {
    const W = breite(f.closest(".frage")), davor = f.previousSibling?.textContent || "";
    const n = (f.closest(".nb") || f).nextSibling, ende = !n || (!n.nextSibling && !n.textContent.trim());
    const reihe = $$(".f", f.closest(".frage")).filter(x => x.offsetWidth > W * .3).length > 2; // mehrere Gleichungen nacheinander bleiben gleich gesetzt
    if (f.offsetWidth > W * (ende && !reihe ? .5 : .85) || (/:\s*$/.test(davor) && ende)) f.classList.add("gross");
  }
  for (const f of $$(".f", wo)) {
    const box = f.closest(".karte, .frage, p, div"), W = box ? breite(box) : 0;
    if (W && f.scrollWidth > W + .5) f.style.fontSize = Math.max(.55, W / f.scrollWidth * .98).toFixed(3) + "em";
  }
  // Muss auf einer Karte eine Formel kleiner werden, werden es alle Karten der Aufgabe, sonst wirkt eine wichtiger als die andere
  for (const g of $$(".optionen, .paare, .ablage, .vorrat", wo)) {
    const alle = $$(".f", g), m = Math.min(1, ...alle.map(f => parseFloat(f.style.fontSize) || 1));
    if (m < 1) alle.forEach(f => f.style.fontSize = m + "em");
  }
}
const alsText = v => String(Math.round(v * 1000) / 1000).replace(".", ",").replace("-", "−");
// Zahl für eine Formel: negative Zahlen mit Vorzeichen statt Rechenzeichen-Abstand
const zahlTex = v => v < 0 ? "{-" + alsText(-v) + "}" : alsText(v);

// Jede Aufgabe kommt einmal. Was falsch war, steht danach auf der Merkliste und lässt sich von dort aus lösen.
// ziel: {tag} für die 5 Kleinen des Tages, {set} für ein Set im Lernpfad, {merk} für die Merkliste (mit Blick ins Skript), {} für den Mix. hilfe: Baustein mit Skript und Videos
function uebung(aufgaben, { tag, set, merk, hilfe }) {
  const von = aufgaben.length;
  let nr = 0, richtig = 0, taste = null;

  function weiter() {
    if (nr === von) return schluss();
    const a = aufgaben[nr++], skript = hilfe || baustein(a.skript);
    let pruefe = null, geprueft = false, gestrichen = false;
    const detektiv = a.typ === "fehler", thema = a.eigen ? `Noch einmal für dich: ${esc(a.rueckblick)}` : a.rueckblick ? `Wiederholung: ${esc(a.rueckblick)}` : a.rueckblick === "" ? "Aktuelles Thema" : "";
    app.innerHTML = `<div class="leiste"><button aria-label="Übung verlassen">✕</button><div class="stand"><div class="balken" role="progressbar" aria-valuemin="0" aria-valuemax="${von}" aria-valuenow="${nr - 1}"><i style="width:${(nr - 1) / von * 100}%"></i></div><span class="zaehler">Aufgabe ${nr} von ${von}</span></div>${hilfe || (skript && merk) ? '<button class="buch" aria-label="Skript und Videos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/></svg></button>' : ""}<button class="merken bild"></button>${tonKnopf()}</div>
    <main class="aufgabe">${thema ? `<p class="leise">${thema}</p>` : ""}<div class="buehne">${detektiv ? `<div class="kommentar">${figur("")}<div class="blase"><div class="frage">${satz(a.frage)}</div></div></div>` : `<div class="frage">${satz(a.frage)}</div>`}${a.plot ? `<div class="bild">${plot(a.regler ? { ...a.plot, werte: Object.fromEntries(a.regler.map(r => [r.name, r.start])) } : a.plot)}</div>` : ""}</div><div class="feld" style="display:contents"></div></main>
    <footer class="fuss"><button class="knopf" disabled>Prüfen</button></footer>`;
    scrollTo(0, 0);
    $(".leiste button").onclick = () => frage("Übung verlassen?", "Dein Fortschritt in dieser Übung geht verloren.", "Verlassen", () => { taste = null; zeigeStart(); });
    if ($(".buch")) $(".buch").onclick = () => zeigeSkript(skript);
    // Lesezeichen oben, nach einem Fehler und unter der Lösung steht es zusätzlich ausgeschrieben
    const merkKnopf = '<button class="merken nachsehen"></button>';
    const merkStand = () => $$(".merken").forEach(b => {
      const da = gemerkt(a), t = b.classList.contains("bild") ? "" : da ? "Auf der Merkliste" : "Für den Unterricht merken";
      b.innerHTML = lesezeichen + t;
      b.setAttribute("aria-pressed", da);
      if (!t) b.setAttribute("aria-label", "Für den Unterricht merken");
      b.onclick = () => {
        merke(a); merkStand();
        $(".gemerkt")?.remove();
        const p = document.createElement("p");
        p.className = "gemerkt"; p.setAttribute("role", "status");
        p.textContent = gemerkt(a) ? "Gemerkt! Du findest die Aufgabe im Profil." : "Von der Merkliste entfernt.";
        $(".leiste").append(p);
        setTimeout(() => p.remove(), 2500);
      };
    });
    merkStand();
    const feld = $(".feld"), knopf = $(".fuss .knopf");
    const bereit = f => { pruefe = f; knopf.disabled = !f; };

    // zeige: färbt die richtige Antwort ein. Nach einem Fehler erst, wenn man die Lösung sehen möchte.
    // tipp: Rückmeldung genau zu dieser falschen Antwort, falls es eine gibt
    function auswertung(ok, loesung, zeige, tipp) {
      klang(ok ? "richtig" : "falsch");
      geprueft = true;
      lerne(a, ok); gestrichen = merkeErgebnis(a, ok); merkStand();
      if (ok) richtig++;
      $(".balken i").style.width = nr / von * 100 + "%"; $(".balken").setAttribute("aria-valuenow", nr);
      $$("button", feld).forEach(b => b.disabled = true);
      const f = $(".fuss");
      f.className = "fuss " + (ok ? "ok" : "nein");
      if (detektiv) $(".buehne .kommentar .figur").outerHTML = figur(ok ? "jubel" : "oje"); // Socki sitzt schon oben, unten würde er die Rechnung verdecken
      if (!ok && zeige) return rat(f, () => vorrechnen(f, loesung, zeige), tipp);
      urteil(f, ok, loesung);
    }
    // Falsche Antwort: Die Aufgabe steht jetzt auf der Merkliste und wird später gelöst, nicht sofort noch einmal.
    // Frei wählbar: weiter ohne Lösung, ins Skript schauen (falls es eins gibt) oder die Lösung ansehen
    function rat(f, loese, tipp) {
      const male = () => {
        f.innerHTML = `${detektiv ? "" : figur("oje")}<div role="status"><h2><span class="marker">Noch nicht ganz</span></h2><p>${tipp ? satz(tipp) : "Die Aufgabe steht jetzt auf deiner Merkliste. Dort kannst du sie später lösen."}</p></div><div class="${skript ? "drei" : "zwei"}"><button class="knopf">Weiter</button>${skript ? '<button class="knopf hell">Blick ins Skript</button>' : ""}<button class="knopf hell">Lösung</button></div>${merkKnopf}`;
        merkStand();
        setze(f);
        const k = $$(".knopf", f);
        k[0].onclick = weiter;
        if (skript) k[1].onclick = () => zeigeSkript(skript, male);
        k.at(-1).onclick = loese;
        k[0].focus({ preventScroll: true });
      };
      male();
    }
    // Lösung zum Mitlesen: ein Schritt nach dem anderen wird ins Heft geschrieben. Socki wandert mit und erklärt direkt unter der Zeile, warum man das macht.
    // a.weg: [[Heftzeile, Erklärung, Bild], …]. Wissensfragen haben nur einen Schritt, da steht die Antwort sofort da
    function vorrechnen(f, loesung, zeige) {
      const liste = loesungsschritte(a), heft = document.createElement("ol"), einzeln = liste.length === 1;
      if (a.typ !== "reihenfolge" && !detektiv) { // null: die Zeile mit der Lösung. Steht die Antwort schon genauso da, wird sie nicht wiederholt
        const ende = liste.at(-1).zeilen, letzte = ende.findLastIndex(z => !z.bild);
        if (a.optionen && letzte >= 0 && ende[letzte] === a.optionen[a.richtig]) ende.splice(letzte, 1);
        ende.push(null);
      }
      gleichungen(liste);
      heft.className = "heft";
      if (a.typ !== "bild" && !detektiv) feld.hidden = true;
      $(".buehne").after(heft);
      if (detektiv) { // Sockis Rechnung bleibt stehen, der Fehler ist rot markiert, darunter steht die Berichtigung
        zeige();
        heft.before(feld);
        heft.insertAdjacentHTML("beforebegin", '<p class="leise berichtigung">So stimmt es:</p>');
      }
      f.innerHTML = `<div class="zwei weiterlesen"><button class="knopf hell">Alles zeigen</button><button class="knopf">Nächster Schritt</button></div>`;
      const [alles, naechster] = $$(".knopf", f), socki = document.createElement("li");
      socki.className = "kommentar";
      socki.innerHTML = `${figur("")}<p class="blase" role="status"><span></span></p>`;
      heft.append(socki);
      const maße = spalten(heft, liste);
      let offen = null; // Umformungsstrich, der erst mit der nächsten Zeile geschrieben wird
      const blase = $(".blase span", socki), ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let nachrollen = 0, gleiten = [];
      // Zeile und Erklärung ganz ins Bild holen
      const insBild = zeile => {
        const oben = zeile.getBoundingClientRect().top - 12, unten = socki.getBoundingClientRect().bottom - f.getBoundingClientRect().top + 14;
        const um = oben < 0 ? oben : Math.min(unten, oben);
        if (um > 1 || um < -1 && oben < 0) scrollBy({ top: um, behavior: ruhig ? "auto" : "smooth" });
      };
      // Socki rückt unter die letzte Zeile des Schritts, was dabei Platz macht oder nachrückt, gleitet mit
      const sage = (t, zeilen) => {
        const vorher = new Map([...heft.children].filter(x => x !== socki || blase.textContent).map(x => [x, x.getBoundingClientRect().top]));
        gleiten.forEach(g => g.cancel()); // sonst misst insBild eine Zwischenstellung
        gleiten = [];
        blase.innerHTML = satz(t);
        zeilen.at(-1).after(socki);
        setze(blase);
        insBild(zeilen[0]);
        clearTimeout(nachrollen);
        nachrollen = setTimeout(() => heft.isConnected && insBild(zeilen[0]), 700); // schnelles Tippen unterbricht das Rollen
        const wege = [...heft.children].map(x => [x, vorher.has(x) ? vorher.get(x) - x.getBoundingClientRect().top : 0]);
        if (!ruhig && socki.animate) for (const [x, dy] of wege) if (Math.abs(dy) > 1) gleiten.push(x.animate([{ translate: `0 ${dy}px` }, { translate: "0 0" }], { duration: 450, easing: "ease-in-out" }));
      };
      let k = 0, laeuft = null;
      const schritt = still => {
        const s = liste[k++], stifte = [], neu = s.zeilen.map(z => {
          const li = document.createElement("li");
          li.className = "zeile";
          if (z?.bild) { // Zeichnung zum Schritt
            li.classList.add("bild");
            li.innerHTML = plot({ ...z.bild, grob: true });
            heft.append(li);
            stifte.push(li);
            if (!einzeln) li.onclick = () => { sage(s.sagt, neu); $$(".zeile", heft).forEach(x => x.classList.toggle("dran", neu.includes(x))); };
            return li;
          }
          if (z?.links) {
            li.classList.add("gleichung");
            for (const x in maße[z.block]) li.style.setProperty("--" + x, maße[z.block][x] + "px");
          }
          li.innerHTML = z?.links ? gleichung(z) : z === null ? `<span class="marker">Lösung:</span> ${loesung}` : satz(z);
          handschrift(li);
          heft.append(li);
          setze(li);
          if (offen) { offen.style.visibility = ""; stifte.push(offen); }
          stifte.push(li);
          offen = $(".strich", li);
          if (offen) offen.style.visibility = "hidden";
          // Antippen holt die Erklärung zu dieser Zeile zurück
          if (!einzeln) li.onclick = () => { sage(s.sagt, neu); $$(".zeile", heft).forEach(x => x.classList.toggle("dran", neu.includes(x))); };
          return li;
        });
        $$(".zeile", heft).forEach(x => x.classList.toggle("dran", !einzeln && !still && neu.includes(x)));
        if (k === liste.length) {
          if (!detektiv) zeige(); // die richtige Antwort erst am Ende verraten
          $(".weiterlesen", f).outerHTML = '<button class="knopf">Weiter</button>' + merkKnopf;
          merkStand();
          const w = $(".knopf", f);
          w.onclick = weiter;
          w.focus({ preventScroll: true });
        }
        if (still) return;
        sage(s.sagt, neu);
        laeuft = schreibeAlle(stifte);
      };
      naechster.onclick = () => { laeuft?.sofort(); schritt(); };
      alles.onclick = () => {
        laeuft?.sofort();
        while (k < liste.length) schritt(true);
        sage("Tippe auf eine Zeile, dann erkläre ich sie dir.", $$(".zeile", heft).slice(-1));
      };
      naechster.focus({ preventScroll: true });
      scrollTo(0, 0);
      schritt();
    }
    function urteil(f, ok, loesung) {
      f.innerHTML = `${detektiv ? "" : figur(ok ? "jubel" : "oje")}<div role="status"><h2><span class="marker">${ok ? detektiv ? "Gefunden!" : "Richtig!" : "Noch nicht ganz"}</span></h2>${ok && a.eigen ? "<p>Neulich hat das noch nicht geklappt, jetzt kannst du es.</p>" : ""}${!ok && loesung ? `<p>${a.typ === "paare" ? "" : "<b>Lösung:</b> "}${loesung}</p>` : ""}<p>${satz(a.erklaerung)}</p>${gestrichen ? "<p>Die Aufgabe ist jetzt von deiner Merkliste verschwunden.</p>" : ""}</div><button class="knopf ${ok ? "gut" : "schlecht"}">Weiter</button>`;
      setze(f);
      $("button", f).onclick = weiter;
      $("button", f).focus({ preventScroll: true });
    }
    knopf.onclick = () => pruefe && pruefe();
    taste = null;

    if (a.typ === "wahl" || a.typ === "bild") {
      const bild = a.typ === "bild", liste = bild ? a.bilder : a.optionen;
      feld.innerHTML = `${a.regler ? `<div class="regler">${a.regler.map((r, k) => `<label><span class="wert" aria-live="polite"></span><input type="range" min="${r.von}" max="${r.bis}" step="${r.schritt}" value="${r.start}" data-k="${k}" aria-label="${esc(r.name)}"></label>`).join("")}</div>` : ""}<div class="${bild ? "bilder" : "optionen"}">${mische(liste.map((o, i) => [o, i])).map(([o, i], k) => `<button class="karte" aria-pressed="false" data-i="${i}"${bild ? ` aria-label="Bild ${k + 1}"` : ""}>${bild ? plot({ ...o, klein: true }) : satz(o)}</button>`).join("")}</div>`;
      const karten = $$(".karte", feld);
      // Schieberegler sind nur eine Hilfe zum Ausprobieren, bewertet wird allein die Entscheidung
      if (a.regler) {
        const werte = Object.fromEntries(a.regler.map(r => [r.name, r.start])), graph = $(".buehne .bild");
        const zeichne = () => { graph.innerHTML = plot({ ...a.plot, werte }); $$(".wert", feld).forEach((el, k) => { const r = a.regler[k]; el.innerHTML = satz(`$${r.name} = ${zahlTex(werte[r.name])}$`); }); };
        $$(".regler input", feld).forEach(inp => inp.oninput = () => { werte[a.regler[inp.dataset.k].name] = +inp.value; zeichne(); });
        zeichne();
      }
      // Kurze Antworten (Zahlen, Vektoren, kurze Terme) stehen zu zweit nebeneinander, das spart Platz
      if (!bild) {
        const breit = k => { const r = document.createRange(); r.selectNodeContents(k); return r.getBoundingClientRect().width; };
        if (karten.length % 2 === 0 && karten.every(k => breit(k) <= feld.parentElement.clientWidth / 2 - 54)) $(".optionen", feld).classList.add("zweispaltig");
      }
      karten.forEach(b => b.onclick = () => {
        karten.forEach(x => x.setAttribute("aria-pressed", x === b));
        bereit(() => {
          const ok = +b.dataset.i === a.richtig;
          b.classList.add(ok ? "ok" : "nein");
          auswertung(ok, bild ? "das grün umrandete Bild." : satz(a.optionen[a.richtig]), () => karten.find(x => +x.dataset.i === a.richtig).classList.add("ok"), a.rueck?.[b.dataset.i]);
        });
      });
    } else if (detektiv) {
      // Finde den Fehler: Socki schreibt eine Rechnung ins Heft, genau eine Zeile ist falsch. rechnung: Heftzeilen wie bei "weg", richtig: die Zeile mit dem Fehler
      const block = [{ zeilen: [...a.rechnung] }], heft = document.createElement("ol"), stifte = [];
      gleichungen(block);
      heft.className = "heft suche";
      heft.setAttribute("aria-label", "Sockis Rechnung");
      feld.append(heft);
      const maße = spalten(heft, block);
      let offen = null, lauf = null;
      const zeilen = block[0].zeilen.map((z, i) => {
        const li = document.createElement("li");
        li.className = "zeile";
        li.dataset.i = i;
        for (const [k, v] of [["role", "button"], ["tabindex", 0], ["aria-pressed", false], ["aria-label", `Zeile ${i + 1}: ${(z.links ? `${z.links} ${z.rechts}` : z).replace(/\$/g, "")}`]]) li.setAttribute(k, v);
        if (z.links) { li.classList.add("gleichung"); for (const x in maße[z.block]) li.style.setProperty("--" + x, maße[z.block][x] + "px"); }
        li.innerHTML = z.links ? gleichung(z) : satz(z);
        handschrift(li);
        heft.append(li);
        if (offen) stifte.push(offen);
        stifte.push(li);
        offen = $(".strich", li);
        return li;
      });
      feld.insertAdjacentHTML("beforeend", '<p class="hinweis">Tippe auf die Zeile mit dem Fehler.</p>');
      zeilen.forEach((li, i) => {
        li.onclick = () => {
          if (geprueft) return;
          zeilen.forEach(x => x.setAttribute("aria-pressed", x === li));
          bereit(() => {
            const ok = i === a.richtig, falsch = zeilen[a.richtig];
            lauf?.sofort();
            $(".hinweis", feld)?.remove();
            zeilen.forEach(x => { x.removeAttribute("role"); x.removeAttribute("tabindex"); x.removeAttribute("aria-pressed"); });
            li.classList.add(ok ? "ertappt" : "stimmt");
            auswertung(ok, "", () => { li.classList.remove("stimmt"); falsch.classList.add("ertappt"); }, a.rueck?.[i] || (i > a.richtig ? "Der Fehler passiert schon weiter oben. Ab da rechne ich mit dem falschen Ergebnis weiter." : i ? "Diese Zeile stimmt noch. Der Fehler kommt erst danach." : "Das ist nur der Anfang, hier stimmt noch alles."));
          });
        };
        li.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); li.click(); } };
      });
      // Beim ersten Mal schreibt Socki die Rechnung zügig hin. Ein Tipp aufs Heft zeigt alles sofort
      requestAnimationFrame(() => { if (heft.isConnected && !geprueft) lauf = schreibeAlle(stifte, .45); }); heft.addEventListener("click", () => lauf?.sofort());
    } else if (a.typ === "tippen") {
      // Stelle im Graphen oder Säule im Histogramm antippen. ziel: [x, y] oder [x, null], wenn nur die Stelle zählt
      const svg = $(".buehne .plot"), [zx, zy] = a.ziel, p = a.plot;
      const tx = a.toleranz ?? (p.saeulen ? 0 : (p.x[1] - p.x[0]) * .05), ty = a.toleranzY ?? (p.saeulen ? 0 : (p.y[1] - p.y[0]) * .07);
      svg.classList.add("tippbar");
      feld.innerHTML = `<p class="hinweis">${p.saeulen ? "Tippe auf eine Säule." : zy === null ? "Tippe auf die Stelle im Graphen." : "Tippe auf den Punkt im Graphen."}</p>`;
      const marke = ([x, y], farbe, klasse) => {
        $$("." + klasse, svg).forEach(m => m.remove());
        const [sx, sy] = plotPunkt(p, x, y), g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.setAttribute("class", klasse);
        g.innerHTML = sy === null ? `<path d="M${sx} 18V222" stroke="${farbe}" stroke-width="4" stroke-dasharray="8 6"/><circle cx="${sx}" cy="${p.saeulen ? 14 : plotPunkt(p, x, 0)[1]}" r="7" fill="${farbe}"/>`
          : `<circle cx="${sx}" cy="${sy}" r="11" fill="none" stroke="${farbe}" stroke-width="4"/><circle cx="${sx}" cy="${sy}" r="3.5" fill="${farbe}"/>`;
        svg.append(g);
      };
      svg.onclick = e => {
        if (geprueft) return;
        const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()), k = plotKoord(p, q.x, q.y);
        if (!k) return;
        if (zy === null) k[1] = null;
        marke(k, "var(--ink)", "wahl");
        bereit(() => {
          const ok = Math.abs(k[0] - zx) <= tx + 1e-9 && (zy === null || Math.abs(k[1] - zy) <= ty + 1e-9);
          marke(k, ok ? "var(--gruen-tief)" : "var(--rot)", "wahl");
          auswertung(ok, satz(a.loesung || (p.saeulen ? `die Säule bei $k = ${zx}$.` : zy === null ? `$x \\approx ${zahlTex(zx)}$` : `der Punkt $(${zahlTex(zx)} | ${zahlTex(zy)})$`)), () => marke([zx, zy], "var(--gruen-tief)", "soll"));
        });
      };
    } else if (a.typ === "zahl") {
      let t = "", notiz = null; // notiz: angetipptes Feld der Vierfeldertafel, sonst schreiben die Tasten in die Antwort
      feld.innerHTML = `${a.plot?.notiz ? '<p class="leise notizhilfe">Tafel als Notiz: Feld antippen und ausfüllen</p>' : ""}<div class="anzeige" aria-live="polite"><span>&nbsp;</span>${a.einheit ? `<small>${satz(a.einheit)}</small>` : ""}</div>
      <div class="tasten">${["7", "8", "9", "−", "⌫", "4", "5", "6", ",", "/", "1", "2", "3", "0"].map(z => `<button class="${z === "0" ? "doppelt" : ""}" aria-label="${{ "⌫": "Löschen", "/": "Bruchstrich", "−": "Minus", ",": "Komma" }[z] || z}" data-z="${z}">${z}</button>`).join("")}</div>`;
      taste = z => {
        if (geprueft) return;
        if (notiz) {
          const n = notiz.textContent.trim();
          notiz.textContent = (z === "⌫" ? n.slice(0, -1) : n.length < 5 ? n + z : n) || "\u00a0";
          return;
        }
        if (z === "⌫") t = t.slice(0, -1); else if (t.length < 10) t += z;
        $(".anzeige span").textContent = t || "\u00a0";
        bereit(Number.isFinite(zahlAus(t)) ? () => auswertung(Math.abs(zahlAus(t) - a.antwort) <= (a.toleranz ?? 0.005) + 1e-9, satz(a.loesung || "$" + alsText(a.antwort).replace("−", "-") + "$") + (a.einheit ? " " + satz(a.einheit) : ""), () => {}, a.fallen?.find(([w]) => Math.abs(zahlAus(t) - w) <= .0051)?.[1]) : null);
      };
      $$(".tasten button", feld).forEach(b => b.onclick = () => taste(b.dataset.z));
      const felder = $$(".buehne .notiz button");
      if (felder.length) {
        const waehle = f => { if (geprueft) return; notiz = f; felder.forEach(x => x.setAttribute("aria-pressed", x === f)); $(".anzeige", feld).classList.toggle("aktiv", !f); };
        felder.forEach(f => f.onclick = () => waehle(f === notiz ? null : f));
        $(".anzeige", feld).onclick = () => waehle(null);
        waehle(null);
      }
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
          auswertung(ok, soll.map((s, k) => `<span class="schritt">${k + 1}. ${satz(s)}</span>`).join(""), () => {});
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
          if (--offen) klang("paar"); else auswertung(fehler === 0, fehler ? "Alle Paare gefunden, aber mit Fehlversuch. Die Aufgabe steht jetzt auf deiner Merkliste." : "");
        } else {
          fehler++;
          klang("falsch");
          [w, b].forEach(x => { x.classList.add("nein"); setTimeout(() => x.classList.remove("nein"), 600); });
        }
      });
      knopf.hidden = true;
    } else throw new Error("Unbekannter Aufgabentyp: " + a.typ);
    setze(app);
  }

  function schluss() {
    taste = null;
    const perfekt = richtig === von;
    const schon = set && stand.sets[set];
    if (set && (!schon || schon.richtig / schon.von < richtig / von)) stand.sets[set] = { richtig, von };
    const vorher = sockis.filter(istFrei);
    if (tag) { // nur die 5 Kleinen des Tages zählen für Serie und XP
      stand.taeglich[tag] = { richtig, von };
      if (!stand.tage.includes(tag)) stand.tage.push(tag);
    }
    sichere();
    const neu = sockis.find(s => istFrei(s) && !vorher.includes(s)), loesen = tag && !neu && stand.merk.length > 0; // nach den 5 Kleinen, ein neuer Socki geht vor
    klang(perfekt ? "perfekt" : richtig / von >= .6 ? "gut" : "weiter");
    app.innerHTML = `<div class="ende"><h1><span class="marker">${perfekt ? "Alles auf Anhieb!" : "Geschafft!"}</span></h1>${figur("jubel")}
    <div class="ergebnis">${tag ? `<div><b>+${richtig}</b>XP</div>` : ""}<div><b>${richtig}/${von}</b>auf Anhieb</div>${tag ? `<div><b>${serie()}</b>${serie() === 1 ? "Tag" : "Tage"} Serie</div>` : `<div><b>${prozent({ richtig, von })}</b>Quote</div>`}</div>${loesen ? `<div>${merkWahl("")}</div>` : ""}<button class="knopf ${loesen ? "hell" : ""}" id="fertig">Fertig</button></div>`;
    if (loesen) $("#merkloesen").onclick = merkLoesen;
    $("#fertig").onclick = () => neu ? zeigeGewinn(neu) : zeigeStart();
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

// Ton an und aus, in der Kopfzeile und während der Übung. Gilt für das Gerät.
app.addEventListener("click", e => {
  const b = e.target.closest(".ton");
  if (!b) return;
  tonAn = !tonAn;
  schreib("5k-ton", tonAn);
  b.outerHTML = tonKnopf();
  $(".ton").focus({ preventScroll: true });
  klang("paar");
});

start();
// Nur in der lokalen Vorschau: einzelne Aufgaben zum Ansehen öffnen
if (/^(localhost)?$/.test(location.hostname)) Object.assign(window, { zeigeAufgaben: a => uebung(a, {}), tagesKleine, meineKleinen, merkId, wiederholung, sicherungstext, leseSicherung, setze, merke });
if ("serviceWorker" in navigator) {
  const sw = navigator.serviceWorker;
  let neueFassung = false;
  // Neue Fassung der App: neu laden, aber nie mitten in einer Übung oder beim Nachsehen
  const erneuere = () => { if (neueFassung && $(".reiter") && !document.querySelector("dialog")) { neueFassung = false; location.reload(); } };
  if (sw.controller) sw.addEventListener("controllerchange", () => { neueFassung = true; erneuere(); });
  app.addEventListener("click", () => setTimeout(erneuere));
  sw.register("sw.js").then(r => document.addEventListener("visibilitychange", () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
}
}
