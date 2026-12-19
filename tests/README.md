# Tests

- `zwei_handys.py`: zwei Handys mit gemeinsamem Stand (Beitreten, Mitdrehen, gleichzeitig drehen, Funkloch, PIN, Elfmeterschießen, Verlassen).
- `tipps.py`: Tipps kommen sicher an (Funkloch, Zusammenstoß, fremder Tipp während eines Drehs, fehlende Stammspieler, Home-Bildschirm-App ohne Gruppe).
- `nurtippen.py`: Schalter Saufen / Nur tippen auf zwei Handys (Auswärtsspiel, keine Paten, Auflösung ohne Prozente, Umschalten).
- `nachtrag.py`: Ergebnis nachträglich holen (heute und gestern, auch auf dem Server), Knöpfe erst nach 5 Minuten ohne Ticker, Gäste bei „Nur tippen“, WhatsApp-Text, Rückfrage „Mit Saufen“, Schutz vor alten App-Fassungen (`W=360` für schmale Handys).
- `gastrunde.py`: Gastrunde mit zwei Gästen (Rad plus Satz) und mit einem Gast (Text statt Rad, Gastsieg ohne Bier), zwei Handys, Doppeltipp auf „Weiter zum Finale“ und eine Runde ohne zwei Stammspieler (App hängt nicht, Rückgängig hilft) (`W=360` für schmale Handys).
- `saldo.py`: Bier-Saldo (seit 1.13.1: geholt − Schnitt × Anzahl Holen + verpasst) mit gemerkter Anwesenheit und für ältere Abende (nur ein Handy).
- `neue_fassung.py`: Offline-Teil (`sw.js`): neue Fassung kommt trotz Zwischenspeicher vollständig an, Start ohne Netz, Fehlerseite ersetzt nicht die App, Start bei hängendem Server nach etwa 3 Sekunden. Eigener Server auf Port 8092, der GitHub Pages nachahmt (`max-age=600`); braucht kein `http.server`. Ohne `route`, weil das den Zwischenspeicher des Browsers abschaltet. „Kein Netz“ über den Server, weil der Offline-Schalter von Playwright nicht für den Service Worker gilt.
- `veraltet.py`: Handy mit veraltetem Stand löscht keine Ziehung (Fall Schaufi, 02.12.2026); Rückgängig und Abbrechen wirken weiter.
- `joker.py`: Joker nach 5 Tippspielen, Einsetzen im Ergebnisfenster, zweites Handy sieht es mit (`W=360` für schmale Handys).
- `paten.py`: Paten für Ausgeschiedene und Tippkönig auf zwei Handys (mit nachgestellten Live-Daten; `W=360` für schmale Handys).
- `zug.py`: Zugfahrt auf zwei Handys („Wer bist du?“, Biere gleichzeitig zählen, Quiz und Wer würde eher in festen Runden mit „Weiter“ je Handy, ein Handy zeitweise ohne Netz, „Nicht mehr warten“, Runde beenden, Aussetzen, nur eigene Eingaben: für Cousin mit eigenem Handy nur mit Admin-PIN, Verspätungs-Tipp, Mäxchen, Beenden; `W=360` für schmale Handys).
- `vorab.py`: Vorab tippen (1.17.0): Freitagabend schon das Spiel vom Samstag, kein „Tipps zu“, Tipp am Samstag noch da, Auflösung erst nach dem Anpfiff; Freitag ohne Netz getippt, am Samstag beim Spiel. Uhr fest eingestellt (`clock.set_fixed_time`), ohne Firebase.
- `gaeste.py`: Gäste, die 365 Tage nicht da waren, verschwinden aus dem Kader; Statistik bleibt; wieder eingetragen mit alter Kennung; von Hand löschen (1.14.0). Stammspieler wieder zum Gast, auch mitten in der Runde (1.17.0).
- `sicherung.py`: Datensicherung herunterladen, automatische Kopie beim Zurücksetzen und Zurückholen, Einspielen mit PIN, falsche Datei; zwei Handys: A setzt zurück, B holt es mit seiner Kopie zurück (1.14.0).
- `tippspiel.mjs`, `abgleich.mjs`, `rad.mjs`, `statistik.mjs`, `zug.mjs`: Regeln ohne Browser, Start mit `node tests/…` (`statistik.mjs`: Saldo, Tabelle, Champion, Biertempo, frühere Spieler aus `js/stats.js`; `zug.mjs`: Regeln der Zugfahrt, Fragerunden und Zusammenführen).
- `wer.py`: „Wer bist du?“ beim ersten Tippspiel (nicht beim Drehen), „Du“ oben, „Dein Tipp fehlt noch“, Einladen-Knopf, Ziehungen mit `by`, Handy „nur zuschauen“ (Leute mit eigenem Handy: „anderes Handy“, „fehlt noch“), Auflösung „Du lagst richtig“ mit den Tipps der anderen darunter (1.15.0, 1.17.0). Alle anderen Tests mit zwei Handys überspringen die Frage mit `SKIP_WHO` aus `fakefb/fakeserver.py`.
- `verlauf.py`: Verlauf in der Statistik auf zwei Handys: „Zuletzt: …“ mit Datum und Uhrzeit, „gedreht von“, „Ab hier zurück“ nimmt drei Ziehungen auf einmal zurück (das andere Handy sieht es, Protokoll mit Namen), Rückgängig im Verlauf, Admin-PIN, kein Zurücknehmen nach dem ersten Elfmeter, auf- und zugeklappt bleibt nach Neustart (1.16.0; `W=360` für schmale Handys).
- `pruefung.mjs`: vor jeder Veröffentlichung: Versionsnummern in `js/app.js` und `sw.js` gleich, jede Datei der App in der Offline-Liste von `sw.js`, keine fremden Server beim Start.
- `fakefb/`: Ersatz für die Firebase-Bausteine. Die Test-Datenbank läuft im Testprogramm (`fakeserver.py`), die Handys sprechen über `window.__fb` mit ihr.

Voraussetzung: Python mit Playwright und Node 22. **Alle Tests:** `python3 tests/alle.py` im Projektordner (startet den Webserver selbst; nur einzelne: `python3 tests/alle.py gaeste saldo`). Ein Browser-Test, der scheitert, läuft einmal neu, weil die Tests mit festen Wartezeiten arbeiten. Jeder Test meldet am Ende „x von y Prüfungen bestanden“ und endet bei einem Fehler mit Exit-Code 1.

Einzeln: im Projektordner `python3 -m http.server 8080` starten, dann z. B. `python3 tests/zwei_handys.py` (optional `CHROME=/pfad/zu/chrome`).

Auf GitHub laufen dieselben Tests bei jedem Push (`.github/workflows/tests.yml`); auf `main` wird erst danach veröffentlicht.
