// Auswertungen über eine Meisterschaft, ohne Bildschirm: Runden, Bierholer, Champion, Statistik-Tabelle, Bier-Saldo,
// Biertempo, Tippkönig, frühere Spieler. Jede Funktion bekommt die Meisterschaft (c) mitgegeben.
// Aus js/app.js ausgelagert (1.14.0, Durchsicht 07.12.2026); geprüft mit tests/statistik.mjs.
import { PALETTE } from "./store.js";
import * as TP from "./tipp.js";
import { dayStart, dayKeyOf, dayTs, seasonStartOf, seasonEndOf, todayKey } from "./util.js";

export function allRounds(c) {
  const map = new Map();
  for (const r of c.rounds) map.set(r.id, r);
  for (const r of c.pending) if (!map.has(r.id)) map.set(r.id, r);
  if (c.round && !map.has(c.round.id)) map.set(c.round.id, c.round);
  return [...map.values()];
}
export function infoOf(c, id, round) {
  const r = c.players.find((p) => p.id === id);
  if (r) return r;
  const sources = [round, c.round, ...c.pending, c.lastDone, ...c.rounds.slice().reverse()].filter(Boolean);
  for (const src of sources) {
    const p = src.pot.find((x) => x.id === id);
    if (p) return p;
  }
  const d = c.debts.find((x) => x.playerId === id);
  if (d) return { id, name: d.name, color: d.color };
  return { id, name: "?", color: PALETTE[0] };
}
// Jedes Mal, wenn jemand dran war (auch als Bierschuld oder verlorenes Finale)
export function duties(rounds) {
  const ev = [];
  for (const r of rounds) {
    for (const k of r.picks) if (!k.free) ev.push({ id: k.id, at: k.at, absent: k.absent });
    if (r.final && r.final.loser) ev.push({ id: r.final.loser, at: r.final.endedAt || r.startedAt, absent: r.final.forfeit });
  }
  return ev;
}
export function roundAt(c, ts) {
  return allRounds(c).find((r) => r.startedAt <= ts && !(r.final && r.final.endedAt && r.final.endedAt < ts)) || c.round;
}
// Tatsächlich geholte Biere: Ziehung mit Anwesenheit, verlorenes Finale, eingelöste Bierschuld
export function fetchRecords(c) {
  const rec = [];
  for (const r of allRounds(c)) {
    for (const k of r.picks) if (!k.absent && !k.free && k.beers) rec.push({ id: k.id, at: k.at, beers: k.beers, round: r });
    const f = r.final;
    if (f && f.loser && !f.forfeit && f.beers) rec.push({ id: f.loser, at: f.endedAt, beers: f.beers, round: r });
  }
  for (const d of c.debts) if (d.settledAt && d.beers) rec.push({ id: d.playerId, at: d.settledAt, beers: d.beers, round: roundAt(c, d.settledAt) });
  return rec;
}
export function champion(c) {
  const last = c.rounds[c.rounds.length - 1];
  if (!last) return null;
  const id = last.final.winner;
  return { id, info: infoOf(c, id, last), since: last.final.endedAt || last.startedAt, round: last };
}
export const titlesOf = (c, id) => c.rounds.filter((r) => r.final.winner === id).length;
export function streakOf(c, id) {
  let n = 0;
  for (let i = c.rounds.length - 1; i >= 0 && c.rounds[i].final.winner === id; i--) n++;
  return n;
}
export function computeTable(c, from) {
  const t = from;
  const map = new Map();
  const entry = (id, r) => {
    if (!map.has(id)) {
      const i = infoOf(c, id, r);
      map.set(id, { id, name: i.name, color: i.color, guest: !!i.guest, got: 0, titles: 0, finals: 0 });
    }
    return map.get(id);
  };
  let roundsDone = 0, got = 0, first = null;
  for (const r of allRounds(c)) {
    for (const k of r.picks) {
      if (k.at < t) continue;
      if (k.free) { entry(k.id, r).titles++; continue; }   // Gastsieg zählt bei Gästen als Titel
      entry(k.id, r).got++;
      got++;
    }
    const f = r.final;
    if (f && f.winner && (f.endedAt || 0) >= t) {
      roundsDone++;
      if (first == null || r.startedAt < first) first = r.startedAt;
      entry(f.winner, r).titles++;
      entry(f.loser, r).got++;
      got++;
      entry(f.a, r).finals++;
      entry(f.b, r).finals++;
    }
  }
  const rows = [...map.values()].sort((a, b) => b.got - a.got || a.titles - b.titles || a.name.localeCompare(b.name, "de"));
  return { rows, roundsDone, got, first };
}
// Wer war bei diesem Bier da, wer aus der Runde fehlte? Gemerkte Anwesenheit des Abends; für Abende davor: alle Stammspieler
// der Runde außer denen, die an dem Abend als fehlend gezogen wurden, dazu Gäste, die an dem Abend dran waren.
export function recipientsMaker(c) {
  const byDay = new Map();
  for (const r of allRounds(c)) {
    for (const k of r.picks) {
      const d = dayKeyOf(k.at);
      if (!byDay.has(d)) byDay.set(d, { absent: new Set(), guests: new Set() });
      const e = byDay.get(d);
      if (k.absent) e.absent.add(k.id);
      else if ((r.pot.find((p) => p.id === k.id) || {}).guest) e.guests.add(k.id);
    }
    const f = r.final;
    if (f && f.forfeit && f.loser && f.endedAt) {
      const d = dayKeyOf(f.endedAt);
      if (!byDay.has(d)) byDay.set(d, { absent: new Set(), guests: new Set() });
      byDay.get(d).absent.add(f.loser);
    }
  }
  return (x) => {
    const day = dayKeyOf(x.at);
    const log = c.presenceLog && c.presenceLog[day];
    const base = x.round ? x.round.pot : c.players.filter((p) => !p.guest && p.active);
    const ids = new Set();
    if (log && log.length) log.forEach((id) => ids.add(id));
    else {
      const e = byDay.get(day) || { absent: new Set(), guests: new Set() };
      for (const p of base) if (!p.guest && !e.absent.has(p.id)) ids.add(p.id);
      e.guests.forEach((id) => ids.add(id));
    }
    ids.add(x.id);   // wer holt, ist da
    const absent = base.filter((p) => !p.guest && !ids.has(p.id)).map((p) => p.id);
    return { ids: [...ids], absent };
  };
}
export function computeSaldo(c, start) {
  const end = seasonEndOf(start);
  const rec = fetchRecords(c).filter((x) => x.at >= start && x.at < end);
  if (!rec.length) return null;
  // Das Spielergebnis bleibt: Wer öfter holen musste, hat verloren, das wird nicht ausgeglichen (Daniel, 05.12.2026).
  // Ausgeglichen wird nur, was nichts mit dem Spiel zu tun hat:
  //  1. Rundengröße: Jedes Mal Holen „kostet“ den Schnitt aller Runden. Wer für viele geholt hat, ist im Plus.
  //     Als Rundengröße zählt die volle Runde (Anwesende plus Fehlende aus dem Topf), damit Fehlen hier nicht doppelt zählt.
  //  2. Fehlen: Wer an einem Abend fehlt, bekommt jedes dort geholte Bier gutgeschrieben (verpasst). Bezahlt haben das die,
  //     die an dem Abend für weniger Leute geholt haben.
  // Saldo = geholt − Schnitt × Anzahl Holen + verpasst. Die Summe aller Salden ist null.
  const who = recipientsMaker(c);
  const map = new Map();
  const row = (id) => {
    if (!map.has(id)) { const i = infoOf(c, id); map.set(id, { id, name: i.name, color: i.color, guest: !!i.guest, given: 0, count: 0, missed: 0 }); }
    return map.get(id);
  };
  let totalFull = 0;
  for (const x of rec) {
    const { ids, absent } = who(x);
    const e = row(x.id);
    e.given += ids.length;
    e.count++;
    totalFull += ids.length + absent.length;
    for (const id of absent) row(id).missed++;
  }
  const avg = totalFull / rec.length;
  const rows = [...map.values()].map((e) => ({ ...e, soll: avg * e.count, diff: e.given - avg * e.count + e.missed }))
    .sort((a, b) => b.diff - a.diff || a.name.localeCompare(b.name, "de"));
  // Ausgleich: wer im Minus ist, gibt denen im Plus Bier aus (gerundet auf ganze Biere)
  const cred = rows.filter((r) => r.diff > 0.05).map((r) => ({ r, left: r.diff }));
  const debt = rows.filter((r) => r.diff < -0.05).map((r) => ({ r, left: -r.diff })).sort((a, b) => b.left - a.left);
  const transfers = [];
  for (const d of debt) {
    for (const c of cred) {
      if (d.left <= 0.05) break;
      if (c.left <= 0.05) continue;
      const amt = Math.min(d.left, c.left);
      d.left -= amt;
      c.left -= amt;
      const n = Math.round(amt);
      if (n >= 1) transfers.push({ from: d.r, to: c.r, n });
    }
  }
  return { avg, count: rec.length, rows, transfers };
}
export function tipGames(c) {
  const byDay = new Map();
  for (const g of c.tippArchive || []) if (g && g.day) byDay.set(g.day, g);
  if (c.tipp && c.tipp.day) byDay.set(c.tipp.day, c.tipp);
  return [...byDay.values()];
}
export function computeTippKing(c, range) {
  const today = todayKey(), s0 = seasonStartOf();
  // Nur Spiele mit mindestens einem Ergebnis zählen (wie beim Joker)
  const games = tipGames(c).filter(TP.isScored).filter((g) => (range === "today" ? g.day === today : range === "season" ? seasonStartOf(dayTs(g.day)) === s0 : true));
  const rows = new Map();
  for (const g of games) {
    for (const pid of Object.keys(g.tips)) {
      const sc = TP.scoreOf(g, pid);
      const p = c.players.find((x) => x.id === pid);
      const t = g.tips[pid];
      const r = rows.get(pid) || { id: pid, name: p ? p.name : t.name, color: p ? p.color : t.color, guest: p ? p.guest : false, games: 0, right: 0, wrong: 0 };
      r.games++;
      r.right += sc.right;
      r.wrong += sc.wrong;
      rows.set(pid, r);
    }
  }
  const quote = (r) => (r.right + r.wrong ? r.right / (r.right + r.wrong) : -1);
  return { games: games.length, rows: [...rows.values()].sort((a, b) => b.right - a.right || quote(b) - quote(a) || a.name.localeCompare(b.name, "de")) };
}
// Alle tatsächlich geholten Biere ab einem Zeitpunkt, zeitlich sortiert
export function beerLog(c, from = 0) {
  const out = [];
  for (const r of allRounds(c)) {
    for (const k of r.picks) if (!k.absent && !k.free && k.at >= from) out.push({ id: k.id, at: k.at });
    const f = r.final;
    if (f && f.loser && !f.forfeit && f.endedAt && f.endedAt >= from) out.push({ id: f.loser, at: f.endedAt });
  }
  for (const d of c.debts) if (d.settledAt && d.settledAt >= from) out.push({ id: d.playerId, at: d.settledAt });
  return out.sort((a, b) => a.at - b.at);
}
// Abstände zwischen zwei Bieren am selben Abend
export function gapsOf(log) {
  const g = [];
  for (let i = 1; i < log.length; i++) {
    if (dayStart(log[i].at) !== dayStart(log[i - 1].at)) continue;
    g.push({ ms: log[i].at - log[i - 1].at, at: log[i].at, id: log[i].id });
  }
  return g;
}
// Früher schon dabei? Sucht den Namen in Runden, Schulden, Jokern und Tipps (neuester Eintrag zuerst).
export function formerPlayer(c, name) {
  const key = name.toLowerCase();
  const taken = new Set(c.players.map((p) => p.id));
  const hit = (x) => x && x.name && x.name.toLowerCase() === key && x.id && !taken.has(x.id);
  const rounds = [c.round, ...c.pending, c.lastDone, ...c.rounds.slice().reverse()].filter(Boolean);
  for (const r of rounds) {
    const p = r.pot.find(hit);
    if (p) return { id: p.id, color: p.color };
  }
  for (const d of c.debts.slice().reverse()) if (hit({ ...d, id: d.playerId })) return { id: d.playerId, color: d.color };
  for (const j of (c.jokers || []).slice().reverse()) if (hit({ ...j, id: j.playerId })) return { id: j.playerId, color: j.color };
  for (const g of tipGames(c).slice().sort((a, b) => (a.day < b.day ? 1 : -1))) {
    for (const pid of Object.keys(g.tips)) if (hit({ ...g.tips[pid], id: pid })) return { id: pid, color: g.tips[pid].color };
  }
  return null;
}
export function guestLastSeen(c, id) {
  let t = 0;
  const bump = (x) => { if (x > t) t = x; };
  const p = c.players.find((x) => x.id === id);
  if (p && p.addedAt) bump(p.addedAt);
  if (c.presence && c.presence.ids.includes(id)) bump(dayTs(c.presence.day));
  for (const [d, ids] of Object.entries(c.presenceLog || {})) if (ids.includes(id)) bump(dayTs(d));
  for (const r of allRounds(c)) {
    if (r.pot.some((x) => x.id === id)) bump(r.startedAt);
    for (const k of r.picks) if (k.id === id) bump(k.at);
  }
  for (const g of tipGames(c)) if (g.tips[id]) bump(g.tips[id].at || dayTs(g.day));
  // Zugfahrt (js/trip.js): Mitfahren zählt als da, eine laufende Fahrt als heute
  const tr = c.trip;
  if (tr && tr.members && tr.members[id]) bump(tr.endedAt || Date.now());
  if (tr && tr.beers) for (const b of Object.values(tr.beers)) if (b && b.pid === id) bump(b.at);
  return t;
}
// Wer hat gedreht? (seit 1.15.0) Je Spieler: Drehs und wie oft er sich dabei selbst gezogen hat.
// Ohne Angabe (Handy ohne „Das bin ich“ oder ältere Ziehungen) wird nur gezählt. Gastsieg ist kein Dreh.
export function spinners(c, from = 0) {
  const map = new Map();
  let unknown = 0;
  for (const r of allRounds(c)) {
    for (const k of r.picks) {
      if (k.free || k.at < from) continue;
      if (!k.by) { unknown++; continue; }
      if (!map.has(k.by)) {
        const i = infoOf(c, k.by, r);
        map.set(k.by, { id: k.by, name: i.name, color: i.color, guest: !!i.guest, spins: 0, self: 0 });
      }
      const e = map.get(k.by);
      e.spins++;
      if (k.id === k.by) e.self++;
    }
  }
  const rows = [...map.values()].sort((a, b) => b.spins - a.spins || a.name.localeCompare(b.name, "de"));
  return { rows, unknown };
}
