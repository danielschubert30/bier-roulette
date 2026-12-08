# CLAUDE.md – Übergabe für Claude Code

## Worum es geht

„FCA Bier-Roulette“: ein Glücksrad für eine Fußballrunde, die während FCA-Spielen im Stadion auslost, wer das nächste Bier holt. Wer gezogen wird, fliegt vom Rad; die letzten zwei spielen ein Elfmeterschießen, der Sieger wird Champion. Die Anforderungen mit Status stehen in `ANFORDERUNGEN.md` – dort neue Wünsche eintragen und erledigte abhaken.

## Für wen

- Auftraggeber ist Daniel. Er ist Anforderungsmanager und war technischer Projektleiter, aber kein Entwickler. Antworten auf Deutsch, in einfachen Worten, ohne Fachjargon; Ergebnis und nächsten Schritt nennen statt Technik zu erklären.
- Er diktiert oft per Sprache; Tippfehler und falsch erkannte Wörter sinngemäß lesen.
- Genutzt wird die App fast nur am Handy (iPhone und Android), im Stadion, oft mit schlechtem Netz und viel Licht.

## Feste Regeln

- **Mobile first.** Jede Änderung zuerst bei 360–430 px Breite prüfen. Bedienelemente im Daumenbereich unten, Mindestgröße 44 px.
- **Keine Emojis** in der Oberfläche. Symbole als eigenes SVG.
- **Beschriftungen bleiben:** Knopf „Saufen?“, Ergebnis „Bierholer:“, Titel „FCA Bier-Roulette Champion“.
- **Gewinnerlogik nicht anfassen**, ohne sie zu testen: angezeigt wird immer das Segment unter dem Zeiger (`js/wheel.js`, `indexAtPointer`, `targetRotation`, `segBounds`). Diese Stelle war früher fehlerhaft. Seit dem Tippspiel sind die Felder unterschiedlich groß: gezogen wird mit `weightedIndex` (Chance = Feldgröße), das Rad landet im inneren Bereich dieses Feldes. Geprüft mit 200.000 simulierten Drehungen und Zeiger-Abgleich im Browser.
- Spielerfarbe im Rad = Farbe in allen Listen und im Ergebnisfeld.
- Das FCA-Wappen (`assets/fca-logo.png`) ist eine geschützte Marke. Nur in der Radmitte verwenden, nicht als App-Symbol, und die App nie als offizielle Vereins-App ausgeben.

## Technik

- Reines HTML, CSS und JavaScript (ES-Module), **kein Build-Schritt**. Abhängigkeiten: Schriften in `vendor/fonts/` (`css/fonts.css`, seit 1.14.0; vorher Google Fonts) und das Firebase-SDK als Kopie in `vendor/firebase/` (wird nur im gemeinsamen Modus geladen). Keine fremden Server beim Start (prüft `tests/pruefung.mjs`).
- Gehostet über **GitHub Pages** aus dem Branch `main`, Wurzelverzeichnis. Ein Push auf `main` geht automatisch online (dauert 1–2 Minuten). Seit 1.14.0 laufen bei jedem Push alle Tests auf GitHub (`.github/workflows/tests.yml` → `tests/alle.py`); sobald unter Settings → Pages die Quelle „GitHub Actions“ eingestellt ist, veröffentlicht der Ablauf erst nach grünen Tests (vorher meldet er nur einen Hinweis). Notfall: Run workflow mit „ohne Tests“.
- Installierbar als App (PWA): `manifest.webmanifest`, `sw.js`.
- `sw.js` (1.13.2, Durchsicht 07.12.2026): GitHub Pages schickt `Cache-Control: max-age=600`. Deshalb lädt die Installation einer neuen Fassung mit `cache: "reload"` und die Hintergrund-Auffrischung mit `cache: "no-cache"` (`fresh`); sonst landete die alte `js/app.js` in der neuen Fassung. Seitenaufruf: Netz zuerst, aber höchstens `NAV_WAIT` = 3 s, dann die gespeicherte `index.html`; gespeichert wird nur die App-Seite selbst mit Status ok (vorher wurde dort durch ein zu spätes `clone()` praktisch nie gespeichert). Geprüft mit `tests/neue_fassung.py`.
- **Bei jeder Veröffentlichung `VERSION` in `sw.js` und `APP_VERSION` in `js/app.js` hochzählen**, sonst sehen Handys mit installierter App die alte Fassung. **Neue Dateien in `SHELL` in `sw.js` eintragen**, sonst startet die App ohne Netz nicht (beides prüft `tests/pruefung.mjs`).

### Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Grundgerüst: Spiel, Statistik, Kader, Ergebnis-Fenster |
| `css/style.css` | Gestaltung (dunkles Stadion-Thema, Farbwerte als Variablen in `:root`) |
| `js/app.js` | Ablauf und Oberfläche |
| `js/stats.js` | Auswertungen ohne Bildschirm (seit 1.14.0 aus `app.js`): `allRounds`, `infoOf`, `computeTable`, `computeSaldo`, `beerLog`, `computeTippKing`, `formerPlayer`, `guestLastSeen` … Jede Funktion bekommt die Meisterschaft als ersten Wert; `app.js` hat gleichnamige dünne Verbindungen für `state` |
| `js/util.js` | Zeit (Abend bis 6 Uhr, Saison Juli–Juni), Formate, Zufall (`pick`, `shuffle`) |
| `js/sound.js` | Ton und Vibration (`setupSound(() => root.settings)`) |
| `js/backup.js` | Datensicherung: `makeBackup`, `parseBackup`, `applyBackup`, automatische Kopie (`saveSnapshot`) |
| `css/fonts.css`, `vendor/fonts/` | Schriften Barlow, Barlow Condensed, Big Shoulders Display (woff2, latin und latin-ext, SIL OFL in `vendor/fonts/OFL.txt`) |
| `js/wheel.js` | Rad zeichnen, drehen, Zeiger-Mathematik |
| `js/shootout.js` | Regeln des Elfmeterschießens |
| `js/store.js` | Speichern auf dem Gerät (localStorage), Datenmodell, Standard-Kader |
| `js/content.js` | Sprüche, FCA-Fakten, Ergebnistexte, `FCA_QUIZ` (100 Fragen mit Quelle), `WWE_QUESTIONS` (60) |
| `js/trip.js` | Zugfahrt: Datenmodell und Regeln (Vorrat, Verspätung, Quiz-Auswertung, Mäxchen), ohne Oberfläche |
| `js/zug.js` | Zugfahrt: Reiter „Zug“ und Zug-Fenster (`createZug`), „Wer bist du?“ |
| `js/tipp.js` | Tippspiel: Fragen, Feldgrößen, Auswertung der Live-Daten (OpenLigaDB), ohne Oberfläche |
| `js/sync.js` | Gemeinsamer Stand über Firebase: Hochladen per Transaktion, Zusammenführen (`merge3`), Gruppe anlegen/beitreten |
| `vendor/firebase/` | Firebase JS SDK 13.1.0 (app, auth, firestore), unverändert bis auf die Importpfade |
| `firestore.rules` | Sicherheitsregeln (in der Konsole unter Firestore → Regeln veröffentlicht; bei Änderung dort neu einfügen) |
| `tests/` | Zwei-Handy- und Tipp-Test mit nachgebauter Firebase, Regel-Tests ohne Browser, alle auf einmal mit `python3 tests/alle.py` (`tests/README.md`) |
| `.github/workflows/tests.yml` | Automatische Tests bei jedem Push, Veröffentlichen auf main erst nach grünen Tests |

### Datenmodell (`js/store.js`)

Gespeichert wird ein Objekt `{version: 2, activeId, competitions, settings, admin}`. Ältere Stände (Fassung 1, alles direkt im Objekt) werden beim Laden zur Meisterschaft „FCA-Spieltage“. In `js/app.js` ist `root` das Gesamtobjekt und `state` die aktive Meisterschaft; alle Felder unten gehören zu einer Meisterschaft (`{id, name, createdAt, fca, …}`). `fca` = FCA-Fakten beim Drehen.

- `admin`: `{salt, hash}` der Admin-PIN (SHA-256) oder `null`. `requireAdmin(was, fn)` schützt Rückgängig, Löschen, Abbrechen, Kampflos, Zurücksetzen und Meisterschaft löschen. Geprüft wird in der App (gilt im gemeinsamen Modus für alle Handys der Gruppe); bewusst ohne Server-Prüfung, mit Daniel so abgestimmt (08.11.2026).

