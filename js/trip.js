// Zugfahrt: Datenmodell und Regeln, ohne Oberfläche (Oberfläche in js/zug.js).
// Eine Zugfahrt gehört zur Meisterschaft (Feld trip) und wird über den gemeinsamen Stand geteilt.
//
// trip = {
//   id, name (Ziel), startedAt, endedAt,
//   members: {Spieler-id: Zeit},                Mitfahrer
//   supply:  {id: {id, n, at}},                 Biervorrat: Start und Nachschub (einzeln, damit nichts verloren geht)
//   beers:   {id: {id, pid, at}},               getrunkene Biere, jedes einzeln
//   stops:   {id: {id, name, plan, at, tips: {pid: {m, at}}, real: {m, at} | null}}   Verspätungs-Tipp je Station
//   sets:    {id: {id, kind: quiz|wwe, k, at, endedAt}}                            Fragerunden (seit 1.17.0), id = kind + k
//   qs:      {id: {id, kind, set, n, q, a, at, end, ans: {pid: {v, at}}}}           Fragen, id = Runde + "-" + n (Frage n von SET_SIZE)
//   maex:    {id: {id, pid, at, n}}             verlorene Mäxchen-Runden (n = Schlucke)
//   out:     {quiz: {pid: Zeit}, wwe: {pid: Zeit}}  wer bei Quiz bzw. Wer würde eher aussetzt (seit 1.14.0)
// }
// Alles, was mehrere Handys gleichzeitig ändern können, steht als Objekt mit eigener id. So gehen beim
// Zusammenführen (js/sync.js, mergeTrip) keine gleichzeitigen Biere, Tipps oder Antworten verloren.
// Quiz und Wer würde eher (neu seit 1.17.0, nach dem ersten Einsatz): Bis 1.16 durfte jedes Handy „Nächste Frage“ drücken.
// Bei schlechtem Netz entstanden so mehrere Fragen gleichzeitig, jedes Handy war bei einer anderen, und die Auflösung
// verschwand, sobald irgendwer weiterdrückte. Jetzt gibt es feste Fragerunden: Runde k einer Fahrt enthält immer dieselben
// Fragen (aus Fahrt und k berechnet), zwei Handys, die gleichzeitig starten, legen also dieselbe Runde an. Jeder geht selbst
// weiter: Die Auflösung bleibt auf dem Handy stehen, bis man „Weiter“ tippt.

export const MAX_TRIP_NAME = 24;
export const MAX_STOP_NAME = 24;
export const LOCK_BEFORE = 10 * 60000;      // Verspätungs-Tipp: bis 10 Minuten vor der geplanten Ankunft
export const MAX_DELAY = 600;              // Minuten
export const SET_SIZE = 10;                // Fragen je Runde (Quiz und Wer würde eher)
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
      const set = String(v.set || ""), n = int(v.n, 1, SET_SIZE);
      if (ID.test(set) && n) { o.set = set; o.n = n; }
      if (kind === "quiz") {
        const a = Array.isArray(v.a) ? v.a.map((x) => cleanText(x, 48)).filter(Boolean) : [];
        if (a.length !== 4) return null;
        o.a = a;
      }
      return o;
    }, 400),
    sets: eachValid(raw.sets, (k, v) => {
      const kind = v.kind === "wwe" ? "wwe" : v.kind === "quiz" ? "quiz" : null;
      const n = int(v.k, 1, 999);
      return kind && n && k === setId(kind, n) ? { id: k, kind, k: n, at: ts(v.at), endedAt: ts(v.endedAt) || null } : null;
    }, 80),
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
  // Fragen einer Runde, die es nicht (mehr) gibt, zählen als alte Einzelfragen
  for (const q of Object.values(t.qs)) if (q.set && (!t.sets[q.set] || t.sets[q.set].kind !== q.kind)) { delete q.set; delete q.n; }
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
// Wer fehlt noch bei dieser Frage (ohne Aussetzer)
export const missing = (t, q) => playerIds(t, q.kind).filter((pid) => !q.ans[pid]);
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

/* Fragerunden (seit 1.17.0) */
export const setId = (kind, k) => kind + k;
export const qId = (sid, n) => sid + "-" + n;
// Feste Mischung aller Fragen je Fahrt und Spiel: Runde k nimmt die Fragen (k−1)·10 bis k·10−1, danach von vorn in neuer Mischung.
// Jedes Handy kommt so auf dieselben Fragen in derselben Reihenfolge, auch ohne Netz.
function seeded(seed) {
  let x = 2166136261;
  for (let i = 0; i < seed.length; i++) { x ^= seed.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
  return () => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return x / 4294967296; };
}
function mixed(n, seed) {
  const r = seeded(seed), o = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}
