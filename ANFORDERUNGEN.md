# Anforderungen – FCA Bier-Roulette

Stand: 07.12.2026 · Auftraggeber: Daniel · Einsatz: im Stadion während FCA-Spielen, am Handy

Legende: `[x]` umgesetzt · `[ ]` offen

## A – Spielprinzip

- [x] **A1 K.-o.-Modus:** Das Rad dreht, wer getroffen wird, ist „Bierholer“ und fliegt vom Rad.
- [x] **A2 Finale:** Sind nur noch 2 übrig, folgt ein anderer Modus: Elfmeterschießen (je 5 Schüsse, danach Sudden Death; der Schütze tippt die Ecke, der Torwart springt zufällig).
- [x] **A3 Champion:** Der Sieger des Finales holt als Einziger kein Bier und wird „FCA Bier-Roulette Champion“. Der Titel bleibt sichtbar, bis es einen neuen Champion gibt.
- [x] **A4 Neue Runde:** Danach startet eine neue Runde mit allen Anwesenden.
- [x] **A5 Rückgängig:** Die letzte Ziehung lässt sich zurücknehmen (Fehltipp).
- [x] **A6 Mitspieler:** Im Kader pro Stammspieler ein Schalter „spielt mit“; bis zu 10 Stammspieler, Rad mit bis zu 12 Feldern (inkl. Gäste), Kader bis 20.
- [x] **A7 Faire Auslosung:** Ohne Tippspiel hat jeder im Topf die gleiche Chance, mit Tippspiel entspricht die Chance der Feldgröße (F3). Angezeigt wird immer das Segment unter dem Zeiger.

### Runden über mehrere Spieltage (beauftragt 07.11.2026)

- [x] **A8 Anwesenheit pro Abend:** Vor dem ersten Dreh eines Abends fragt die App „Wer ist heute da?“. Änderbar jederzeit über „Anwesenheit“, auch mitten in der Runde. Ein Abend geht bis 6 Uhr früh.
- [x] **A9 Mitlosen mit Bierschuld:** Wer fehlt, bleibt ausgegraut im Topf. Wird er gezogen, fliegt er raus und schuldet eine Runde; fürs aktuelle Bier wird sofort nachgedreht. Offene Schulden erscheinen beim nächsten Treffen als Hinweis und werden mit „Eingelöst“ abgehakt.
- [x] **A10 Finale, wenn einer fehlt:** Wahl im Moment: „Nächstes Mal nachholen“ (Finale wird geparkt, für den Abend startet eine neue Runde) oder „verliert kampflos“ (Fehlender schuldet das letzte Bier, der andere wird Champion). Fehlen beide, wird nachgeholt.
- [x] **A11 Offene Finals nachholen:** Geparkte Finals erscheinen als Hinweis; sind beide da, „Jetzt spielen“. Fehlt wieder einer, kann man dort kampflos werten.

### Gäste und flexibler Kader (beauftragt 07.11.2026)

- [x] **A12 Gäste:** Gäste stehen im Kader und kommen nur an Abenden aufs Rad, an denen sie in der Anwesenheit eingeschaltet sind (neue Gäste direkt dort eintragen). Wird ein Gast gezogen, holt er wie alle anderen. Fehlende Gäste sammeln keine Bierschulden. Gäste stehen in Statistik und Bier-Saldo.
- [x] **A13 Gastrunde:** Ein Finale spielen nur Stammspieler. Sind nur noch zwei Stammspieler übrig, kommen zuerst die Gäste aufs Rad; danach folgt das Finale. Seit 1.13.0 (entschieden 05.12.2026): Über dem Rad steht ein Satz, wer das Finale spielt. Ist nur noch ein Gast übrig, steht statt des Rads ein Text: Er ist durch, holt kein Bier und bekommt einen „Gastsieg“ (im Kader und in der Statistik als Titel bei Gästen). Knopf „Weiter zum Finale“. Anlass: Am 05.12. stand nur Düdo auf dem Rad, das wirkte wie ein Fehler, und Bier holen ohne zu verlieren ist unfair.
- [x] **A14 Kader jederzeit ändern:** Neue Stammspieler kommen sofort in die laufende Runde. Wer ausgeschaltet oder gelöscht wird, verlässt sie ohne Bierschuld (nicht möglich für Finalisten oder die letzten zwei). Gäste lassen sich mit „Aufnehmen“ zum Stammspieler machen.
- [x] **A18 Gäste aufräumen** (1.14.0, Daniel, 07.12.2026): Wer als Gast eine Saison lang (365 Tage) nicht da war, verschwindet von selbst aus dem Kader. Die Statistik bleibt. Wird er wieder eingetragen, bekommt er seine alte Statistik und Farbe zurück. Von Hand löschen geht weiterhin jederzeit. Anlass: Gäste sammelten sich im Kader, bei 20 Personen ging kein neuer Gast mehr, ab der 17. wiederholten sich Farben.

