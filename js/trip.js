// Zugfahrt: Datenmodell und Regeln, ohne Oberfläche (Oberfläche in js/zug.js).
// Eine Zugfahrt gehört zur Meisterschaft (Feld trip) und wird über den gemeinsamen Stand geteilt.
//
// trip = {
//   id, name (Ziel), startedAt, endedAt,
//   members: {Spieler-id: Zeit},                Mitfahrer
//   supply:  {id: {id, n, at}},                 Biervorrat: Start und Nachschub (einzeln, damit nichts verloren geht)
//   beers:   {id: {id, pid, at}},               getrunkene Biere, jedes einzeln
//   stops:   {id: {id, name, plan, at, tips: {pid: {m, at}}, real: {m, at} | null}}   Verspätungs-Tipp je Station
//   qs:      {id: {id, kind: quiz|wwe, q, a, at, end, ans: {pid: {v, at}}}}          Quiz- und Wer-würde-eher-Fragen
//   cur:     {quiz: id | null, wwe: id | null}  gerade offene Frage je Spiel
//   maex:    {id: {id, pid, at, n}}             verlorene Mäxchen-Runden (n = Schlucke)
//   out:     {quiz: {pid: Zeit}, wwe: {pid: Zeit}}  wer bei Quiz bzw. Wer würde eher aussetzt (seit 1.14.0)
// }
// Alles, was mehrere Handys gleichzeitig ändern können, steht als Objekt mit eigener id. So gehen beim
// Zusammenführen (js/sync.js, mergeTrip) keine gleichzeitigen Biere, Tipps oder Antworten verloren.

export const MAX_TRIP_NAME = 24;
export const MAX_STOP_NAME = 24;
export const LOCK_BEFORE = 10 * 60000;      // Verspätungs-Tipp: bis 10 Minuten vor der geplanten Ankunft
export const MAX_DELAY = 600;              // Minuten
const MIN = 60000, HOUR = 60 * MIN;
const ID = /^[A-Za-z0-9_-]{1,48}$/;
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v) => (typeof v === "number" && isFinite(v) ? v : Number(v));
const ts = (v) => { const n = num(v); return isFinite(n) && n > 0 ? n : 0; };
const int = (v, lo, hi) => { const n = Math.round(num(v)); return isFinite(n) && n >= lo && n <= hi ? n : null; };
export const cleanText = (v, max) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);

/* ---------- Prüfen und in Form bringen ---------- */
// Nimmt nur gültige Einträge; bei zu vielen bleiben die neuesten
function eachValid(raw, fn, max) {
  const out = {};
  if (!isObj(raw)) return out;
  const list = [];
  for (const [k, v] of Object.entries(raw)) {
    if (!ID.test(k) || !isObj(v)) continue;
    const x = fn(k, v);
    if (x) list.push([k, x]);
  }
  list.sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
  for (const [k, x] of list.slice(-max)) out[k] = x;
  return out;
}
function normAns(raw, kind) {
  return eachValid(raw, (k, v) => {
    const at = ts(v.at);
    if (kind === "quiz") { const n = int(v.v, 0, 3); return n == null ? null : { v: n, at }; }
    return ID.test(String(v.v || "")) ? { v: String(v.v), at } : null;
  }, 40);
}
export function normTrip(raw) {
  if (!isObj(raw) || !ID.test(String(raw.id || ""))) return null;
  const t = {
    id: String(raw.id),
    name: cleanText(raw.name, MAX_TRIP_NAME),
    startedAt: ts(raw.startedAt) || Date.now(),
    endedAt: ts(raw.endedAt) || null,
    members: {},
    supply: eachValid(raw.supply, (k, v) => { const n = int(v.n, 1, 500); return n ? { id: k, n, at: ts(v.at) } : null; }, 60),
    beers: eachValid(raw.beers, (k, v) => (ID.test(String(v.pid || "")) ? { id: k, pid: String(v.pid), at: ts(v.at) } : null), 1500),
    stops: eachValid(raw.stops, (k, v) => {
      const name = cleanText(v.name, MAX_STOP_NAME), plan = ts(v.plan);
      if (!name || !plan) return null;
      const tips = eachValid(v.tips, (pid, x) => { const m = int(x.m, 0, MAX_DELAY); return m == null ? null : { m, at: ts(x.at) }; }, 40);
      const rm = isObj(v.real) ? int(v.real.m, 0, MAX_DELAY) : null;
      return { id: k, name, plan, at: ts(v.at), tips, real: rm == null ? null : { m: rm, at: ts(v.real.at) } };
    }, 40),
    qs: eachValid(raw.qs, (k, v) => {
      const kind = v.kind === "wwe" ? "wwe" : v.kind === "quiz" ? "quiz" : null;
      const q = cleanText(v.q, 160);
      if (!kind || !q) return null;
      const o = { id: k, kind, q, at: ts(v.at), end: ts(v.end) || null, ans: normAns(v.ans, kind) };
      if (kind === "quiz") {
        const a = Array.isArray(v.a) ? v.a.map((x) => cleanText(x, 48)).filter(Boolean) : [];
        if (a.length !== 4) return null;
        o.a = a;
      }
      return o;
    }, 400),
    cur: { quiz: null, wwe: null },
    maex: eachValid(raw.maex, (k, v) => (ID.test(String(v.pid || "")) ? { id: k, pid: String(v.pid), at: ts(v.at), n: int(v.n, 1, 3) || 1 } : null), 600),
    out: { quiz: {}, wwe: {} }
  };
  if (isObj(raw.out)) {
    for (const k of ["quiz", "wwe"]) {
      if (!isObj(raw.out[k])) continue;
      for (const [pid, at] of Object.entries(raw.out[k])) if (ID.test(pid)) t.out[k][pid] = ts(at) || 1;
    }
  }
  if (isObj(raw.members)) {
    for (const [pid, at] of Object.entries(raw.members)) if (ID.test(pid)) t.members[pid] = ts(at) || 1;
  }
  if (isObj(raw.cur)) {
    for (const k of ["quiz", "wwe"]) {
      const id = String(raw.cur[k] || "");
      if (t.qs[id] && t.qs[id].kind === k) t.cur[k] = id;
    }
  }
  return t;
}