// pool: Liste der Fragen ({q, a} beim Quiz, {q} bei Wer würde eher)
export function setQuestions(tripId, kind, k, pool) {
  const out = [];
  const len = pool.length;
  if (!len) return out;
  for (let i = 0; i < SET_SIZE; i++) {
    const idx = (k - 1) * SET_SIZE + i;
    const cycle = Math.floor(idx / len);
    out.push(pool[mixed(len, `${tripId}|${kind}|${cycle}`)[idx % len]]);
  }
  return out;
}
export const setList = (t, kind) => Object.values(t.sets || {}).filter((s) => s.kind === kind).sort((a, b) => a.k - b.k);
export const curSet = (t, kind) => setList(t, kind).pop() || null;
export const setQs = (t, s) => (s ? Object.values(t.qs).filter((q) => q.set === s.id).sort((a, b) => a.n - b.n) : []);
// Runde vorbei: beendet oder alle Fragen aufgelöst
export const setDone = (t, s) => !!s && (!!s.endedAt || (setQs(t, s).length > 0 && setQs(t, s).every((q) => q.end)));
// Neue Runde anlegen (in t). Gibt die Runde zurück; läuft noch eine, passiert nichts.
export function startSet(t, kind, pool, now = Date.now()) {
  const cur = curSet(t, kind);
  if (cur && !setDone(t, cur)) return null;
  const k = cur ? cur.k + 1 : 1;
  const sid = setId(kind, k);
  if (!t.sets) t.sets = {};
  t.sets[sid] = { id: sid, kind, k, at: now, endedAt: null };
  setQuestions(t.id, kind, k, pool).forEach((x, i) => {
    const id = qId(sid, i + 1);
    t.qs[id] = { id, kind, set: sid, n: i + 1, q: x.q, ...(x.a ? { a: x.a.slice(0, 4) } : {}), at: now, end: null, ans: {} };
  });
  return t.sets[sid];
}
// Wo steht diese Person in der Runde? seen: Fragen, deren Auflösung auf diesem Handy schon gezeigt wurde.
//   ask    Frage offen, Person hat noch nicht geantwortet
//   wait   Frage offen, Person hat geantwortet: warten auf die anderen
//   watch  Frage offen, Person spielt nicht mit (setzt aus, kein Mitfahrer oder unbekannt)
//   reveal Frage aufgelöst, Auflösung hier noch nicht gesehen (eigene Antwort, oder die zuletzt aufgelöste Frage)
//   done   Runde vorbei und alles gesehen
// Die nächste Frage kommt erst, wenn die vorige aufgelöst und gesehen ist: So bleiben alle zusammen.
export function stepOf(t, s, pid, seen = new Set()) {
  const qs = setQs(t, s);
  const lastEnd = qs.filter((q) => q.end).pop();
  const plays = !!pid && isMember(t, pid) && !isOut(t, s.kind, pid);
  for (const q of qs) {
    if (q.end) {
      if (!seen.has(q.id) && (q.ans[pid] || q === lastEnd)) return { phase: "reveal", q };
      continue;
    }
    if (s.endedAt) break;
    if (!plays) return { phase: "watch", q };
    return { phase: q.ans[pid] ? "wait" : "ask", q };
  }
  return { phase: "done", q: lastEnd || null };
}
// Ergebnis einer Runde: richtige Antworten (Quiz) bzw. wie oft jemand die meisten Stimmen hatte (Wer würde eher)
export function setTable(t, s) {
  const rows = {};
  const row = (pid) => (rows[pid] = rows[pid] || { pid, n: 0, of: 0 });
  for (const q of setQs(t, s)) {
    if (!q.end) continue;
    if (s.kind === "quiz") {
      const r = quizResult(q);
      r.right.forEach((pid) => { row(pid).n++; row(pid).of++; });
      r.wrong.forEach((pid) => row(pid).of++);
    } else {
      wweResult(q).top.forEach((pid) => row(pid).n++);
      Object.keys(q.ans).forEach((pid) => row(pid));
    }
  }
  return Object.values(rows).sort((a, b) => b.n - a.n || a.of - b.of);
}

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
