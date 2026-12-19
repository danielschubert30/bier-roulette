// Zusammenführen zweier Handy-Stände (merge3 und keepTips in js/sync.js). Start im Projektordner: node tests/abgleich.mjs
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location = { href: "http://x/" };
const { merge3, keepTips, unionGame, freshen, stable } = await import("../js/sync.js");
let fails = 0;
const t = (name, got, want) => { const ok = stable(got) === stable(want); if (!ok) fails++; console.log((ok ? "ok   " : "FAIL ") + name + (ok ? "" : "\n  got  " + stable(got) + "\n  want " + stable(want))); };
const P = (id, name) => ({ id, name, color: "#c8102e", active: true, guest: false });
const tip = (first, at) => ({ first, early: "yes", half: "no", at, name: "X", color: "#c8102e" });
const game = (day, tips = {}, results = {}) => ({ day, match: null, tips, results, liveSays: {}, locked: null });
const base = { players: [P("p1", "A"), P("p2", "B")], round: { id: "r1", pot: [P("p1"), P("p2"), P("p3")], picks: [], final: null }, tipp: game("d"), debts: [], presence: { day: "d", ids: ["p1"] }, pending: [] };
const clone = (o) => JSON.parse(JSON.stringify(o));
let l, r, m;

// --- Bisherige Fälle ---
l = clone(base); r = clone(base); l.tipp.tips.p1 = tip("fca", 1); r.tipp.tips.p2 = tip("opp", 2);
m = merge3(base, l, r); t("Zwei Tipps gleichzeitig", [m.conflict, Object.keys(m.value.tipp.tips).sort()], [false, ["p1", "p2"]]);
l = clone(base); r = clone(base); l.round.picks.push({ id: "p1" }); r.round.picks.push({ id: "p2" });
m = merge3(base, l, r); t("Zwei Drehs gleichzeitig -> Konflikt", [m.conflict, m.paths], [true, ["round.picks"]]);
l = clone(base); r = clone(base); l.tipp.tips.p3 = tip("fca", 1); r.round.picks.push({ id: "p2" });
m = merge3(base, l, r); t("Dreh dort + Tipp hier", [m.conflict, m.value.round.picks.length, !!m.value.tipp.tips.p3], [false, 1, true]);
l = clone(base); r = clone(base); l.players[0].name = "Neu"; r.players.push(P("p9", "Gast"));
m = merge3(base, l, r); t("Kader: umbenannt + neu", m.value.players.map((p) => p.name), ["Neu", "B", "Gast"]);
const b5 = clone(base); b5.debts = [{ id: "d1", settledAt: null }];
l = clone(b5); r = clone(b5); l.debts[0].settledAt = 5; r.debts.push({ id: "d2", settledAt: null });
m = merge3(b5, l, r); t("Schulden: eingelöst + neu", m.value.debts, [{ id: "d1", settledAt: 5 }, { id: "d2", settledAt: null }]);
l = clone(base); r = clone(base); l.tipp.results.first = { v: "fca", at: 1, src: "live" }; r.tipp.results.first = { v: "fca", at: 2, src: "live" };
m = merge3(base, l, r); t("Gleiche Auflösung zweimal", [m.conflict, m.value.tipp.results.first.at], [false, 2]);
l = clone(base); r = clone(base); l.round.picks.push({ id: "p1" }); r.round = null;
m = merge3(base, l, r); t("Runde dort beendet + Dreh hier -> Konflikt", m.conflict, true);
l = clone(base); r = clone(base); l.round.pot.push(P("g1")); r.round.picks.push({ id: "p2" });
m = merge3(base, l, r); t("Gast in den Topf + Dreh dort", [m.conflict, m.value.round.pot.length, m.value.round.picks.length], [false, 4, 1]);
m = merge3(base, clone(base), r); t("Nur dort geändert", stable(m.value) === stable(r), true);

