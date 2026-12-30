# Fernseher

Ein Fernseher zum Lernen: **https://holgerbuick.github.io/fernseher/**

- **Programm:** Weltgeschichte (die Ereignisse aus ChronoGlobe) und Medizin (die Begriffe der Bücher im gemeinsamen Regal).
- **Quellen:** die Mediatheken der öffentlich-rechtlichen Sender (Wissensreihen, ohne Werbung, auch als eigene Sender: Gesundheit, Wissen, Geschichte, Natur, Kinder, Schule, Nachrichten und „Damals“ mit den alten Filmberichten aus den Retro-Archiven der ARD), YouTube (über der Programmliste abschaltbar), Wikimedia Commons (darunter freie Terra-X-Ausschnitte), Internet Archive (Lehrfilme, Wochenschauen, NASA), eigene Adressen (auch Vimeo, mp4, webm).
- **Selbst suchen:** Unter „Videos“ fragt ein Suchwort alle Quellen auf einmal (Wissenssendungen, Fernseharchiv, Nachrichten, Wikimedia Commons, Internet Archive, NASA, tagesschau.de). Für Seiten, die die App nicht fragen kann (ARD Mediathek, ZDF, CCC, TIB AV-Portal, Europeana, YouTube), stehen Links zum Weitersuchen darunter.
- **Lange Listen:** Neben der Gruppe wählt man einen Bereich (Gliederung der Bücher, sonst das Thema); „Nur mit Video“ blendet alles ohne Video aus, „YouTube zeigen“ daneben schaltet YouTube ab.
- **Ohne Internet:** Freie Filme (Wikimedia Commons, Internet Archive, Videodateien) lassen sich aufs Gerät laden und dort wieder löschen; auf Wunsch geschieht das beim Ansehen. YouTube und Vimeo erlauben das nicht (`speicher.js`).
- **Automatische Funde** sind als „nicht geprüft“ gekennzeichnet. Beim Internet Archive wird nur in ausgesuchten Sammlungen gesucht.
- Das Gerät sieht je nach Jahr anders aus: Gemälderahmen, Stummfilmkino, Röhre, Farbfernseher, Bildschirm.
- Läuft allein oder im [Baukasten](https://holgerbuick.github.io/baukasten/?apps=fernseher).

## Videos eintragen
In `videos.json` unter `paket/kennung` (Ereignisse ohne Lernpaket: `chronoglobe/…`, wie in ChronoGlobe hinter `#`), dann `python3 tools/baue_programm.py`. In der App selbst gemerkte Videos bleiben auf dem jeweiligen Gerät.