- `players`: `{id, name, color, active, guest, addedAt}` – Kader, max. 20 (`MAX_ROSTER`). `addedAt` nur bei Gästen (seit 1.14.0). Stammspieler: `active` = spielt mit, max. 10 (`MAX_WHEEL`). Gäste (`guest: true`) sind nie `active`; sie stehen nur im Topf, solange sie heute als anwesend markiert sind (`syncRoundMembers`). Rad max. 12 Felder (`MAX_ON_WHEEL`).
- `presence`: `{day, ids}` – wer an diesem Abend da ist. Ein Abend geht bis 6 Uhr früh (`dayStart`). Ohne Eintrag für heute fragt die App vor dem ersten Dreh nach. `presenceLog`: dasselbe für frühere Abende `{Tag: [ids]}` (seit 1.13.0, für den Bier-Saldo).
- `round`: laufende Runde – `pot` (alle Mitspieler beim Start, auch Fehlende), `picks` (`{id, at, absent, beers, debtId, by}`; `by` = wer gedreht hat, seit 1.15.0, nur wenn das Handy seinen Besitzer kennt; angezeigt nur im Verlauf der Statistik als „gedreht von …“ (1.16.0); die Zählstatistik „Am Rad“ hat Daniel am 07.12.2026 abbestellt, nicht wieder einbauen), `undos` (Zähler für bewusstes Zurücknehmen, nur wenn > 0), `final` (Elfmeterschießen mit `shots`, `winner`, `loser`, `forfeit`, `postponed`, `beers`, `debtId`).
- `pending`: Runden mit verschobenem Finale (werden über Hinweise nachgeholt).
- `rounds`: abgeschlossene Runden in Reihenfolge des Abschlusses. Champion = Sieger der zuletzt abgeschlossenen Runde.
- `debts`: Bierschulden `{id, playerId, at, roundId, reason: pick|forfeit, name, color, settledAt, beers}`.
- Biertempo: `beerLog` (alle wirklich geholten Biere mit Zeit) und `gapsOf` (Abstände am selben Abend) speisen Ticker, Ergebnis und Statistik.
- `beers` = Anzahl Anwesender (Mitspieler) im Moment des Holens (wird für den Saldo seit 1.13.0 nicht mehr verwendet).
- Bier-Saldo pro Saison (Juli–Juni, seit 1.13.1, `computeSaldo`, `recipientsMaker`): Saldo = geholt − Schnitt × Anzahl Holen + verpasst. Das Spielergebnis (wie oft jemand holen musste) wird bewusst nicht ausgeglichen. Schnitt = durchschnittliche volle Rundengröße (Anwesende plus Fehlende aus dem Topf). „Verpasst“ = an Abenden geholte Biere, an denen man als Stammspieler im Topf war, aber fehlte. Summe aller Salden = 0. Nicht „ausgegeben minus bekommen“ (so kurz in 1.13.0): Das gleicht auch das Spiel aus, dann schuldet der Champion allen Bier. Anwesende je Bier = gemerkte Anwesenheit des Abends (`presenceLog` `{Tag: [ids]}`, geteilt, gepflegt von `logPresence` in `renderGame` und beim Eintragen; der letzte Stand des Abends gilt). Ohne Eintrag (Abende vor 1.13.0): Stammspieler im Topf der Runde außer den an dem Abend als fehlend Gezogenen, plus an dem Abend gezogene Gäste. Wer holt, zählt immer als Empfänger.
- `lastDone`: zuletzt entschiedenes Finale (damit andere Handys den letzten Schuss und den Champion sehen, auch bei nachgeholten Finals).
- `trip`: Zugfahrt (seit 1.14.0, siehe unten) oder `null`.
- `log` (seit 1.16.0): Protokoll bewusster Rücknahmen `{id, at, kind, ids, by}` mit `kind` = `undo|rollback|joker|cancel|abort|reset` (`LOG_KINDS`, `normLogEntry` in `js/store.js`), höchstens `LOG_MAX` = 60, geteilt (BYID). Geschrieben von `logEvent` in `dropPick`, `undoLast`, `useJoker`, `abortRound`, `resetStats`, `rollbackTo`.
- `tipp`: Tippspiel des Abends `{day, match, tips, results, liveSays, locked, patron, seen}`, `tippArchive`: frühere mit Tipps (max. 60). Regeln und Prüfung in `js/tipp.js` (`normGame`, `weightOf`, `evaluate`, `applyLive`). Feldgröße pro Spieler: 1 ± 0,2 je Frage (`STEP`, bis 1.6.0 0,25), mindestens 0,2 (`MIN_W`); Paten-Hilfe zieht zusätzlich 0,2 je richtiger Antwort des Patenkinds ab (`helpOf`). `patron`: Ausgeschiedener → Pate. Ergebnisse haben `src: live|manual`; Live-Daten überschreiben nie von Hand Eingetragenes.
- Kader-Änderungen wirken sofort: neue Stammspieler kommen in den `pot` der laufenden Runde (`joinRound`), ausgeschaltete oder gelöschte verlassen ihn ohne Schuld (`leaveRound`, gesperrt für Finalisten und die letzten zwei: `leaveBlocker`). Im Finale gelten Neue erst ab der nächsten Runde.

### Spielregeln bei Fehlenden und Gästen

- Wer fehlt, bleibt im Topf (Rad ausgegraut). Gezogen → raus, Bierschuld, sofort nachdrehen.
- Finale mit Fehlendem: Auswahl „Nächstes Mal nachholen“ (→ `pending`, neue Runde startet) oder „kampflos“ (Fehlender verliert, Schuld).
- Gäste spielen kein Finale: Sind nur noch zwei Stammspieler übrig und noch Gäste im Topf, ist „Gastrunde“ (nur Gäste auf dem Rad, `isGuestRound`, Satz darüber `#stageNote`). Das Finale startet erst, wenn `finalDue` gilt.
- Letzter Gast (seit 1.13.0, entschieden 05.12.2026): Ist nur noch ein Gast übrig (`soloGuest`), steht statt des Rads `#stageGuest` mit Text, Knopf „Weiter zum Finale“ → `guestThrough` trägt eine Ziehung mit `free: true` ein (kein Bier, keine Schuld, kein Ergebnisfenster, „Gastsieg“). `free`-Ziehungen zählen nirgends als Bier (`beerLog`, `duties`, `fetchRecords`, „Bier Nr.“), in der Statistik als Titel des Gasts, im Kader als „Gastsieg“. Andere Handys spielen sie nicht als Dreh vor (`applyRemote`, Meldung). Seit 1.13.2 sperrt `ui.guestBusy` den Knopf, bis der Server antwortet: Ein Doppeltipp drehte sonst das Rad mit den beiden Finalisten, danach warf `startFinal` bei jedem Zeichnen einen Fehler und das Spiel hing auf allen Handys. Absicherung: `startFinal` liefert `false` ohne zwei Stammspieler, `spin()` dreht nicht, wenn das Finale ansteht (Hinweis auf Rückgängig).
- Gäste aufräumen (1.14.0, Daniel, 07.12.2026): `pruneGuests` (einmal pro Tag und Meisterschaft, in der Gruppe erst nach `ready`) nimmt Gäste aus dem Kader, die `GUEST_IDLE` = 365 Tage nicht da waren (`guestLastSeen`: `addedAt`, Anwesenheit, Topf, Ziehungen, Tipps; nicht wer heute da ist oder im Topf der laufenden Runde steht). Ältere Gäste ohne `addedAt` bekommen beim ersten Mal das heutige Datum. `addPlayer` gibt einem Namen, der früher schon dabei war, die alte Kennung und Farbe zurück (`formerPlayer`), so läuft die Statistik weiter (gilt auch für Stammspieler).
- Diese Regeln sind mit Daniel abgestimmt (07.11.2026); Änderungen nur nach Rücksprache.

