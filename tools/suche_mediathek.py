"""Holt Wissenssendungen aus den Mediatheken (mediathekviewweb.de) -> videos_mediathek.json (zu Einträgen des Programms)
und reihen.json (eigene Sender). Aufruf: python3 tools/suche_mediathek.py, danach tools/baue_programm.py.
Sendungen verschwinden nach einiger Zeit aus den Mediatheken, darum läuft das jede Woche (.github/workflows/mediathek.yml).
Nur die Reihen unten werden gefragt, damit nichts Ungeeignetes erscheint. Die Zuordnung geht nach Titeln und ist nicht geprüft."""
import hashlib, json, pathlib, re, time, unicodedata, urllib.request

root = pathlib.Path(__file__).resolve().parent.parent
# Sender -> (Name, Reihen). Ein Stern am Ende: alle Reihen, die so anfangen.
SENDER = {
 'gesundheit': ('Gesundheit', ['Visite', 'Gesundheit!', 'Doc Fischer', 'Die Ernährungs-Docs', 'Abenteuer Diagnose', 'Wissenschaft - Gesundheit und Medizin']),
 'wissen': ('Wissen', ['Quarks', 'Planet Wissen', 'W wie Wissen', 'Terra X Harald Lesch', 'Terra X Lesch & Co', 'Leschs Kosmos', 'Terra Xplore*', 'Gut zu wissen', 'MAITHINK X - Die Show', 'Wissen vor acht*', 'alpha-Centauri',
                        'nano', 'NANO', 'NANO Doku', 'scobel', 'SWR Wissen', 'UNKRAUT', '42 - Die Antwort auf fast alles', '3sat Wissenschaftsdoku', 'Wissenschaft - Wissen kompakt',
                        'Wissenschaft - Technik und Innovation', 'Auf Spurensuche | ARD Wissen', 'Mein Körper | ARD Wissen']),
 'dokus': ('Geschichte: Dokus', ['Terra X', 'Terra X History*', 'ZDF-History', 'Geschichte - *', 'MrWissen2go Geschichte', 'Universum History']),
 'natur': ('Natur & Erde', ['Erlebnis Erde', 'Abenteuer Erde', 'planet e.', 'Eisbär, Affe & Co.', 'Wissenschaft - Umwelt und Natur', 'mareTV', 'Länder - Menschen - Abenteuer', 'länder menschen abenteuer']),
 'damals': ('Damals: Fernseharchiv', ['SWR Retro - *', 'rbb Retro - *', 'hr Retro | *', 'BR24 Retro', 'BR Retro', 'WDR Retro ∙ *', 'alpha-retro*', 'SR Retro - *', 'Radio Bremen Retro - *']),
 'nachrichten': ('Nachrichten', ['tagesschau', 'heute journal', 'logo!', 'Weltspiegel', 'auslandsjournal']),
 'kinder': ('Für Kinder', ['Die Sendung mit der Maus', 'Die Sendung mit dem Elefanten', 'Löwenzahn*', 'Checker Reportagen', 'PUR+', 'Wissen macht Ah!', 'neuneinhalb']),
 'schule': ('Schule & Lernen', ['planet schule', 'alpha Lernen*', 'Telekolleg*', 'GRIPS*']),
}
JE_SENDER = 120                       # so viele neueste Sendungen zeigt ein eigener Sender
MEHR = {'damals': 360}                # das Archiv ist zum Stöbern da, es darf mehr sein
KURZ = {'damals': 40}                 # Mindestlänge in Sekunden (sonst 150): Die alten Filmberichte sind oft kurz
MEDIZIN = ('gesundheit', 'wissen', 'schule')
GESCHICHTE = ('dokus', 'wissen', 'schule', 'kinder')
WELTALL = ('wissen', 'schule', 'natur', 'kinder', 'dokus')
# Namen aus dem Weltall, die in Titeln meist etwas anderes meinen
NICHT_WELTALL = set('europa titan orion juice rover phoenix spirit galileo magellan psyche insight pioneer mariner hellas kopernikus sirius opportunity curiosity pathfinder beobachtung missionen raumfahrzeuge korona phobos lichtjahr schwerkraft polarstern polarlicht satellit raumfahrt'.split())
AUSLAND = ('ORF', 'SRF')              # in Deutschland oft gesperrt
WEG = re.compile(r'audiodeskription|gebärden|hörfassung|klare sprache|einfache sprache|trailer|teaser|\(omu\)|\(originalversion\)', re.I)
# Namen, die in Titeln meist etwas anderes meinen
ZU_ALLGEMEIN = set("""anatomie physiologie gewebe krankheit syndrom protein funktion struktur energie signal druck wachstum kontrolle antwort therapie diagnose medizin
 system transport bildung abbau wirkung aufbau verlauf ursache behandlung symptome stoffe zelle zellen kanal wurzel spitze boden decke wand gang bogen platte kopf hals
 arbeit reform krieg frieden stadt reich union republik revolution vertrag kirche schule kunst musik sport natur erde welt mensch leben zukunft geschichte""".split())