// --- Tipps gehen nicht verloren (1.6.0) ---
// Handy war seit dem letzten Spieltag nicht online: Ausgangsstand ist der alte Abend (mit eigenem alten Tipp)
const old = clone(base); old.tipp = game("2026-11-08", { p1: tip("opp", 5) });
l = clone(old); l.tipp = game("2026-11-22", { p1: tip("fca", 100) });
r = clone(old); r.tipp = game("2026-11-22", { p2: tip("fca", 90), p3: tip("opp", 95) });
m = merge3(old, l, r); t("Alter Abend als Ausgangsstand: eigener neuer Tipp bleibt", [m.conflict, Object.keys(m.value.tipp.tips).sort()], [false, ["p1", "p2", "p3"]]);
l = clone(old); l.tipp = game("2026-11-08", { p1: tip("opp", 5), p4: tip("fca", 6) });
r = clone(old); r.tipp = game("2026-11-22", { p2: tip("fca", 90) });
m = merge3(old, l, r); t("Verschiedene Abende: der neuere gilt", m.value.tipp.day, "2026-11-22");
// Derselbe Spieler auf zwei Handys: der spätere Tipp gilt, nicht gemischt
l = clone(base); r = clone(base); l.tipp.tips.p1 = { ...tip("fca", 10), early: "no" }; r.tipp.tips.p1 = { ...tip("opp", 20), half: "yes" };
m = merge3(base, l, r); t("Zwei Tipps für denselben: der spätere gilt ganz", m.value.tipp.tips.p1, { ...tip("opp", 20), half: "yes" });
// Ergebnis: von Hand schlägt Live
l = clone(base); r = clone(base); l.tipp.results.half = { v: "yes", at: 5, src: "manual" }; r.tipp.results.half = { v: "no", at: 9, src: "live" };
m = merge3(base, l, r); t("Ergebnis: von Hand schlägt Live", m.value.tipp.results.half, { v: "yes", at: 5, src: "manual" });
// Zusammenstoß beim Drehen: fremder Stand gilt, eigener Tipp bleibt trotzdem
l = clone(base); r = clone(base); l.round.picks.push({ id: "p1" }); l.tipp.tips.p4 = tip("fca", 7); r.round.picks.push({ id: "p2" }); r.tipp.tips.p2 = tip("opp", 8);
m = merge3(base, l, r);
const k = keepTips(base, l, r);
t("Zusammenstoß: fremder Dreh gilt, beide Tipps bleiben", [m.conflict, k.kept, k.value.round.picks.map((x) => x.id), Object.keys(k.value.tipp.tips).sort()], [true, true, ["p2"], ["p2", "p4"]]);
l = clone(base); l.round.picks.push({ id: "p1" });
t("Zusammenstoß ohne eigenen Tipp: nichts zu retten", keepTips(base, l, r).kept, false);
// Archiv: zwei Fassungen desselben Abends vereinen
const ga = game("2026-11-22", { p1: tip("fca", 1), p2: tip("opp", 2) }, { first: { v: "fca", at: 5, src: "live" } });
const gb = game("2026-11-22", { p2: tip("opp", 2), p3: tip("fca", 3) }, { first: { v: "fca", at: 6, src: "live" }, half: { v: "yes", at: 9, src: "manual" } });
const u = unionGame(ga, gb);
t("Archiv vereint: alle Tipps und Ergebnisse", [Object.keys(u.tips).sort(), Object.keys(u.results).sort()], [["p1", "p2", "p3"], ["first", "half"]]);
// Veralteter eigener Stand ist kein Rückgängig (1.9.0, Schaufis Ziehung vom 22.11.)
{
  const pk = (id, at) => ({ id, at, absent: false, beers: 6, debtId: null });
  const b9 = clone(base); b9.round.picks = [pk("p7", 1), pk("p2", 2), pk("p5", 3)];
  const stale = clone(b9); stale.round.picks = stale.round.picks.slice(0, 2);
  let r9 = clone(b9); r9.tipp.tips.p1 = tip("fca", 9);
  m = merge3(b9, stale, r9);
  t("Alter Stand ohne Schaufi + neuer Tipp dort: Schaufi bleibt gezogen", [m.conflict, m.value.round.picks.map((x) => x.id), !!m.value.tipp.tips.p1], [false, ["p7", "p2", "p5"], true]);
  t("Server unverändert: alter Stand wird aufgefrischt", freshen(b9, stale).round.picks.length, 3);
  const undo = clone(b9); undo.round.picks.pop(); undo.round.undos = 1;
  m = merge3(b9, undo, r9);
  t("Echtes Rückgängig (Zähler) bleibt ein Rückgängig", [m.conflict, m.value.round.picks.map((x) => x.id)], [false, ["p7", "p2"]]);
  const again = clone(b9); again.round.picks[2] = pk("p5", 99);   // wieder eingetragen, andere Zeit
  m = merge3(b9, stale, again);
  t("Wieder eingetragene Ziehung überlebt ein Handy mit altem Stand", [m.conflict, m.value.round.picks.map((x) => x.at)], [false, [1, 2, 99]]);
  const bf = clone(b9); bf.round.final = { a: "p1", b: "p6", shots: [{ by: "p1", goal: true }, { by: "p6", goal: false }], winner: null };
  const sf = clone(bf); sf.round.final = { ...bf.round.final, shots: bf.round.final.shots.slice(0, 1) };
  t("Elfmeter: fehlende Schüsse im alten Stand kommen zurück", freshen(bf, sf).round.final.shots.length, 2);
  const bd = clone(b9); bd.lastDone = { id: "r1", winner: "p1" }; bd.round = { id: "r2", pot: b9.round.pot, picks: [], final: null };
  t("Runde dort schon entschieden, hier noch offen: entschieden gilt", freshen(bd, clone(b9)).round.id, "r2");
}
// --- Verlauf (1.16.0): Einträge von zwei Handys bleiben beide ---
{
  const bl = clone(base); bl.log = [{ id: "e1", at: 1, kind: "undo", ids: ["p1"] }];
  l = clone(bl); r = clone(bl);
  l.log.push({ id: "e2", at: 5, kind: "rollback", ids: ["p2", "p3"], by: "p1" });
  r.log.push({ id: "e3", at: 6, kind: "joker", ids: ["p2"], by: "p2" });
  m = merge3(bl, l, r); t("Verlauf: zwei neue Einträge gleichzeitig", [m.conflict, m.value.log.map((x) => x.id).sort()], [false, ["e1", "e2", "e3"]]);
}
// Vorab getippt (1.17.0): Tipps vom Vortag gehen nicht verloren, wenn ein anderes Handy das Spiel schon auf den Spieltag gelegt hat
{
  const m1 = { id: 77, kickoff: 9e12, team1: "FCA", team2: "X", opp: "X", fcaFirst: true, searched: 1 };
  const b = clone(base); b.tipp = game("2026-12-11");
  l = clone(b); l.tipp.tips.p1 = tip("fca", 10);                                     // hier ohne Netz am Freitag getippt
  r = clone(b); r.tipp = { ...game("2026-12-12", { p2: tip("opp", 11) }), match: m1 };   // dort: Spiel am Samstag gefunden
  m = merge3(b, l, r); t("Vortag hier, Spieltag dort: beide Tipps im Spiel vom Samstag", [m.conflict, m.value.tipp.day, Object.keys(m.value.tipp.tips).sort(), m.value.tipp.match.id], [false, "2026-12-12", ["p1", "p2"], 77]);
  m = merge3(b, r, l); t("… auch umgekehrt", [m.value.tipp.day, Object.keys(m.value.tipp.tips).sort()], ["2026-12-12", ["p1", "p2"]]);
  l = clone(b); l.tipp = { ...game("2026-12-11", { p1: tip("fca", 10) }, { first: { v: "fca", at: 5, src: "manual" } }) };
  m = merge3(b, l, r); t("entschiedenes Spiel vom Vortag wandert nicht mit", Object.keys(m.value.tipp.tips), ["p2"]);
  l = clone(b); l.tipp = { ...game("2026-12-07", { p1: tip("fca", 10) }) };
  m = merge3(b, l, r); t("Tipps älter als 3 Tage wandern nicht mit", Object.keys(m.value.tipp.tips), ["p2"]);
  l = clone(b); l.tipp = { ...game("2026-12-11", { p1: tip("fca", 10) }), match: { ...m1, id: 55 } };
  m = merge3(b, l, r); t("anderes Spiel: wandert nicht mit", Object.keys(m.value.tipp.tips), ["p2"]);
}
// Handy-Zuordnung (1.17.0): zwei Handys melden sich gleichzeitig an, jedes für sich
{
  const b = clone(base); b.phones = { p1: { dev: "dA", at: 1 } };
  l = clone(b); l.phones.p2 = { dev: "dB", at: 5 };
  r = clone(b); r.phones.p1 = { dev: "dA", at: 9 };
  m = merge3(b, l, r); t("Handys: neu hier + aufgefrischt dort", [m.conflict, m.value.phones], [false, { p1: { dev: "dA", at: 9 }, p2: { dev: "dB", at: 5 } }]);
  l = clone(b); delete l.phones.p1;
  m = merge3(b, l, clone(b)); t("Handy abgemeldet bleibt abgemeldet", m.value.phones, {});
}
console.log(fails ? `${fails} FEHLER` : "Alle Prüfungen bestanden");
process.exitCode = fails ? 1 : 0;
