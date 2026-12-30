// Prüft den Fernseher im Browser, ohne Internet: node tests/smoke.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const WURZEL = path.dirname(__dirname);
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, a) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(path.join(WURZEL, p), (f, d) => { if (f) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'text/plain' }); a.end(d); });
});
const COMMONS = { query: { pages: { 1: { index: 1, title: 'File:Probe.webm', videoinfo: [{ url: 'https://upload.wikimedia.org/probe.webm', mime: 'video/webm', thumburl: 'https://upload.wikimedia.org/probe.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:Probe.webm', extmetadata: { Artist: { value: '<a>Terra X</a>' }, LicenseShortName: { value: 'CC BY 4.0' } } }] } } } };

(async () => {
  await new Promise(r => server.listen(0, r));
  const ort = `http://localhost:${server.address().port}/`, browser = await chromium.launch(), fehler = [];
  for (const [breite, hoehe] of [[1440, 810], [390, 780], [800, 360]]) {
    const p = await browser.newPage({ viewport: { width: breite, height: hoehe }, serviceWorkers: 'block' });
    p.on('pageerror', e => fehler.push(e.message)); p.on('console', m => m.type() === 'error' && /Content Security|Uncaught/.test(m.text()) && fehler.push(m.text()));
    await p.route(/^https:/, r => { const u = r.request().url();
      if (u.endsWith('probe.webm')) return r.fulfill({ body: Buffer.alloc(5000), contentType: 'video/webm', headers: { 'access-control-allow-origin': '*' } });
      if (u.includes('commons.wikimedia.org/w/api')) return r.fulfill({ json: COMMONS, headers: { 'access-control-allow-origin': '*' } });
      if (u.includes('mediathekviewweb')) { const thema = JSON.parse(r.request().postData() || '{}').queries?.[0].query;   // je Quelle ein eigener Film
          return r.fulfill({ json: { result: { results: [{ topic: 'Visite', channel: 'NDR', title: 'Probe', url_video: `https://x.test/probe${['Retro', 'tagesschau'].includes(thema) ? thema : ''}.mp4` }] } }, headers: { 'access-control-allow-origin': '*' } }); }
      if (u.includes('images-api.nasa.gov/search')) return r.fulfill({ json: { collection: { items: [{ data: [{ nasa_id: 'Mond 1', title: 'Moon' }] }] } }, headers: { 'access-control-allow-origin': '*' } });
      if (u.includes('images-api.nasa.gov/asset')) return r.fulfill({ json: { collection: { items: [{ href: 'http://images-assets.nasa.gov/video/Mond 1/Mond 1~mobile.mp4' }] } }, headers: { 'access-control-allow-origin': '*' } });
      if (u.includes('tagesschau.de/api2u/search')) return r.fulfill({ json: { searchResults: [{ title: 'Beitrag', date: '2026-12-30T20:00:00', streams: { h264s: 'https://x.test/ts.mp4' } }] }, headers: { 'access-control-allow-origin': '*' } });
      if (u.includes('advancedsearch')) return r.fulfill({ json: { response: { docs: [{ identifier: 'x1', title: 'Ein Lehrfilm' }] } }, headers: { 'access-control-allow-origin': '*' } });
      return r.fulfill({ body: '<body style="background:#222"></body>', contentType: 'text/html' }); });
    await p.goto(ort); await p.waitForSelector('#liste button');
    assert(await p.locator("#kasten").isVisible(), "Baukasten-Knopf");
    await p.locator('#liste button:has(em)').first().click();
    assert(await p.locator('#bild iframe[src^="https://www.youtube-nocookie.com/embed/"], #bild video').count(), 'Video im Gerät');
    // YouTube abschaltbar: dann nirgends ein YouTube-Spieler, die anderen Videos bleiben
    const ohneYt = await p.locator('#liste em').count();
    await p.click('#ytwahl');
    assert.strictEqual(await p.locator('#bild iframe[src*="youtube"]').count(), 0, 'kein YouTube');
    const rest = await p.locator('#liste em').count(); assert(rest > 0 && rest < ohneYt, `ohne YouTube bleiben Videos (${rest} von ${ohneYt})`);
    assert(!(await p.textContent('#aussen')).includes('YouTube'), 'keine YouTube-Suche');
    await p.click('#ytwahl');
    // „Mit Video“ und die Unterauswahl machen lange Listen kurz
    await p.click('#gruppe'); await p.click('#themen button:text("Nerven")');
    const alle = await p.locator('#liste button').count(); assert(alle > 400, `ganze Liste (${alle})`);
    await p.click('#nurvideo'); const mit = await p.locator('#liste button').count();
    assert(mit > 0 && mit < alle && await p.locator('#liste button:not(:has(em))').count() === 0, `nur mit Video (${mit})`);
    await p.click('#nurvideo');
    await p.click('#bereich'); const b = await p.locator('#bereiche').boundingBox(); assert(b.y + b.height <= hoehe, 'Bereiche ganz sichtbar');
    if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/bereiche-${breite}.png` });
    await p.click('#bereiche button:has(span:text-is("Peripheres Nervensystem"))');
    const teil = await p.locator('#liste button').count(); assert(teil > 10 && teil < alle / 2, `Bereich (${teil})`);
    if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/liste-${breite}.png` });
    await p.click('#gruppe'); await p.click('#themen button:text("Verdauung")'); assert.strictEqual(await p.textContent('#bereich'), 'Alles', 'neue Gruppe, alles');
    // Eigene Sender aus den Mediatheken
    await p.click('#gruppe'); await p.click('#themen button:text("Gesundheit")'); await p.locator('#liste button').first().click();
    assert((await p.locator('#bild video').getAttribute('src')).startsWith('https://'), 'Mediathek im Gerät');
    assert((await p.textContent('#quelle')).includes('Bei Mediathek ansehen'), 'Sender genannt');
    await p.click('#gruppe'); await p.click('#themen button:text("Weltgeschichte")');
    assert(await p.locator('#titel').textContent(), 'Titel');
    const [breit, hoch] = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]); assert(breit <= breite && hoch <= hoehe, `alles auf einem Bildschirm (${breit}x${hoch} in ${breite}x${hoehe})`);
    for (const s of ['#gehaeuse', '#tasten', '#reiter']) { const k = await p.locator(s).boundingBox(); assert(k.y + k.height <= hoehe && k.x + k.width <= breite + 1, `${s} ganz sichtbar`); }
    // Medizin ohne Video: die freien Quellen werden gefragt
    await p.click('#gruppe'); assert(await p.locator('#themen button').count() > 5, 'Themen'); const k = await p.locator('#themen').boundingBox(); assert(k.y + k.height <= hoehe, 'Themen ganz sichtbar');
    if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/themen-${breite}.png` });
    await p.click('#themen button:text("Verdauung")'); assert(await p.locator('#themen').isHidden() && await p.textContent('#gruppe') === 'Verdauung', 'Thema gewählt'); await p.locator('#liste button:not(:has(em))').first().click();
    await p.click('#reiter [data-reiter=mehr]'); await p.waitForSelector('#funde button'); assert((await p.locator('#funde button').count()) >= 2, 'Funde');
    assert((await p.textContent('#funde')).includes('Mediathek'), 'Mediathek-Fund');
    await p.locator('#funde button:has-text("Wikimedia")').first().click();
    assert.strictEqual(await p.locator('#bild video').getAttribute('src'), 'https://upload.wikimedia.org/probe.webm');
    assert((await p.locator('#quelle').textContent()).includes('CC BY 4.0'), 'Lizenz genannt');
    // Selbst suchen: ein eigenes Wort, alle Quellen auf einmal
    await p.fill('#wort', 'Mondlandung'); await p.press('#wort', 'Enter');
    for (const q of ['Fernseharchiv', 'Nachrichten', 'Internet Archive', 'NASA', 'tagesschau.de']) await p.locator(`#funde button:has-text("${q}")`).first().waitFor();
    assert((await p.getAttribute('#aussen a', 'href')).includes('Mondlandung'), 'draußen weitersuchen');
    await p.locator('#funde button:has-text("Wikimedia")').first().click();
    // Freier Film: beim Ansehen behalten, ohne Netz abspielen, löschen
    await p.locator('#bild video').evaluate(v => v.dispatchEvent(new Event('playing')));
    await p.waitForSelector('#filme li'); assert((await p.textContent('#behalten')).includes('Auf dem Gerät'), 'behalten');
    await p.locator('#bild video').evaluate(v => v.dispatchEvent(new Event('ended'))); assert((await p.textContent('#behalten')).includes('Behalten'), 'Frage nach dem Film');
    await p.context().setOffline(true); await p.locator('#filme .film').click(); await p.waitForFunction(() => document.querySelector('#bild video')?.src.startsWith('blob:')); await p.context().setOffline(false);
    await p.locator('#filme li button:text("Löschen")').click(); await p.waitForSelector('#filme li', { state: 'detached' });
    // Unbekanntes Ding aus dem Baukasten: Name genügt
    await p.goto(ort + '#molekuele/atp?name=ATP'); await p.waitForFunction(() => document.getElementById('titel').textContent === 'ATP'); assert(p.url().includes('name=ATP'));
    // Design: Rahmen und eigener Text, bleibt nach dem Neuladen
    await p.click('#reiter [data-reiter=design]'); await p.click('#d-rahmen button:text("Holz")'); await p.click('#d-schild button:text("Eigener Text")'); await p.fill('#d-text', 'Opas Fernseher'); await p.click('#d-schrift button:text("Schreibschrift")');
    await p.reload(); await p.waitForSelector('#liste button', { state: 'attached' }); assert.strictEqual(await p.getAttribute('body', 'data-rahmen'), 'roehre'); assert.strictEqual(await p.textContent('#marke'), 'Opas Fernseher');
    // Menü: der gemeinsame Block (menue.js); ohne Angebot des Browsers sagt der Knopf den Weg, mit Angebot fragt er
    await p.click('#menuAuf'); await p.click('hb-menue .hb-inst'); assert((await p.textContent('hb-menue .hb-melde')).length > 10, 'Anleitung');
    await p.evaluate(() => dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt: async () => { window.gefragt = true; }, userChoice: Promise.resolve({ outcome: 'accepted' }) })));
    await p.click('hb-menue .hb-inst'); await p.waitForFunction(() => window.gefragt && document.querySelector('hb-menue .hb-ist'));
    await p.click('#menuZu');
    // Eigenes Video merken
    await p.click('#reiter [data-reiter=mehr]');
    await p.fill('#link', 'https://youtu.be/dQw4w9WgXcQ'); await p.click('#eigen button');
    assert((await p.locator('#bild iframe').getAttribute('src')).includes('dQw4w9WgXcQ'), 'Gemerktes läuft');
    await p.goto(ort + '#cardiovascular-system/heart'); await p.waitForFunction(() => document.getElementById('titel').textContent === 'Herz');
    assert((await p.locator('#bild video').getAttribute('src')).includes('Anatomie_des_Herzens'), 'freier Film zuerst');
    await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('#liste button', { state: 'attached' });
    if (process.argv[2]) { await p.goto(ort + '#weltgeschichte-1900-1991/mauerfall'); await p.reload(); await p.waitForTimeout(600); await p.screenshot({ path: `${process.argv[2]}/tv-${breite}.png` });
      await p.click('#reiter [data-reiter=design]'); await p.screenshot({ path: `${process.argv[2]}/design-${breite}.png` }); }
    await p.close();
  }
  // Im Baukasten fehlt die Leiste samt Menü ⋯: Die Schalter müssen trotzdem da und bedienbar sein
  {
    const p = await browser.newPage({ viewport: { width: 390, height: 700 }, serviceWorkers: 'block' });
    p.on('pageerror', e => fehler.push(e.message));
    await p.route(/^https:/, r => r.fulfill({ body: '', contentType: 'text/html' }));
    await p.route(ort + 'rahmen.html', r => r.fulfill({ body: '<body style="margin:0"><iframe src="./" style="border:0;width:390px;height:700px"></iframe>', contentType: 'text/html' }));
    await p.goto(ort + 'rahmen.html');
    const f = p.frameLocator('iframe'); await f.locator('#liste button').first().waitFor();
    assert(await f.locator('header').isHidden(), 'keine Leiste im Baukasten');
    await f.locator('#menuAuf').click(); assert(await f.locator('#menue').isVisible() && await f.locator('hb-menue .hb-recht').isVisible(), 'Menü ⋯ im Baukasten'); await f.locator('#menuZu').click();
    for (const s of ['#ytwahl', '#nurvideo']) { assert(await f.locator(s).isVisible(), `${s} im Baukasten`); await f.locator(s).click(); }
    assert.strictEqual(await f.locator('#ytwahl').getAttribute('aria-pressed'), 'false');
    if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/baukasten.png` });
    await p.close();
  }
  await browser.close(); server.close();
  assert.deepStrictEqual(fehler, []); console.log('Alles gut.');
})().catch(e => { console.error(e.message); process.exit(1); });