### Admin und Meisterschaften (beauftragt 08.11.2026)

- [x] **A15 Admin-PIN:** Optional festlegbar (Kader → Einstellungen). Dann nur mit PIN: Rückgängig, Spieler/Gäste löschen, Runde abbrechen, kampflos werten, Statistik zurücksetzen, Meisterschaft löschen. Nach der Eingabe eine Minute frei. Drehen und Schießen bleiben für alle offen. Ohne Gruppe gilt die PIN nur auf dem Gerät, im gemeinsamen Modus für alle Handys der Gruppe (D8).
- [x] **A16 Rückgängig ins Finale:** Hat das Elfmeterschießen noch nicht begonnen, nimmt Rückgängig die letzte Ziehung zurück und das Finale verschwindet wieder.
- [x] **A17 Meisterschaften:** Mehrere getrennte Wettbewerbe (z. B. „FCA-Spieltage“, „Vatertagstour“), umschaltbar über den Namen oben links. Jede hat eigenen Kader, Runden, Champion, Statistik und Bierschulden. Beim Anlegen „Kader übernehmen“ und „FCA-Spieltag“ (FCA-Fakten) wählbar. Umbenennen und Löschen möglich, höchstens 10.

## B – Inhalte

- [x] **B1 Während das Rad dreht:** FCA-Fakten (45 geprüfte, mit Quelle in `js/content.js`) oder Sprüche einblenden.
- [x] **B2 Ergebnis:** „Bierholer: Name“, dazu „zum X. Mal“ plus passende Statistik oder Spruch.
- [x] **B3 Standard-Kader:** Betzmeister, Cousin, Demharter M., Emilio, Schaufi, Schubi.
- [x] **B4 FCA-Wappen** in der Mitte des Rads.
- [x] **B5 Takt beim Drehen:** Zu Beginn jedes Drehs „Takt · 23 Min“ mit Spruch je nach Tempo (Anstich, Turbo unter 10 Min, zügig, normal, gemütlich, Durststrecke über 60 Min), danach FCA-Fakt oder Spruch. Im Ergebnis „23 Min nach dem letzten Bier“, bei neuem Tages- oder Saisonrekord ein eigener Satz.

## C – Design

- [x] **C1 Mobile first:** Für das Handy optimiert, Bedienung mit dem Daumen; Desktop nachrangig.
- [x] **C2 Stylisch, keine Emojis.**
- [x] **C3 Spielerfarben:** Farbe im Rad = Farbe in allen Listen; Ergebnisfeld in der Farbe des Bierholers.
- [x] **C4 Beschriftung:** Knopf „Saufen?“, Ergebnis „Bierholer:“.
- [x] **C5 Stadion-Optik:** Rasen, Flutlicht, Vereinsfarben.
- [x] **C6 Saison-Auswahl im Bier-Saldo:** schlanke Umschalter wie bei Heute/Saison/Gesamt; bei nur einer Saison steht nur „Saison 2026/27“ da (vorher graues Auswahlfeld, das bei einer Saison scheinbar nichts tat).
- [x] **C7 Lesbar in der Sonne, Knöpfe groß genug** (1.14.0, Durchsicht 07.12.2026): Die grauen Texte (Hinweise, Tabellenköpfe, Untertitel) sind heller, Kontrast etwa 6,5:1 statt 3,7:1. Alle Knöpfe reagieren auf mindestens 44 × 44 Pixel. Die kleinen Knöpfe oben (Champion, Rückgängig, Anwesenheit) sehen gleich aus, haben aber einen unsichtbaren Rand, damit das Rad groß bleibt.

## D – Technik und Betrieb

