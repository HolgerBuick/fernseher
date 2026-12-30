"use strict";
// Der Fernseher: zeigt zu einem Ding „paket/kennung“ sein Video. Er läuft allein und im Baukasten (dort VERTRAG.md, „Fremde Seiten“).
const $ = id => document.getElementById(id);
const DRIN = parent !== window;
const anSeite = (method, params = {}) => { if (DRIN) parent.postMessage({ jsonrpc: '2.0', method, params }, '*'); };
document.body.classList.toggle('drin', DRIN);
$('kasten').hidden = DRIN;
// Im Baukasten fehlt die Leiste; das Menü ⋯ bleibt und rückt neben die Reiter (dort VERTRAG.md, „Gemeinsame Bedienung“)
if (DRIN) $('reiter').append($('menuAuf'));
const REITER = document.querySelectorAll('#reiter [data-reiter]');

const YT = 'https://www.youtube-nocookie.com';
let SENDUNGEN = [], nach = new Map(), jetzt = null, nummer = 0, suchlauf = 0, laeuft = null;
let MEDIATHEK_REIHEN = [];   // nur diese Reihen fragt die Suche in den Mediatheken (reihen.json)
// YouTube bringt Werbung mit und lässt sich abschalten, je Gerät gemerkt
let youtube = (() => { try { return localStorage.getItem('fernseher:youtube') !== 'aus'; } catch { return true; } })();
const erlaubt = v => youtube || v.q !== 'youtube';

// ---- Design: Rahmen und Schild, je Gerät gemerkt
const DESIGN = {
  rahmen: [['auto', 'Passend zum Jahr'], ['gemaelde', 'Gold'], ['roehre', 'Holz'], ['farbe', 'Siebziger'], ['stummfilm', 'Kino-Vorhang'], ['heute', 'Schwarz'], ['weiss', 'Weiß'], ['ohne', 'Ohne Rahmen']],
  schild: [['quelle', 'Quelle (z. B. YouTube)'], ['titel', 'Titel'], ['eigen', 'Eigener Text'], ['aus', 'Nichts']],
  schrift: [['modern', 'Modern', 'system-ui,sans-serif'], ['klassisch', 'Klassisch', 'Georgia,"Times New Roman",serif'], ['hand', 'Schreibschrift', '"Dancing Script","Segoe Script",cursive'], ['maschine', 'Schreibmaschine', 'ui-monospace,"Courier New",monospace']],
  knoepfe: [['an', 'Zeigen'], ['aus', 'Ausblenden']],
};
const design = { rahmen: 'auto', schild: 'quelle', schrift: 'modern', knoepfe: 'an', text: '' };
try { Object.assign(design, JSON.parse(localStorage.getItem('fernseher:design'))); } catch { /* dann der Anfang */ }

function schild() {
  const t = design.schild === 'eigen' ? design.text : design.schild === 'titel' ? jetzt?.name : laeuft && QUELLE[laeuft.q];
  $('marke').textContent = t || 'Fernseher';
}
function schmuecke() {
  const b = document.body;
  b.dataset.rahmen = design.rahmen === 'auto' ? zeitstil(jetzt?.jahr) : design.rahmen;
  b.dataset.schild = design.schild; b.dataset.knoepfe = design.knoepfe;
  b.style.setProperty('--schrift', (DESIGN.schrift.find(s => s[0] === design.schrift) || DESIGN.schrift[0])[2]);
  $('d-text').hidden = design.schild !== 'eigen';
  for (const [was, l] of Object.entries(DESIGN)) [...$('d-' + was).children].forEach((k, i) => k.setAttribute('aria-pressed', design[was] === l[i][0]));
  schild();
}
function merke() { try { localStorage.setItem('fernseher:design', JSON.stringify(design)); } catch { /* gilt bis zum Schließen */ } schmuecke(); }
function baueDesign() {
  for (const [was, l] of Object.entries(DESIGN)) $('d-' + was).replaceChildren(...l.map(([wert, name]) => el('button', { textContent: name, onclick: () => { design[was] = wert; merke(); } })));
  $('d-text').value = design.text;
  $('d-text').oninput = () => { design.text = $('d-text').value; merke(); };
  schmuecke();
}

// ---- Bereiche unter dem Gerät
function reiter(name) {
  document.body.dataset.reiter = name;
  for (const k of REITER) k.setAttribute('aria-pressed', k.dataset.reiter === name);
  if (name === 'programm') markiere();
}

/** Selbst gemerkte Videos, je Ding, nur auf diesem Gerät. */
const gemerkt = (() => { try { return JSON.parse(localStorage.getItem('fernseher:eigen')) || {}; } catch { return {}; } })();
const schluessel = s => s.id || s.name;
function videos(s) {
  const l = (gemerkt[schluessel(s)] || []).concat(s.videos).filter(erlaubt), schon = new Set(l.map(Filme.kennung));
  // Gespeichertes aus der Suche bleibt bei seinem Ding, auch ohne Netz
  return l.concat(Filme.alle().filter(f => f.ding && f.ding === s.id && !schon.has(f.kennung)).map(f => f.video));
}