### Tippspiel und Live-Daten

- Quelle: OpenLigaDB, `https://api.openligadb.de/getmatchdata/bl1` (aktueller Spieltag, danach `bl2`), dann `getmatchdata/{matchID}` einmal pro Minute ab Anpfiff bis 150 Minuten danach. Kein Schlüssel nötig, aus dem Browser erlaubt. FC Augsburg hat dort `teamId` 95. Halbzeitstand: `matchResults` mit `resultTypeID` 1.
- Keine Kartendaten. Deshalb ist die Frage „Gelbe Karte“ durch „Führt der FCA zur Halbzeit?“ ersetzt (mit Daniel abgestimmt, 08.11.2026).
- Aus der Claude-Umgebung ist OpenLigaDB gesperrt. Getestet wird mit nachgestellten Antworten (Playwright `route`). Echte Daten zeigen sich erst am Spieltag.
- Auflösungen erscheinen als eigenes Fenster (`revealSheet`); das Rad wächst/schrumpft erst nach dem Schließen (`ui.revealing` hält `syncWheel` an).
- Von Hand eintragen nur ohne Live-Daten (`manualAllowed`, 1.11.0, Wunsch 02.12.2026): Spiel nicht in den Live-Daten, oder Abfragezeit vorbei (Anpfiff + 150 min), oder `LIVE.failed` seit 5 min ohne Live-Antwort und kein Live-Ergebnis/`liveSays` von einem anderen Handy. Sonst statt Knöpfen „Kommt automatisch vom Live-Ticker“. „Ändern“ (Admin-PIN) bleibt.
- Nachträglich auswerten (`catchUp`, 1.12.0): Spiele mit `match.id`, Tipps und offenen Fragen, Anpfiff vor mehr als 150 min und höchstens 5 Tage her (heutiges und Archiv). Beim Start, beim Zurückkehren und alle 20 s, je Tag höchstens alle 10 min. Geänderte Archiv-Tage meldet `SYNC.archiveChanged` (eigene Liste `dirty`, weil der Server-Listener `days` überschreibt); hochgeladen wird mit `unionGame`.
- Manuell erst nach 5 min durchgehendem Ausfall (`LIVE.failSince`, 1.12.0).
- Gäste bei „Nur tippen“ (1.12.0): `tipPeople` = Stammspieler + anwesende Gäste + wer getippt hat; weitere über `guestPicker` („+ Gast tippt mit“, `ui.guestPick`).
- WhatsApp (`tipShareText`, `shareText`, 1.12.0): `navigator.share`, sonst `wa.me`, sonst Zwischenablage. Ohne Emojis, Fettschrift mit `*…*`.
- Pokal (1.12.0, `readMatch`): Tore mit Minute > 120 oder Elfmeter ab der 120. gelten als Elfmeterschießen und zählen nicht; dann wird `cur` aus den echten Toren genommen.
- Joker-Gleichstand (1.12.0, `jokerAwards`): bei gleich vielen Richtigen die bessere Quote, erst bei gleicher Quote alle. Tippkönig-Tabelle zählt nur ausgewertete Spiele (`TP.isScored`).
- Rad (1.11.0): `.wheel-box` = `min(88cqw, 88cqh, 400px)`, auf Wunsch etwas kleiner als in 1.10.1.
- Aufgeräumt (1.10.1, Wunsch 02.12.2026): kein Statistik-Kasten mehr unter dem Rad (`#ticker` bleibt versteckt), Tippspiel-Leiste einzeilig, Namensleiste kompakt (Schuld als rote Schrift statt Zusatz), dadurch größeres Rad.
- „Kein Tor bis zur 30.“ frühestens `EARLY_AFTER` = 35 Minuten nach Anpfiff (bis 1.12 42). Halbzeit-Frage frühestens `HALF_AFTER` = 55 Minuten nach Anpfiff (bis 1.12 60; beides auf Wunsch 05.12.2026) und nur, wenn der Halbzeitstand zu den Toren bis zur 45. passt. Grund: Am 22.11.2026 stand bei OpenLigaDB bis zum Pausenpfiff ein Platzhalter (0:0 statt 2:0), die App zeigte kurz das Gegenteil.
- Tippen dürfen alle eingeschalteten Stammspieler, auch wer fehlt (`tipPeople`), dazu anwesende Gäste.
- Paten (`patronsFor` in `js/tipp.js`, aufgerufen über `ensurePatrons` in `renderGame`): ab Sperrzeit (`lockTime`) für jeden Tipper, der in der laufenden Runde vor der Sperrzeit gezogen wurde. Kandidaten = Topf ohne die vor der Sperrzeit Gezogenen; kein Pate, wenn nur noch das Finale offen ist oder die Runde nach der Sperrzeit begann. Feste Auslosung aus Tag + Runde (Hash), gleichmäßig verteilt; bestehende Paten bleiben, Nachzügler werden ergänzt. Fenster einmal pro Handy (`seen.patron`).
- Tippkönig (`computeTippKing`): `tippArchive` + heutiges Spiel, Zeitraum wie die Statistik oben. Archiv kommt vom Server (`ensureTipps` in `js/sync.js` → `hookTipps`), beim Hochladen wird mit dem Server-Stand vereint (`unionGame`). Kommt von einem anderen Handy ein neuerer Abend, wird das alte Spiel vorher archiviert (`assignShared`).
- Joker (`jokerAwards` in `js/tipp.js`, `ensureJokers`/`useJoker` in `js/app.js`): `jokers` = `[{id, playerId, name, color, season, block, right, wonAt, usedAt, roundId}]`, geteilt (BYID). Feste Kennung `j{Saison}-{Block}-{Spieler}`, jedes Handy vergibt dieselben. Einsetzen = letzte Ziehung zurück (wie Rückgängig, ohne PIN), `usedAt` setzen, nach 1,3 s neu drehen. Andere Handys: `applyRemote` erkennt verbrauchte Joker (Fenster zu, Meldung); `remoteEvents` wertet „gleiche Anzahl Ziehungen, letzte anders“ als neuen Dreh. Fenster „Joker für …“ einmal pro Handy (`fca-bier-roulette:jokers-seen`). Ältere App-Fassungen kennen `jokers` nicht und würden die Liste beim Hochladen leeren; Vergaben stellt `ensureJokers` wieder her, ein Verbrauch könnte verloren gehen. Deshalb lädt die App bei einer neuen Fassung einmal neu (`controllerchange`).
- **Saufen / Nur tippen** (seit 1.10.0, Wunsch 02.12.2026): `evening` = `{day, mode: spin|tipp}` geteilt, gilt für den Abend. Ohne Eintrag: Heimspiel (`match.fcaFirst`) = Saufen, Auswärtsspiel = Nur tippen (`eveningMode`). Schalter `#modeSeg` („Mit Saufen / Nur tippen“, bis 1.10.1 „Mit Rad“) steckt seit 1.10.1 im Fenster „Wer ist da?“; bei „Nur tippen“ oben rechts nur ein kleiner Knopf „Mit Saufen“ (`#wheelOnBtn`). Bei „Nur tippen“ (`tippOnly`, nie mitten in Dreh/Schuss/Ergebnis): Karte `#stageTipp` (`renderTippOnly`) statt Rad, Namensleiste, Hinweise, Ticker und Anwesenheit; seit 1.11.0 ohne großen Knopf unten (`#ctaZone` versteckt): vor der Sperre Namensliste in `#stTable` (Antippen → `tipFor` öffnet das Formular), danach die Tabelle (`tipTable`, dieselbe wie im Tippspiel-Fenster) und „Tippstand öffnen“. Keine Paten (`ensurePatrons` und Paten-Fenster aus), Auflösung nur „Richtig/Daneben“ ohne Prozente, Tipp-Tabelle mit „Richtig“ statt „Feld“. Tippen dürfen alle Stammspieler; Gäste nur, wenn heute da oder über „+ Gast tippt mit“ (seit 1.12.0, vorher alle Gäste aus dem Kader). `renderChrome`, `renderTipBar`, `renderNotices` geben in diesem Modus an `renderTippOnly` ab.
- „Du“ im Tippspiel (1.15.0): `meFirst` stellt den eigenen Namen in beiden Listen nach oben (Markierung `is-me`, „Du“), `renderTipBar` zeigt „Dein Tipp fehlt noch“ (`is-due`), `openReveal` „Du lagst richtig/daneben“ (`.rv-me`, zusätzlich oben; die Gruppen Richtig/Daneben mit allen Tippern bleiben wie bisher). Einladen-Knopf `#tippInvite` neben der Leiste in `#tippRow` (`inviteDue`: Gruppe, nicht gesperrt, ab `INVITE_BEFORE` = 120 min vor Anpfiff, Stammspieler ohne Tipp); auf schmalen Handys blendet `.has-invite` das Wort „Tippspiel“ aus.
- Spiel-Suche: `LEAGUES` = 1. Liga, 2. Liga, DFB-Pokal (`dfb`; von Daniel am 02.12.2026 bestätigt: Pokalspiel wurde erkannt; Fehler dort werden ignoriert). Heim/Auswärts egal (`fcaFirst`).