- [x] **D1 Ohne Claude-Konto erreichbar:** über GitHub Pages mit festem Link.
- [x] **D2 Als App aufs Handy:** „Zum Home-Bildschirm“ (PWA), funktioniert auch bei schlechtem Netz im Stadion.
- [x] **D3 Speichern auf dem Handy** (Phase 1): Kader, laufende Runde und Statistik bleiben erhalten.
- [x] **D4 Bildschirm bleibt an**, solange die App offen ist (wo das Handy es erlaubt).
- [x] **D5 Gemeinsamer Stand für alle Handys** (Phase 2, beauftragt 08.11.2026): Firebase-Projekt „bier-roulette“ (kostenloser Spark-Tarif, Datenbank in Frankfurt). Unter Kader → „Gemeinsam spielen“ lädt Daniel seinen Stand hoch und bekommt einen Einladungslink. Wer ihn öffnet, sieht denselben Stand.
- [x] **D6 Live mitdrehen:** Dreht oder schießt einer, sehen die anderen Handys das Rad bzw. den Elfmeter live mit und bekommen dasselbe Ergebnisfenster. Jeder mit Link darf drehen (abgestimmt 08.11.2026).
- [x] **D7 Gleichzeitig und Funkloch:** Drehen zwei gleichzeitig, zählt der Schnellere; der andere bekommt „Ein anderes Handy hat gerade gedreht“ und sieht dessen Dreh. Ohne Netz wird weitergespielt und nachgetragen. War inzwischen ein anderes Handy schneller, gilt dessen Stand (mit Meldung). Tipps, Anwesenheit und Kader-Änderungen von mehreren Handys laufen zusammen.
- [x] **D8 Admin-PIN für die ganze Gruppe:** Die PIN gilt auf allen Handys der Gruppe (bleibt ein Schutz vor Versehen und Schabernack, kein Tresor).
- [x] **D9 Verbindungsanzeige:** Punkt neben dem Namen oben links: grün aktuell, gelb wird hochgeladen, rot offline.
- [x] **D17 Doppeltippen „Weiter zum Finale“** (1.13.2, Durchsicht 07.12.2026): Ist nur noch ein Gast übrig und tippte jemand im gemeinsamen Modus zweimal schnell auf „Weiter zum Finale“, drehte der zweite Tipper das Rad mit den beiden Finalisten. Danach hing das Spiel auf allen Handys, auch nach Neuladen (Ausweg nur Kader → „Runde abbrechen“). Jetzt ist der Knopf gesperrt, bis der Server antwortet. Zusätzlich dreht das Rad nie, wenn das Finale ansteht; stünde eine Runde trotzdem ohne zwei Stammspieler da, hängt die App nicht mehr, sondern bittet um Rückgängig.
- [x] **D18 Neue Fassung kommt vollständig an** (1.13.2, Durchsicht 07.12.2026): GitHub Pages erlaubt dem Browser, jede Datei 10 Minuten zwischenzuspeichern. Hatte ein Handy die App kurz vor einer Veröffentlichung offen, landete die alte Programmdatei in der neuen Fassung: „Neu laden“ half bis zu 10 Minuten nicht, Drehen blieb gesperrt (D16). Jetzt fragt die App beim Aktualisieren immer direkt beim Server nach.
- [x] **D19 Start bei schwachem Netz** (1.13.2, Durchsicht 07.12.2026): Im Stadion sind oft Balken da, aber es kommt nichts durch. Früher wartete der Start, bis der Server antwortete (im Test 25 Sekunden). Jetzt wartet die App höchstens 3 Sekunden und startet dann mit der gespeicherten Fassung; die neue lädt im Hintergrund nach.
- [x] **D20 Datensicherung** (1.14.0, Durchsicht 07.12.2026): Kader → Einstellungen → „Datensicherung“. „Herunterladen“ speichert alle Meisterschaften mit Runden, Statistik und Tipps als Datei (am Handy über das Teilen-Menü, z. B. in Dateien oder per WhatsApp an sich selbst). „Einspielen“ holt eine Datei zurück (mit Admin-PIN, Rückfrage mit Datum und Inhalt); Meisterschaften aus der Datei ersetzen die gleichnamigen, andere bleiben, in der Gruppe für alle Handys. Dazu macht jedes Handy automatisch eine Kopie, bevor etwas gelöscht wird: Zurücksetzen, Meisterschaft löschen, Einspielen, oder wenn ein anderes Handy Runden oder eine Meisterschaft löscht. „Zurückholen“ spielt diese Kopie wieder ein. Anlass: Der kostenlose Firebase-Tarif macht keine Sicherungen, und „Zurücksetzen“ wirkt auf allen Handys.
- [x] **D21 Schriften im Projekt** (1.14.0, Durchsicht 07.12.2026): Die Schriften kommen nicht mehr von Google, sondern aus der App selbst. Schneller bei schwachem Netz, auch beim allerersten Start ohne Netz richtig, und keine Anfrage mehr an Google (Datenschutz).
- [x] **D22 Automatische Tests vor dem Livegang** (1.14.0, Durchsicht 07.12.2026): Bei jedem Hochladen laufen auf GitHub alle Tests. Auf main geht die App erst online, wenn alle Tests grün sind. Dafür muss Daniel einmal umstellen: GitHub → Settings → Pages → Source: „GitHub Actions“. Notfall: unter Actions → „Tests und Veröffentlichen“ → Run workflow mit „ohne Tests“.
- [x] **D23 Technik aufgeräumt** (1.14.0, Durchsicht 07.12.2026): Die große Programmdatei ist in einem ersten Schritt aufgeteilt (Zeit und Texte, Ton, Statistik-Berechnungen, Datensicherung in eigenen Dateien). Die Statistik lässt sich dadurch ohne Browser prüfen. Für Daniel ändert sich nichts.
- [x] **F14 Saufen / Nur tippen** (Wunsch 02.12.2026): Schalter im Fenster „Wer ist da?“ (seit 1.10.1, D14), bei Nur tippen oben ein kleiner Knopf „Mit Saufen“ (F16). Gilt für den Abend und alle Handys. Von selbst: Heimspiel = Saufen, Auswärtsspiel = Nur tippen. Bei Nur tippen statt Rad eine Karte mit Spiel, Stand der drei Fragen, Tippkönig der Saison und Joker-Stand, Namen und Tabelle direkt auf der Karte (F16). Keine Paten, Auflösung ohne Prozente. Tippen dürfen alle Stammspieler, Gäste, wenn sie heute da sind oder über „+ Gast tippt mit“ (F18). Die laufende Runde ruht.
- [x] **D16 Schutz vor alten App-Fassungen** (1.12.0): Die Datenbank merkt sich die neueste App-Fassung, die geschrieben hat. Ein Handy mit älterer Fassung lädt dann nichts mehr hoch, zeigt oben „Neue Fassung der App. Bitte neu laden“ mit Knopf und lässt nicht drehen. Wirkt erst für Handys ab 1.12.0 (ältere kennen die Regel nicht).
- [x] **D15 Rad etwas kleiner** (Wunsch 02.12.2026): Nach dem Aufräumen wirkte das Rad zu wuchtig. Es nimmt jetzt 88 % des Platzes ein, höchstens 400 px (bei 390 px Breite etwa 315 px).
- [x] **D14 Aufgeräumt** (Wunsch 02.12.2026, „zu unübersichtlich“): Der Kasten mit Biertempo und Wahrscheinlichkeiten unter dem Rad ist weg. Der Schalter „Mit Rad / Nur tippen“ sitzt im Fenster „Wer ist da?“, bei „Nur tippen“ steht oben nur ein kleiner Knopf „Mit Rad“ (seit 1.11.0 heißt es „Mit Saufen“, F16). Tippspiel-Leiste einzeilig, Namen kompakter. Das Rad ist dadurch auf kleinen Handys deutlich größer.
- [x] **D12 Abbrechen beim Drehen** (Wunsch 02.12.2026, falls jemand aus Versehen „Saufen?“ drückt): In den ersten gut 2 Sekunden steht statt „Saufen?“ ein Knopf „Abbrechen“ mit ablaufendem Balken. Danach nicht mehr, sonst könnte der Gezogene neu würfeln, sobald er sieht, wo das Rad hält.
- [x] **D13 Alter Stand löscht nichts mehr** (1.9.0): Am 02.12.2026 hat ein Handy mit veraltetem Stand Schaufis Ziehung vom 22.11. gelöscht; nach dem Nachtragen hat jemand die plötzlich angezeigte Schaufi-Ziehung zurückgenommen. Jetzt wird ein alter Stand erkannt (Rückgängig, Joker und Abbrechen werden gezählt), und alte, nachgetragene Ziehungen werden nicht mehr als neuer Dreh vorgespielt.
- [x] **D11 Updates sofort:** Ist eine neue Fassung da, lädt die App einmal neu, sobald gerade nichts läuft (1.8.0). Schließt man die App mitten im Nachdrehen eines fremden Drehs, geht nach dem Neustart nichts verloren.
- [x] **D10 Verlassen:** „Verlassen“ holt den eigenen Stand dieses Handys zurück; Beitreten auch per eingefügtem Link (z. B. für die App auf dem iPhone-Home-Bildschirm).