def frage(thema, ab, dauer):
    b = json.dumps({'queries': [{'fields': ['topic'], 'query': thema}], 'sortBy': 'timestamp', 'sortOrder': 'desc', 'future': False, 'offset': ab, 'size': 1000, 'duration_min': dauer}).encode()
    req = urllib.request.Request('https://mediathekviewweb.de/api/query', b, {'Content-Type': 'text/plain', 'User-Agent': 'fernseher-katalog/1.0'})
    for versuch in range(4):
        try:
            return json.load(urllib.request.urlopen(req, timeout=90))['result']['results']
        except OSError:
            if versuch == 3: raise
            time.sleep(5 * (versuch + 1))

def passt(thema, muster):
    return thema.startswith(muster[:-1]) if muster.endswith('*') else thema == muster

def holen(muster, dauer):
    """Alle Sendungen einer Reihe, neueste zuerst."""
    aus = []
    for ab in range(0, 6000, 1000):
        l = frage(muster.rstrip('* -|∙'), ab, dauer)
        aus += [x for x in l if passt(x['topic'], muster)]
        time.sleep(0.3)
        if len(l) < 1000: break
    return aus

def worte(s):
    s = s.lower().replace('ß', 'ss')
    for a, b in (('ä', 'ae'), ('ö', 'oe'), ('ü', 'ue')): s = s.replace(a, b)
    s = ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c))
    return re.findall(r'[a-z0-9]+', s)

def video(x):
    url = (x.get('url_video') or x.get('url_video_low') or '').replace('http://', 'https://')
    if not url.startswith('https://') or not url.split('?')[0].endswith('.mp4'): return None
    seite = (x.get('url_website') or '').replace('http://', 'https://')
    return {'q': 'mediathek', 'url': url, 'titel': x['title'], 'von': f"{x['topic']} · {x['channel'].replace('.DE', '')}", 'sprache': 'de', **({'seite': seite} if seite.startswith('https://') else {})}

def main():
    gruppen, sendungen, themen, alle = [], [], [], {}
    for sid, (name, reihen) in SENDER.items():
        themen += reihen
        gesehen, liste = set(), []
        for muster in reihen:
            for x in holen(muster, KURZ.get(sid, 150)):
                schluessel = tuple(worte(x['title']))
                v = video(x)
                if not v or x['channel'] in AUSLAND or WEG.search(x['title']) or schluessel in gesehen: continue
                gesehen.add(schluessel); liste.append((x, v))
        liste.sort(key=lambda p: -p[0]['timestamp']); alle[sid] = liste
        print(name, len(liste), flush=True)
        if not liste: continue
        gruppen.append({'id': 'tv-' + sid, 'name': name})
        for x, v in liste[:MEHR.get(sid, JE_SENDER)]:
            text = (x.get('description') or '').strip()
            sendungen.append({'id': 'mediathek/' + hashlib.sha1(v['url'].encode()).hexdigest()[:12], 'gruppe': 'tv-' + sid, 'name': x['title'], 'thema': x['topic'],
                              'text': text if len(text) < 400 else text[:400].rsplit(' ', 1)[0] + ' …', 'videos': [v]})
    if len(sendungen) < 100: raise SystemExit('Zu wenig gefunden, der alte Stand bleibt.')

    # Einträge des Programms: Der Name (oder ein anderer Name) steht als eigenes Wort im Titel
    programm = json.loads((root/'programm.json').read_text(encoding='utf-8'))['sendungen']
    register = {'medizin': {}, 'geschichte': {}, 'weltall': {}}
    for s in programm:
        art = 'geschichte' if s.get('jahr') is not None else 'weltall' if s['id'].startswith('astronomy/') else 'medizin'
        namen = [s['name']] + ([n for n in s.get('auch', []) if n != s.get('en')] if art == 'geschichte' else [])
        for n in namen:
            w = tuple(worte(re.sub(r'\(.*?\)', '', n)))
            if not w or (len(w) == 1 and (len(w[0]) < (7 if art == 'geschichte' else 5) or w[0] in ZU_ALLGEMEIN or (art == 'weltall' and w[0] in NICHT_WELTALL))): continue
            register[art].setdefault(w, set()).add(s['id'])
    jahre = {s['id']: s.get('jahr') for s in programm}
    treffer = {}
    for art, sender in (('medizin', MEDIZIN), ('weltall', WELTALL), ('geschichte', GESCHICHTE + ('damals',))):
        reg = register[art]; laengste = max(map(len, reg), default=0)
        for rang, sid in enumerate(sender):
            for x, v in alle[sid]:
                w = worte(x['title'])
                for i in range(len(w)):
                    for l in range(1, min(laengste, len(w) - i) + 1):
                        for kennung in reg.get(tuple(w[i:i+l]), ()):
                            if sid == 'damals' and not 1945 <= jahre[kennung] <= 1995: continue
                            treffer.setdefault(kennung, {})[v['url']] = ((-l, rang, x['duration'] < 600, len(w)), v)
    aus = {k: [v for _, v in sorted(l.values(), key=lambda p: p[0])[:2]] for k, l in sorted(treffer.items())}
    for datei, inhalt in (('videos_mediathek.json', aus), ('reihen.json', {'themen': themen, 'gruppen': gruppen, 'sendungen': sendungen})):
        (root/datei).write_text(json.dumps(inhalt, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(aus), 'Einträge mit Mediathek-Video,', len(sendungen), 'Sendungen in eigenen Sendern')

main()