### Zugfahrt (seit 1.14.0, Wunsch 07.12.2026)

- Eigener Reiter „Zug“ (`#view-trip`, zweiter Reiter) und Fenster `#zugSheet`. Oberfläche in `js/zug.js` (`createZug(ctx)`, eingebunden in `js/app.js`: `zug.render`, `zug.afterRemote(oldTrip)` am Ende von `applyRemote`, `zug.closeTop`, `zug.busy`). Regeln in `js/trip.js`.
- `trip` = `{id, name, startedAt, endedAt, members:{pid:at}, supply:{id:{id,n,at}}, beers:{id:{id,pid,at}}, stops:{id:{id,name,plan,at,tips:{pid:{m,at}},real:{m,at}|null}}, qs:{id:{id,kind:quiz|wwe,q,a,at,end,ans:{pid:{v,at}}}}, cur:{quiz,wwe}, maex:{id:{id,pid,at,n}}, out:{quiz:{pid:at},wwe:{pid:at}}}`. Alles, was mehrere Handys gleichzeitig ändern, sind Objekte mit Kennung als Schlüssel; `merge3` führt sie eintragsweise zusammen (`mergeTrip` in `js/sync.js`), so geht kein Bier, Tipp oder keine Antwort verloren. Zwei verschiedene Fahrten: die später gestartete gilt. `normTrip` prüft und begrenzt (u. a. 1500 Biere, 40 Stationen, 400 Fragen).
- „Wer bist du?“ ohne Konto: `localStorage` `fca-bier-roulette:me:{Gruppe|local}` = Spieler-Kennung. Gefragt wird nach dem Start und beim ersten Öffnen des Reiters, solange eine Fahrt läuft (nur in der Gruppe). Seit 1.15.0 auch einmal pro Handy und Gruppe beim ersten Tippspiel (`openTipp`, nicht beim Drehen): `zug.askWho(label, onDone)`, Merker `fca-bier-roulette:me-asked:{Gruppe}`, danach geht es mit `onDone` weiter (nicht nach „Abbrechen“). `app.js` liest die Angabe mit `meId()` (`zug.meId`). Tests, die das nicht prüfen, binden `SKIP_WHO` aus `tests/fakefb/fakeserver.py` ein. Ändern im Reiter oder Kader → Einstellungen „Das bin ich“ (`#meBtn`). „Für andere“: Name antippen (`Z.as`), danach geht das Fenster zurück auf „ich“ (Handy wird herumgereicht). Punkt am Reiter (`#tripDot`, `todo`): offene Frage oder Station, bei der ich noch fehle.
- Vorrat: `beerRate` = Biere der letzten 90 Minuten (oder seit Start), erst ab 15 Minuten; Ankunft = letzte offene Station in der Zukunft (`stockForecast`).
- Verspätung: Tipps bis `LOCK_BEFORE` = 10 Minuten vor Plan, verdeckt (nur der eigene ist sichtbar). Auflösen nur von Hand: „Angekommen“ = Minuten seit Plan (`delayNow`, früher = 0), „Von Hand“, „Ergebnis ändern“ mit Rückfrage. Keine Live-Daten der Bahn.
- Quiz und Wer würde eher: Frage samt Antworten wird in der Fahrt gespeichert (`newQuestion`), `a[0]` ist richtig, angezeigt in fester Mischung je Frage (`optOrder`). Ende von selbst, sobald alle Mitfahrer geantwortet haben (`allAnswered`), sonst „Auflösen“ mit Rückfrage.
- Aussetzen (`out`, Wunsch 07.12.2026): „Ich setze aus“ bzw. „Name setzt aus“ je Spiel (Quiz, Wer würde eher), „Wieder mitspielen“ hebt es auf. Aussetzer werden nicht abgewartet (`allAnswered` zählt nur `playerIds`), stehen bei Wer würde eher nicht zur Wahl, bekommen keinen Punkt am Reiter und keine Meldung. Setzt jemand aus und haben alle anderen schon geantwortet, wird sofort aufgelöst (`setOut`). Mäxchen: Mitspieler beim Start antippen; Verspätung: wer nicht tippt, wird nicht gewertet.
- Mäxchen: nur auf dem Gerät (`fca-bier-roulette:maex`, Phasen setup → turn → rolled → pass → reveal), geteilt wird nur die Niederlage (`trip.maex`, n = 2 bei echtem Mäxchen).
- Trinkregeln (`RULES` in `js/zug.js`) sind Vorschläge, noch nicht mit Daniel abgestimmt.
- Meldungen anderer Handys (`afterRemote`): neue Fahrt, neue Frage, Auflösung, Station aufgelöst, Fahrt beendet.