## E – Statistik

- [x] **E1 Pro Spieler:** wie oft dran, Champion-Titel, Finalteilnahmen; Zeitraum Heute / Saison / Gesamt.
- [x] **E2 Ehrentafel:** alle Champions mit Datum, Finalgegner und Ergebnis (auch „kampflos“).
- [x] **E3 Amtierender Champion** dauerhaft im Kopfbereich.
- [x] **E4 Bier-Saldo pro Saison (Juli–Juni):** Gilt seit 1.13.1 (Daniel, 05.12.2026): Das Spielergebnis bleibt, wer öfter holen musste, hat verloren. Ausgeglichen werden nur (1) die Rundengröße: jedes Mal Holen zählt den Schnitt aller vollen Runden (Anwesende plus Fehlende aus dem Topf), und (2) das Fehlen: Wer fehlt, bekommt jedes an dem Abend geholte Bier als „verpasst“ gutgeschrieben. Saldo = geholt − Schnitt × Anzahl Holen + verpasst, Summe null. (1.13.0 hatte kurz „ausgegeben minus bekommen“, das hätte auch das Spielergebnis ausgeglichen: Der Champion hätte am Ende allen Bier geschuldet.) Die App merkt sich die Anwesenheit jedes Abends (letzter Stand des Abends, so zählt auch eine spätere Korrektur). Für Abende davor: alle Stammspieler der Runde außer denen, die an dem Abend als fehlend gezogen wurden (laut Daniel fehlten bisher nur Flo am 22.11. sowie Emilio und Schubi am 05.12.). Bis 1.12: geholt = Anwesende beim Holen, Saldo = geholt minus Saisonschnitt pro Runde mal Anzahl; der Champion-Vorteil blieb auch dort bestehen.
- [x] **E5 Ausgleichsliste:** „X gibt Y n Bier aus“, auf ganze Biere gerundet, für die gewählte Saison.
- [x] **E6 Offene Bierschulden** mit Datum und Grund, einlösbar auch in der Statistik.
- [x] **E7 Biertempo:** Heute: Anzahl Biere, Ø Takt, Bestzeit, Zeitleiste in Spielerfarben. Saison: schnellstes Bier, längste Durststrecke, Ø Takt. Gezählt wird nur am selben Abend.
- [x] **E8 Wer hat gedreht** (1.15.0, Daniel, 07.12.2026): Jede Ziehung merkt sich still, wer am Handy „Saufen?“ gedrückt hat (nur auf Handys, die wissen, wem sie gehören). Angezeigt wird das nirgends: Die Statistik „Am Rad“ hat Daniel am selben Abend wieder abbestellt („das mag ich nicht“). Beim Drehen wird deshalb auch nicht nach dem Namen gefragt.