/* ---------- Mitfahrer ---------- */
export const memberIds = (t) => (t ? Object.keys(t.members) : []);
export const isMember = (t, pid) => !!t && !!pid && !!t.members[pid];
// Aussetzen bei Quiz oder Wer würde eher: wird nicht abgewartet und steht bei Wer würde eher nicht zur Wahl
export const isOut = (t, kind, pid) => !!t && !!t.out && !!t.out[kind] && !!t.out[kind][pid];
export const playerIds = (t, kind) => memberIds(t).filter((pid) => !isOut(t, kind, pid));

/* ---------- Bier-Vorrat ---------- */
export const supplyOf = (t) => Object.values(t.supply).reduce((s, x) => s + x.n, 0);
export const beerList = (t) => Object.values(t.beers).sort((a, b) => a.at - b.at);
export const beersLeft = (t) => supplyOf(t) - Object.keys(t.beers).length;
export function beersBy(t) {
  const m = {};
  for (const b of Object.values(t.beers)) m[b.pid] = (m[b.pid] || 0) + 1;
  return m;
}
// Tempo in Bier pro Stunde: letzte 90 Minuten (oder seit dem Start, wenn kürzer). Unter 15 Minuten Fahrt noch kein Tempo.
export function beerRate(t, now = Date.now()) {
  const from = Math.max(t.startedAt, now - 90 * MIN);
  const span = now - from;
  if (span < 15 * MIN) return null;
  const n = Object.values(t.beers).filter((b) => b.at > from && b.at <= now).length;
  return n / (span / HOUR);
}
// Wie lange reicht der Vorrat noch? Mit Ankunft (Zeit) auch, ob es bis dahin reicht und wie viele fehlen.
export function stockForecast(t, now = Date.now(), arrival = null) {
  const left = beersLeft(t);
  const rate = beerRate(t, now);
  const out = { left, rate, emptyAt: null, enough: null, missing: 0 };
  if (rate && rate > 0) out.emptyAt = now + Math.max(0, left) / rate * HOUR;
  if (arrival && arrival > now && rate != null) {
    const need = rate * (arrival - now) / HOUR;
    out.enough = left >= need;
    out.missing = Math.max(0, Math.ceil(need - left));
  }
  return out;
}

/* ---------- Verspätungs-Tipp ---------- */
export const stopList = (t) => Object.values(t.stops).sort((a, b) => a.plan - b.plan || a.at - b.at);
export const stopLock = (s) => s.plan - LOCK_BEFORE;
export const stopOpen = (s, now = Date.now()) => !s.real && now < stopLock(s);
// Geplante Ankunft aus einer Uhrzeit „HH:MM“: heute, liegt das mehr als 12 Stunden zurück, dann morgen
export function planFromTime(hhmm, now = Date.now()) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "").trim());
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  if (h > 23 || mi > 59) return null;
  const d = new Date(now);
  d.setHours(h, mi, 0, 0);
  let x = d.getTime();
  if (x < now - 12 * HOUR) x += 24 * HOUR;
  else if (x > now + 12 * HOUR) x -= 24 * HOUR;
  return x;
}
// Verspätung in Minuten, wenn der Zug jetzt ankommt (zu früh zählt als 0)
export const delayNow = (s, now = Date.now()) => Math.max(0, Math.min(MAX_DELAY, Math.round((now - s.plan) / MIN)));
// Auswertung: wer lag am nächsten (verteilt Schlucke), wer am weitesten weg (trinkt)
export function stopScore(s) {
  if (!s.real) return null;
  const real = s.real.m;
  const rows = Object.entries(s.tips).map(([pid, x]) => ({ pid, m: x.m, diff: Math.abs(x.m - real) }))
    .sort((a, b) => a.diff - b.diff || a.m - b.m);
  if (!rows.length) return { real, rows, best: [], worst: [], exact: false };
  const min = rows[0].diff, max = rows[rows.length - 1].diff;
  const best = rows.filter((r) => r.diff === min).map((r) => r.pid);
  const worst = rows.length > 1 && max > min ? rows.filter((r) => r.diff === max).map((r) => r.pid) : [];
  return { real, rows, best, worst, exact: min === 0 };
}

