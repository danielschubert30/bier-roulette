// Regeln der Zugfahrt (js/trip.js) und Zusammenführen mehrerer Handys (js/sync.js, mergeTrip). Start: node tests/zug.mjs
import * as T from "../js/trip.js";
import { merge3, sharedOf } from "../js/sync.js";
import { normComp } from "../js/store.js";
import { FCA_QUIZ, WWE_QUESTIONS } from "../js/content.js";
let fails = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fails++; console.log((ok ? "ok   " : "FAIL ") + name + (ok ? "" : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}`)); };
const MIN = 60000;

// Mäxchen
eq("Wurf 1 und 2 ist Mäxchen", T.maexCode(1, 2), "21");
eq("höhere Zahl vorne", T.maexCode(2, 5), "52");
eq("Pasch", T.maexCode(3, 3), "33");
eq("Ansagen streng aufsteigend", T.ANNOUNCE.every((c, i) => i === 0 || T.maexRank(c) > T.maexRank(T.ANNOUNCE[i - 1])), true);
eq("21 Ansagen", T.ANNOUNCE.length, 21);
eq("Pasch schlägt 65", T.maexRank("11") > T.maexRank("65"), true);
eq("Mäxchen schlägt 66", T.maexRank("21") > T.maexRank("66"), true);
eq("nach 66 nur noch Mäxchen", T.higherThan("66"), ["21"]);
eq("erste Ansage: alles", T.higherThan(null).length, 21);
eq("nach 54: ab 61", T.higherThan("54")[0], "61");
eq("Ansage 42, Wurf 43: stimmt (Aufdecker trinkt)", T.maexReveal("43", "42"), { lie: false, n: 1 });
eq("Ansage 54, Wurf 43: gelogen", T.maexReveal("43", "54"), { lie: true, n: 1 });
eq("Ansage Mäxchen, Wurf Mäxchen: doppelt", T.maexReveal("21", "21"), { lie: false, n: 2 });
eq("Ansage Mäxchen, Wurf 66: gelogen", T.maexReveal("66", "21"), { lie: true, n: 1 });
eq("Name Pasch", T.maexName("44"), "4er-Pasch");
eq("Name Mäxchen", T.maexName("21"), "Mäxchen");

// Verspätungs-Tipp
const stop = (tips, real) => ({ id: "s1", name: "Ulm", plan: 1e12, at: 0, tips: Object.fromEntries(Object.entries(tips).map(([k, m]) => [k, { m, at: 1 }])), real: real == null ? null : { m: real, at: 2 } });
let sc = T.stopScore(stop({ a: 5, b: 10, c: 20 }, 12));
eq("am nächsten: b (2 daneben)", sc.best, ["b"]);
eq("am weitesten: c (8 daneben)", sc.worst, ["c"]);
eq("kein Volltreffer", sc.exact, false);
sc = T.stopScore(stop({ a: 10, b: 14, c: 12 }, 12));
eq("Volltreffer c", [sc.best, sc.exact], [["c"], true]);
eq("Gleichstand ganz hinten: beide trinken", sc.worst, ["a", "b"]);
sc = T.stopScore(stop({ a: 7 }, 12));
eq("ein Tipp: am nächsten, niemand trinkt", [sc.best, sc.worst], [["a"], []]);
eq("ohne Ergebnis keine Wertung", T.stopScore(stop({ a: 1 }, null)), null);
const s2 = { plan: 1000 * MIN };
eq("Tipps zu 10 Minuten vorher", [T.stopOpen({ ...s2, real: null }, 989 * MIN), T.stopOpen({ ...s2, real: null }, 990 * MIN)], [true, false]);
eq("Verspätung jetzt: 16 Minuten", T.delayNow(s2, 1016 * MIN + 20000), 16);
eq("zu früh zählt als pünktlich", T.delayNow(s2, 995 * MIN), 0);
const d23 = new Date(2026, 11, 12, 23, 0).getTime();
eq("00:30 um 23 Uhr: morgen", T.planFromTime("00:30", d23), new Date(2026, 11, 13, 0, 30).getTime());
eq("22:00 um 23 Uhr: heute", T.planFromTime("22:00", d23), new Date(2026, 11, 12, 22, 0).getTime());
eq("Unsinn ergibt nichts", [T.planFromTime("25:00", d23), T.planFromTime("", d23)], [null, null]);

// Bier-Vorrat
const now = 5000 * MIN;
const beers = {};
for (let i = 0; i < 6; i++) beers["b" + i] = { id: "b" + i, pid: i % 2 ? "x" : "y", at: now - (i * 10 + 5) * MIN };
const trip = { id: "t1", startedAt: now - 60 * MIN, supply: { s1: { id: "s1", n: 20, at: 0 }, s2: { id: "s2", n: 4, at: 0 } }, beers };
eq("Vorrat 24, getrunken 6, übrig 18", [T.supplyOf(trip), T.beersLeft(trip)], [24, 18]);
eq("Tempo 6 pro Stunde", T.beerRate(trip, now), 6);
let fc = T.stockForecast(trip, now, now + 120 * MIN);
eq("reicht 3 Stunden, bis zur Ankunft in 2 Stunden genug", [Math.round((fc.emptyAt - now) / MIN), fc.enough, fc.missing], [180, true, 0]);
fc = T.stockForecast(trip, now, now + 240 * MIN);
eq("Ankunft in 4 Stunden: 6 fehlen", [fc.enough, fc.missing], [false, 6]);
eq("unter 15 Minuten kein Tempo", T.beerRate({ ...trip, startedAt: now - 10 * MIN }, now), null);
eq("Biere je Person", T.beersBy(trip), { y: 3, x: 3 });

// Fragen
const q = { id: "q1", kind: "quiz", q: "?", a: ["r", "f1", "f2", "f3"], ans: { a: { v: 0 }, b: { v: 2 }, c: { v: 0 } } };
eq("Quiz: richtig und daneben", T.quizResult(q), { right: ["a", "c"], wrong: ["b"] });
eq("Antwortreihenfolge ist eine Mischung von 0 bis 3", T.optOrder("q1abc").slice().sort(), [0, 1, 2, 3]);
eq("gleiche Frage, gleiche Reihenfolge", T.optOrder("qX"), T.optOrder("qX"));
const w = { id: "w1", kind: "wwe", q: "?", ans: { a: { v: "c" }, b: { v: "c" }, c: { v: "a" }, d: { v: "b" } } };
eq("Wer würde eher: meiste Stimmen", [T.wweResult(w).top, T.wweResult(w).rows[0].n], [["c"], 2]);
eq("alle geantwortet?", [T.allAnswered({ members: { a: 1, b: 1 } }, { ans: { a: {} } }), T.allAnswered({ members: { a: 1 } }, { ans: { a: {} } })], [false, true]);
// Aussetzen
const tOut = { members: { a: 1, b: 1, c: 1 }, out: { quiz: { c: 9 }, wwe: {} } };
eq("Aussetzer wird beim Quiz nicht abgewartet", T.allAnswered(tOut, { kind: "quiz", ans: { a: {}, b: {} } }), true);
eq("bei Wer würde eher schon", T.allAnswered(tOut, { kind: "wwe", ans: { a: {}, b: {} } }), false);
eq("ohne eine Antwort nie fertig", T.allAnswered({ members: { a: 1 }, out: { quiz: { a: 1 } } }, { kind: "quiz", ans: {} }), false);
eq("Mitspieler ohne Aussetzer", [T.playerIds(tOut, "quiz"), T.playerIds(tOut, "wwe")], [["a", "b"], ["a", "b", "c"]]);
eq("alte Fahrt ohne Liste: niemand setzt aus", T.isOut({ members: { a: 1 } }, "quiz", "a"), false);
eq("Quizfragen: je 4 verschiedene Antworten", FCA_QUIZ.every((x) => x.a.length === 4 && new Set(x.a).size === 4 && x.q.length <= 100), true);
eq("Quizfragen: keine doppelt", new Set(FCA_QUIZ.map((x) => x.q)).size, FCA_QUIZ.length);
eq("Wer würde eher: keine doppelt", new Set(WWE_QUESTIONS).size, WWE_QUESTIONS.length);
eq("genug Fragen für eine lange Fahrt", [FCA_QUIZ.length >= 45, WWE_QUESTIONS.length >= 50], [true, true]);

// Prüfen und Form
const raw = {
  id: "t9", name: "  Bochum   Hbf ", startedAt: 5, members: { p1: 1, "bad id!": 1 },
  supply: { s1: { n: 24, at: 1 }, s2: { n: 0 } }, beers: { b1: { pid: "p1", at: 3 }, b2: { pid: "" } },
  stops: { st1: { name: "Ulm", plan: 99, tips: { p1: { m: 5 }, p2: { m: -3 } }, real: { m: 7 } }, st2: { name: "", plan: 5 } },
  qs: { q1: { kind: "quiz", q: "Frage", a: ["a", "b", "c", "d"], ans: { p1: { v: 2 }, p2: { v: 9 } } }, q2: { kind: "quiz", q: "kaputt", a: ["a"] }, q3: { kind: "wwe", q: "Wer?", ans: { p1: { v: "p2" } } } },
  cur: { quiz: "q2", wwe: "q3" }, maex: { m1: { pid: "p1", n: 2 } }
};
const t = T.normTrip(raw);
eq("Name aufgeräumt", t.name, "Bochum Hbf");
eq("ungültige Mitfahrer raus", Object.keys(t.members), ["p1"]);
eq("Vorrat 0 zählt nicht", Object.keys(t.supply), ["s1"]);
eq("Bier ohne Person raus", Object.keys(t.beers), ["b1"]);
eq("Station ohne Name raus, Tipp unter 0 raus", [Object.keys(t.stops), Object.keys(t.stops.st1.tips), t.stops.st1.real.m], [["st1"], ["p1"], 7]);
eq("Quiz mit einer Antwort raus, Antwort 9 raus", [Object.keys(t.qs).sort(), Object.keys(t.qs.q1.ans)], [["q1", "q3"], ["p1"]]);
eq("alte Einzelfragen bleiben (ohne Runde), cur fällt weg", [t.qs.q1.set, t.cur, t.sets], [undefined, undefined, {}]);
eq("Mäxchen-Niederlage", T.maexLosses(t), { p1: 1 });
eq("Aussetz-Liste geprüft", T.normTrip({ ...raw, out: { quiz: { p1: 5, "bad id!": 1 }, wwe: "x", foo: { p2: 1 } } }).out, { quiz: { p1: 5 }, wwe: {} });
eq("ohne Liste: leer", t.out, { quiz: {}, wwe: {} });
eq("ohne Kennung keine Fahrt", T.normTrip({ name: "x" }), null);
const tab = T.tripTable(t).find((r) => r.pid === "p1");
eq("Bilanz p1", [tab.beers, tab.maex], [1, 1]);

// Zusammenführen: zwei Handys gleichzeitig
const comp = (trip) => sharedOf(normComp({ id: "c1", name: "FCA", players: [{ id: "p1", name: "A" }, { id: "p2", name: "B" }], trip }, "FCA", true));
const base = { id: "t1", name: "Bochum", startedAt: 100, members: { p1: 1, p2: 1 }, supply: {}, beers: {}, stops: { s1: { id: "s1", name: "Ulm", plan: 1e12, at: 1, tips: {}, real: null } },
  qs: { q1: { id: "q1", kind: "quiz", q: "Frage", a: ["a", "b", "c", "d"], at: 1, end: null, ans: {} } }, cur: { quiz: "q1", wwe: null }, maex: {} };
const B = comp(base);
const L = comp({ ...base, beers: { b1: { id: "b1", pid: "p1", at: 5 } }, stops: { s1: { ...base.stops.s1, tips: { p1: { m: 5, at: 5 } } } }, qs: { q1: { ...base.qs.q1, ans: { p1: { v: 0, at: 5 } } } } });
const R = comp({ ...base, beers: { b2: { id: "b2", pid: "p2", at: 6 } }, stops: { s1: { ...base.stops.s1, tips: { p2: { m: 15, at: 6 } } } }, qs: { q1: { ...base.qs.q1, ans: { p2: { v: 1, at: 6 } } } } });
let m = merge3(B, L, R);
eq("kein Zusammenstoß", m.conflict, false);
eq("beide Biere da", Object.keys(m.value.trip.beers).sort(), ["b1", "b2"]);
eq("beide Tipps da", Object.keys(m.value.trip.stops.s1.tips).sort(), ["p1", "p2"]);
eq("beide Antworten da", Object.keys(m.value.trip.qs.q1.ans).sort(), ["p1", "p2"]);
// Hier beendet, dort ein Bier: beides bleibt
m = merge3(B, comp({ ...base, endedAt: 900 }), R);
eq("Fahrt beendet und Bier von dort", [m.value.trip.endedAt, Object.keys(m.value.trip.beers)], [900, ["b2"]]);
// Zwei verschiedene neue Fahrten: die später gestartete gilt, nichts vermischt
const newer = { ...base, id: "t2", startedAt: 500, beers: {} };
m = merge3(B, comp(newer), R);
eq("neue Fahrt hier schlägt alte dort", [m.value.trip.id, Object.keys(m.value.trip.beers)], ["t2", []]);
m = merge3(B, L, comp(newer));
eq("neue Fahrt dort schlägt alte hier", [m.value.trip.id, Object.keys(m.value.trip.beers)], ["t2", []]);
// Bier hier gelöscht (zurückgenommen), dort unverändert: bleibt weg
const B2 = comp({ ...base, beers: { b1: { id: "b1", pid: "p1", at: 5 } } });
m = merge3(B2, comp(base), comp({ ...base, beers: { b1: { id: "b1", pid: "p1", at: 5 } }, members: { p1: 1, p2: 1, p3: 7 } }));
eq("zurückgenommenes Bier bleibt weg", Object.keys(m.value.trip.beers), []);
// Zwei Handys: hier setzt p1 aus, dort p2; dort spielt p3 wieder mit
const B3 = comp({ ...base, out: { quiz: { p3: 1 }, wwe: {} } });
m = merge3(B3, comp({ ...base, out: { quiz: { p3: 1, p1: 5 }, wwe: {} } }), comp({ ...base, out: { quiz: {}, wwe: { p2: 6 } } }));
eq("Aussetzen von zwei Handys zusammengeführt", [m.conflict, m.value.trip.out], [false, { quiz: { p1: 5 }, wwe: { p2: 6 } }]);
// Fahrt und Drehen gleichzeitig: kein Zusammenstoß
const withRound = (trip) => sharedOf(normComp({ id: "c1", name: "FCA", players: [{ id: "p1", name: "A" }, { id: "p2", name: "B" }], trip,
  round: { id: "r1", startedAt: 1, pot: [{ id: "p1", name: "A" }, { id: "p2", name: "B" }], picks: [] } }, "FCA", true));
m = merge3(withRound(base), withRound(L.trip), withRound(R.trip));
eq("Zugfahrt neben laufender Runde", [m.conflict, Object.keys(m.value.trip.beers).length], [false, 2]);

// Fragerunden (seit 1.17.0): feste Runden, jeder geht selbst weiter
const QP = FCA_QUIZ.map((x) => ({ q: x.q, a: x.a })), WP = WWE_QUESTIONS.map((q) => ({ q }));
const r1 = T.setQuestions("tA", "quiz", 1, QP);
eq("Runde hat 10 Fragen, alle verschieden", [r1.length, new Set(r1.map((x) => x.q)).size], [10, 10]);
eq("gleiche Fahrt, gleiche Runde: dieselben Fragen", T.setQuestions("tA", "quiz", 1, QP), r1);
eq("andere Fahrt: andere Mischung", JSON.stringify(T.setQuestions("tB", "quiz", 1, QP)) !== JSON.stringify(r1), true);
const all10 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((k) => T.setQuestions("tA", "quiz", k, QP).map((x) => x.q));
eq("10 Runden: jede der 100 Quizfragen genau einmal", new Set(all10).size, FCA_QUIZ.length);
eq("Wer würde eher: 6 Runden ohne Wiederholung", new Set([1, 2, 3, 4, 5, 6].flatMap((k) => T.setQuestions("tA", "wwe", k, WP).map((x) => x.q))).size, 60);
const mk = () => ({ id: "tA", members: { a: 1, b: 1, c: 1 }, out: { quiz: {}, wwe: {} }, sets: {}, qs: {} });
let tq = mk();
const set1 = T.startSet(tq, "quiz", QP, 100);
eq("Runde 1 angelegt: quiz1 mit Fragen quiz1-1 bis quiz1-10", [set1.id, Object.keys(tq.qs).length, tq.qs["quiz1-3"].n, tq.qs["quiz1-3"].q], ["quiz1", 10, 3, r1[2].q]);
eq("solange sie läuft, keine zweite", T.startSet(tq, "quiz", QP, 101), null);
const st = (pid, seen) => { const x = T.stepOf(tq, T.curSet(tq, "quiz"), pid, new Set(seen || [])); return [x.phase, x.q && x.q.n]; };
eq("a ist bei Frage 1 dran", st("a"), ["ask", 1]);
tq.qs["quiz1-1"].ans.a = { v: 0, at: 1 };
eq("a hat geantwortet: wartet", st("a"), ["wait", 1]);
eq("b ist noch dran, Frage 2 gibt es für niemanden", [st("b"), st("c")], [["ask", 1], ["ask", 1]]);
eq("noch nicht alle", [T.allAnswered(tq, tq.qs["quiz1-1"]), T.missing(tq, tq.qs["quiz1-1"])], [false, ["b", "c"]]);
tq.qs["quiz1-1"].ans.b = { v: 2, at: 2 };
tq.qs["quiz1-1"].ans.c = { v: 0, at: 3 };
eq("alle durch", T.allAnswered(tq, tq.qs["quiz1-1"]), true);
tq.qs["quiz1-1"].end = 5;
eq("aufgelöst: Auflösung bleibt stehen, bis man weitergeht", st("a"), ["reveal", 1]);
eq("nach „Weiter“: Frage 2", st("a", ["quiz1-1"]), ["ask", 2]);
eq("b sieht die Auflösung noch", st("b"), ["reveal", 1]);
tq.out.quiz.c = 9;
eq("c setzt aus: schaut zu, sieht aber die letzte Auflösung", [st("c"), st("c", ["quiz1-1"])], [["reveal", 1], ["watch", 2]]);
tq.qs["quiz1-2"].ans.a = { v: 1, at: 6 };
tq.qs["quiz1-2"].end = 7;   // „Nicht mehr warten“: b hat nicht geantwortet
eq("b nicht geantwortet, aber die zuletzt aufgelöste Frage wird gezeigt", st("b", ["quiz1-1"]), ["reveal", 2]);
eq("dann Frage 3", st("b", ["quiz1-1", "quiz1-2"]), ["ask", 3]);
eq("niemand bekannt: zuschauen", st(null, ["quiz1-1", "quiz1-2"]), ["watch", 3]);
tq.qs["quiz1-3"].ans.a = { v: 0, at: 8 }; tq.qs["quiz1-3"].end = 9;
eq("ältere Frage ohne eigene Antwort wird übersprungen, die letzte gezeigt", st("b", ["quiz1-1"]), ["reveal", 3]);
tq.sets.quiz1.endedAt = 50;
eq("Runde beendet: Ergebnis", st("a", ["quiz1-1", "quiz1-2", "quiz1-3"]), ["done", 3]);
eq("Ergebnis der Runde (gleich viele: bessere Quote vorn)", T.setTable(tq, tq.sets.quiz1).map((r) => [r.pid, r.n, r.of]), [["a", 2, 3], ["c", 1, 1], ["b", 0, 1]]);
eq("danach Runde 2", [T.startSet(tq, "quiz", QP, 200).id, T.curSet(tq, "quiz").k, Object.keys(tq.qs).length], ["quiz2", 2, 20]);
eq("Prüfen: Runde und Fragen bleiben erhalten", (() => { const n = T.normTrip({ ...tq, startedAt: 1 }); return [Object.keys(n.sets), n.qs["quiz2-4"].set, n.qs["quiz2-4"].n]; })(), [["quiz1", "quiz2"], "quiz2", 4]);
eq("Prüfen: Runde mit falscher Kennung fliegt raus, ihre Fragen zählen als alte",
  (() => { const n = T.normTrip({ ...tq, startedAt: 1, sets: { quizX: { kind: "quiz", k: 1 } } }); return [Object.keys(n.sets), n.qs["quiz1-1"].set]; })(), [[], undefined]);
// Zwei Handys starten gleichzeitig die nächste Runde: dieselbe Runde, kein Zusammenstoß, nichts doppelt
const baseT = { ...mk(), name: "", startedAt: 1, supply: {}, beers: {}, stops: {}, maex: {} };
const lT = JSON.parse(JSON.stringify(baseT)), rT = JSON.parse(JSON.stringify(baseT));
T.startSet(lT, "quiz", QP, 300); lT.qs["quiz1-1"].ans.a = { v: 0, at: 301 };
T.startSet(rT, "quiz", QP, 305); rT.qs["quiz1-1"].ans.b = { v: 1, at: 306 };
m = merge3(comp(baseT), comp(lT), comp(rT));
eq("gleichzeitig gestartet: eine Runde, 10 Fragen, beide Antworten", [m.conflict, Object.keys(m.value.trip.sets), Object.keys(m.value.trip.qs).length, Object.keys(m.value.trip.qs["quiz1-1"].ans).sort()],
  [false, ["quiz1"], 10, ["a", "b"]]);

console.log(fails ? `\n${fails} Prüfungen fehlgeschlagen` : "\nAlle Prüfungen bestanden");
process.exit(fails ? 1 : 0);
