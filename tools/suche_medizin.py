"""Ordnet Videos bekannter Medizin-Kanäle den Einträgen der Körper-Bücher zu -> videos_medizin.json. Aufruf: python3 tools/suche_medizin.py
colab-knowledge-graph muss daneben liegen. Danach tools/baue_programm.py. Die Zuordnung geht nach Titeln und ist nicht geprüft.
Liest wie suche_videos.py die Upload-Listen der Kanäle (1 Einheit je 50 Videos). Zwischenstand in .cache/."""
import json, pathlib, re, unicodedata, urllib.error, urllib.parse, urllib.request

root = pathlib.Path(__file__).resolve().parent.parent; regal = root.parent/"colab-knowledge-graph"/"buecher"; cache = root/".cache"; cache.mkdir(exist_ok=True)
KANAELE = {  # Reihenfolge = Vorrang
 "en": "osmosis NinjaNerdOfficial AlilaMedicalMedia armandohasudungan NucleusMedicalMedia khanacademymedicine zerotofinals Anatomyzone kenhub SpeedPharmacology amoebasisters professordaveexplains",
 "de": "ambossdach kenhubde Studyflix einfach.medizin drjanis anatomiemitcarina medartonline pflegerelevant simpleclub_biologie simpleclub_chemie studyrunner BiochemieNow thomasschwenke3d medi-know lecturio_medizin ziel-gesundheit stiftunggesundheitswissen DieMerkhilfe"}
# Namen, die für sich allein in Titeln zu oft etwas anderes meinen
ZU_ALLGEMEIN = set("""anatomy physiology system nervous muscle muscles nerve nerves tissue artery arteries vein veins disease diseases syndrome membrane receptor receptors protein proteins
 function structure process energy signal signals transport pressure volume growth repair control response chapter diagnosis therapy treatment symptoms medicine
 anatomie physiologie muskel muskeln nerv nerven gewebe arterie vene krankheit syndrom membran rezeptor protein funktion struktur""".split())

def api(pfad, **p):
    req = urllib.request.Request(f"https://www.googleapis.com/youtube/v3/{pfad}?{urllib.parse.urlencode(p)}")
    for versuch in range(3):
        try: return json.load(urllib.request.urlopen(req, timeout=60))
        except TimeoutError:
            if versuch == 2: raise

def uploads(handle):
    datei = cache/f"kanal_{handle}.json"
    if datei.exists(): return json.loads(datei.read_text())
    treffer = api("channels", part="snippet,contentDetails", forHandle=handle).get("items")
    if not treffer: print(handle, "gibt es nicht"); return []
    c, liste, seite = treffer[0], [], ""
    for _ in range(100):
        s = api("playlistItems", part="snippet", playlistId=c["contentDetails"]["relatedPlaylists"]["uploads"], maxResults=50, pageToken=seite)
        liste += [[i["snippet"]["resourceId"]["videoId"], i["snippet"]["title"], c["snippet"]["title"]] for i in s["items"]]
        seite = s.get("nextPageToken")
        if not seite: break
    datei.write_text(json.dumps(liste, ensure_ascii=False)); print(handle, c["snippet"]["title"], len(liste), flush=True)
    return liste

def worte(s):
    s = s.lower().replace("ß", "ss")
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue")): s = s.replace(a, b)
    s = "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c))
    return re.findall(r"[a-z0-9]+", s)

def namen(sprache):
    """Wortfolge -> alle Kennungen, die so heißen (dieselbe Struktur steht in mehreren Büchern)."""
    aus = {}
    for e in json.loads((regal/"index.json").read_text(encoding="utf-8"))["datasets"]:
        if e["subject"] != "koerper": continue
        for n in json.loads((regal/(e["file"] if sprache == "en" else e["de"]["file"])).read_text(encoding="utf-8"))["nodes"]:
            # auch unter den anderen Namen aus dem Buch (nicht Abkürzungen)
            for name in [n["name"]] + [s for s in n.get("synonyms", []) if len(s) >= 6]:
                w = tuple(worte(re.sub(r"\(.*?\)", "", name)))
                if not w or (len(w) == 1 and (len(w[0]) < 6 or w[0] in ZU_ALLGEMEIN)): continue
                k = f"{e['file'][:-5]}/{n['id']}"
                if k not in aus.setdefault(w, []): aus[w].append(k)
    return aus

kandidaten = {}  # (sprache, wortfolge) -> [(wert, id, titel, kanal)]
register = {s: namen(s) for s in KANAELE}
for sprache, handles in KANAELE.items():
    reg = register[sprache]; laengste = max(map(len, reg))
    for vorrang, handle in enumerate(handles.split()):
        for vid, titel, kanal in uploads(handle):
            if re.search(r"#shorts|trailer|teaser|livestream|\blive\b|podcast|q&a|webinar|study with|unboxing|giveaway", titel, re.I): continue
            w = worte(titel); i = 0
            while i < len(w):
                for l in range(min(laengste, len(w) - i), 0, -1):
                    if tuple(w[i:i+l]) in reg:
                        if i <= 3:   # nur wenn der Titel damit beginnt: dann ist es das Thema des Videos
                            kandidaten.setdefault((sprache, tuple(w[i:i+l])), []).append(((i, len(w), vorrang), vid, titel, kanal))
                        i += l - 1; break
                i += 1

# nur abspielbare, einbettbare Videos ab drei Minuten
ids = sorted({k[1] for l in kandidaten.values() for k in sorted(l)[:3]}); gut = set()
for i in range(0, len(ids), 50):
    for v in api("videos", part="contentDetails,status", id=",".join(ids[i:i+50]))["items"]:
        d = v["contentDetails"]; m = re.match(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$", d["duration"])
        sek = sum(int(x or 0) * f for x, f in zip(m.groups(), (3600, 60, 1))) if m else 0
        r = d.get("regionRestriction", {})
        if v["status"]["embeddable"] and v["status"]["privacyStatus"] == "public" and sek >= 180 and "DE" not in r.get("blocked", []) and ("allowed" not in r or "DE" in r["allowed"]):
            gut.add(v["id"])
aus = {}
for (sprache, w), l in kandidaten.items():
    for _, vid, titel, kanal in sorted(l):
        if vid in gut:
            for ident in register[sprache][w]:
                aus.setdefault(ident, {}).setdefault(sprache, dict(q="youtube", id=vid, titel=titel, von=kanal, sprache=sprache))
            break
zeilen = (f" {json.dumps(k)}: [\n" + ",\n".join("  " + json.dumps(v[s], ensure_ascii=False) for s in ("de", "en") if s in v) + "\n ]" for k, v in sorted(aus.items()))
(root/"videos_medizin.json").write_text("{\n" + ",\n".join(zeilen) + "\n}\n", encoding="utf-8")
print(len(aus), "Einträge mit Video,", sum("de" in v for v in aus.values()), "deutsch")