## F – Tippspiel (beauftragt 08.11.2026)

- [x] **F1 Drei feste Fragen**, früh im Spiel entschieden: „Wer trifft zuerst?“ (FCA / Gegner; fällt kein Tor, zählt die Frage nicht), „Fällt ein Tor bis zur 30. Minute?“ (Ja / Nein, egal welches Team), „Führt der FCA zur Halbzeit?“ (Ja / Nein, Unentschieden = Nein). Die Frage nach der ersten Gelben Karte wurde durch die Halbzeit-Frage ersetzt, weil Karten in den kostenlosen Live-Daten fehlen.
- [x] **F2 Verdeckt tippen:** Leiste „Tippspiel“ unter den Namen. Jeder Anwesende tippt für sich, dann geht das Handy weiter. Stammspieler, die fehlen, tippen mit dem Link von zu Hause (ihr Feld ist ja auf dem Rad; seit 1.6.0, nach dem ersten Einsatz am 22.11.2026). Die Tipps schließen 3 Minuten nach Anpfiff (mit Live-Daten automatisch, sonst über „Tipps zu“).
- [x] **F3 Wirkung aufs Rad:** Jede richtige Antwort macht das eigene Feld 20 % kleiner, jede falsche 20 % größer (40 % bis 160 %, mit Paten bis 20 %). Bis 1.6.0 waren es 25 %; nach dem ersten Einsatz auf Daniels Wunsch abgeschwächt (24.11.2026). Feldgröße = Wahrscheinlichkeit, gezogen zu werden. Gilt den ganzen Abend; ohne Tipp bleibt das Feld normal. Das Finale (Elfmeterschießen) ist davon nicht betroffen.
- [x] **F4 Automatisch auflösen** über OpenLigaDB: Die App sucht das heutige FCA-Spiel in der 1. und 2. Liga und im DFB-Pokal (klappt, bestätigt am 02.12.2026) und fragt ab Anpfiff einmal pro Minute den Stand ab. „Kein Tor bis zur 30.“ frühestens 35 Minuten nach Anpfiff, Halbzeit frühestens 55 Minuten nach Anpfiff (seit 1.13.0, F20; vorher 42 und 60) und nur, wenn der Halbzeitstand zu den Toren passt (am 22.11.2026 stand bei 6 Minuten Nachspielzeit nach 50 Minuten noch ein Platzhalter drin, die App zeigte kurz „FCA führt nicht“). Heim- und Auswärtsspiele gleich. Fehlt ein Spiel dort (Testspiele, eventuell Pokal), dann per Knopf. Pokal: Tore aus dem Elfmeterschießen zählen nicht (nach der 120. Minute oder Elfmeter ab der 120.); 0:0 nach Verlängerung heißt bei Frage 1 „zählt nicht“ (1.12.0, ob OpenLigaDB das so liefert, zeigt erst ein echtes Elfmeterschießen).
- [x] **F5 Per Knopf auflösen:** Wer es im Stadion sieht, tippt das Ergebnis an (schneller als der Live-Ticker). Sperren: „Nein“ bei Frage 2 ab der 30. Minute, Frage 3 ab der Halbzeit, „Kein Tor“ ab der 90. Minute. Direkt danach „Doch nicht“ möglich; später ändern nur mit Admin-PIN. Melden die Live-Daten etwas anderes als von Hand eingetragen, erscheint ein Hinweis mit „Übernehmen“.
- [x] **F6 Sofort sichtbar:** Bei jeder Auflösung ein Fenster: Ergebnis, wer richtig lag (Feld −20 %) und wer daneben (Feld +20 %). Danach wachsen und schrumpfen die Felder sichtbar. An jedem Namen drei Punkte (grün richtig, rot daneben, leer offen), in der Leiste „x von 3 entschieden“, im Ticker die Risiko-Spanne. Im Tipp-Fenster eine Tabelle mit allen Tipps und Feldgrößen.
- [x] **F7 Nur bei Meisterschaften mit „FCA-Spieltag“.** Frühere Tippspiele werden gespeichert (für eine spätere Statistik).
- [x] **F8 Tipps kommen sicher an** (1.6.0, nach dem 22.11.2026: 2 von 6 Tipps fehlten): Abgegebene Tipps gehen beim Zusammenführen nie verloren, auch nicht bei einem Zusammenstoß oder wenn ein anderes Handy gerade das Rad dreht. Ohne Netz steht am Tipp „nicht gesendet“ und in der Leiste „1 Tipp noch nicht gesendet“; sobald Netz da ist, schickt die App ihn (erst nach 3 Sekunden, dann immer seltener, sofort beim Zurückkehren in die App). Ein Handy ohne Gruppe zeigt im Tippspiel eine Warnung mit „Einladungslink einfügen“.
- [x] **F9 Home-Bildschirm-App findet die Runde:** Die Adresse enthält jetzt immer den Einladungslink, so nimmt „Zum Home-Bildschirm“ die Runde mit. Startet die App vom Home-Bildschirm ohne Runde (eigener Speicher am iPhone), fragt sie einmal nach dem Link.
- [x] **F10 Pate für Ausgeschiedene** (entschieden 24.11.2026): Wer beim Anpfiff in der laufenden Runde schon gezogen war und getippt hat, bekommt einen Paten zugelost, der noch im Rad ist (gleichmäßig verteilt, auf allen Handys gleich). Jede richtige Antwort macht das Feld des Paten 20 % kleiner; falsche zählen für den Paten nicht (kein Sabotieren). Kein Pate, wenn nur noch das Finale offen ist. Fenster „Pate zugelost“, Hinweis in der Auflösung („Pate Schaufi: auch −20 %“) und in der Tipp-Tabelle. Die eigenen Tipps wirken wie bisher aufs eigene Feld (wichtig, wenn am selben Abend eine neue Runde beginnt).
- [x] **F11 Tippkönig** (entschieden 24.11.2026): Tabelle in der Statistik mit richtigen Antworten, Spielen und Trefferquote, Zeitraum wie oben (Heute, Saison, Gesamt). Frühere Tippspiele liegen auf dem Server, damit alle Handys dieselbe Tabelle sehen. Seit 1.12.0 zählen nur Spiele mit mindestens einem Ergebnis (wie beim Joker).
- [x] **F12 Joker für den Tippkönig** (entschieden 24.11.2026): Je 5 Tippspiele einer Saison (gezählt werden Spiele mit mindestens einem Tipp und einer entschiedenen Frage, das heutige erst, wenn alle drei entschieden sind; Spiele ohne Tipps, z. B. Auswärtsspiele, zählen nicht. Ein einzelner Tipper reicht, so mit Daniel abgestimmt am 02.12.2026) bekommt der Beste einen Joker, bei gleich vielen Richtigen der mit der besseren Trefferquote, erst bei gleicher Quote alle (seit 1.12.0, wie die Reihenfolge der Tippkönig-Tabelle). Wird er gezogen, fragt das Ergebnisfenster „Joker einsetzen“: Die Ziehung wird zurückgenommen, er bleibt im Topf und das Rad dreht für dieses Bier neu. Er kann ihn auch aufheben; verfällt am Saisonende. Nicht bei Bierschuld (Fehlende). Joker-Zeichen am Namen, Fenster „Joker für …“, Stand unter Statistik → Tippkönig.
- [x] **F20 Schnellere Auflösung** (1.13.0, entschieden 05.12.2026): „Kein Tor bis zur 30.“ ab 35 statt 42 Minuten nach Anpfiff, Halbzeit ab 55 statt 60 Minuten (in der Pause). Anlass: Am 05.12. wirkte der Ticker „ewig“ verzögert. Kleines Risiko, dass sich eine Antwort bei einem spät eingetragenen Tor noch ändert.
- [x] **F17 Nachträglich auswerten** (1.12.0, Durchsicht 02.12.2026): Ergebnisse kamen bisher nur, wenn während des Spiels jemand die App offen hatte. Bei Auswärtsspielen mit „Nur tippen“ blieben die Fragen sonst offen, und am nächsten Morgen lag das Spiel ohne Ergebnis im Archiv (zählte weder für Tippkönig noch Joker). Jetzt holt die App beim nächsten Öffnen das Endergebnis, auch für Spiele der letzten 5 Tage, und trägt es für alle nach.
- [x] **F18 Gäste bei „Nur tippen“** (entschieden 02.12.2026): In der Liste stehen nur die Stammspieler (und Gäste, die heute da sind oder schon getippt haben). Weitere Gäste über „+ Gast tippt mit“: aus dem Kader wählen oder neu eintragen, dann gleich tippen.
- [x] **F19 WhatsApp-Text** (entschieden 02.12.2026): Vor dem Anpfiff „Per WhatsApp einladen“ (Anpfiff, wer schon getippt hat, wer fehlt, Link). Danach „Per WhatsApp teilen“ mit Ergebnissen, Richtigen, Tippkönig der Saison, neuem Joker und Joker-Stand. Auf der Nur-tippen-Karte und im Tippspiel-Fenster.
- [x] **F15 Von Hand nur ohne Live-Daten** (Wunsch 02.12.2026, ein Ergebnis wurde aus Versehen von Hand eingetragen, obwohl der Live-Ticker lief): Solange der Live-Ticker liefert, gibt es keine Knöpfe zum Eintragen, nur den Hinweis „Kommt automatisch vom Live-Ticker“. Knöpfe erscheinen nur, wenn das Spiel nicht in den Live-Daten ist, der Ticker seit 5 Minuten nicht erreichbar ist und auch kein anderes Handy Live-Daten hat, oder wenn die Abfragezeit (150 Minuten ab Anpfiff) vorbei ist. „Ändern“ mit Admin-PIN bleibt; danach füllt der Ticker die Frage neu. Seit 1.12.0 zählen die 5 Minuten ab dem ersten Fehlversuch (vorher reichte ein Fehlversuch, wenn das Handy noch nie Live-Daten hatte, im Stadion mit schlechtem Netz also fast sofort).
- [x] **F16 Nur tippen ohne großen Knopf** (Wunsch 02.12.2026): Auf der Karte stehen vor dem Anpfiff alle Namen mit „Tippen“ bzw. „getippt“ (Name antippen öffnet gleich das Formular), danach die Tipp-Tabelle mit „Richtig“ und darunter „Tippstand öffnen“. Der Schalter heißt jetzt „Mit Saufen / Nur tippen“, oben bei Nur tippen „Mit Saufen“. Seit 1.12.0 schaltet „Mit Saufen“ erst beim zweiten Tippen um („Wirklich?“), weil es für alle Handys gilt.
- [x] **F13 Rückgängig:** Der runde Pfeil oben nimmt die letzte Ziehung zurück, auch nach „Weiter“, mehrmals hintereinander möglich (mit Admin-PIN eine Minute frei). Nur in der laufenden Runde und bis zum ersten Elfmeter. (Bestätigt 24.11.2026, war schon so.)
- [x] **F21 „Du“ im Tippspiel** (1.15.0, Daniel, 07.12.2026): Das Handy merkt sich, wem es gehört (dieselbe Angabe wie bei der Zugfahrt, „Das bin ich“ im Kader). In der gemeinsamen Runde fragt jedes Handy einmal „Wer bist du?“, beim ersten Öffnen des Tippspiels (nicht beim Drehen); „Niemand, dieses Handy wird herumgereicht“ geht auch. Danach steht der eigene Name im Tippspiel oben mit „Du“, die Leiste zeigt „Dein Tipp fehlt noch“, und die Auflösung sagt oben „Du lagst richtig“ bzw. „daneben“; darunter stehen wie bisher alle Tipps der anderen. Herumreichen geht weiter: Andere tippen auf ihren Namen.
- [x] **F22 Einladen-Knopf vor dem Anpfiff** (1.15.0, Daniel, 07.12.2026): Ab 2 Stunden vor dem Anpfiff steht neben der Tippspiel-Leiste ein Knopf „Einladen“, solange Stammspieler noch nicht getippt haben. Er öffnet den WhatsApp-Text (Anpfiff, wer schon getippt hat, wer fehlt, Link), auch im Stadion bei „Mit Saufen“.