## Datensicherung (seit 1.14.0)

- `js/backup.js`, Knöpfe in Kader → Einstellungen (`renderBackup`, `downloadBackup`, `pickRestoreFile`, `offerSnapshot`, `doRestore`). Datei = `{typ: "fca-bier-roulette-sicherung", fassung, app, at, activeId, competitions}` ohne Admin-PIN und Einstellungen; geprüft mit `normComp`.
- Einspielen (`applyBackup`): Meisterschaften mit gleicher Kennung ersetzen, andere dazu, der Rest bleibt; immer mit `requireAdmin` und Rückfrage (`openConfirm`, nutzt `#groupSheet`). Läuft dieselbe Runde, wird `round.undos` erhöht, sonst hielte `freshen` den Stand für veraltet. In der Gruppe meldet `SYNC.changed` jede geänderte Meisterschaft; Runden auf dem Server, die in der Datei fehlen, kommen über den Listener zurück (Einspielen ergänzt, löscht auf dem Server nichts).
- Automatische Kopie (`snapshot` → `BK.saveSnapshot`, Schlüssel `fca-bier-roulette:snapshot[:CODE]`, nur auf dem Gerät): vor Zurücksetzen, Meisterschaft löschen und Einspielen, und wenn `hookRounds`/`hookRemoved`/`hookTipps` merken, dass ein anderes Handy etwas gelöscht hat. Eine Kopie unter 10 Minuten wird nicht überschrieben (es zählt der Stand vor der ersten Löschung), außer vor dem Einspielen.

## Verlauf und Zurücknehmen (1.16.0, Wunsch 08.12.2026)