/* ---------- Quiz und Wer würde eher ---------- */
// Gleiche Reihenfolge der Antworten auf allen Handys (aus der Kennung der Frage); a[0] ist die richtige
export function optOrder(id) {
  let x = 0;
  for (let i = 0; i < id.length; i++) x = (x * 31 + id.charCodeAt(i)) >>> 0;
  const o = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    x = (x * 1103515245 + 12345) >>> 0;
    const j = (x >>> 8) % (i + 1);
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
}
export const answered = (q) => Object.keys(q.ans);
// Fertig, sobald alle geantwortet haben, die nicht aussetzen (und mindestens einer geantwortet hat)
export const allAnswered = (t, q) => Object.keys(q.ans).length > 0 && playerIds(t, q.kind).every((pid) => !!q.ans[pid]);
export function quizResult(q) {
  const right = [], wrong = [];
  for (const [pid, x] of Object.entries(q.ans)) (x.v === 0 ? right : wrong).push(pid);
  return { right, wrong };
}
// Wer würde eher: Stimmen je Person, die meisten Stimmen trinken (so viele Schlucke wie Stimmen)
export function wweResult(q) {
  const votes = {};
  for (const [pid, x] of Object.entries(q.ans)) (votes[x.v] = votes[x.v] || []).push(pid);
  const rows = Object.entries(votes).map(([pid, by]) => ({ pid, by, n: by.length })).sort((a, b) => b.n - a.n);
  const top = rows.length ? rows.filter((r) => r.n === rows[0].n).map((r) => r.pid) : [];
  return { rows, top };
}
export const qList = (t, kind) => Object.values(t.qs).filter((q) => q.kind === kind).sort((a, b) => a.at - b.at);
export const usedTexts = (t, kind) => new Set(qList(t, kind).map((q) => q.q));

/* ---------- Mäxchen ---------- */
// Wert eines Wurfs: Mäxchen (2 und 1) schlägt alles, dann Pasch (6er bis 1er), dann die höhere Zahl vorne (65 bis 31)
export function maexCode(a, b) {
  const hi = Math.max(a, b), lo = Math.min(a, b);
  return String(hi * 10 + lo);
}
export function maexRank(code) {
  const c = String(code);
  if (c === "21") return 1000;
  const hi = +c[0], lo = +c[1];
  if (hi === lo) return 100 + hi;
  return hi * 10 + lo;
}
// Alle Ansagen von klein nach groß
export const ANNOUNCE = ["31", "32", "41", "42", "43", "51", "52", "53", "54", "61", "62", "63", "64", "65", "11", "22", "33", "44", "55", "66", "21"];
export const maexName = (code) => (code === "21" ? "Mäxchen" : code[0] === code[1] ? `${code[0]}er-Pasch` : code);
export const higherThan = (code) => (code ? ANNOUNCE.filter((c) => maexRank(c) > maexRank(code)) : ANNOUNCE.slice());
// Aufdecken: Hat der Ansager gelogen (Wurf niedriger als die Ansage), verliert er, sonst der Aufdecker.
// Ist ein Mäxchen im Spiel (angesagt und echt), zählt es doppelt.
export function maexReveal(real, said) {
  const lie = maexRank(real) < maexRank(said);
  return { lie, n: !lie && real === "21" ? 2 : 1 };
}
export function maexLosses(t) {
  const m = {};
  for (const x of Object.values(t.maex)) m[x.pid] = (m[x.pid] || 0) + 1;
  return m;
}

/* ---------- Bilanz der Fahrt ---------- */
export function tripTable(t) {
  const rows = {};
  const row = (pid) => (rows[pid] = rows[pid] || { pid, beers: 0, quiz: 0, hits: 0, maex: 0, votes: 0 });
  memberIds(t).forEach(row);
  for (const b of Object.values(t.beers)) row(b.pid).beers++;
  for (const q of Object.values(t.qs)) {
    if (!q.end) continue;
    if (q.kind === "quiz") quizResult(q).right.forEach((pid) => row(pid).quiz++);
    else wweResult(q).top.forEach((pid) => row(pid).votes++);
  }
  for (const s of Object.values(t.stops)) { const sc = stopScore(s); if (sc) sc.best.forEach((pid) => row(pid).hits++); }
  for (const x of Object.values(t.maex)) row(x.pid).maex++;
  return Object.values(rows);
}
