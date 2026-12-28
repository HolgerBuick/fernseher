"use strict";
// Freie Filme auf dem Gerät: laden, abspielen, aufräumen. YouTube und Vimeo erlauben das nicht.
const Filme = (() => {
  const CACHE = 'fernsehfilme';   // nicht „fernseher-…“: Die räumt sw.js beim Aktualisieren weg
  const MERK = 'fernseher:filme', AUTO = 'fernseher:behalten', GRENZE = 200e6;   // größer wird nie von allein geholt
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(MERK)) || []; } catch { /* dann leer */ }
  const schreib = () => { try { localStorage.setItem(MERK, JSON.stringify(liste)); } catch { /* bis zum Schließen */ } };
  const kennung = v => v.q === 'archive' ? 'archive:' + v.id : v.url;
  const kann = v => !!v && 'caches' in window && ['commons', 'datei', 'archive'].includes(v.q);
  const da = v => v && liste.find(f => f.kennung === kennung(v));
  const platz = k => new URL('film/' + encodeURIComponent(k), location.href).href;
  const laufend = new Map();   // kennung → Anteil 0…1
  const nichtVonAllein = new Set();   // zu groß, abgebrochen oder gelöscht: nicht gleich wieder holen
  let melde = () => {};

  /** Wo die Videodatei liegt. Beim Internet Archive die kleinste mp4-Fassung. */
  async function datei(v) {
    if (v.q !== 'archive') return { url: v.url };
    const r = await fetch('https://archive.org/metadata/' + encodeURIComponent(v.id)); if (!r.ok) throw Error(r.status);
    const f = ((await r.json()).files || []).filter(f => /\.mp4$/i.test(f.name) && +f.size > 0).sort((a, b) => a.size - b.size)[0];
    if (!f) throw Error('keine Datei');
    return { url: `https://archive.org/cors/${encodeURIComponent(v.id)}/${f.name.split('/').map(encodeURIComponent).join('/')}`, groesse: +f.size };
  }

  /** Holen und behalten. auto: nebenbei beim Ansehen, dann nur bis zur Grenze. */
  async function lade(v, ding, auto = false) {
    const k = kennung(v);
    if (da(v) || laufend.has(k) || (auto && nichtVonAllein.has(k))) return;
    if (auto) nichtVonAllein.add(k);
    laufend.set(k, 0); melde();
    try {
      const d = await datei(v);
      if (auto && d.groesse > GRENZE) return;
      const a = await fetch(d.url); if (!a.ok || !a.body) throw Error(a.status);
      const ganz = +a.headers.get('content-length') || d.groesse || 0;
      if (auto && ganz > GRENZE) { a.body.cancel(); return; }
      navigator.storage?.persist?.().catch(() => {});
      const lesen = a.body.getReader(), stuecke = []; let n = 0, zuletzt = 0;
      for (;;) {
        const { done, value } = await lesen.read(); if (done) break;
        stuecke.push(value); n += value.length;
        if (!laufend.has(k)) { lesen.cancel(); return; }   // abgebrochen
        if (auto && n > GRENZE) { lesen.cancel(); return; }
        if (ganz && n / ganz - zuletzt >= 0.02) { zuletzt = n / ganz; laufend.set(k, Math.min(zuletzt, 1)); melde(); }
      }
      const blob = new Blob(stuecke, { type: a.headers.get('content-type') || 'video/mp4' });
      await (await caches.open(CACHE)).put(platz(k), new Response(blob));
      liste.unshift({ kennung: k, video: v, ding: ding?.id || '', name: ding?.name || v.titel, groesse: blob.size, neu: auto });
      schreib();
    } finally { laufend.delete(k); melde(); }
  }
  /** Adresse zum Abspielen aus dem Speicher, sonst null. */
  async function hole(v) {
    if (!da(v)) return null;
    const r = await (await caches.open(CACHE)).match(platz(kennung(v)));
    if (r) return URL.createObjectURL(await r.blob());
    liste = liste.filter(f => f.kennung !== kennung(v)); schreib(); melde();   // vom Browser weggeräumt
    return null;
  }
  async function loesche(k) {
    nichtVonAllein.add(k); laufend.delete(k);
    await (await caches.open(CACHE)).delete(platz(k));
    liste = liste.filter(f => f.kennung !== k); schreib(); melde();
  }
  const behalte = k => { const f = liste.find(f => f.kennung === k); if (f) { delete f.neu; schreib(); melde(); } };
  /** Beim Ansehen mitspeichern? Von allein an, außer im Mobilfunk oder beim Datensparen. */
  const auto = () => { const w = localStorage.getItem(AUTO); return w ? w === 'an' : true; };
  const mobil = () => navigator.connection?.type === 'cellular' || !!navigator.connection?.saveData;
  return {
    kennung, kann, da, lade, hole, loesche, behalte, auto, mobil, laufend,
    setzeAuto: an => { localStorage.setItem(AUTO, an ? 'an' : 'aus'); },
    alle: () => liste, summe: () => liste.reduce((s, f) => s + f.groesse, 0),
    bei: f => { melde = f; },
  };
})();
const mb = n => n < 1e6 ? 'unter 1 MB' : `${Math.round(n / 1e6)} MB`;
