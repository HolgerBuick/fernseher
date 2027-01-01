"""Baut programm.json: was der Fernseher kennt.

python3 tools/baue_programm.py          holt den Stand der Nachbarn von GitHub
python3 tools/baue_programm.py --hier   nimmt die Ordner neben diesem

Namen und Jahre kommen von den Nachbarn: Geschichte aus ChronoGlobe, Medizin aus dem gemeinsamen Regal (colab-knowledge-graph, buecher/).
Alle Videos stehen hier, je Kennung: videos.json (von Hand) und videos_gefunden.json (von tools/suche_videos.py), für die Medizin videos_medizin.json (tools/suche_medizin.py), aus den Mediatheken videos_mediathek.json (tools/suche_mediathek.py).
Reihenfolge je Eintrag: deutsch vor englisch, ohne YouTube (ohne Werbung) vor YouTube."""
import json, os, sys, urllib.request
HIER, WURZEL = '--hier' in sys.argv, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def lies(projekt, pfad):
    if HIER:
        return open(os.path.join(WURZEL, '..', projekt, pfad), encoding='utf-8').read()
    return urllib.request.urlopen(f'https://raw.githubusercontent.com/HolgerBuick/{projekt}/main/{pfad}', timeout=60).read().decode()

gruppen, sendungen = [], []

def weitere(name, en, *listen):
    """Die anderen Namen aus den Büchern, deutsch und englisch: Unter ihnen findet die Suche dasselbe („Mauerfall“)."""
    andere = [n for n in dict.fromkeys(n for l in listen for n in l or []) if n not in (name, en)]
    return {'auch': andere} if andere else {}

def gruppe(ident, name):
    gruppen.append({'id': ident, 'name': name})

def videos_aus(datei):
    return json.load(open(os.path.join(WURZEL, datei), encoding='utf-8'))
hand, gefunden, medizin, mediathek = (videos_aus(n) for n in ('videos.json', 'videos_gefunden.json', 'videos_medizin.json', 'videos_mediathek.json'))

# ---- Geschichte: die ausgewählten Ereignisse, wie ChronoGlobe sie baut
seite = lies('chronoglobe', 'index.html')
daten = json.JSONDecoder().raw_decode(seite[seite.index('const DATEN=') + 12:])[0]
gruppe('geschichte', 'Weltgeschichte')
for d in sorted(daten, key=lambda d: d['jahr']):
    sendungen.append({'id': f"{d.get('lp', 'chronoglobe')}/{d['id']}", 'gruppe': 'geschichte', 'name': d['name'], 'en': d['en']['name'],
                      'jahr': d['jahr'], 'thema': d.get('thema', ''), 'text': d.get('text', ''), **weitere(d['name'], d['en']['name'], d.get('auch'), d['en'].get('auch')), 'videos': []})

# ---- Mehr Geschichte: die Einträge aus Wikidata, zu denen es hier ein Video gibt (ChronoGlobe zeigt keinen doppelt, der schon ausgewählt ist)
schon = {d.get('q') for d in daten} | {d['name'] for d in daten}
for kat, name in {'macht': 'Macht & Krieg', 'freiheit': 'Freiheit & Rechte', 'entdecken': 'Entdecken', 'wissen': 'Wissen & Erfinden', 'kunst': 'Bauen & Gestalten',
                  'klang': 'Wort & Klang', 'glaube': 'Glauben & Denken', 'natur': 'Naturgewalten', 'technik': 'Technik & Verkehr', 'sport': 'Sport'}.items():
    neu = []
    for q, jahr, _, _, _, de, en, _, _, text, _, art, _, person in (z[:14] for z in json.loads(lies('chronoglobe', f'punkte/{kat}.json'))):
        ident = 'chronoglobe/' + q.lower()
        if q in schon or de in schon or not (ident in gefunden or ident in hand):
            continue
        schon.add(q)
        neu.append({'id': ident, 'gruppe': kat, 'name': de or en, 'en': en or '', 'jahr': jahr, 'thema': art + (', geboren' if person else ''), 'text': text or '', 'videos': []})
    if neu:
        gruppe(kat, name)
        sendungen += sorted(neu, key=lambda s: s['jahr'])

# ---- Medizin und Astronomie: Jedes Buch dieser Fächer im gemeinsamen Regal wird ein Sender (Videos sucht die App selbst)
ORT = 'buecher/'
for eintrag in json.loads(lies('colab-knowledge-graph', ORT + 'index.json'))['datasets']:
    paket = eintrag['file'][:-5]
    if eintrag['subject'] not in ('koerper', 'astronomie'):
        continue
    gruppe(paket, eintrag['de']['short'])
    deutsch = json.loads(lies('colab-knowledge-graph', ORT + eintrag['de']['file']))['nodes']
    englisch = {n['id']: n for n in json.loads(lies('colab-knowledge-graph', ORT + eintrag['file']))['nodes']}
    knoten = {n['id']: n for n in deutsch}
    mit_kindern = {n.get('parent') for n in deutsch}
    def unter(n):
        """Die Unterauswahl: die obersten zwei Ebenen des Buchs unter seiner Wurzel; wer selbst Kinder hat, gehört in den eigenen Bereich."""
        pfad = []
        while n:
            pfad.insert(0, n)
            n = knoten.get(n.get('parent'))
        namen = [p['name'] for p in pfad[1:] if p['id'] in mit_kindern][:2]
        return {'unter': namen} if namen else {}
    for n in deutsch:
        e = englisch.get(n['id'], {'name': ''})
        sendungen.append({'id': f"{paket}/{n['id']}", 'gruppe': paket, 'name': n['name'], 'en': e['name'], **weitere(n['name'], e['name'], n.get('synonyms'), e.get('synonyms')), **unter(n), 'videos': []})

# ---- Videos: {"paket/kennung": [{"q": "youtube"|"datei"|"archive"|"commons", "id" oder "url", "titel", "von", "sprache"}]}
nach = {s['id']: s for s in sendungen}
auch = {f"{d.get('lp', 'chronoglobe')}/{d['id']}": 'chronoglobe/' + d['q'].lower() for d in daten if d.get('q')}   # ausgewählte Ereignisse, die auch in Wikidata stehen
for ident in hand:
    if ident not in nach:
        sys.exit(f'videos.json: {ident} gibt es nicht')
for ident, s in nach.items():
    eigene = hand.get(ident) or gefunden.get(ident) or gefunden.get(auch.get(ident)) or medizin.get(ident) or []
    s['videos'] = sorted(eigene + mediathek.get(ident, []), key=lambda v: (v.get('sprache') not in (None, 'de'), v['q'] == 'youtube'))

with open(os.path.join(WURZEL, 'programm.json'), 'w', encoding='utf-8') as f:
    json.dump({'gruppen': gruppen, 'sendungen': sendungen}, f, ensure_ascii=False, separators=(',', ':'))
print(len(sendungen), 'Sendungen,', sum(bool(s['videos']) for s in sendungen), 'mit Video')
