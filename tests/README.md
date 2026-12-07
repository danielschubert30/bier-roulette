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
- `tippspiel.mjs`, `abgleich.mjs`, `rad.mjs`: Regeln ohne Browser, Start mit `node tests/…`.
- `fakefb/`: Ersatz für die Firebase-Bausteine. Die Test-Datenbank läuft im Testprogramm (`fakeserver.py`), die Handys sprechen über `window.__fb` mit ihr.

Voraussetzung: Python mit Playwright. Im Projektordner `python3 -m http.server 8080` starten, dann `python3 tests/zwei_handys.py` (optional `CHROME=/pfad/zu/chrome`).
