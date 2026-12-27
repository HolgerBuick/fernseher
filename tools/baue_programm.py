"""Baut programm.json: was der Fernseher kennt.

python3 tools/baue_programm.py          holt den Stand der Nachbarn von GitHub
python3 tools/baue_programm.py --hier   nimmt die Ordner neben diesem

Geschichte mit ausgewählten YouTube-Videos aus ChronoGlobe, Medizin (Namen) aus der Lern-App,
Eigenes aus videos.json (dort trägt man Videos von Hand ein)."""
import json, os, sys, urllib.request
HIER, WURZEL = '--hier' in sys.argv, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def lies(projekt, pfad):
    if HIER:
        return open(os.path.join(WURZEL, '..', projekt, pfad), encoding='utf-8').read()
    return urllib.request.urlopen(f'https://raw.githubusercontent.com/HolgerBuick/{projekt}/main/{pfad}', timeout=60).read().decode()

def yt(ident, titel, von, sprache):
    return {'q': 'youtube', 'id': ident, 'titel': titel or '', 'von': von or '', 'sprache': sprache}

gruppen, sendungen = [], []

def gruppe(ident, name):
    gruppen.append({'id': ident, 'name': name})

# ---- Geschichte: die ausgewählten Ereignisse, wie ChronoGlobe sie baut
seite = lies('chronoglobe', 'index.html')
daten = json.JSONDecoder().raw_decode(seite[seite.index('const DATEN=') + 12:])[0]
gruppe('geschichte', 'Weltgeschichte')
for d in sorted((d for d in daten if d.get('lp')), key=lambda d: d['jahr']):
    videos = []
    if d.get('video'):
        videos.append(yt(d['video'], d.get('titel'), d.get('kanal'), 'de'))
    if d['en'].get('video'):
        videos.append(yt(d['en']['video'], d['en'].get('titel'), d['en'].get('kanal'), 'en'))
    sendungen.append({'id': f"{d['lp']}/{d['id']}", 'gruppe': 'geschichte', 'name': d['name'], 'en': d['en']['name'],
                      'jahr': d['jahr'], 'thema': d.get('thema', ''), 'text': d.get('text', ''), 'videos': videos})

# ---- Medizin: jeder Eintrag der Lern-App mit deutschem und englischem Namen (Videos sucht die App selbst)
ORT = 'learning-app/datasets/'
NAMEN = {'cardiovascular-system': 'Herz und Kreislauf', 'cell-biology': 'Zelle', 'common-diseases': 'Krankheiten',
         'digestive-system': 'Verdauung', 'endocrine-system': 'Hormone', 'immune-system': 'Immunsystem',
         'muscular-system': 'Muskeln', 'nervous-system': 'Nerven', 'reproductive-system': 'Fortpflanzung',
         'respiratory-system': 'Atmung', 'skeletal-system': 'Skelett', 'skin-and-senses': 'Haut und Sinne',
         'urinary-system': 'Niere und Harnwege'}
for eintrag in json.loads(lies('colab-knowledge-graph', ORT + 'index.json'))['datasets']:
    paket = eintrag['file'][:-5]
    if paket not in NAMEN or not eintrag.get('de'):
        continue
    gruppe(paket, NAMEN[paket])
    deutsch = json.loads(lies('colab-knowledge-graph', ORT + eintrag['de']['file']))['nodes']
    englisch = {n['id']: n['name'] for n in json.loads(lies('colab-knowledge-graph', ORT + eintrag['file']))['nodes']}
    for n in deutsch:
        sendungen.append({'id': f"{paket}/{n['id']}", 'gruppe': paket, 'name': n['name'], 'en': englisch.get(n['id'], ''), 'videos': []})

# ---- Von Hand: {"paket/kennung": [{"q": "youtube"|"datei"|"archive", "id" oder "url", "titel", "von", "sprache"}]}
hand = json.load(open(os.path.join(WURZEL, 'videos.json'), encoding='utf-8'))
nach = {s['id']: s for s in sendungen}
for ident, videos in hand.items():
    if ident not in nach:
        sys.exit(f'videos.json: {ident} gibt es nicht')
    nach[ident]['videos'] = videos + nach[ident]['videos']

with open(os.path.join(WURZEL, 'programm.json'), 'w', encoding='utf-8') as f:
    json.dump({'gruppen': gruppen, 'sendungen': sendungen}, f, ensure_ascii=False, separators=(',', ':'))
print(len(sendungen), 'Sendungen,', sum(bool(s['videos']) for s in sendungen), 'mit Video')