## G – Zugfahrt (beauftragt 07.12.2026, seit 1.14.0)

Für die Bahnfahrt zum Auswärtsspiel. Eigener Reiter „Zug“, unabhängig vom Rad. Die Trinkregeln unten sind Vorschläge und noch mit Daniel abzustimmen.

- [x] **G1 Zugfahrt starten und beenden:** Ziel, mitgebrachtes Bier und Mitfahrer eintragen, gilt für alle Handys der Runde. „Fahrt beenden“ mit Rückfrage; die Bilanz bleibt bis zur nächsten Fahrt stehen.
- [x] **G2 Jeder hat seine eigene Ansicht, ohne Konto:** Jedes Handy fragt einmal „Wer bist du?“ und merkt sich den Namen (nur auf dem Gerät, je Runde). Ändern im Reiter oder unter Kader → Einstellungen → „Das bin ich“. „Niemand“ für ein Handy, das herumgereicht wird. Wer kein Handy dabei hat, wird auf einem anderen über seinen Namen mitgezählt („Für andere“). Ein Punkt am Reiter zeigt, wenn bei mir noch etwas offen ist (Quiz, Abstimmung, Tipp).
- [x] **G3 Bier-Vorrat:** Großer Knopf „Bier +1“ unten zählt das eigene Bier, dazu „Für andere zählen“, „Mein letztes zurück“ und „Nachschub“. Anzeige: wie viele übrig, Tempo pro Stunde (ab 15 Minuten Fahrt), bis wann es etwa reicht und ob es bis zur Ankunft an der letzten eingetragenen Station reicht. Gleichzeitig auf mehreren Handys gezählte Biere gehen nicht verloren.
- [x] **G4 Verspätungs-Tipp über mehrere Stationen:** Stationen von Hand eintragen (Bahnhof, Ankunft laut Fahrplan). Jeder tippt die Verspätung in Minuten, verdeckt bis 10 Minuten vor der geplanten Ankunft. Aufgelöst wird von Hand: „Angekommen“ (die App rechnet die Verspätung aus der Uhrzeit), „Von Hand“ eintragen oder früher „Jetzt auflösen“. Vorschlag: Wer am nächsten dran ist, verteilt 2 Schlucke (Volltreffer 4), wer am weitesten weg liegt, trinkt 2.
- [x] **G5 FCA-Quiz:** 100 Fragen mit je 4 Antworten: 49 aus den FCA-Fakten, 51 am 07.12.2026 neu recherchiert (Trainer, Spieler und Momente seit 2011, Saisons, Fans, Augsburg), jede mit Quelle im Code. Jeder antwortet auf seinem Handy, die Antworten stehen überall in derselben Reihenfolge. Aufgelöst wird, sobald alle Mitfahrer geantwortet haben (oder über „Auflösen“). Keine Frage zweimal pro Fahrt. Vorschlag: Falsch trinkt 1 Schluck; ist nur einer richtig, verteilt er 3.
- [x] **G6 Wer würde eher …?** 60 Fragen. Jeder stimmt auf seinem Handy für einen Mitfahrer, die Stimmen sind erst nach der Auflösung zu sehen. Vorschlag: Wer die meisten Stimmen hat, trinkt so viele Schlucke, wie er Stimmen hat.
- [x] **G7 Mäxchen digital:** Läuft auf einem Handy, das reihum geht (klappt auch ohne Netz). Würfel als Bild, wählbar sind nur höhere Ansagen, beim Weitergeben sind die Würfel verdeckt. Glauben und würfeln oder aufdecken; ein echtes Mäxchen zählt doppelt. Verlorene Runden kommen in die gemeinsame Bilanz.
- [x] **G8 Bilanz der Fahrt:** Tabelle auf allen Handys gleich: Biere, richtige Quiz-Antworten, Verspätungs-Treffer (am nächsten dran), verlorene Mäxchen-Runden.
- [x] **G9 Aussetzen** (entschieden 07.12.2026): Bei Quiz und Wer würde eher kann jeder auf seinem Handy „Ich setze aus“ tippen (für jemanden ohne Handy über seinen Namen), „Wieder mitspielen“ holt ihn zurück. Wer aussetzt, wird bei der Auflösung nicht abgewartet, steht bei Wer würde eher nicht zur Wahl und bekommt keine Hinweise. Mäxchen: Mitspieler werden beim Start ausgewählt. Verspätungs-Tipp: Wer nicht tippt, wird nicht gewertet.

