// Auswertungen ohne Browser (js/stats.js, seit 1.14.0 aus js/app.js ausgelagert). Start im Projektordner: node tests/statistik.mjs
const ST = await import("../js/stats.js");
let fails = 0;
const s = (v) => JSON.stringify(v);
const t = (name, got, want) => { const ok = s(got) === s(want); if (!ok) fails++; console.log((ok ? "ok   " : "FEHLER ") + name + (ok ? "" : "\n  bekommen " + s(got) + "\n  erwartet " + s(want))); };
const round1 = (x) => Math.round(x * 10) / 10;

// Feste Abende mitten in einer Saison (lokale Zeit, 20 Uhr)
const at = (d, min = 0) => new Date(2026, 10, d, 20, min).getTime();
const P = (id, name, guest = false) => ({ id, name, color: "#c8102e", active: !guest, guest });
const players = [P("pa", "Anton"), P("pb", "Berta"), P("pc", "Carl"), P("pd", "Dora"), P("pe", "Emil"), P("pf", "Fritz")];
const gustl = P("gg", "Gustl", true);
const pot = players.concat([gustl]);
const pick = (id, when, extra = {}) => ({ id, at: when, absent: false, beers: 5, debtId: null, ...extra });
const comp = (o = {}) => ({ players, round: null, rounds: [], pending: [], debts: [], lastDone: null, presence: null, presenceLog: {}, tipp: null, tippArchive: [], jokers: [], ...o });

// ---------- Bier-Saldo: dasselbe Beispiel wie tests/saldo.py ----------
// Abend 1 (10.11., ohne Liste): Dora fehlt (Schuld), Anton und Berta holen. Abend 2 (14.11., Liste ohne Emil und Fritz):
// Carl und Gustl holen, Dora löst ihre Schuld ein. Schnitt 6,6. Verpasst: Dora 2, Emil 3, Fritz 3.
{
  const c = comp({
    round: { id: "r1", startedAt: at(10), pot, final: null, picks: [
      pick("pd", at(10, 1), { absent: true, beers: null, debtId: "dd1" }), pick("pa", at(10, 2), { beers: 3 }), pick("pb", at(10, 3), { beers: 3 }),
      pick("pc", at(14, 1)), pick("gg", at(14, 2))] },
    debts: [{ id: "dd1", playerId: "pd", at: at(10, 1), roundId: "r1", reason: "pick", name: "Dora", color: "#7b3fa0", settledAt: at(14, 3), beers: 6 }],
    presenceLog: { "2026-11-14": ["pa", "pb", "pc", "pd", "gg"] }
  });
  const res = ST.computeSaldo(c, new Date(2026, 6, 1).getTime());
  const by = Object.fromEntries(res.rows.map((r) => [r.name, round1(r.diff)]));
  t("Saldo wie in tests/saldo.py", by, { Emil: 3, Fritz: 3, Dora: 0.4, Anton: -1.6, Berta: -1.6, Carl: -1.6, Gustl: -1.6 });
  t("Saldo: Schnitt 6,6 bei 5 Mal Holen", [round1(res.avg), res.count], [6.6, 5]);
  t("Saldo: Summe aller Salden ist null", round1(res.rows.reduce((a, r) => a + r.diff, 0)), 0);
  t("Saldo: Verpasste Biere", Object.fromEntries(res.rows.filter((r) => r.missed).map((r) => [r.name, r.missed])), { Emil: 3, Fritz: 3, Dora: 2 });
  t("Andere Saison: nichts", ST.computeSaldo(c, new Date(2025, 6, 1).getTime()), null);
}

