'use strict';
// Statt einer leeren Seite den Fehler zeigen, damit man ihn per Screenshot melden kann.
const zeigeFehler = t => { const m = document.getElementById('meldung'); if (m) m.textContent = 'Fehler: ' + t; };
addEventListener('error', e => zeigeFehler(`${e.message} (Zeile ${e.lineno})`));
addEventListener('unhandledrejection', e => zeigeFehler(e.reason?.message || e.reason));
// Podboard – App. Enthält absichtlich keine Tabellen-ID, Script-Adresse oder Schlüssel:
// beides wird im Einrichtungsbildschirm eingegeben und nur auf diesem Gerät gespeichert.

// Versionen: 1.0.1 = kleine Korrektur, 1.1 = neue Funktion. Bei jeder neuen Version VERSION erhöhen,
// in NEUIGKEITEN kurz (für Laien) eintragen, was neu ist. Danach CACHE in sw.js hochzählen.
const VERSION = '1.0';
const NEUIGKEITEN = {};
const $ = q => document.querySelector(q);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const URL_MUSTER = /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/;
// Die Pokémon-Sammlung liegt auf derselben Adresse (jenstcg.github.io) und teilt sich den Speicher: deshalb „podboard.“ vor jedem Namen.
const lese = k => { try { return JSON.parse(localStorage.getItem('podboard.' + k)); } catch { return null; } };
const merke = (k, v) => localStorage.setItem('podboard.' + k, JSON.stringify(v));
// Antwort von doGet. Fehlt eine Liste, stürzt die App beim Start ab (leere Seite) – dann lieber neu laden lassen.
const fehlt = d => ['decks', 'commander', 'orte', 'pauperGegner'].filter(k => !Array.isArray(d?.[k]));
// Hell / Dunkel / System: leer = wie das Handy eingestellt ist.
const thema = t => { document.documentElement.dataset.thema = t || ''; $('meta[name=theme-color]').content = getComputedStyle(document.body).backgroundColor; };
thema(lese('thema'));

// ---------- Mikro-Animationen (dezent, respektiert „Bewegung reduzieren“) ----------
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let tabAlt = {}, gleitRichtung = '', statZaehlen = false;

// Position des aktiven Auswahl-Knopfs merken, bevor die Ansicht neu gezeichnet wird.
function merkeTab(btn) {
  const row = btn?.closest?.('[data-tabs]');
  if (!row || ruhig()) return;
  const aktiv = row.querySelector('.tab-gleiter') || row.querySelector('.wahl.an');
  if (!aktiv) return;
  const r = row.getBoundingClientRect(), a = aktiv.getBoundingClientRect();
  tabAlt[row.dataset.tabs] = { x: a.left - r.left, y: a.top - r.top, w: a.width, h: a.height };
}

// Rote Auswahl-Fläche flüssig von der alten zur neuen Position gleiten lassen.
function gleiteTabs(wurzel = document) {
  if (ruhig()) { tabAlt = {}; return; }
  wurzel.querySelectorAll('[data-tabs]').forEach(row => {
    const name = row.dataset.tabs, alt = tabAlt[name];
    if (!alt) return;
    delete tabAlt[name];
    const neu = row.querySelector('.wahl.an');
    if (!neu) return;
    const r = row.getBoundingClientRect(), b = neu.getBoundingClientRect();
    const ziel = { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height };
    if (Math.abs(alt.x - ziel.x) < 1 && Math.abs(alt.y - ziel.y) < 1 && Math.abs(alt.w - ziel.w) < 1) return;
    const g = document.createElement('span');
    g.className = 'tab-gleiter';
    g.setAttribute('aria-hidden', 'true');
    g.style.cssText = `transform:translate(${alt.x}px,${alt.y}px);width:${alt.w}px;height:${alt.h}px`;
    row.classList.add('gleitet');
    row.prepend(g);
    void g.offsetWidth;
    g.style.transform = `translate(${ziel.x}px,${ziel.y}px)`;
    g.style.width = ziel.w + 'px';
    g.style.height = ziel.h + 'px';
    const ende = () => { if (g.isConnected) g.remove(); row.classList.remove('gleitet'); };
    g.addEventListener('transitionend', ende, { once: true });
    setTimeout(ende, 280);
  });
}

// Zahlen in der Statistik weich hochzählen (feste Ziffernbreite verhindert Wackeln).
const zahlText = (v, art) => art === 'int' ? String(Math.round(v)) : art === 'pct' ? Math.round(v) + ' %' : 'Ø ' + komma(v);
const zahlSpan = (wert, art) => `<span data-zahl="${wert}" data-art="${art}">${zahlText(wert, art)}</span>`;

