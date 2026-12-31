# Fernseher

- Entwickelt und veröffentlicht wird nur auf `main` (GitHub Pages). Keine weiteren Zweige.
- Dauerhafte Erlaubnis des Besitzers: immer direkt auf `main` committen und pushen, ohne Rückfrage. Gibt eine Cloud-Sitzung einen `claude/…`-Zweig vor, diesen nicht verwenden und nicht hochschieben.
- Code: `app.js`, `speicher.js` (Filme auf dem Gerät, Speicher `fernsehfilme`: nie mit `fernseher-` benennen, sonst räumt `sw.js` ihn weg), `style.css`, `index.html`. Ohne Bibliotheken.
- Programm: `programm.json` ist erzeugt, nie von Hand ändern. Namen und Jahre kommen aus ChronoGlobe und dem gemeinsamen Regal (`colab-knowledge-graph`, `buecher/`), alle Videos stehen hier: `videos.json` (von Hand, geht vor), `videos_gefunden.json` (Geschichte, `tools/suche_videos.py`) und `videos_medizin.json` (Medizin, `tools/suche_medizin.py`), beide automatisch nach Titeln zugeordnet und nicht geprüft; Mediatheken: `videos_mediathek.json` und die eigenen Sender `reihen.json` (`tools/suche_mediathek.py`, läuft jeden Dienstag auf GitHub, weil Sendungen verschwinden) (neu suchen mit denselben Werkzeugen; den YouTube-Zugang ergänzt die Umgebung, nie einen Schlüssel einchecken). Neu bauen: `python3 tools/baue_programm.py` (mit `--hier` aus den Ordnern daneben).
- Vor dem Push: `node tests/smoke.js`.
- Bei Änderungen an App-Dateien oder am Programm die Version erhöhen (`?v=` in `index.html`, `SHELL` und Liste in `sw.js`).
- Am Handy passt alles auf einen Bildschirm: Das Gerät steht oben, nur der Bereich darunter rollt. Design (Rahmen, Schild, Schrift) wählt man in der App (`DESIGN` in `app.js`).
- Allgemein bleiben: Die App kennt Dinge nur als `paket/kennung` und Namen. Nichts fest auf Geschichte oder Medizin einbauen.
- Selbst suchen fragt immer alle Quellen (`QUELLEN` in `app.js`), ohne Auswahl. Eine neue Quelle kommt dort dazu.
- Werbefreie Quellen haben Vorrang, Deutsch vor Englisch. YouTube lässt sich über der Programmliste abschalten: Jede neue Funktion muss dann ohne YouTube gehen.
- In der Konsole ist die Leiste oben ausgeblendet; das Menü ⋯ rückt neben die Reiter. Was das Programm filtert, steht sichtbar beim Programm, nicht im ⋯.
- Automatische Suche nur in Quellen, in denen nichts Ungeeignetes zu erwarten ist (`ARCHIVE_SAMMLUNGEN`). Freie Videos immer mit Urheber und Lizenz zeigen. Neue Quelle: auch die CSP in `index.html` und `ausAdresse` anpassen.
- `aussehen.js`, `menue.js`, `stand.js` werden nicht kopiert, sondern aus `/baukasten/` geladen (Tests: Ordner `../baukasten`). Was auf alle Geräte mitgeht, steht in `baukasten/stand.js` im Verzeichnis; jeden neuen `localStorage`-Schlüssel dort eintragen. Kommt etwas von außen, meldet das Fenster `hb-stand`: dann neu lesen.

## Gehört zur Konsole
**Vertrag** (Konsole, `VERTRAG.md`, „Die Konsole und ihre Apps“): Diese App läuft auch allein, wird aber zuerst für die Konsole entworfen und geprüft. Fertig ist sie erst, wenn sie dort läuft.
**Daten ergänzen** (Texte, Bilder, Videos, Ton, Modelle, Aufnahmen): erst `DATEN.md` in der Konsole (`HolgerBuick/baukasten`) lesen. Dort stehen die Schritte, was in den anderen Apps nachzuziehen ist, und was noch fehlt.
Auch **Neues** zählt: Neue Ereignisse in ChronoGlobe und neue Begriffe oder Bücher im Regal kommen erst nach dem Neubauen des Programms hier an. Danach `python3 tests/bezuege.py` (in der Konsole; mit `--hier` schon vor dem Hochladen).
Alle Apps sind ein System (Zeichen, Knöpfe, Menü ⋯, „Als App installieren“, hell/dunkel): Sie sehen gleich aus und verhalten sich gleich, so auch der Konsolen-Knopf oben rechts (Klasse `bk-knopf`): dort `VERTRAG.md`, „Gemeinsame Bedienung“. Nicht nur hier ändern.

`HolgerBuick/baukasten` verbindet die Apps (welche: dort `katalog.json`); Module sprechen nur mit ihr, nie miteinander. Architektur und Schnittstelle: dort `VERTRAG.md` (Regeln) und `UEBERGABE.md` (Gründe, Offenes); vor Änderungen am Zusammenspiel lesen.
Von hier nutzt sie die Adresse `#paket/kennung?name=…` und die Meldungen `bereit` und `gewaehlt {id}`: nicht umbenennen, ohne dort mitzuändern.

## Suche
Die Lupe oben (`<hb-suche>` aus `/baukasten/menue.js`) und das Suchfeld der Konsole fragen beide `window.hbSuche` und finden dasselbe. Die Namen darin baut `python3 tools/baue_programm.py` mit (`auch` in `programm.json`) aus den Büchern in `colab-knowledge-graph/buecher`; dort werden andere Namen gepflegt, nicht hier. Regeln: in der Konsole `VERTRAG.md`, „Ein Suchfeld für alles“.