// ---------- Statistik-Tabelle, Champion, Biertempo ----------
{
  const done = (id, d, picks, w, l, extra = {}) => ({ id, startedAt: at(d), pot, picks, final: { a: w, b: l, first: w, shots: [], winner: w, loser: l, endedAt: at(d, 50), forfeit: false, postponed: false, beers: 4, ...extra } });
  const c = comp({ rounds: [
    done("r1", 3, [pick("pc", at(3, 10)), pick("gg", at(3, 20), { free: true, beers: null })], "pa", "pb"),
    done("r2", 5, [pick("pd", at(5, 10), { absent: true, beers: null }), pick("pc", at(5, 12))], "pa", "pc", { forfeit: true, beers: null }),
  ] });
  const tab = Object.fromEntries(ST.computeTable(c, 0).rows.map((r) => [r.name, [r.got, r.titles, r.finals]]));
  t("Tabelle: geholt, Titel, Finale (Gastsieg zählt als Titel, nicht als Bier)", tab,
    { Carl: [3, 0, 1], Berta: [1, 0, 1], Dora: [1, 0, 0], Gustl: [0, 1, 0], Anton: [0, 2, 2] });   // gleich oft geholt: weniger Titel zuerst
  t("Tabelle ab dem 4.11.: nur die zweite Runde", ST.computeTable(c, at(4)).roundsDone, 1);
  t("Champion: Sieger der letzten Runde", [ST.champion(c).id, ST.titlesOf(c, "pa"), ST.streakOf(c, "pa")], ["pa", 2, 2]);
  const log = ST.beerLog(c, 0).map((x) => x.id);
  t("Biertempo: nur wirklich geholte Biere (ohne Gastsieg, Schuld, kampflos)", log, ["pc", "pb", "pc"]);
  t("Biertempo: Abstände nur am selben Abend", ST.gapsOf(ST.beerLog(c, 0)).map((g) => g.ms / 60000), [40]);
  t("Bierholer insgesamt (duties)", ST.duties(c.rounds).map((d) => d.id), ["pc", "pb", "pd", "pc", "pc"]);
}

// ---------- Wer hat gedreht? (seit 1.15.0) ----------
{
  const c = comp({ round: { id: "r1", startedAt: at(3), pot, final: null, picks: [
    pick("pa", at(3, 1), { by: "pb" }), pick("pb", at(3, 2), { by: "pb" }), pick("pc", at(3, 3), { by: "pa" }),
    pick("pd", at(3, 4)), pick("gg", at(3, 5), { free: true, beers: null, by: "pa" }), pick("pe", at(9, 1), { by: "pb" })] } });
  const res = ST.spinners(c, 0);
  t("Am Rad: Drehs und sich selbst gezogen (Gastsieg ist kein Dreh)", res.rows.map((r) => [r.name, r.spins, r.self]), [["Berta", 3, 1], ["Anton", 1, 0]]);
  t("Am Rad: ohne Angabe gezählt", res.unknown, 1);
  t("Am Rad: Zeitraum ab dem 5.11.", ST.spinners(c, at(5)).rows.map((r) => [r.name, r.spins]), [["Berta", 1]]);
}

// ---------- Namen und frühere Spieler ----------
{
  const c = comp({
    players: players.slice(0, 2),
    rounds: [{ id: "r1", startedAt: at(2), pot: [P("pa", "Anton"), P("pb", "Berta"), { ...gustl, color: "#3d5a80" }], picks: [pick("gg", at(2, 5))],
      final: { a: "pa", b: "pb", first: "pa", shots: [], winner: "pa", loser: "pb", endedAt: at(2, 9), forfeit: false, postponed: false, beers: 2 } }],
    debts: [{ id: "d1", playerId: "px", at: at(1), roundId: null, reason: "pick", name: "Xaver", color: "#455a64", settledAt: null, beers: null }],
    presenceLog: { "2026-11-07": ["pa", "gg"] },
    tippArchive: [{ day: "2026-11-20", match: null, tips: { gg: { first: "fca", early: "yes", half: "no", at: at(20), name: "Gustl", color: "#3d5a80" } }, results: {}, liveSays: {}, locked: null, patron: {}, seen: {} }]
  });
  t("Name aus dem Topf einer alten Runde", ST.infoOf(c, "gg").name, "Gustl");
  t("Name aus einer Bierschuld", ST.infoOf(c, "px").name, "Xaver");
  t("Unbekannt", ST.infoOf(c, "zz").name, "?");
  t("Früherer Spieler: alte Kennung und Farbe (Groß-/Kleinschreibung egal)", ST.formerPlayer(c, "gUSTL"), { id: "gg", color: "#3d5a80" });
  t("Wer im Kader ist, ist kein früherer Spieler", ST.formerPlayer(c, "anton"), null);
  t("Zuletzt gesehen: Tipp am 20.11. ist das Neueste", ST.guestLastSeen(c, "gg"), at(20));
  t("Zuletzt gesehen: nie da", ST.guestLastSeen(c, "zz"), 0);
  c.trip = { id: "t1", startedAt: at(25), endedAt: at(25, 90), members: { zz: at(25) }, beers: { b1: { id: "b1", pid: "gg", at: at(25, 30) } } };
  t("Zugfahrt: Mitfahren zählt als da", ST.guestLastSeen(c, "zz"), at(25, 90));
  t("Zugfahrt: Bier auf der Fahrt zählt als da", ST.guestLastSeen(c, "gg"), at(25, 30));
}

console.log(fails ? `${fails} FEHLER` : "Alle Prüfungen bestanden");
process.exitCode = fails ? 1 : 0;