## Ideen-Speicher (noch nicht beauftragt)

| Idee | Nutzen | Aufwand |
|---|---|---|
| Schonfrist für den letzten Champion oder den letzten Bierholer | gefühlt fairer | klein |
| „FCA-Tor!“-Knopf, der eine Sonderrunde auslöst | Spaß am Spieltag | klein |
| Weitere Finalmodi (Münzwurf, Schnick-Schnack-Schnuck) zur Auswahl | Abwechslung | klein |
| Getränkekasse: Preis pro Bier, wer hat wie viel ausgegeben | Abrechnung | mittel |
| Abzeichen und Saisonwertung (Hattrick, Bierholer des Monats) | Langzeitspaß | mittel |
| Mehrere Gruppen mit eigener Statistik | weitere Runden | mittel |
| Live-Daten zum FCA (Tabellenplatz, nächster Gegner) | Gesprächsstoff | mittel |
| „Du holst!“ auf dem eigenen Handy, wenn ein anderes Handy dich zieht (länger vibrieren, bei Schuld „Du schuldest eine Runde“) | man verpasst nichts | klein |
| Protokoll: wer hat zurückgenommen, abgebrochen, Joker eingesetzt (Statistik) | Nachvollziehbarkeit wie am 02.12. | klein |
| Elfmeter als Duell: Schütze und Torwart wählen gleichzeitig auf ihren eigenen Handys | Spannung im Finale | mittel |
| Selbst einchecken: jedes Handy fragt einmal pro Abend „Bist du heute dabei?“ | Anwesenheit stimmt von selbst | mittel |
| Eigene Bierschuld kann nur ein anderer als eingelöst abhaken | fair | klein |
| „Meine Zahlen“ oben in der Statistik (geholt, Titel, Saldo, Tippquote, Joker) | alles auf einen Blick | klein |
| Admin-Handy: auf Daniels Handy keine PIN-Abfrage | bequemer | klein |