function zaehleZahlen(wurzel = document) {
  if (ruhig()) return;
  wurzel.querySelectorAll('[data-zahl]').forEach(el => {
    const ziel = +el.dataset.zahl, art = el.dataset.art;
    if (!Number.isFinite(ziel) || ziel === 0) return;
    const t0 = performance.now(), dauer = 320;
    const tick = t => {
      if (!el.isConnected) return;
      const p = Math.min(1, (t - t0) / dauer), e = 1 - Math.pow(1 - p, 3);
      el.textContent = zahlText(ziel * e, art);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// Dezenter Funken-Effekt beim Speichern eines Spiels.
function funken(anker) {
  if (ruhig()) return;
  const r = anker?.getBoundingClientRect?.();
  const cx = r ? r.left + r.width / 2 : innerWidth / 2, cy = r ? r.top + r.height / 2 : innerHeight - 80;
  for (let i = 0; i < 10; i++) {
    const w = (Math.PI * 2 * i) / 10 + (Math.random() - .5) * .35, d = 28 + Math.random() * 28;
    const f = document.createElement('span');
    f.className = 'funke';
    f.style.left = cx + 'px'; f.style.top = cy + 'px';
    f.style.background = i % 2 ? 'var(--rand)' : 'var(--akzent)';
    f.style.setProperty('--dx', (Math.cos(w) * d).toFixed(1) + 'px');
    f.style.setProperty('--dy', (Math.sin(w) * d - 8).toFixed(1) + 'px');
    f.style.setProperty('--rot', Math.round((Math.random() - .5) * 160) + 'deg');
    document.body.append(f);
    setTimeout(() => f.remove(), 520);
  }
}

// Kreisförmiger Hell/Dunkel-Wechsel vom angetippten Knopf aus (fällt sonst sauber zurück).
function wechselThema(wert, knopf) {
  const anwenden = () => { merke('thema', wert); thema(wert); render(); };
  if (!document.startViewTransition || ruhig() || !knopf) return anwenden();
  const r = knopf.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const vt = document.startViewTransition(anwenden);
  vt.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rad}px at ${x}px ${y}px)`] },
      { duration: 380, easing: 'cubic-bezier(.22, 1, .36, 1)', pseudoElement: '::view-transition-new(root)' }
    );
  }).catch(() => {});
}

// Live-Prüfung auf dem Einrichtungsbildschirm.
function pruefeSetup() {
  const u = $('#s-url'), k = $('#s-key'), pu = $('#pruef-url'), pk = $('#pruef-key');
  if (!u || !pu) return;
  const uv = u.value.trim(), kv = k.value.trim();
  pu.className = 'pruef' + (!uv ? '' : URL_MUSTER.test(uv) ? ' ok' : ' fehler');
  pu.textContent = !uv ? '' : URL_MUSTER.test(uv) ? '✓ gültige Script-Adresse' : 'Muss mit https://script.google.com/macros/s/ beginnen und auf /exec enden';
  pk.className = 'pruef' + (kv ? ' ok' : '');
  pk.textContent = kv ? '✓ Schlüssel eingetragen' : '';
}

let cfg = lese('cfg');          // { url, key }
let daten = lese('daten');
const datenKaputt = daten && fehlt(daten).length > 0;
if (datenKaputt) daten = null;
let spiel = lese('entwurf');    // aktuelles, noch nicht gespeichertes Spiel
let schritt = lese('schritt') || 0;
let entwurf = spiel?.format && schritt > 0 ? { spiel, schritt } : null;
let ansicht = cfg && daten ? 'spiel' : 'setup';
let meldung = '';
let farbe = new Map();
let commanderIndex = [];

// Link aus dem QR-Code: …/#url=…&key=… füllt die Einrichtung vor.
const vorschlag = { url: cfg?.url || '', key: datenKaputt ? cfg?.key || '' : '' };
if (datenKaputt && cfg) meldung = 'Die gespeicherten Daten sind unvollständig. Bitte auf „Verbinden“ tippen.';
function ausLink() {
  const hash = new URLSearchParams(location.hash.slice(1));
  if (!hash.has('url')) return false;
  vorschlag.url = hash.get('url'); vorschlag.key = hash.get('key') || '';
  history.replaceState(null, '', location.pathname); // Schlüssel nicht in der Adresszeile stehen lassen
  ansicht = 'setup'; meldung = 'Werte aus dem QR-Code übernommen – tippe auf „Verbinden“.';
  return true;
}
ausLink();
addEventListener('hashchange', () => { if (ausLink() || formatAusLink()) render(); }); // falls die App schon offen war

// Link vom Dashboard der Tabelle: …/#format=Commander springt gleich zur Deckwahl. Ein angefangenes Spiel bleibt erhalten.
function formatAusLink() {
  const f = new URLSearchParams(location.hash.slice(1)).get('format');
  if (!['Commander', 'Pauper'].includes(f)) return false;
  history.replaceState(null, '', location.pathname);
  if (!cfg || !daten || ansicht !== 'spiel' || (spiel && schritt > 0)) return false;
  if (!spiel) neuesSpiel();
  spiel.format = f;
  if (f === 'Commander') spiel.art = 'Casual';
  gegnerAnpassen(); schritt = 1;
  return true;
}

// ---------- Verbindung zum Script ----------
// Google liefert die Antwort ab und zu nicht aus (hängt ohne Daten): kurzes Zeitlimit, dann neu versuchen.
// Bei POST ungefährlich, weil die Sync-ID doppelte Einträge verhindert.
async function holeJson(url, opt = {}) {
  let r;
  for (let versuch = 1; !r; versuch++) {
    try {
      r = await fetch(url, { ...opt, signal: AbortSignal.timeout(15000) });
    } catch (e) {
      if (e.name !== 'TimeoutError') throw new Error('Keine Verbindung');
      if (versuch === 4) throw new Error('Keine Antwort von Google (Zeitlimit)');
    }
  }
  // Falsche Script-Adresse (z. B. alte Bereitstellung) liefert eine Google-Fehlerseite statt Daten.
  try { return await r.json(); } catch { throw new Error('Diese Script-Adresse liefert keine Daten – bitte Adresse prüfen'); }
}

async function laden(c = cfg, nurSpiele = false) {
  const leicht = nurSpiele && daten && Array.isArray(daten.decks) && Array.isArray(daten.commander);
  const d = await holeJson(c.url + '?key=' + encodeURIComponent(c.key) + (leicht ? '&nur=spiele' : ''));
  if (!d.ok) throw new Error(d.error);
  const voll = leicht ? { ...daten, spiele: d.spiele, orte: d.orte, pauperGegner: d.pauperGegner } : d;
  if (fehlt(voll).length) throw new Error('Das Script liefert unvollständige Daten (fehlt: ' + fehlt(voll).join(', ') + ')');
  daten = voll;
  merke('daten', voll);
  if (!leicht) listen();
}

async function senden(format, zeile) {
  const d = await holeJson(cfg.url, { method: 'POST', body: JSON.stringify({ key: cfg.key, format, spiel: zeile }) });
  if (!d.ok) throw new Error(d.error);
  // Nur das Podboard-Script meldet „doppelt“. Sonst bliebe das Spiel nicht in der Warteschlange, obwohl es nirgends gespeichert ist.
  if (typeof d.doppelt !== 'boolean') throw new Error('Diese Script-Adresse gehört nicht zu Podboard');
  return d;
}

function listen() {
  // CommanderDB schreibt alphabetisch ("GW") und farblos leer; Blatt „Color Identity“ nutzt WUBRG-Reihenfolge und "C".
  farbe = new Map(daten.commander.map(([name, ci]) => [name, ordne(ci) || 'C']));
  commanderIndex = daten.commander.map(([name]) => [name, norm(name)]);
}
const ordne = s => [...'WUBRGC'].filter(x => s.includes(x)).join('');

// ---------- Spiel-Entwurf ----------
const heute = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const leererGegner = () => ({ deck: '', farben: '' });
// Ein angefangenes Spiel kann tagelang liegen: Hat der Nutzer das Datum nicht selbst gewählt, gilt immer heute.
function datumAktualisieren() {
  if (!spiel || spiel.datumGewaehlt || spiel.datum === heute()) return false;
  spiel.datum = heute(); merken(); return true;
}

function neuesSpiel() {
  spiel = {
    format: '', deck: '', datum: heute(), ort: '', art: 'Casual', runde: '',
    anzahl: '4', gegner: [], start: '', gewinner: '', platz: '', mull: '0', notizen: '', draw: false,
    spiele: [{ start: '', sieg: '' }, { start: '', sieg: '' }, { start: '', sieg: '' }],
    syncId: crypto.randomUUID(), erfasst: new Date().toISOString(),
  };
  schritt = 0;
  gegnerAnpassen();
}

function gegnerAnpassen() {
  const n = spiel.format === 'Pauper' ? 1 : +spiel.anzahl - 1;
  spiel.gegner = Array.from({ length: n }, (_, i) => spiel.gegner[i] || leererGegner());
}

const hol = pfad => pfad.split('.').reduce((o, k) => o?.[k], spiel);
function setze(pfad, wert) {
  const k = pfad.split('.'), letzt = k.pop();
  k.reduce((o, x) => o[x], spiel)[letzt] = wert;
}

// Bo3: nur die Spiele, die im Match zählen (bis jemand 2 Siege hat).
function pauperSpiele() {
  const r = []; let ich = 0, geg = 0;
  for (const g of spiel.spiele) {
    if (ich === 2 || geg === 2) break;
    r.push(g);
    if (!g.sieg) break;
    g.sieg === 'Ich' ? ich++ : geg++;
  }
  return { r, ich, geg };
}

// Spiel → Zeile für die Tabelle, Schlüssel = Spaltenüberschriften.
function zeile(s = spiel) {
  const num = v => v === '' ? '' : Number(v);
  const gemeinsam = {
    Datum: s.datum, Ort: s.ort.trim(), 'Mein Deck': s.deck, Mulligans: num(s.mull),
    Notizen: s.notizen.trim(),
    'Turnier/Casual': s.art, Runde: s.art === 'Turnier' ? num(s.runde) : '',
    'Erfasst am': s.erfasst, 'Sync-ID': s.syncId,
  };
  if (s.format === 'Commander') {
    const gegner = Object.fromEntries([0, 1, 2, 3, 4].map(i => ['Gegner ' + (i + 1), s.gegner[i]?.deck.trim() || '']));
    return { ...gemeinsam, Spieleranzahl: num(s.anzahl), ...gegner, 'Gegner-Farben': s.gegner.map(g => g.farben).join(', '), Startspieler: s.start, Platzierung: num(s.platz), Gewinner: s.gewinner };
  }
  const { r, ich, geg } = pauperSpiele(), gesp = r.filter(x => x.sieg), gd = s.gegner[0].deck.trim();
  if (s.draw) {
    return { ...gemeinsam, Gegner: gd, Startspieler: '', 'Anzahl Spiele': 0, Gewinner: 'Draw', Ergebnis: '0:0', 'Startspieler je Spiel': '' };
  }
  const deckVon = wer => wer === 'Ich' ? s.deck : wer === 'Gegner' ? gd : '';
  return {
    ...gemeinsam, Gegner: gd, Startspieler: deckVon(gesp[0]?.start), 'Anzahl Spiele': gesp.length,
    Gewinner: ich > geg ? s.deck : ich < geg ? gd : 'Draw', Ergebnis: ich + ':' + geg, // „Draw“ ausdrücklich: so erkennt die Tabelle es auch ohne Spalte „Ergebnis“
    'Startspieler je Spiel': gesp.map(x => x.start || '?').join(', '),
  };
}

// ---------- Bausteine ----------
const wahl = (pfad, wert, text = wert) =>
  `<button class="wahl${hol(pfad) === wert ? ' an' : ''}" data-pfad="${pfad}" data-wert="${esc(wert)}">${esc(text)}</button>`;
const feld = (pfad, label, attr = '') =>
  `<label>${label}<input data-pfad="${pfad}" value="${esc(hol(pfad))}" ${attr}></label>`;
const zahl = 'type="number" inputmode="numeric" min="0"';
// Quadrate: bis 2 Stück zwei pro Reihe, ab 3 Stück drei pro Reihe; ab 10 Stück kompakt mit Suchzeile.
function kacheln(pfad, werte) {
  const viele = werte.length > 9;
  const art = werte.length <= 2 ? 'gross' : viele ? 'kompakt' : 'mittel';
  return (viele ? '<input type="search" data-filter placeholder="Suchen, z. B. 2 Buchstaben" autocomplete="off" aria-label="Deck suchen">' : '')
    + `<div class="kacheln ${art}">${werte.map(w => wahl(pfad, w).replace(/>([^<]*)<\/button>$/, '><span>$1</span></button>')).join('')}</div>`;
}

function gegnerHtml() {
  const cmd = spiel.format === 'Commander';
  return (cmd ? `<p class="klein">Spieler am Tisch (mit dir)</p><div class="raster" data-tabs="anzahl">${['2', '3', '4', '5', '6'].map(n => wahl('anzahl', n)).join('')}</div>` : '')
    + spiel.gegner.map((g, i) => `<fieldset><legend>Gegner${cmd ? ' ' + (i + 1) : ''}</legend>
      ${feld(`gegner.${i}.deck`, cmd ? 'Commander' : 'Deck / Archetyp', `data-vorschlag="${cmd ? 'commander' : 'pauper'}" autocomplete="off" autocapitalize="words"`)}
      ${cmd && g.deck.trim() && !g.deck.includes(' + ') ? `<button class="klein-btn partner-btn" data-aktion="partner" data-gegner="${i}">+ Partner / Hintergrund</button>` : ''}
      ${cmd ? `<div class="farben">${[...'WUBRGC'].map(f => `<button class="farbe f${f}${g.farben.includes(f) ? ' an' : ''}" data-farbe="${i}${f}" aria-label="Farbe ${f}" aria-pressed="${g.farben.includes(f)}">${f}</button>`).join('')}</div>` : ''}
    </fieldset>`).join('');
}

function commanderHtml() {
  const tisch = [spiel.deck, ...spiel.gegner.map(g => g.deck.trim())].filter(Boolean);
  return `<h3>Wer hat angefangen?</h3><div class="liste">${tisch.map(t => wahl('start', t)).join('')}</div>
    <h3>Gewinner</h3><div class="liste">${tisch.map(t => wahl('gewinner', t)).join('')}</div>
    <h3>Meine Platzierung</h3><div class="raster" data-tabs="platz">${Array.from({ length: +spiel.anzahl }, (_, i) => wahl('platz', String(i + 1))).join('')}</div>
    <h3>Meine Mulligans</h3><div class="raster" data-tabs="mull">${['0', '1', '2', '3', '4'].map(m => wahl('mull', m)).join('')}</div>`;
}

function pauperHtml() {
  if (spiel.draw) {
    return `<button class="wahl an breit-klein" data-aktion="toggle-draw">Intentional Draw (0:0)</button>
      <p class="ergebnis">Ergebnis 0:0 (Draw)</p>`;
  }
  const { r, ich, geg } = pauperSpiele();
  return r.map((_, i) => `<fieldset><legend>Spiel ${i + 1}</legend>
      <p class="klein">Angefangen</p><div class="raster" data-tabs="start-${i}">${wahl(`spiele.${i}.start`, 'Ich')}${wahl(`spiele.${i}.start`, 'Gegner')}</div>
      <p class="klein">Gewonnen</p><div class="raster" data-tabs="sieg-${i}">${wahl(`spiele.${i}.sieg`, 'Ich')}${wahl(`spiele.${i}.sieg`, 'Gegner')}</div>
    </fieldset>`).join('')
    + `<p class="ergebnis">Ergebnis ${ich}:${geg}</p>
    ${!ich && !geg ? '<button class="wahl breit-klein" data-aktion="toggle-draw">Intentional Draw (0:0)</button>' : ''}
    <h3>Meine Mulligans (gesamt)</h3><div class="raster" data-tabs="mull">${['0', '1', '2', '3', '4'].map(m => wahl('mull', m)).join('')}</div>`;
}

function entwurfHtml() {
  if (!entwurf) return '';
  const e = entwurf.spiel, s = SCHRITTE[entwurf.schritt];
  const info = [e.format, e.deck].filter(Boolean).join(' · ');
  return `<div class="entwurf">
    <div><p class="klein">Angefangenes Spiel (${entwurf.schritt + 1}/${SCHRITTE.length} · ${esc(s.titel)})</p><b>${esc(info)}</b></div>
    <div class="entwurf-aktionen">
      <button class="haupt" data-aktion="fortsetzen">Fortsetzen</button>
      <button class="klein-btn" data-aktion="verwerfen" aria-label="Entwurf verwerfen">✕</button>
    </div>
  </div>`;
}

const SCHRITTE = [
  { titel: 'Startseite', html: () => entwurfHtml() + '<h2>Spiel eintragen</h2>' + kacheln('format', ['Commander', 'Pauper'])
      + `<h2>Statistiken</h2><div class="kacheln gross">${['Commander', 'Pauper'].map(a =>
        `<button class="wahl" data-aktion="statistik" data-art="${a}"><span>${a}</span></button>`).join('')}</div>
      <button class="breit" data-aktion="statistik" data-art="Gesamt">Gesamt</button>`, tippen: true,
    fehlt: () => !spiel.format && 'Bitte Format wählen.' },
  { titel: 'Mit welchem Deck?', tippen: true, html: () => {
      const d = daten.decks.filter(x => x.Format === spiel.format).sort((a, b) => a.Deckname.localeCompare(b.Deckname, 'de'));
      return d.length ? kacheln('deck', d.map(x => x.Deckname))
        : `<p>Keine ${esc(spiel.format)}-Decks in „Meine Decks“. Trag sie dort ein und lade die Daten in den Einstellungen neu.</p>`;
    }, fehlt: () => !spiel.deck && 'Bitte Deck wählen.' },
  { titel: 'Wann & wo', html: () => feld('datum', 'Datum', 'type="date"') + feld('ort', 'Ort / Store', 'data-vorschlag="orte" autocomplete="off"')
      + (spiel.format === 'Pauper' ? `<p class="klein">Art</p><div class="raster" data-tabs="art">${wahl('art', 'Casual')}${wahl('art', 'Turnier')}</div>` : '')
      + (spiel.art === 'Turnier' ? feld('runde', 'Runde', zahl) : ''),
    fehlt: () => !spiel.datum && 'Bitte Datum eingeben.' },
  { titel: 'Gegner', html: gegnerHtml,
    fehlt: () => spiel.gegner.some(g => !g.deck.trim()) && 'Bitte bei jedem Gegner das Deck eintragen.' },
  { titel: 'Ergebnis', html: () => spiel.format === 'Pauper' ? pauperHtml() : commanderHtml(),
    fehlt: () => spiel.format === 'Pauper'
      ? (!spiel.draw && !pauperSpiele().r[0].sieg && 'Bitte mindestens Spiel 1 oder Intentional Draw wählen.')
      : (!spiel.gewinner && 'Bitte Gewinner wählen.') || (!spiel.platz && 'Bitte Platzierung wählen.') },
  { titel: 'Notizen', html: () => `<textarea data-pfad="notizen" aria-label="Notizen">${esc(spiel.notizen)}</textarea>`,
    fehlt: () => '' },
];

// ---------- Statistik ----------
const prozent = (a, b) => b ? Math.round(a / b * 100) + ' %' : '–';
const nSpiele = n => n + (n === 1 ? ' Spiel' : ' Spiele');
const komma = x => x.toLocaleString('de', { maximumFractionDigits: 1 });
const gruppiere = (liste, f) => liste.reduce((m, x) => m.set(f(x), [...(m.get(f(x)) || []), x]), new Map());
const meiste = m => [...m].sort((a, b) => b[1].length - a[1].length);
// Pauper-Match aus meiner Sicht: S, N oder D. „Ergebnis“ (2:1) zuerst, weil im Spiegelmatch der Gewinner wie mein Deck heißt.
function pauperErgebnis(s) {
  const m = /^(\d+):(\d+)$/.exec(s.ergebnis || '');
  if (m) return +m[1] > +m[2] ? 'S' : +m[1] < +m[2] ? 'N' : 'D';
  return s.gewinner === 'Draw' ? 'D' : s.gewinner === s.deck ? 'S' : 'N';
}
console.assert(pauperErgebnis({ deck: 'Tron', gewinner: 'Tron', ergebnis: '1:2' }) === 'N' && pauperErgebnis({ deck: 'Tron', gewinner: 'Draw' }) === 'D');

function statCommander(spiele) {
  const mit = spiele.filter(s => s.deck && +s.platz > 0);
  if (!mit.length) return '<p>Noch keine Commander-Spiele mit Platzierung.</p>';
  const plaetze = Math.max(4, ...mit.map(s => +s.platz));
  return [...gruppiere(mit, s => s.deck)].map(([deck, l]) => ({ deck, l, schnitt: l.reduce((a, s) => a + +s.platz, 0) / l.length }))
    .sort((a, b) => a.schnitt - b.schnitt)
    .map(({ deck, l, schnitt }) => `<div class="karte"><h3><span>${esc(deck)}</span><span>${zahlSpan(schnitt, 'komma')}</span></h3>
      <div class="plaetze">${Array.from({ length: plaetze }, (_, i) => {
        const n = l.filter(s => +s.platz === i + 1).length;
        return `<div${i === 0 && n ? ' class="sieg"' : ''}><small>${i + 1}.</small>${n}</div>`;
      }).join('')}</div>
      <p class="klein">${nSpiele(l.length)} · Ø = Durchschnittsplatz</p></div>`).join('');
}

function statPauper(spiele) {
  const l = spiele.filter(s => s.deck).map(s => ({ ...s, e: pauperErgebnis(s) }));
  if (!l.length) return '<p>Noch keine Pauper-Spiele.</p>';
  const z = (x, e) => x.filter(s => s.e === e).length;
  return meiste(gruppiere(l, s => s.deck)).map(([deck, x]) => `<div class="karte"><h3><span>${esc(deck)}</span><span>${x.length ? zahlSpan(z(x, 'S') / x.length * 100, 'pct') : '–'}</span></h3>
      <p class="klein">${nSpiele(x.length)}, davon ${z(x, 'S')} gewonnen, ${z(x, 'N')} verloren${z(x, 'D') ? `, ${z(x, 'D')} Draw` : ''}</p></div>`).join('')
    + `<h3>Letzte 10 Spiele</h3><p class="klein">Neuestes links · S = Sieg, N = Niederlage, D = Draw</p>
      <div class="form">${l.slice(-10).reverse().map(s => `<span${s.e === 'S' ? ' class="sieg"' : ''}>${s.e}</span>`).join('')}</div>`
    + `<h3>Häufigste Gegner</h3>${meiste(gruppiere(l.filter(s => s.gegner), s => s.gegner)).slice(0, 5).map(([g, x]) =>
      `<div class="reihe"><span>${esc(g)}</span><span class="klein">${x.length}× · ${z(x, 'S')} S, ${z(x, 'N')} N${z(x, 'D') ? `, ${z(x, 'D')} D` : ''}</span></div>`).join('')}`;
}

function statGesamt({ Commander, Pauper }) {
  const c = Commander.filter(s => s.deck), p = Pauper.filter(s => s.deck);
  const cs = c.filter(s => +s.platz === 1).length, ps = p.filter(s => pauperErgebnis(s) === 'S').length;
  const ges = c.length + p.length, siege = cs + ps;
  const box = (zahlHtml, text) => `<div><b>${zahlHtml}</b><span class="klein">${text}</span></div>`;
  const reihe = (f, n, s) => `<div class="reihe"><span>${f}</span><span class="klein">${nSpiele(n)} · ${s} Siege · ${prozent(s, n)}</span></div>`;
  return `<div class="zahlen">${box(zahlSpan(ges, 'int'), 'Spiele')}${box(zahlSpan(siege, 'int'), 'Siege')}${box(ges ? zahlSpan(siege / ges * 100, 'pct') : '–', 'Quote')}</div>`
    + reihe('Commander', c.length, cs) + reihe('Pauper', p.length, ps)
    + '<p class="klein">Commander zählt als Sieg, wenn du 1. geworden bist.</p>';
}

function statistikHtml(art) {
  const s = daten.spiele;
  if (!s) return '<p>Die Spiele sind noch nicht geladen. Mit Internet in den Einstellungen auf „Decks &amp; Commander neu laden“ tippen.</p>';
  return art === 'Commander' ? statCommander(s.Commander) : art === 'Pauper' ? statPauper(s.Pauper) : statGesamt(s);
}
let statArt = '';

// ---------- Anzeige ----------
function merken() {
  if (!spiel || schritt === 0) return;
  merke('entwurf', spiel);
  merke('schritt', schritt);
  entwurf = { spiel, schritt };
}

function entwurfLoeschen() {
  localStorage.removeItem('podboard.entwurf');
  localStorage.removeItem('podboard.schritt');
  entwurf = null;
}

function bestaetigen(titel, text, okText, okAktion) {
  const d = document.createElement('dialog');
  d.innerHTML = `<h2>${esc(titel)}</h2><p class="klein">${esc(text)}</p>
    <div class="dialog-aktionen"><button value="abbrechen">Abbrechen</button><button class="haupt" value="ok">${esc(okText)}</button></div>`;
  d.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) d.close(b.value);
  });
  d.addEventListener('close', () => {
    const ok = d.returnValue === 'ok';
    d.remove();
    if (ok) okAktion();
  });
  document.body.append(d);
  d.showModal();
}

function render() {
  if (spiel) merken();
  const main = $('#inhalt'), knoepfe = $('#knoepfe'), balken = $('#fortschritt');
  $('#meldung').textContent = meldung;
  document.querySelectorAll('header button').forEach(b => {
    b.hidden = ansicht === 'statistik' || (b.dataset.aktion === 'neu' && (ansicht !== 'spiel' || schritt === 0));
  });
  if (balken) {
    const aktiv = ansicht === 'spiel' && schritt > 0;
    balken.style.width = aktiv ? (schritt / (SCHRITTE.length - 1) * 100) + '%' : '0';
    balken.style.opacity = aktiv ? '1' : '0';
  }

  const fertig = () => {
    if (gleitRichtung && !ruhig()) {
      const kl = gleitRichtung === 'rechts' ? 'von-rechts' : gleitRichtung === 'links' ? 'von-links' : 'sanft-rein';
      main.classList.remove('von-rechts', 'von-links', 'sanft-rein');
      void main.offsetWidth;
      main.classList.add(kl);
    }
    gleitRichtung = '';
    gleiteTabs(main);
    if (statZaehlen) { statZaehlen = false; zaehleZahlen(main); }
    if (ansicht === 'setup') pruefeSetup();
  };

  if (ansicht === 'statistik') {
    $('#titel').textContent = 'Statistik · ' + statArt;
    main.innerHTML = statistikHtml(statArt);
    knoepfe.innerHTML = '<button data-aktion="zum-spiel">Zurück</button>';
    return fertig();
  }

  if (ansicht === 'setup') {
    $('#titel').textContent = 'Einrichten';
    main.innerHTML = `<h2>Mit deiner Tabelle verbinden</h2>
      <p class="klein">Öffne deine Google-Tabelle, Menü „Podboard → Einrichten / Verbindung anzeigen“ und kopiere beide Werte hierher.</p>
      <label>Script-Adresse<textarea id="s-url" rows="3" autocomplete="off">${esc(vorschlag.url)}</textarea></label><p id="pruef-url" class="pruef"></p>
      <label>Schlüssel<input id="s-key" value="${esc(vorschlag.key)}" autocomplete="off"></label><p id="pruef-key" class="pruef"></p>`;
    knoepfe.innerHTML = (cfg && daten ? '<button data-aktion="zum-spiel">Abbrechen</button>' : '')
      + '<button class="haupt" data-aktion="verbinden">Verbinden</button>';
    return fertig();
  }

  if (ansicht === 'einstellungen') {
    $('#titel').textContent = 'Einstellungen';
    main.innerHTML = `<h2>Einstellungen</h2>
      <p class="klein">Verbunden mit<br>…${esc(cfg.url.slice(-30))}</p>
      <p class="klein">${daten.decks.length} Decks, ${daten.commander.length} Commander geladen.</p>
      <p class="klein">Podboard Version ${VERSION}</p>
      <p class="klein">Darstellung</p>
      <div class="raster" data-tabs="thema">${[['', 'System'], ['hell', 'Hell'], ['dunkel', 'Dunkel'], ['special', 'Special']].map(([w, n]) =>
        `<button class="wahl${(lese('thema') || '') === w ? ' an' : ''}" data-aktion="thema" data-thema="${w}">${n}</button>`).join('')}</div>
      <div class="weiter">
        <button data-aktion="neu-laden">Decks &amp; Commander neu laden</button>
        <button class="gefahr halten" data-halten="reset"><span>Verbindung zurücksetzen (gedrückt halten)</span></button>
      </div>`;
    knoepfe.innerHTML = '<button class="haupt" data-aktion="zum-spiel">Zurück</button>';
    return fertig();
  }

  const S = SCHRITTE[schritt];
  $('#titel').textContent = `${schritt + 1}/${SCHRITTE.length} · ${S.titel}`;
  main.innerHTML = S.html(); // Titel steht schon oben in der Kopfzeile
  const letzter = schritt === SCHRITTE.length - 1;
  // Bei Kachel-Schritten führt der Tipp auf eine Kachel weiter: dort nur „Zurück“ (Startseite gar nichts).
  knoepfe.innerHTML = (schritt ? '<button data-aktion="zurueck">Zurück</button>' : '')
    + (S.tippen ? '' : `<button class="haupt" data-aktion="weiter">${letzter ? 'Speichern' : 'Weiter'}</button>`);
  fertig();
}

function gehe(n) { gleitRichtung = n > schritt ? 'rechts' : n < schritt ? 'links' : ''; schritt = n; meldung = ''; render(); $('#inhalt').scrollTop = 0; }

// ---------- Offline-Warteschlange (IndexedDB) ----------
// Jedes Spiel landet zuerst hier und wird erst gelöscht, wenn die Tabelle es bestätigt hat.
const db = new Promise((ok, err) => {
  const r = indexedDB.open('podboard', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('warte', { keyPath: 'syncId' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => err(r.error);
});
async function ablage(modus, f) {
  const d = await db;
  return new Promise((ok, err) => {
    const t = d.transaction('warte', modus), q = f(t.objectStore('warte'));
    t.oncomplete = () => ok(q.result);
    t.onerror = () => err(t.error);
  });
}
const warteschlange = () => ablage('readonly', st => st.getAll());
const einreihen = x => ablage('readwrite', st => st.put(x));
const entfernen = id => ablage('readwrite', st => st.delete(id));

let wartend = 0, syncLaeuft = false;

function zeigeSync(text = '') {
  const el = $('#sync');
  el.hidden = !wartend && !text;
  el.innerHTML = `<span>${wartend ? `${wartend} ${wartend === 1 ? 'Spiel wartet' : 'Spiele warten'} auf Sync. ` : ''}${esc(text)}</span>`
    + (wartend ? `<button data-aktion="sync"${syncLaeuft ? ' disabled' : ''}>Jetzt synchronisieren</button>` : '');
}

async function sync() {
  if (syncLaeuft || !cfg) return;
  syncLaeuft = true;
  let text = '';
  try {
    const liste = await warteschlange();
    wartend = liste.length;
    if (wartend && !navigator.onLine) text = 'Offline – wird gesendet, sobald Internet da ist.';
    else if (wartend) {
      zeigeSync('Sende …');
      for (const x of liste) {
        // Kein Grund zur Sorge: das Spiel bleibt gespeichert, der nächste Versuch kommt automatisch.
        try { await senden(x.format, x.zeile); } catch (e) { text = 'Noch nicht gesendet (' + e.message + '). Neuer Versuch automatisch in 1 Minute.'; break; }
        await entfernen(x.syncId); // auch bei „doppelt“: die Tabelle hat das Spiel schon
        wartend--;
        zeigeSync('Sende …');
      }
      if (!wartend) { text = 'Alles synchronisiert ✓'; laden(cfg, true).catch(() => {}); }
    }
  } finally {
    syncLaeuft = false;
    zeigeSync(text);
    if (text === 'Alles synchronisiert ✓') setTimeout(() => { if (!wartend) zeigeSync(); }, 4000);
  }
}

async function speichern(knopf) {
  try {
    await einreihen({ syncId: spiel.syncId, format: spiel.format, zeile: zeile() });
  } catch (e) {
    meldung = 'Konnte nicht auf dem Gerät speichern: ' + e.message; // Entwurf bleibt erhalten
    return render();
  }
  funken(knopf);
  wartend++;
  entwurfLoeschen();
  neuesSpiel(); gleitRichtung = 'sanft'; schritt = 0;
  meldung = 'Gespeichert ✓';
  render(); $('#inhalt').scrollTop = 0;
  sync();
}

const AKTIONEN = {
  async verbinden() {
    const c = { url: $('#s-url').value.trim(), key: $('#s-key').value.trim() };
    vorschlag.url = c.url; vorschlag.key = c.key; // Eingaben bleiben bei Fehlermeldung stehen
    if (!URL_MUSTER.test(c.url)) { meldung = 'Die Script-Adresse muss mit https://script.google.com/macros/s/ beginnen und auf /exec enden.'; return render(); }
    if (!c.key) { meldung = 'Bitte den Schlüssel einfügen.'; return render(); }
    meldung = 'Verbinde … (kann bis zu 1 Minute dauern)'; render();
    document.querySelectorAll('#knoepfe button').forEach(b => { b.disabled = true; });
    try {
      await laden(c);
      cfg = c; merke('cfg', c);
      if (!spiel) neuesSpiel();
      ansicht = 'spiel'; gleitRichtung = 'sanft'; meldung = `Verbunden ✓ ${daten.decks.length} Decks geladen.`;
    } catch (e) { meldung = 'Verbindung fehlgeschlagen: ' + e.message; }
    render();
  },
  einstellungen() { if (cfg && daten) { ansicht = 'einstellungen'; gleitRichtung = 'sanft'; meldung = ''; render(); } },
  statistik(b) { ansicht = 'statistik'; statArt = b.dataset.art; gleitRichtung = 'sanft'; statZaehlen = true; meldung = ''; render(); $('#inhalt').scrollTop = 0; },
  'zum-spiel'() { ansicht = 'spiel'; gleitRichtung = 'sanft'; meldung = ''; render(); },
  async 'neu-laden'() {
    meldung = 'Lade …'; render();
    try { await laden(); meldung = 'Daten aktualisiert ✓'; } catch (e) { meldung = 'Fehler: ' + e.message; }
    render();
  },
  sync() { sync(); },
  thema(b) { merkeTab(b); wechselThema(b.dataset.thema, b); },
  reset() {
    // Sonst würden wartende Spiele später in die neue Tabelle gesendet.
    if (wartend) { meldung = `Erst synchronisieren: ${wartend} Spiel(e) sind noch nicht in der Tabelle.`; return render(); }
    ['cfg', 'daten'].forEach(k => localStorage.removeItem('podboard.' + k));
    cfg = daten = null; vorschlag.url = vorschlag.key = ''; ansicht = 'setup'; gleitRichtung = 'sanft'; meldung = ''; render();
  },
  neu() {
    if (ansicht !== 'spiel' || schritt === 0) return;
    bestaetigen('Neues Spiel?', 'Die aktuelle Eingabe wird verworfen.', 'Verwerfen', () => {
      entwurfLoeschen(); neuesSpiel(); gehe(0);
    });
  },
  fortsetzen() {
    if (!entwurf) return;
    spiel = entwurf.spiel;
    datumAktualisieren();
    gehe(entwurf.schritt);
  },
  verwerfen() {
    if (!entwurf) return;
    bestaetigen('Entwurf verwerfen?', 'Das angefangene Spiel wird gelöscht.', 'Verwerfen', () => {
      entwurfLoeschen(); render();
    });
  },
  'toggle-draw'() {
    spiel.draw = !spiel.draw;
    if (spiel.draw) { spiel.spiele = [{ start: '', sieg: '' }, { start: '', sieg: '' }, { start: '', sieg: '' }]; spiel.mull = '0'; }
    meldung = '';
    render();
  },
  partner(b) {
    const i = +b.dataset.gegner, g = spiel.gegner[i];
    if (!g) return;
    if (!g.deck.includes(' + ')) g.deck = g.deck.trim() + ' + ';
    render();
    const inp = document.querySelector(`input[data-pfad="gegner.${i}.deck"]`);
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  },
  zurueck() { gehe(schritt - 1); },
  weiter(b) {
    const f = SCHRITTE[schritt].fehlt();
    if (f) { meldung = f; return render(); }
    schritt === SCHRITTE.length - 1 ? speichern(b) : gehe(schritt + 1);
  },
};

// Gedrückt halten zum Bestätigen (z. B. Verbindung zurücksetzen).
let halteTimer = null, halteKnopf = null;
function halteStart(b) {
  if (halteTimer) return;
  if (b.dataset.halten === 'reset' && wartend) {
    meldung = `Erst synchronisieren: ${wartend} Spiel(e) sind noch nicht in der Tabelle.`;
    return render();
  }
  halteKnopf = b;
  b.classList.add('aktiv');
  halteTimer = setTimeout(() => {
    const aktion = b.dataset.halten;
    halteEnde(false);
    AKTIONEN[aktion]?.(b);
  }, 1000);
}
function halteEnde(abgebrochen) {
  if (!halteTimer) return;
  clearTimeout(halteTimer);
  halteTimer = null;
  halteKnopf?.classList.remove('aktiv');
  halteKnopf = null;
  if (abgebrochen) { meldung = 'Zum Zurücksetzen 1 Sekunde gedrückt halten.'; $('#meldung').textContent = meldung; }
}
document.addEventListener('pointerdown', e => { const b = e.target.closest('[data-halten]'); if (b) halteStart(b); });
document.addEventListener('pointerup', () => halteEnde(true));
document.addEventListener('pointercancel', () => halteEnde(true));
document.addEventListener('pointerout', e => { if (halteKnopf && !halteKnopf.contains(e.relatedTarget)) halteEnde(true); });
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-halten]')) e.preventDefault(); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { const b = e.target.closest?.('[data-halten]'); if (b) { e.preventDefault(); halteStart(b); } } });
document.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') halteEnde(true); });

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.vorschlagWert !== undefined) {
    const inp = b.parentElement.previousElementSibling, p = inp.dataset.pfad, wahlWert = b.dataset.vorschlagWert;
    const aktuell = hol(p) || '';
    const wert = inp.dataset.vorschlag === 'commander' && aktuell.includes(' + ')
      ? aktuell.slice(0, aktuell.lastIndexOf(' + ') + 3) + wahlWert
      : wahlWert;
    setze(p, wert);
    farbenAusDb(p, wert);
    return render();
  }
  if (b.dataset.pfad) {
    const p = b.dataset.pfad;
    merkeTab(b);
    if (p === 'format') {
      neuesSpiel();
      spiel.format = b.dataset.wert;
      if (spiel.format === 'Commander') spiel.art = 'Casual'; // Commander ist immer Casual
      gegnerAnpassen();
      return gehe(1);
    }
    setze(p, b.dataset.wert);
    if (p === 'deck') return gehe(2);
    if (p === 'anzahl') gegnerAnpassen();
    meldung = '';
    return render();
  }
  if (b.dataset.farbe) {
    const g = spiel.gegner[parseInt(b.dataset.farbe, 10)], f = b.dataset.farbe.slice(-1);
    const neu = f === 'C' ? (g.farben === 'C' ? '' : 'C')
      : g.farben.replace('C', '').includes(f) ? g.farben.replace(f, '') : g.farben.replace('C', '') + f;
    g.farben = ordne(neu);
    return render();
  }
  AKTIONEN[b.dataset.aktion]?.(b);
});

document.addEventListener('input', e => {
  if (e.target.id === 's-url' || e.target.id === 's-key') return pruefeSetup();
  const p = e.target.dataset.pfad;
  if (p) { setze(p, e.target.value); if (p === 'datum') spiel.datumGewaehlt = true; merken(); }
  if (e.target.dataset.vorschlag) vorschlagen(e.target);
  if (e.target.dataset.filter !== undefined) {
    const n = norm(e.target.value.trim());
    e.target.nextElementSibling.querySelectorAll('.wahl').forEach(b => { b.hidden = !norm(b.dataset.wert).includes(n); });
  }
});

// Commander gewählt (Vorschlag angetippt oder fertig getippt) → Farben aus der CommanderDB übernehmen.
// Unterstützt auch Partner / Hintergrund (getrennt mit " + ", Fallback " // ").
function farbenFuerCommander(text) {
  const t = String(text || '').trim();
  if (!t) return '';
  if (farbe.has(t)) return farbe.get(t);
  const teile = (t.includes(' + ') ? t.split(/\s*\+\s*/) : t.split(/\s*\/\/\s*/)).map(s => s.trim()).filter(Boolean);
  if (teile.length < 2) return '';
  const gefunden = teile.map(x => farbe.get(x)).filter(Boolean);
  if (!gefunden.length) return '';
  const bunt = ordne(gefunden.join('').replace(/C/g, ''));
  return bunt || 'C';
}
function farbenAusDb(pfad, wert) {
  const m = /^gegner\.(\d+)\.deck$/.exec(pfad || '');
  const f = m && spiel.format === 'Commander' ? farbenFuerCommander(wert) : '';
  if (!f) return false;
  spiel.gegner[m[1]].farben = f;
  return true;
}
document.addEventListener('change', e => { if (farbenAusDb(e.target.dataset.pfad, e.target.value.trim())) render(); });

// ---------- Vorschläge beim Tippen ----------
// Eigene Liste statt <datalist>: große Tipp-Flächen, die sich beim Tippen aktualisieren.
const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function lokaleTreffer(quelle, q) {
  const teil = quelle === 'commander' && q.includes(' + ') ? q.slice(q.lastIndexOf(' + ') + 3) : q;
  const n = norm(teil.trim());
  if (quelle === 'commander') {
    if (n.length < 2) return [];
    const vorne = [], mitte = [];
    for (const [name, nn] of commanderIndex) {
      if (nn === n) continue;
      if (nn.startsWith(n)) { if (vorne.length < 8) vorne.push(name); }
      else if (mitte.length < 8 && nn.includes(n)) mitte.push(name);
    }
    return [...vorne, ...mitte].slice(0, 8);
  }
  const liste = quelle === 'orte' ? daten.orte : daten.pauperGegner;
  // Orte und Pauper-Gegner: die zuletzt genutzten auswählen, dann alphabetisch anzeigen.
  const abc = a => [...a].sort((x, y) => x.localeCompare(y, 'de'));
  if (!n) return abc(liste.slice(0, 5));
  const vorne = liste.filter(x => norm(x).startsWith(n));
  const mitte = liste.filter(x => !norm(x).startsWith(n) && norm(x).includes(n));
  return abc([...vorne, ...mitte].filter(x => norm(x) !== n).slice(0, 8));
}

function zeigeVorschlaege(input, werte) {
  document.querySelectorAll('.vorschlaege').forEach(b => { if (b.previousElementSibling !== input) b.remove(); });
  let box = input.nextElementSibling?.classList.contains('vorschlaege') ? input.nextElementSibling : null;
  if (!werte.length) return box?.remove();
  if (!box) { box = document.createElement('div'); box.className = 'vorschlaege'; input.after(box); }
  box.innerHTML = werte.map(w => `<button type="button" data-vorschlag-wert="${esc(w)}">${esc(w)}</button>`).join('');
}

const vorschlagen = input => zeigeVorschlaege(input, lokaleTreffer(input.dataset.vorschlag, input.value));

document.addEventListener('focusin', e => { if (e.target.dataset?.vorschlag) vorschlagen(e.target); });

// ---------- Start ----------
// Nach einem Update einmal zeigen, was neu ist (nicht bei der allerersten Einrichtung).
const letzteVersion = lese('version');
if (letzteVersion !== VERSION && (letzteVersion || cfg) && NEUIGKEITEN[VERSION]) {
  const d = document.createElement('dialog');
  d.innerHTML = `<h2>Neu in Version ${VERSION}</h2><ul>${NEUIGKEITEN[VERSION].map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <form method="dialog"><button class="haupt">OK</button></form>`;
  document.body.append(d);
  d.showModal();
}
merke('version', VERSION);
if (daten) listen();
// Frisch geöffnet (App war ganz geschlossen): immer leer bei der Formatauswahl starten. Im Hintergrund bleibt der Stand erhalten.
if (cfg && daten) neuesSpiel();
formatAusLink();
render();
// Im Hintergrund aktualisieren (offline bleibt der alte Stand); nicht neu zeichnen, sonst springt der Fokus beim Tippen.
if (cfg) laden().catch(() => {});
warteschlange().then(l => { wartend = l.length; zeigeSync(); sync(); });
addEventListener('online', sync);
// App lag im Hintergrund (z. B. über Nacht): beim Zurückholen das Datum auf heute setzen.
document.addEventListener('visibilitychange', () => { if (!document.hidden && datumAktualisieren()) render(); });
setInterval(() => { if (wartend) sync(); }, 60000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