- Statistik → „Verlauf“ (`#historyFold`, `renderHistory`): zugeklappt „Zuletzt: Name, Datum, Uhrzeit“ (`#historyMeta`), aufgeklappt die letzten `HISTORY_N` = 10 Ereignisse aus `historyEvents` (Ziehungen aller Runden mit `by`, entschiedene Finals, eingelöste Schulden, `log`). Anlass: Flo wurde am 07.12.2026 um 22:09 gezogen und keiner wusste warum (normaler Tipp auf „Saufen?“ mit verschobenem Finale → neue Runde).
- „Ab hier zurück“ (`rollbackTo(roundId, pick)`, die Ziehung wird über Spieler und Zeit gesucht, weil während der PIN-Abfrage weitergedreht worden sein kann): nur Ziehungen der laufenden Runde, nicht nach dem ersten Elfmeter (`canRollback`), zweimal tippen (`arm`), `requireAdmin`. Nimmt Ziehung `i` und alle späteren zurück, samt ihren Schulden, hebt ein noch nicht begonnenes Finale auf, `round.undos` +1 (sonst hielte `freshen` es für einen alten Stand). Eine einzelne zählt im Protokoll als `undo`.
- Auf- und zuklappen: Statistik-Abschnitte sind `<details class="fold" data-fold="…">`, `setupFold` merkt den Zustand pro Handy unter `fca-bier-roulette:fold` (`FOLD_KEY`). Anfangs zu: Verlauf und der Ausgleich beim Saldo (`fold-sub`, `data-fold="ausgleich"`).

## Gestaltung

- `--chalk-3` (graue Schrift) seit 1.14.0 0,6 statt 0,42 (Kontrast etwa 6,5:1), `--chalk-2` 0,8. Lange Werte in den Statistik-Kacheln (`.kpi strong.is-long`) verkleinert `fitKpis` bis sie passen (1.16.0). Knöpfe mindestens 44 px; die kleinen oben (`.champ-pill`, `.pill-btn`, `.round-icon`) behalten ihre Größe und bekommen per `::after` eine unsichtbare größere Tippfläche.

## Lokal testen

```
python3 -m http.server 8080
```
Dann `http://localhost:8080` öffnen und in den Entwicklertools die Handy-Ansicht wählen.

## Gemeinsamer Stand (Firebase, seit 1.5.0)