/** Aus einer eingefügten Adresse ein Video machen: YouTube, Vimeo, Internet Archive oder eine Videodatei. */
function ausAdresse(text) {
  let u; try { u = new URL(text.trim()); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.replace(/^(www|m)\./, ''), teile = u.pathname.split('/').filter(Boolean);
  const von = 'selbst gemerkt';
  if (host === 'youtu.be' || host === 'youtube.com') {
    const id = host === 'youtu.be' ? teile[0] : u.searchParams.get('v') || (['embed', 'shorts', 'live'].includes(teile[0]) && teile[1]);
    return /^[\w-]{11}$/.test(id || '') ? { q: 'youtube', id, titel: 'YouTube-Video', von } : null;
  }
  if (host === 'vimeo.com') return /^\d+$/.test(teile[0] || '') ? { q: 'vimeo', id: teile[0], titel: 'Vimeo-Video', von } : null;
  if (host === 'archive.org') return ['details', 'embed'].includes(teile[0]) && /^[\w.-]+$/.test(teile[1] || '') ? { q: 'archive', id: teile[1], titel: teile[1], von } : null;
  return /\.(mp4|webm|m4v)$/i.test(u.pathname) ? { q: 'datei', url: u.href, titel: decodeURIComponent(teile.at(-1)), von } : null;
}

const jahrText = j => j == null ? '' : j < 0 ? `${-j} v. Chr.` : String(j);
const zeitstil = j => j == null || j >= 1990 ? 'heute' : j < 1890 ? 'gemaelde' : j < 1930 ? 'stummfilm' : j < 1968 ? 'roehre' : 'farbe';
const QUELLE = { youtube: 'YouTube', vimeo: 'Vimeo', archive: 'Internet Archive', commons: 'Wikimedia Commons', nasa: 'NASA', tagesschau: 'tagesschau.de', mediathek: 'Mediathek', datei: 'Videodatei' };
const seite = v => v.seite || (v.q === 'youtube' ? `https://www.youtube.com/watch?v=${v.id}` : v.q === 'vimeo' ? `https://vimeo.com/${v.id}` : v.q === 'archive' ? `https://archive.org/details/${v.id}` : v.url);

function el(tag, eigenschaften = {}, ...kinder) {
  const e = Object.assign(document.createElement(tag), eigenschaften);
  e.append(...kinder.filter(k => k != null && k !== ''));
  return e;
}

/** Das Video ins Gerät legen. `los`: gleich starten. */
function spiele(v, los) {
  let e;
  const eigen = Filme.da(v);
  if (v && !navigator.onLine && !eigen) {
    e = el('div', { className: 'leer' }, el('b', {}, jetzt?.name || v.titel), el('span', {}, 'Dieses Video braucht Internet. Alles zum Nachlesen steht unter „Info“.'));
  } else if (!v) {
    e = el('div', { className: 'leer' }, el('b', {}, jetzt ? jetzt.name : 'Was läuft?'), el('span', {}, jetzt ? 'Noch kein Video ausgesucht. Unter „Videos“ findest du welche.' : 'Wähl etwas aus dem Programm.'));
  } else if (eigen || ['datei', 'commons', 'nasa', 'tagesschau', 'mediathek'].includes(v.q)) {
    e = el('video', { controls: true, playsInline: true, preload: 'metadata', autoplay: los, poster: v.vorschau || '' });
    if (!v.vorschau || !navigator.onLine) e.removeAttribute('poster');
    if (eigen) Filme.hole(v).then(u => { if (u && e.isConnected) e.src = u; else if (u) URL.revokeObjectURL(u); else if (laeuft === v) spiele(v, los); });
    else {
      e.src = v.url;
      const ding = v.frei ? null : jetzt;
      e.onplaying = () => { if (Filme.auto() && !Filme.mobil()) Filme.lade(v, ding, true).catch(() => {}); };
    }
    e.onended = () => { maleBehalten(true); zuEnde(); };
    // Mediatheken nehmen Sendungen nach einiger Zeit heraus, manche gelten nur in Deutschland
    e.onerror = () => { if (e.isConnected) $('stand').textContent = 'Dieses Video lässt sich gerade nicht abspielen. Unter „Info“ und „Videos“ gibt es vielleicht andere.'; };
  } else {
    const auto = los ? 'autoplay=1' : 'autoplay=0';
    const src = v.q === 'youtube' ? `${YT}/embed/${v.id}?enablejsapi=1&playsinline=1&${auto}`
      : v.q === 'vimeo' ? `https://player.vimeo.com/video/${v.id}?${auto}`
        : `https://archive.org/embed/${encodeURIComponent(v.id)}`;
    e = el('iframe', { title: v.titel || jetzt.name, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowFullscreen: true, src });
    if (v.q === 'youtube') e.onload = () => e.contentWindow.postMessage('{"event":"listening","id":1,"channel":"widget"}', YT);
  }
  const alt = $('bild').querySelector('video[src^="blob:"]');
  if (alt) URL.revokeObjectURL(alt.src);
  $('bild').replaceChildren(e);
  laeuft = v; schild(); maleBehalten();
  const q = $('quelle');
  q.replaceChildren();
  if (v) q.append([v.titel, v.von, v.lizenz].filter(Boolean).join(' · ') + ' · ', el('a', { href: seite(v), target: '_blank', rel: 'noopener' }, `Bei ${QUELLE[v.q]} ansehen`));
}

// ---- Auf dem Gerät
let fertigGesehen = null;
const knopf = (text, onclick) => el('button', { type: 'button', textContent: text, onclick });
const speichern = (v, ding) => Filme.lade(v, ding).catch(() => { $('behalten').replaceChildren(el('span', {}, 'Das Speichern hat nicht geklappt.'), knopf('Noch einmal', () => speichern(v, ding))); });
/** Die Zeile unter dem Gerät zum laufenden Video. zuEndeGesehen: dann fragen, ob es bleiben soll. */
function maleBehalten(zuEndeGesehen) {
  const v = laeuft, box = $('behalten'), ding = v?.frei ? null : jetzt;
  if (zuEndeGesehen) fertigGesehen = v && Filme.kennung(v);
  box.hidden = !Filme.kann(v);
  if (box.hidden) return;
  const k = Filme.kennung(v), f = Filme.da(v), anteil = Filme.laufend.get(k);
  if (anteil !== undefined) box.replaceChildren(el('span', { role: 'status' }, `Wird gespeichert … ${Math.round(anteil * 100)} %`), knopf('Abbrechen', () => Filme.loesche(k)));
  else if (!f) box.replaceChildren(hbZeige(knopf('', () => speichern(v, ding)), 'laden', 'Aufs Gerät'));
  else if (f.neu && fertigGesehen === k) box.replaceChildren(el('span', {}, `Film liegt auf dem Gerät (${mb(f.groesse)}).`), knopf('Behalten', () => Filme.behalte(k)), knopf('Löschen', () => Filme.loesche(k)));
  else box.replaceChildren(hbZeige(el('span'), 'haken', `Auf dem Gerät (${mb(f.groesse)})`), knopf('Löschen', () => Filme.loesche(k)));
}
function maleFilme() {
  const l = Filme.alle();
  $('filme').replaceChildren(...l.map(f => el('li', {},
    el('button', { type: 'button', className: 'film', onclick: () => { const s = nach.get(f.ding); if (s) zeige(s); else jetzt = null; spiele(f.video, true); } }, el('span', {}, f.name), el('small', {}, `${f.video.titel} · ${mb(f.groesse)}`)),
    knopf('Löschen', () => Filme.loesche(f.kennung)))));
  $('belegt').textContent = l.length ? `Zusammen ${mb(Filme.summe())}.` : 'Noch nichts gespeichert. Das geht bei freien Filmen (Wikimedia, Internet Archive), nicht bei YouTube.';
  $('leeren').hidden = !l.length;
}
Filme.bei(() => { maleBehalten(); maleFilme(); if (!Filme.laufend.size) liste(); });

function kanaele() {
  const l = videos(jetzt);
  $('kanaele').replaceChildren(...(l.length < 2 ? [] : l.map((v, i) => {
    const b = el('button', { textContent: `${i + 1} · ${QUELLE[v.q]}${v.sprache ? ' ' + v.sprache.toUpperCase() : ''}` });
    b.setAttribute('aria-pressed', i === nummer);
    b.onclick = () => { nummer = i; spiele(v, true); kanaele(); };
    return b;
  })));
}

/** Eine Sendung einschalten. melden: von Hand gewählt, die Seite drumherum soll es erfahren. */
function zeige(s, { los = false, melden = false } = {}) {
  jetzt = s; nummer = 0; suchlauf++;
  $('angaben').hidden = false; $('nichts').hidden = true;
  $('jahr').textContent = jahrText(s.jahr);
  $('titel').textContent = s.name;
  $('chips').textContent = [s.thema, gruppenname(s.gruppe)].filter(Boolean).join(' · ');
  $('text').textContent = s.text || '';
  $('funde').replaceChildren(); $('stand').textContent = '';
  $('wort').value = ohneKlammer(s.name); aussen();
  $('link').value = '';
  const l = videos(s);
  if (!navigator.onLine) nummer = Math.max(0, l.findIndex(v => Filme.da(v)));
  spiele(l[nummer], los); schmuecke(); kanaele(); markiere();
  // Was nicht im Programm steht, behält seinen Namen in der Adresse, damit Neuladen und Teilen gehen
  const raute = '#' + s.id + (s.gruppe ? '' : '?name=' + encodeURIComponent(s.name));
  if (location.hash.split('?')[0] !== raute.split('?')[0]) history.replaceState(null, '', raute);
  $('kasten').href = 'https://holgerbuick.github.io/baukasten/?apps=fernseher' + (s.id ? '#' + s.id : '');
  if (melden && s.id && !s.id.startsWith('mediathek/')) anSeite('gewaehlt', { id: s.id });
  if (!l.length && navigator.onLine) suche();
}

// ---- Themenwahl (eigenes Aufklappfeld; das des Geräts passt nicht zum Fernseher)
function klappe(auf, feld = 'themen') {
  for (const [f, k] of [['themen', 'gruppe'], ['bereiche', 'bereich']]) { $(f).hidden = !(auf && f === feld); $(k).setAttribute('aria-expanded', auf && f === feld); }
  $('liste').hidden = auf;
  if (auf) $(feld).querySelector('[aria-current=true]')?.focus(); else markiere();
}
function waehleGruppe(id) {
  const g = gruppen.find(x => x.id === id);
  if (!g) return;
  const anders = $('gruppe').value !== id;
  $('gruppe').value = id; $('gruppenwort').textContent = g.name;
  for (const k of $('themen').children) k.setAttribute('aria-current', k.value === id);
  if (anders) waehleBereich('');
}

// ---- Unterauswahl und „Mit Video“: machen lange Listen kurz
let bereich = '', nurVideo = (() => { try { return localStorage.getItem('fernseher:nurvideo') === 'an'; } catch { return false; } })();
/** Wo eine Sendung in ihrer Gruppe steht: die Gliederung aus dem Programm, sonst ihr Thema. */
const pfad = s => s.unter || (s.thema ? [s.thema.replace(/, geboren$/, '')] : []);
const imBereich = s => !bereich || pfad(s).join('\n') === bereich || pfad(s).join('\n').startsWith(bereich + '\n');
function waehleBereich(wert) {
  bereich = wert;
  $('bereichwort').textContent = wert ? wert.split('\n').at(-1) : 'Alles';
}
function baueBereiche() {
  const alle = SENDUNGEN.filter(s => s.gruppe === $('gruppe').value && (!nurVideo || videos(s).length)), zahl = new Map();
  for (const s of alle) pfad(s).forEach((_, i, p) => { const k = p.slice(0, i + 1).join('\n'); zahl.set(k, (zahl.get(k) || 0) + 1); });
  let l = [...zahl.keys()];
  // Gliederung in ihrer Reihenfolge (Kinder unter den Eltern), bloße Themen nach dem Alphabet
  if (alle.some(s => s.unter)) { const oben = [...new Set(l.map(k => k.split('\n')[0]))]; l = oben.flatMap(o => l.filter(k => k === o || k.startsWith(o + '\n'))); }
  else l.sort((a, b) => a.localeCompare(b, 'de'));
  $('bereiche').replaceChildren(...['', ...l].map(k => {
    const teile = k.split('\n');
    const b = el('button', { type: 'button', className: teile.length > 1 ? 'tief' : '', onclick: () => { waehleBereich(k); klappe(false); liste(); $('liste').scrollTop = 0; markiere(); $('bereich').focus(); } },
      el('span', {}, k ? teile.at(-1) : 'Alles'), el('small', {}, String(k ? zahl.get(k) : alle.length)));
    b.setAttribute('aria-current', k === bereich);
    return b;
  }));
}

// ---- Programm (die Liste)
let gruppen = [], sichtbar = [];
const gruppenname = g => gruppen.find(x => x.id === g)?.name;
// Suche (Lupe oben, menue.js; im Baukasten fragt dessen Suchfeld dasselbe): Name, englischer Name und die anderen Namen aus den Büchern
const finde = hbRegister(() => DRIN ? SENDUNGEN.filter(s => !s.id.startsWith('mediathek/')) : SENDUNGEN, s => [s.name, s.en, ...s.auch ?? []]);
let geladen = false;
window.hbSuche = text => Object.assign(finde(text).map(({ ding: s, guete, auch }) => ({ name: s.name, id: s.id, guete, auch,
  text: [s.jahr == null ? null : jahrText(s.jahr), gruppenname(s.gruppe)].filter(Boolean).join(' · '), tu: () => { waehleGruppe(s.gruppe); if (!imBereich(s)) waehleBereich(''); klappe(false); liste(); zeige(s, { los: true, melden: true }); } })), { laedt: !geladen });
window.hbSuche.alles = true;
function liste() {
  const g = $('gruppe').value;
  const gruppe = SENDUNGEN.filter(s => s.gruppe === g);
  $('bereich').hidden = !gruppe.some(s => pfad(s).length);
  sichtbar = gruppe.filter(s => imBereich(s) && (!nurVideo || videos(s).length));
  $('liste').replaceChildren(...sichtbar.map(s => {
    const b = el('button', {}, s.jahr == null ? null : el('small', {}, jahrText(s.jahr)), el('span', {}, s.name), videos(s).some(v => Filme.da(v)) ? hbZeige(el('em', { title: 'auf dem Gerät' }), 'laden') : videos(s).length ? hbZeige(el('em'), 'start') : null);
    b.onclick = () => { zeige(s, { los: true, melden: true }); };
    return el('li', {}, b);
  }));
  if (gruppe.length && !sichtbar.length) $('liste').append(el('li', {}, el('p', {}, 'Hier hat nichts ein Video. Tipp auf „Nur mit Video“, um alles zu sehen.')));
  markiere();
}
function markiere() {
  [...$('liste').children].forEach((li, i) => {
    li.firstChild.setAttribute('aria-current', sichtbar[i] === jetzt);
    // die laufende Sendung steht sichtbar im Programm; gerollt wird nur die Liste, nie die Seite
    if (sichtbar[i] === jetzt) { const l = $('liste'), oben = li.offsetTop; if (oben < l.scrollTop || oben + li.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = oben - 40; }
  });
}
/** Vor oder zurück im Programm der Gruppe. nurVideos: beim Nacheinander-Abspielen zählt nur, was auch läuft. */
function blaettere(schritt, nurVideos) {
  const g = jetzt?.gruppe || $('gruppe').value;
  const l = SENDUNGEN.filter(s => s === jetzt || (s.gruppe === g && (g !== $('gruppe').value || imBereich(s)) && (!(nurVideos || nurVideo) || videos(s).length)));
  if (!l.length) return;
  const i = l.indexOf(jetzt), ziel = i < 0 ? l[0] : l[i + schritt] || (nurVideos ? null : l[(i + schritt + l.length) % l.length]);
  if (ziel) zeige(ziel, { los: true, melden: true });
}
function zuEnde() { if ($('folge').getAttribute('aria-pressed') === 'true') blaettere(1, true); }
addEventListener('message', e => {
  const r = $('bild').querySelector('iframe');
  if (!r || e.source !== r.contentWindow || e.origin !== YT) return;
  let m; try { m = JSON.parse(e.data); } catch { return; }
  const stand = m.event === 'onStateChange' ? m.info : m.info?.playerState;
  if (stand === 0 && !r.dataset.aus) { r.dataset.aus = '1'; zuEnde(); } else if (stand === 1) delete r.dataset.aus;
});

// ---- Weitere Quellen: Wikimedia Commons (freie Videos, u. a. Terra X) und Internet Archive
const holen = async u => { const r = await fetch(u); if (!r.ok) throw Error(r.status); return r.json(); };
const ohneHtml = t => new DOMParser().parseFromString(t || '', 'text/html').body.textContent.trim().slice(0, 80);
async function commons(wort) {
  const p = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: 6, gsrlimit: 8, gsrsearch: `${wort} filetype:video`,
    prop: 'videoinfo', viprop: 'url|mime|extmetadata|derivatives', viurlwidth: 320 });
  const j = await holen('https://commons.wikimedia.org/w/api.php?' + p);
  return Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).flatMap(s => {
    const i = s.videoinfo?.[0]; if (!i) return [];
    // Eine verkleinerte Fassung reicht und läuft überall besser als das Original
    const klein = (i.derivatives || []).filter(d => /^video\/(webm|mp4)/.test(d.type) && d.height <= 720).sort((a, b) => b.height - a.height)[0];
    const url = klein?.src || (/(webm|mp4)$/.test(i.mime) ? i.url : null); if (!url) return [];
    return [{ q: 'commons', url, vorschau: i.thumburl, seite: i.descriptionurl, titel: s.title.replace(/^File:|\.\w+$/g, ''), von: ohneHtml(i.extmetadata?.Artist?.value), lizenz: i.extmetadata?.LicenseShortName?.value }];
  });
}
// Nur ausgesuchte Sammlungen (Lehrfilme, Wochenschauen, NASA): Im ganzen Archiv steht auch Ungeeignetes, etwa zu Suchworten aus der Anatomie
const ARCHIVE_SAMMLUNGEN = 'prelinger OR academic_films OR nasa OR universal_newsreels';
async function archiv(wort) {
  const sauber = wort.replace(/[^\p{L}\p{N} -]/gu, ' ').trim();
  const p = new URLSearchParams({ q: `title:(${sauber}) AND mediatype:movies AND collection:(${ARCHIVE_SAMMLUNGEN})`, rows: 8, output: 'json' });
  for (const f of ['identifier', 'title', 'creator']) p.append('fl[]', f);
  p.append('sort[]', 'downloads desc');
  const j = await holen('https://archive.org/advancedsearch.php?' + p);
  return (j.response?.docs || []).map(d => ({ q: 'archive', id: d.identifier, vorschau: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}`, titel: String(d.title), von: String(d.creator || '') }));
}
/** NASA: Videos aus Raumfahrt und Erdforschung. Die Suche kennt nur Englisch; die Dateien nennt je Video eine zweite Anfrage. */
async function nasa(wort) {
  const j = await holen('https://images-api.nasa.gov/search?' + new URLSearchParams({ q: wort, media_type: 'video', page_size: 6 }));
  const l = await Promise.allSettled((j.collection?.items || []).slice(0, 6).map(async i => {
    const d = i.data[0], id = encodeURIComponent(d.nasa_id);
    const dateien = (await holen('https://images-api.nasa.gov/asset/' + id)).collection.items.map(x => x.href);
    // eine mittlere Fassung reicht; das Original ist oft riesig
    const url = ['~medium.mp4', '~mobile.mp4', '~small.mp4'].map(e => dateien.find(x => x.endsWith(e))).find(Boolean);
    if (!url) return null;
    return { q: 'nasa', url: encodeURI(url.replace('http://', 'https://')), vorschau: i.links?.find(x => x.rel === 'preview')?.href, seite: 'https://images.nasa.gov/details/' + id,
      titel: d.title, von: d.center ? `NASA ${d.center}` : 'NASA', lizenz: 'meist gemeinfrei, NASA-Nutzungsregeln' };
  }));
  return l.map(a => a.value).filter(Boolean);
}
/** Die offene Schnittstelle von tagesschau.de: höchstens 60 Abrufe in der Stunde, darum nur bei eigener Suche und mit Gedächtnis für einen Tag.
 *  Nur zum privaten Ansehen: nichts davon ins Programm übernehmen oder aufs Gerät laden. */
async function tagesschau(wort) {
  const merk = 'fernseher:ts:' + wort.toLowerCase();
  try { const m = JSON.parse(sessionStorage.getItem(merk)); if (m && Date.now() - m.zeit < 864e5) return m.l; } catch { /* dann neu fragen */ }
  const j = await holen('https://www.tagesschau.de/api2u/search/?' + new URLSearchParams({ searchText: wort, resultPage: 1 }));
  const l = (j.searchResults || []).flatMap(x => {
    // Die Namen der Fassungen sind nicht festgeschrieben: die erste mittlere MP4-Adresse nehmen, sonst irgendeine
    const mp4 = Object.values(x.streams || {}).filter(u => typeof u === 'string' && /^https:\/\/[^?]+\.mp4(\?|$)/.test(u));
    const url = mp4.find(u => /webl|h264m/i.test(u)) || mp4[0]; if (!url || /gebärden|einfache[rn]? sprache/i.test(x.title)) return [];
    const link = x.shareURL || x.detailsweb;
    return [{ q: 'tagesschau', art: 'tagesschau.de', url, titel: x.title, von: ['tagesschau.de', x.date?.slice(0, 10).split('-').reverse().join('.')].filter(Boolean).join(' · '), seite: link?.startsWith('https://') ? link : undefined }];
  }).slice(0, 8);
  try { sessionStorage.setItem(merk, JSON.stringify({ zeit: Date.now(), l })); } catch { /* dann ohne Gedächtnis */ }
  return l;
}
const passtReihe = (thema, muster) => muster.endsWith('*') ? thema.startsWith(muster.slice(0, -1)) : thema === muster;
/** Eine Anfrage an die Mediatheken. thema: nur Reihen, in deren Namen das steht. */
async function mediathek(wort, { thema = '', art, dauer = 150 } = {}) {
  const queries = thema ? [{ fields: ['topic'], query: thema }, { fields: ['title', 'description'], query: wort }] : [{ fields: ['title'], query: wort }];
  const r = await fetch('https://mediathekviewweb.de/api/query', { method: 'POST', headers: { 'content-type': 'text/plain' },
    body: JSON.stringify({ queries, sortBy: 'timestamp', sortOrder: 'desc', future: false, offset: 0, size: 300, duration_min: dauer }) });
  if (!r.ok) throw Error(r.status);
  const schon = new Set();
  // Gezeigt werden nur die ausgesuchten Reihen
  return ((await r.json()).result?.results || []).filter(x => MEDIATHEK_REIHEN.some(m => passtReihe(x.topic, m)) && !/audiodeskription|gebärden|hörfassung|klare sprache|einfache[rn]? sprache|trailer/i.test(x.title) && !['ORF', 'SRF'].includes(x.channel) && !schon.has(x.title) && schon.add(x.title))
    .flatMap(x => {
      const url = (x.url_video || x.url_video_low || '').replace('http://', 'https://'); if (!/^https:\/\/[^?]+\.mp4(\?|$)/.test(url)) return [];
      return [{ q: 'mediathek', art, url, titel: x.title, von: `${x.topic} · ${x.channel.replace('.DE', '')}`, seite: x.url_website?.startsWith('http') ? x.url_website : undefined }];
    }).slice(0, 8);
}
const ohneKlammer = t => (t || '').replace(/\s*\(.*?\)/g, '').trim();
/** Alle Quellen, die die App selbst fragen kann. Wer sucht, muss keine auswählen. en: der englische Name, wenn bekannt. */
const QUELLEN = [
  ['Wissenssendungen', de => [mediathek(de)]],
  ['Fernseharchiv', de => [mediathek(de, { thema: 'Retro', art: 'Fernseharchiv', dauer: 40 })]],
  ['Nachrichten', de => ['tagesschau', 'heute journal', 'logo!'].map(thema => mediathek(de, { thema, art: 'Nachrichten' }))],
  ['Wikimedia Commons', (de, en) => [commons(de), ...(en ? [commons(en)] : [])]],
  ['Internet Archive', (de, en) => [archiv(en || de), ...(en ? [archiv(de)] : [])]],
  ['NASA', (de, en) => [nasa(en || de)]],
  // selbst: nur wenn jemand den Knopf drückt, nicht beim Durchblättern
  ['tagesschau.de', (de, en, selbst) => selbst ? [tagesschau(de)] : []],
];
/** Wo man selbst weitersuchen kann: Das öffnet die Seite dort, weil die App diese Quellen nicht fragen kann. */
const AUSSEN = [['ARD Mediathek', w => 'https://www.ardmediathek.de/suche/' + w], ['ZDF', w => 'https://www.zdf.de/suche?q=' + w],
  ['tagesschau.de', w => 'https://www.tagesschau.de/suche2.html?searchText=' + w], ['CCC-Vorträge', w => 'https://media.ccc.de/search?q=' + w], ['TIB AV-Portal (Wissenschaft)', w => 'https://av.tib.eu/search?q=' + w],
  ['Europeana', w => 'https://www.europeana.eu/de/search?qf=TYPE%3A%22VIDEO%22&query=' + w], ['YouTube', w => 'https://www.youtube.com/results?search_query=' + w]];
function aussen() {
  const w = encodeURIComponent($('wort').value.trim());
  $('aussen').hidden = !w;
  $('aussen').replaceChildren('Dort selbst weitersuchen: ', ...AUSSEN.filter(([n]) => youtube || n !== 'YouTube').flatMap(([n, u], i) => [i ? ' · ' : '', el('a', { href: u(w), target: '_blank', rel: 'noopener' }, n)]));
}
async function suche(selbst = false) {
  const wort = $('wort').value.trim();
  if (!wort) { $('stand').textContent = 'Gib ein Suchwort ein.'; return; }
  const lauf = ++suchlauf, s = jetzt;
  // Ein eigenes Wort gehört nicht zur laufenden Sendung: Was man davon speichert, wird nicht bei ihr abgelegt
  const eigenes = !s || wort !== ohneKlammer(s.name), en = eigenes ? '' : ohneKlammer(s.en);
  $('stand').textContent = 'Suche überall …'; $('funde').replaceChildren(); aussen();
  const antworten = await Promise.all(QUELLEN.map(async ([name, fragen]) => ({ name, teile: await Promise.allSettled(fragen(wort, en !== wort ? en : '', selbst)) })));
  if (lauf !== suchlauf) return;
  const da = new Set(), funde = [], bilanz = [];
  for (const { name, teile } of antworten) {
    const neu = teile.flatMap(a => a.value || []).filter(v => !da.has(v.url || v.id) && da.add(v.url || v.id)).slice(0, 8);
    funde.push(...neu);
    if (!teile.length) continue;
    bilanz.push(`${name} ${neu.length || (teile.some(a => a.status === 'rejected') ? '(antwortet nicht)' : 0)}`);
  }
  $('stand').textContent = (funde.length ? 'Automatisch gefunden, nicht geprüft. ' : 'Nichts gefunden. ') + bilanz.join(' · ');
  $('funde').replaceChildren(...funde.map(v => {
    const b = el('button', {}, v.vorschau ? el('img', { src: v.vorschau, alt: '', loading: 'lazy' }) : null, el('span', {}, el('small', {}, v.art || QUELLE[v.q]), v.titel));
    b.onclick = () => { if (eigenes) v.frei = true; spiele(v, true); };
    return b;
  }));
}

// ---- Bedienung
$('davor').onclick = () => blaettere(-1);
$('weiter').onclick = () => blaettere(1);
$('folge').onclick = () => $('folge').setAttribute('aria-pressed', $('folge').getAttribute('aria-pressed') !== 'true');
$('voll').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('gehaeuse').requestFullscreen?.().catch(() => {});
$('teilen').onclick = async () => {
  const url = location.href;
  try { if (navigator.share) await navigator.share({ title: jetzt?.name || 'Fernseher', url }); else { await navigator.clipboard.writeText(url); hbZeige($('teilen'), 'haken', 'Kopiert'); setTimeout(() => hbZeige($('teilen'), 'teilen'), 2000); } } catch { /* abgebrochen */ }
};
$('wortsuche').onsubmit = e => { e.preventDefault(); $('wort').blur(); suche(true); };
$('wort').oninput = aussen;
$('eigen').onsubmit = e => {
  e.preventDefault();
  const v = ausAdresse($('link').value);
  if (!v || !jetzt) { $('stand').textContent = 'Diese Adresse kann ich nicht abspielen. Es gehen YouTube, Vimeo, Internet Archive und Videodateien (mp4, webm).'; return; }
  (gemerkt[schluessel(jetzt)] ||= []).unshift(v);
  try { localStorage.setItem('fernseher:eigen', JSON.stringify(gemerkt)); } catch { /* ohne Speicher gilt es bis zum Schließen */ }
  nummer = 0; spiele(v, true); schmuecke(); kanaele(); liste(); $('link').value = ''; $('stand').textContent = 'Gemerkt, auf diesem Gerät.';
};
$('gruppe').onclick = () => klappe($('themen').hidden);
$('bereich').onclick = () => { const auf = $('bereiche').hidden; if (auf) baueBereiche(); klappe(auf, 'bereiche'); };
$('nurvideo').setAttribute('aria-pressed', nurVideo);
$('nurvideo').onclick = () => {
  nurVideo = !nurVideo; $('nurvideo').setAttribute('aria-pressed', nurVideo);
  try { localStorage.setItem('fernseher:nurvideo', nurVideo ? 'an' : 'aus'); } catch { /* gilt bis zum Schließen */ }
  klappe(false); liste();
};
const offen = () => !$('themen').hidden || !$('bereiche').hidden;
addEventListener('click', e => { if (offen() && !e.target.closest('#wahl, #themen, #bereiche')) klappe(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && offen()) { const k = $($('themen').hidden ? 'bereich' : 'gruppe'); klappe(false); k.focus(); } });
$('autowahl').checked = Filme.auto();
$('autowahl').onchange = () => Filme.setzeAuto($('autowahl').checked);
$('leeren').onclick = async () => { if (confirm(`Alle gespeicherten Filme löschen (${mb(Filme.summe())})?`)) for (const f of [...Filme.alle()]) await Filme.loesche(f.kennung); };
$('menuAuf').onclick = () => $('menue').showModal();
$('menuZu').onclick = () => $('menue').close();
$('ytwahl').setAttribute('aria-pressed', youtube);
$('ytwahl').onclick = () => {
  youtube = !youtube; $('ytwahl').setAttribute('aria-pressed', youtube);
  try { localStorage.setItem('fernseher:youtube', youtube ? 'an' : 'aus'); } catch { /* gilt bis zum Schließen */ }
  klappe(false); liste(); aussen();
  if (jetzt) zeige(jetzt);
};

/** Die Adresse sagt, was laufen soll: #paket/kennung, dazu ?name=… für alles, was der Fernseher nicht selbst kennt. */
function ausLink() {
  const [roh, rest] = location.hash.slice(1).split('?');
  let id = roh; try { id = decodeURIComponent(roh); } catch { /* so lassen */ }
  const name = new URLSearchParams(rest).get('name');
  let s = nach.get(id);
  if (!s && name) s = { id, name, gruppe: '', videos: [] };
  if (!s) return;
  if (s.gruppe) { waehleGruppe(s.gruppe); if (!imBereich(s)) waehleBereich(''); klappe(false); liste(); }
  if (s !== jetzt) { zeige(s); if (document.body.dataset.reiter === 'programm') reiter('info'); }
}

async function start() {
  for (const k of REITER) k.onclick = () => reiter(k.dataset.reiter);
  baueDesign(); reiter('programm'); spiele(null);
  try {
    const p = await holen('programm.json');
    gruppen = p.gruppen; SENDUNGEN = p.sendungen; geladen = true; nach = new Map(SENDUNGEN.map(s => [s.id, s]));
  } catch { geladen = true; $('liste').textContent = 'Das Programm lässt sich gerade nicht laden.'; }
  // Eigene Sender aus den Mediatheken, jede Woche neu
  try {
    const r = await holen('reihen.json');
    MEDIATHEK_REIHEN = r.themen; gruppen = gruppen.concat(r.gruppen);
    for (const s of r.sendungen) { SENDUNGEN.push(s); nach.set(s.id, s); }
  } catch { /* dann ohne diese Sender */ }
  $('themen').replaceChildren(...gruppen.map(g => el('button', { value: g.id, textContent: g.name, onclick: () => { waehleGruppe(g.id); klappe(false); liste(); $('liste').scrollTop = 0; $('gruppe').focus(); } })));
  waehleGruppe(gruppen[0]?.id);
  liste(); ausLink(); maleFilme();
  if (Filme.summe() > 500e6) { $('behalten').hidden = false; $('behalten').replaceChildren(el('span', {}, `Gespeicherte Filme: ${mb(Filme.summe())}.`), knopf('Aufräumen', () => reiter('mehr'))); }
  addEventListener('resize', markiere);
  addEventListener('hashchange', ausLink);
  anSeite('bereit');
}
start();
addEventListener('online', () => laeuft && !Filme.da(laeuft) && spiele(laeuft));
// Offline: Der Speicher (sw.js) hält App und Programm. Wer uns einbettet, erfährt, wann alles da ist (dort VERTRAG.md, „Fremde Seiten“)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').then(async r => {
  const w = r.installing || r.waiting || r.active;
  if (w.state !== 'activated') await new Promise((ja, nein) => w.addEventListener('statechange', () => w.state === 'activated' ? ja() : w.state === 'redundant' && nein(Error('nicht gespeichert'))));
  anSeite('offline', { fertig: 1, gesamt: 1 });
}).catch(() => anSeite('offline', { fehler: true }));