- Projekt `bier-roulette` (Daniels Google-Konto), Spark-Tarif, Firestore Standardversion in `europe-west3`, Anmeldung „Anonym“ aktiv, Web-App „Bier-Roulette Web“. Zugangsdaten stehen in `js/sync.js` (nicht geheim; geschützt wird über `firestore.rules`).
- Lokal oder gemeinsam: Ohne Gruppe läuft alles wie vorher nur auf dem Handy (`fca-bier-roulette:v1`). Mit Gruppe (`?g=CODE` im Link oder gespeichert unter `fca-bier-roulette:group`) liegt ein Zwischenstand unter `fca-bier-roulette:g:CODE`, Abgleich-Daten unter `fca-bier-roulette:sync:CODE`. Ohne Zwischenstand zeigt die App „Lade den gemeinsamen Stand“ (`root._placeholder`) und lädt nichts hoch.
- Datenbank: `groups/{code}` (admin), `groups/{code}/comps/{id}` (`rev`, `app` = neueste App-Fassung, `s` = geteilter Teil der Meisterschaft als JSON), `…/rounds/{id}` (fertige Runden, nur hinzufügen), `…/tipps/{tag}` (Tipp-Archiv).
- Geteilt wird `SYNC.SHARED` (Kader, laufende Runde, offene Finals, Schulden, Anwesenheit, Tippspiel, `lastDone`, Zugfahrt `trip`, Verlauf `log`). Nur auf dem Gerät: aktive Meisterschaft, Ton/Vibration, gesehene Tipp-Auflösungen (`tipp.seen`), „Wer bist du?“, ein laufendes Mäxchen und welche Statistik-Abschnitte aufgeklappt sind.
- `persist(quiet)` speichert lokal und meldet die Änderung an `SYNC.changed`. Automatische Änderungen (Gäste in den Topf, Finale starten, Tippspiel anlegen, Live-Daten) mit `quiet = true`: werden sie verworfen, gibt es keine Meldung.
- Drehen und Schießen: Ergebnis erst festlegen und mit `SYNC.commitNow` hochladen, dann animieren. „conflict“ = ein anderes Handy war schneller → Meldung, dessen Stand wird nachgespielt. „offline“ = hier weiterspielen, später nachtragen.
- Zusammenführen (`merge3` in `js/sync.js`): Felder einzeln, Listen mit `id` (Kader, Schulden, Topf) eintragsweise. Gleichzeitige Änderungen an `round.picks`, `round.final`, `pending`, `lastDone` oder Runde beendet vs. weitergedreht = Konflikt (fremder Stand gilt).
- Tippspiel (`mergeTipp`): verschiedene Abende → der neuere gilt; gleicher Abend → Tipps je Spieler (späterer gewinnt ganz), Ergebnisse je Frage (von Hand vor Live). Bei Konflikt rettet `keepTips` die eigenen Tipps in den fremden Stand und lädt sie nach.
- Veralteter eigener Stand (`freshen` in `js/sync.js`, seit 1.9.0): Fehlen lokal Ziehungen oder Schüsse, die im Ausgangsstand schon waren, und hat sich `round.undos` nicht erhöht, ist das kein Rückgängig, sondern ein alter Stand → der Ausgangsstand gilt. Bewusstes Zurücknehmen (Rückgängig, Joker, Abbrechen) zählt `round.undos` hoch. Gilt auch, wenn der Server unverändert ist (Hochladen prüft dann trotzdem). Anlass: 02.12.2026 hat ein Handy mit altem Stand Schaufis Ziehung vom 22.11. gelöscht.
- Gespeichert wird nur ein Ausgangsstand, der zum gespeicherten App-Stand passt (`okRev`/`okBase`, `settle`). Wird die App mitten im Nachdrehen geschlossen, wird nach dem Neustart sauber zusammengeführt statt Fremdes zu überschreiben.
- Übergabe an die App mit Nummer (`deliver` → `info.seq`). Bis die App den Stand übernommen hat (`SYNC.applied`, nach einer laufenden Animation), lädt das Handy nichts hoch (`"wait"`, ohne Zeitlimit); sonst überschrieb der alte Stand im Speicher fremde Änderungen (so konnte ein Tipp verloren gehen, der während eines Drehs ankam).
- Nachsenden ohne Netz: nach 3 s, dann doppelt so lange bis 20 s; sofort bei `online`, `visibilitychange`, `pageshow`, `focus`. `SYNC.tipSent(cid, pid)` sagt, ob ein Tipp schon im bestätigten Stand steht (Anzeige „nicht gesendet“).
- In der Gruppe steht `?g=CODE` immer in der Adresse (`history.replaceState`), das Manifest hat kein `start_url` mehr (nur `id`). So nimmt „Zum Home-Bildschirm“ die Runde mit. Start als Home-Bildschirm-App ohne Gruppe und ohne eigene Daten → Fenster „Mit eurer Runde verbinden“ (`openConnect`, einmal, Merker `fca-bier-roulette:connect-asked`).
- Vorgespielt werden nur frische fremde Drehs (`PICK_FRESH` = 3 Minuten). Eine nachgetragene alte Ziehung wird still übernommen, sonst hält sie jemand für einen Fehldreh und nimmt sie zurück (so am 02.12.2026 passiert).
- Abbrechen beim Drehen (`cancelSpin`, `CANCEL_MS` = 2,2 s ab Tippen): Rad hält an (`wheel.stop()`, `spinTo` liefert -1), Ziehung wird mit `dropPick` entfernt (`undos` +1, ohne PIN). Danach ist der Knopf weg, damit niemand neu würfeln kann, wenn er sieht, wo das Rad hält. Andere Handys schließen ein offenes Ergebnisfenster, wenn die Ziehung verschwindet.
- Fremde Änderungen: `hookRemote` → Warteschlange (`ui.remoteQ`, nie während einer Animation) → `applyRemote` erkennt neuen Dreh/Schuss/Champion (`remoteEvents`) und spielt ihn nach (`remoteSpin` mit `ui.hidePick`, `remoteShot`).
- Schutz vor alten Fassungen (1.12.0): Jedes Hochladen schreibt `app` (App-Fassung) ins Meisterschafts-Dokument. Sieht ein Handy dort eine neuere Fassung (`seeVer`, `newerVer`), lädt es nichts mehr hoch (`doFlush` → `"outdated"`), `status().outdated` zeigt `#updateBar` („Neu laden“ → `reloadApp`), Drehen gesperrt. Firestore-Regeln erlauben das Feld schon (geprüft werden nur `s` und `rev`). Ältere Fassungen (bis 1.11) kennen das nicht und löschen das Feld beim Schreiben; die nächste neue Fassung setzt es wieder.
- „Mit Saufen“ (`#wheelOnBtn`) braucht seit 1.12.0 zweimal Tippen (`arm("wheelOn")`).
- Admin-PIN liegt in `groups/{code}.admin` und gilt für alle Handys der Gruppe. Prüfung nur in der App (Schutz vor Versehen, nicht vor Technikern).
- iPhone: Die App auf dem Home-Bildschirm hat einen eigenen Speicher. Wer sie dort ohne Gruppe öffnet, wird nach dem Link gefragt (sonst Kader → Gemeinsam spielen).
- Testen: `tests/verlauf.py`, `tests/zwei_handys.py`, `tests/tipps.py`, `tests/paten.py`, `tests/joker.py`, `tests/veraltet.py`, `tests/nurtippen.py`, `tests/nachtrag.py`, `tests/gastrunde.py`, `tests/saldo.py` und `tests/zug.py` mit nachgebauter Firebase, `tests/neue_fassung.py` für den Offline-Teil (eigener Server, Port 8092), `tests/gaeste.py`, `tests/sicherung.py`, `tests/wer.py`, Regeln ohne Browser auch `node tests/statistik.mjs`, `node tests/zug.mjs` und `node tests/pruefung.mjs`; alles zusammen mit `python3 tests/alle.py`, Regeln ohne Browser mit `node tests/tippspiel.mjs`, `node tests/abgleich.mjs`, `node tests/rad.mjs`. Die echte Datenbank ist aus der Claude-Umgebung nicht erreichbar; ein Kurztest gegen Firebase geht über Daniels Chrome auf der GitHub-Pages-Seite. Warten in Playwright-Tests immer mit `page.wait_for_timeout`, nicht `time.sleep` (sonst antwortet die Test-Datenbank nicht). Wird ein Fehlender gezogen, dreht die App von selbst nach: Tests müssen dieses zweite Ergebnis abwarten (`settle` in `tests/tipps.py` und `tests/veraltet.py`, seit 07.12.2026), sonst scheitern sie zufällig.
