// Zugfahrt: Oberfläche für den Reiter „Zug“ und das Zug-Fenster (Wunsch 07.12.2026).
// Bier-Vorrat, Verspätungs-Tipp, FCA-Quiz, Wer würde eher und Mäxchen. Regeln und Datenmodell in js/trip.js.
// Jedes Handy merkt sich, wer es benutzt („Wer bist du?“, nur auf dem Gerät). Wer kein Handy dabei hat,
// spielt über „Für andere“ auf einem fremden Handy mit.
import * as T from "./trip.js";
import { rand, uid } from "./store.js";
import { FCA_QUIZ, WWE_QUESTIONS } from "./content.js";

const $ = (id) => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const MIN = 60000;
const fmtTime = (t) => new Date(t).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
const fmtDate = (t) => new Date(t).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" });
const nf1 = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
const beerWord = (n) => (n === 1 ? "Bier" : "Biere");
const sips = (n) => `${n} ${n === 1 ? "Schluck" : "Schlucke"}`;
const plusMin = (m) => (m === 0 ? "Pünktlich" : `+${m} Min`);
const ME_PREFIX = "fca-bier-roulette:me:";
const PHONE_TTL = 30 * 864e5;   // ein Handy gilt als „eigenes Handy“, solange es in den letzten 30 Tagen benutzt wurde
const MAEX_KEY = "fca-bier-roulette:maex";
const pick = (list) => list[Math.floor(rand() * list.length)];
const listOf = (names) => (names.length <= 1 ? names[0] || "" : names.slice(0, -1).join(", ") + " und " + names[names.length - 1]);

export const RULES = {
  stop: "Jeder tippt, wie viele Minuten der Zug zu spät ankommt. Wer am nächsten dran ist, verteilt 2 Schlucke, bei einem Volltreffer 4. Wer am weitesten daneben liegt, trinkt 2.",
  quiz: "Alle antworten gleichzeitig auf ihrem Handy. Wer daneben liegt, trinkt einen Schluck. Ist nur einer richtig, verteilt er 3 Schlucke.",
  wwe: "Alle stimmen auf ihrem Handy ab. Wer die meisten Stimmen bekommt, trinkt so viele Schlucke, wie er Stimmen hat.",
  maex: "Ein Handy geht reihum. Würfeln, heimlich anschauen, ansagen: Die Ansage muss höher sein als die davor, lügen ist erlaubt. Der Nächste glaubt und würfelt selbst, oder er deckt auf. Gelogen: Der Ansager trinkt. Sonst trinkt der Aufdecker. Von klein nach groß: 31, 32, 41 bis 65, dann Pasch von 11 bis 66, ganz oben das Mäxchen (21). Ein echtes Mäxchen zählt doppelt."
};

function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function btn(cls, text, onClick, disabled) {
  const b = h("button", cls, text);
  b.type = "button";
  b.disabled = !!disabled;
  b.addEventListener("click", onClick);
  return b;
}
function icon(id, cls = "ico") {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("class", cls);
  s.setAttribute("aria-hidden", "true");
  const u = document.createElementNS(NS, "use");
  u.setAttribute("href", "#" + id);
  s.append(u);
  return s;
}
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* voll oder privat */ } }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* egal */ } }

// Würfel als SVG
const PIPS = { 1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]], 5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]] };
function die(n) {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 80 80");
  s.setAttribute("class", "z-die");
  s.setAttribute("role", "img");
  s.setAttribute("aria-label", `Würfel ${n}`);
  const r = document.createElementNS(NS, "rect");
  Object.entries({ x: 3, y: 3, width: 74, height: 74, rx: 14, class: "z-die-body" }).forEach(([k, v]) => r.setAttribute(k, v));
  s.append(r);
  for (const [x, y] of PIPS[n] || []) {
    const c = document.createElementNS(NS, "circle");
    Object.entries({ cx: x * 20, cy: y * 20, r: 7.5, class: "z-pip" }).forEach(([k, v]) => c.setAttribute(k, v));
    s.append(c);
  }
  return s;
}
const roll = () => 1 + Math.floor(rand() * 6);

/* ctx: getState(), persist(quiet), toast(text), group (Code oder null), isTab() (Reiter „Zug“ sichtbar), syncBackdrop(),
   requireAdmin(was, fn, text), ready() (gemeinsamer Stand geladen), offline() (gerade kein Netz) */
export function createZug(ctx) {
  const els = {
    root: $("view-trip"), sheet: $("zugSheet"), label: $("zugLabel"), title: $("zugTitle"), note: $("zugNote"),
    body: $("zugBody"), actions: $("zugActions"), dot: $("tripDot")
  };
  const Z = { sheet: null, armed: null, armTimer: 0, pend: false, as: null, draft: {}, maex: loadMaex(), askedWho: false };
  const st = () => ctx.getState();
  const trip = () => st().trip;
  const running = () => !!trip() && !trip().endedAt;

  /* ---------- Wer bist du? (nur auf diesem Handy) ---------- */
  // Seit 1.17.0 (Wunsch 19.12.2026, ein Spaßvogel hat im Zug fremde Tipps geändert): In der gemeinsamen Runde gibt jeder nur
  // noch seine eigenen Tipps, Antworten und Biere ein. Dafür merkt sich der gemeinsame Stand, welches Handy wem gehört
  // (phones: {Spieler: {dev, at}}). Für jemanden mit eigenem Handy geht es nur mit Admin-PIN; für jemanden ohne eigenes Handy
  // geht es wie bisher über seinen Namen. Wer auf ein Handy wechseln will, das schon jemand anderem gehört, braucht die PIN.
  const meKey = ME_PREFIX + (ctx.group || "local");
  const DEV_KEY = "fca-bier-roulette:device";
  function devId() {
    let d = lsGet(DEV_KEY);
    if (!d || !/^[A-Za-z0-9_-]{4,48}$/.test(d)) { d = uid("d"); lsSet(DEV_KEY, d); }
    return d;
  }
  const phones = () => st().phones || (st().phones = {});
  // Handy einer Person, solange es in den letzten 30 Tagen benutzt wurde
  function phoneOf(pid) {
    const x = pid ? (st().phones || {})[pid] : null;
    return x && Date.now() - x.at < PHONE_TTL ? x : null;
  }
  // Hat diese Person ein eigenes Handy (ein anderes als dieses)?
  const ownPhone = (pid) => !!ctx.group && !!phoneOf(pid) && phoneOf(pid).dev !== devId();
  function meId() {
    const id = lsGet(meKey);
    if (!id || !st().players.some((p) => p.id === id)) return null;
    return ownPhone(id) ? null : id;   // inzwischen auf einem anderen Handy angemeldet (mit Admin-PIN übernommen)
  }
  // Auf einem anderen Handy übernommen? (für den Hinweis im Fenster „Wer bist du?“)
  function lostMe() {
    const id = lsGet(meKey);
    return id && st().players.some((p) => p.id === id) && ownPhone(id) ? id : null;
  }
  function setMe(id) {
    const old = lsGet(meKey);
    if (id) lsSet(meKey, id); else lsDel(meKey);
    if (!ctx.group) return;
    const ph = phones(), dev = devId();
    for (const [pid, x] of Object.entries(ph)) if (x.dev === dev && pid !== id) delete ph[pid];
    if (id) ph[id] = { dev, at: Date.now() };
    if (old !== id || id) ctx.persist(true);
  }
  // Beim Start und beim Zurückkehren: eigenes Handy im gemeinsamen Stand frisch halten (höchstens zweimal am Tag)
  function touchMe() {
    if (!ctx.group || !ctx.ready()) return;
    const id = meId();
    if (!id) return;
    const x = (st().phones || {})[id];
    if (x && x.dev === devId() && Date.now() - x.at < 12 * 3600000) return;
    phones()[id] = { dev: devId(), at: Date.now() };
    ctx.persist(true);
  }
  // Einmal pro Handy (und Gruppe) fragen, auch vom Tippspiel aus (seit 1.15.0). Gibt true zurück, wenn gefragt wird;
  // onDone läuft nach der Antwort (auch „nur zuschauen“), nicht nach „Abbrechen“. Seit 1.17.0 wird einmal neu gefragt.
  const askedKey = "fca-bier-roulette:me-asked:2:" + (ctx.group || "local");
  function askWho(label, onDone) {
    if (!ctx.group || meId() || lsGet(askedKey)) return false;
    lsSet(askedKey, "1");
    openSheet({ kind: "who", label, onDone });
    return true;
  }
  // Eingabe für eine Person: für mich selbst immer; für jemanden mit eigenem Handy nur mit Admin-PIN;
  // für jemanden ohne eigenes Handy wie bisher. Ohne gemeinsame Runde (ein Handy für alle) gibt es keine Sperre.
  function actFor(pid, what, fn) {
    if (!ctx.group || !pid) { fn(); return; }
    const me = meId();
    if (pid === me) { fn(); return; }
    if (!me && askWho("Dieses Handy", () => actFor(pid, what, fn))) return;
    if (meId() === pid) { fn(); return; }
    if (ownPhone(pid)) {
      ctx.requireAdmin(what, fn, `${nameOf(pid)} hat ein eigenes Handy und gibt dort selbst ein. Für andere eingeben darf nur der Admin, oder ${nameOf(pid)} selbst.`);
      return;
    }
    fn();
  }
  const person = (id) => st().players.find((p) => p.id === id) || { id, name: "Unbekannt", color: "#455a64", guest: false };
  const nameOf = (id) => person(id).name;
  // Mitfahrer in Kader-Reihenfolge
  function members(t = trip()) {
    if (!t) return [];
    const order = st().players.map((p) => p.id);
    return T.memberIds(t).sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99)).map(person);
  }

  /* ---------- Hilfen ---------- */
  function arm(key) {
    clearTimeout(Z.armTimer);
    Z.armed = key;
    Z.armTimer = setTimeout(() => { Z.armed = null; renderAll(); }, 3500);
  }
  // Erst beim zweiten Tippen: true
  function confirm2(key) {
    if (Z.armed === key) { clearTimeout(Z.armTimer); Z.armed = null; return true; }
    arm(key);
    renderAll();
    return false;
  }
  const typing = () => {
    const a = document.activeElement;
    return !!a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && (els.sheet.contains(a) || els.root.contains(a));
  };
  document.addEventListener("focusout", () => setTimeout(() => { if (Z.pend && !typing()) { Z.pend = false; renderAll(); } }, 60));
  function change(fn, quiet) {
    const t = trip();
    if (!t) return;
    fn(t);
    ctx.persist(quiet);
    renderAll();
  }
  function chip(p, extra) {
    const c = h("span", "chip");
    c.style.setProperty("--c", p.color);
    c.append(h("span", "dot"), document.createTextNode(p.name));
    if (extra != null) c.append(h("span", "chip-no", String(extra)));
    return c;
  }
  function personBtn(p, state, onClick, cls = "") {
    const b = h("button", "tipp-person" + cls);
    b.type = "button";
    b.style.setProperty("--c", p.color);
    const nm = h("span", "player-name", p.name);
    b.append(h("span", "dot"), nm, state);
    b.addEventListener("click", onClick);
    return b;
  }
  function stateTag(done, doneText, openText) {
    const s = h("span", "tipp-state");
    if (done) s.append(icon("i-check"), document.createTextNode(doneText));
    else s.textContent = openText;
    return s;
  }
  // Zahl mit Knöpfen (Minuten, Biere)
  function stepper(value, set, { min = 0, max = 999, steps = [-5, -1, 1, 5], quick = [], fmt = String } = {}) {
    const box = h("div", "z-step");
    const row = h("div", "z-step-row");
    const val = h("output", "z-step-val", fmt(value));
    const neg = steps.filter((x) => x < 0), pos = steps.filter((x) => x > 0);
    for (const s of neg) row.append(btn("z-step-btn", String(s).replace("-", "−"), () => set(Math.max(min, Math.min(max, value + s))), value <= min));
    row.append(val);
    for (const s of pos) row.append(btn("z-step-btn", "+" + s, () => set(Math.max(min, Math.min(max, value + s))), value >= max));
    box.append(row);
    if (quick.length) {
      const q = h("div", "z-quick");
      for (const x of quick) {
        const b = btn("z-quick-btn", fmt(x), () => set(x));
        b.setAttribute("aria-pressed", String(x === value));
        q.append(b);
      }
      box.append(q);
    }
    return box;
  }

  /* ---------- Fahrt starten und beenden ---------- */
  function startTrip(d) {
    const now = Date.now();
    const t = { id: uid("t"), name: T.cleanText(d.name, T.MAX_TRIP_NAME), startedAt: now, endedAt: null, members: {}, supply: {}, beers: {}, stops: {}, sets: {}, qs: {}, maex: {}, out: { quiz: {}, wwe: {} } };
    for (const id of d.members) t.members[id] = now;
    if (d.beers > 0) { const sid = uid("s"); t.supply[sid] = { id: sid, n: d.beers, at: now }; }
    st().trip = t;
    ctx.persist();
    clearMaex();
  }
  function endTrip() {
    change((t) => { t.endedAt = Date.now(); });
    clearMaex();
    closeSheet();
    ctx.toast("Zugfahrt beendet. Die Bilanz bleibt stehen.");
  }

  /* ---------- Bier ---------- */
  function addBeer(pid) {
    change((t) => {
      const id = uid("b");
      t.beers[id] = { id, pid, at: Date.now() };
      if (!t.members[pid]) t.members[pid] = Date.now();
    });
  }
  function dropBeer(pid) {
    const t = trip();
    const last = Object.values(t.beers).filter((b) => b.pid === pid).sort((a, b) => b.at - a.at)[0];
    if (!last) return;
    change((x) => { delete x.beers[last.id]; });
  }
  // Ankunft für den Vorrats-Rechner: letzte noch offene Station, die in der Zukunft liegt
  function arrivalStop(t, now = Date.now()) {
    return T.stopList(t).filter((s) => !s.real && s.plan > now).pop() || null;
  }

  /* ---------- Fragen (Quiz, Wer würde eher) in festen Runden (seit 1.17.0, Regeln in js/trip.js) ---------- */
  const POOL = { quiz: () => FCA_QUIZ.map((x) => ({ q: x.q, a: x.a })), wwe: () => WWE_QUESTIONS.map((q) => ({ q })) };
  function newSet(kind) {
    if (!trip()) return;
    let made = null;
    change((t) => { made = T.startSet(t, kind, POOL[kind]()); });
    if (!made) ctx.toast("Die Runde läuft noch.");
  }
  // Fragen, bei denen alle durch sind, gelten als aufgelöst. Auch wenn die letzten zwei Antworten gleichzeitig von zwei
  // Handys kamen und keins von beiden die andere schon kannte: Dann löst das Handy auf, das es zuerst merkt.
  function settleQs(t) {
    let n = 0;
    for (const q of Object.values(t.qs)) if (q.set && !q.end && T.allAnswered(t, q)) { q.end = Date.now(); n++; }
    return n;
  }
  function answer(q, pid, v) {
    change((t) => {
      const x = t.qs[q.id];
      if (!x || x.end) return;
      x.ans[pid] = { v, at: Date.now() };
      if (!t.members[pid]) t.members[pid] = Date.now();
      settleQs(t);
    });
  }
  // Aussetzen bei Quiz oder Wer würde eher. Hat danach jeder Mitspieler geantwortet, wird die Frage aufgelöst.
  function setOut(kind, pid, on) {
    change((t) => {
      if (!t.out) t.out = { quiz: {}, wwe: {} };
      if (!t.out[kind]) t.out[kind] = {};
      if (on) t.out[kind][pid] = Date.now(); else delete t.out[kind][pid];
      if (on) settleQs(t);
    });
    const me = pid === meId();
    const game = kind === "quiz" ? "beim Quiz" : "bei Wer würde eher";
    ctx.toast(on ? (me ? `Du setzt ${game} aus.` : `${nameOf(pid)} setzt ${game} aus.`) : (me ? "Du spielst wieder mit." : `${nameOf(pid)} spielt wieder mit.`));
  }
  // Wie viele der Mitspieler (ohne Aussetzer) haben geantwortet
  const answeredOf = (t, q) => T.playerIds(t, q.kind).filter((pid) => q.ans[pid]).length;
  // Nicht mehr warten: Frage jetzt auflösen (wer fehlt, hat nicht geantwortet)
  function reveal(q) {
    change((t) => { const x = t.qs[q.id]; if (x && !x.end) x.end = Date.now(); });
  }
  function endSet(set) {
    change((t) => { const x = t.sets[set.id]; if (x && !x.endedAt) x.endedAt = Date.now(); });
  }
  // Auflösungen, die auf diesem Handy schon angesehen wurden (nur auf dem Gerät)
  const SEEN_KEY = "fca-bier-roulette:qseen";
  function seenSet(t = trip()) {
    try { const x = JSON.parse(lsGet(SEEN_KEY) || "null"); return new Set(x && t && x.trip === t.id && Array.isArray(x.ids) ? x.ids : []); }
    catch (e) { return new Set(); }
  }
  function markSeen(t, id) {
    const s = seenSet(t);
    s.add(id);
    lsSet(SEEN_KEY, JSON.stringify({ trip: t.id, ids: [...s].slice(-300) }));
  }
  // Wo stehe ich (bzw. dieses Handy) in der laufenden Runde?
  function stepNow(kind, t = trip(), me = meId()) {
    const s = t && T.curSet(t, kind);
    return s ? { set: s, ...T.stepOf(t, s, me, seenSet(t)) } : null;
  }
  // Offene Frage der Runde (für „Für andere“)
  const openQ = (kind, t = trip()) => {
    const s = t && T.curSet(t, kind);
    return s && !s.endedAt ? T.setQs(t, s).find((q) => !q.end) || null : null;
  };

  /* ---------- Was ist für mich offen? (Punkt am Reiter) ---------- */
  function todo(t = trip(), me = meId(), now = Date.now()) {
    const out = { quiz: false, wwe: false, stops: 0 };
    if (!t || t.endedAt || !me || !T.isMember(t, me)) return out;
    for (const k of ["quiz", "wwe"]) { const x = stepNow(k, t, me); if (x && x.phase === "ask") out[k] = true; }
    out.stops = T.stopList(t).filter((s) => T.stopOpen(s, now) && !s.tips[me]).length;
    return out;
  }
  function renderDot() {
    const d = todo();
    els.dot.hidden = !(d.quiz || d.wwe || d.stops);
  }

  /* ---------- Reiter „Zug“ ---------- */
  function renderView() {
    if (!ctx.isTab()) return;
    if (typing()) { Z.pend = true; return; }
    const r = els.root;
    r.replaceChildren();
    const t = trip();
    if (!t || t.endedAt) { renderIdle(r, t); return; }
    const me = meId();
    const now = Date.now();
    const mem = members(t);
    r.append(h("h1", "page-title", "Zugfahrt"));
    r.append(h("p", "lede", [t.name ? `nach ${t.name}` : null, `seit ${fmtTime(t.startedAt)}`, `${mem.length} Mitfahrer`].filter(Boolean).join(" · ")));
    // Wer bist du?
    const bar = h("div", "z-me" + (me ? "" : " is-due"));
    if (me) {
      bar.append(h("span", "z-me-label", "Du bist"), chip(person(me)), btn("mini-btn ghost", "Ändern", () => openSheet({ kind: "who" })));
    } else {
      bar.append(h("span", "z-me-text", "Wer bist du? Dann zeigt dir die App deine Biere, Tipps und Fragen."), btn("mini-btn", "Auswählen", () => openSheet({ kind: "who" })));
    }
    r.append(bar);
    r.append(beerCard(t, me, now));
    r.append(stopsCard(t, me, now));
    r.append(h("h2", "section-title", "Spiele"));
    r.append(gameTiles(t, me));
    r.append(h("h2", "section-title", "Bilanz der Fahrt"));
    r.append(bilanz(t));
    const foot = h("div", "setting-actions z-foot");
    foot.append(btn("btn ghost", "Mitfahrer", () => openSheet({ kind: "members" })));
    const endKey = "end";
    foot.append(btn("btn ghost" + (Z.armed === endKey ? " is-armed" : ""), Z.armed === endKey ? "Wirklich beenden?" : "Fahrt beenden", () => { if (confirm2(endKey)) endTrip(); }));
    r.append(foot);
    // Bier-Knopf unten im Daumenbereich
    const dock = h("div", "z-dock");
    const mine = me ? T.beersBy(t)[me] || 0 : 0;
    const cta = h("button", "cta z-cta");
    cta.type = "button";
    cta.append(h("span", "z-cta-main", "Bier +1"), h("small", "z-cta-sub", me ? `${person(me).name}: ${mine} ${beerWord(mine)}` : "Wer trinkt?"));
    cta.addEventListener("click", () => {
      const id = meId();
      if (!id) {
        if (!askWho("Bier-Vorrat", () => { if (!meId()) openSheet({ kind: "beer" }); })) openSheet({ kind: "beer" });
        return;
      }
      addBeer(id);
      const n = T.beersBy(trip())[id] || 0;
      ctx.toast(`Prost! Dein ${n}. Bier auf dieser Fahrt.`);
    });
    dock.append(cta);
    r.append(dock);
  }
  function renderIdle(r, t) {
    r.append(h("h1", "page-title", "Zugfahrt"));
    r.append(h("p", "lede", "Für die Fahrt zum Auswärtsspiel: Bier-Vorrat, Verspätungs-Tipp, FCA-Quiz, Wer würde eher und Mäxchen. Jeder spielt auf seinem eigenen Handy mit."));
    r.append(btn("cta z-start", "Zugfahrt starten", () => openSheet({ kind: "start" })));
    if (!ctx.group) r.append(h("p", "caption", "Nur auf diesem Handy: Damit alle auf ihrem eigenen Handy mitspielen, unter Kader → Gemeinsam spielen verbinden."));
    if (t) {
      r.append(h("h2", "section-title", "Letzte Fahrt"));
      r.append(h("p", "caption", [t.name || "Zugfahrt", fmtDate(t.startedAt), `${fmtTime(t.startedAt)} bis ${fmtTime(t.endedAt)}`].join(" · ")));
      r.append(bilanz(t));
    }
  }
  function beerCard(t, me, now) {
    const card = h("section", "z-card");
    const head = h("div", "z-card-head");
    head.append(h("h2", "z-card-title", "Bier-Vorrat"), btn("mini-btn ghost", "Nachschub", () => openSheet({ kind: "supply" })));
    card.append(head);
    const sup = T.supplyOf(t), left = T.beersLeft(t), drunk = Object.keys(t.beers).length;
    if (!sup) {
      card.append(h("p", "z-line", drunk ? `${drunk} ${beerWord(drunk)} getrunken. Wie viel habt ihr dabei? Über „Nachschub“ eintragen.` : "Wie viel Bier habt ihr dabei? Über „Nachschub“ eintragen, dann rechnet die App mit."));
    } else {
      const top = h("p", "z-big");
      top.append(h("strong", null, String(Math.max(0, left))), h("span", null, `von ${sup} übrig`));
      card.append(top);
      const bar = h("div", "z-bar");
      const fill = h("i");
      fill.style.width = `${Math.max(0, Math.min(100, (left / sup) * 100))}%`;
      bar.append(fill);
      card.append(bar);
      const arr = arrivalStop(t, now);
      const fc = T.stockForecast(t, now, arr ? arr.plan : null);
      if (left <= 0) card.append(h("p", "z-line is-bad", left < 0 ? `Vorrat ist leer, ${-left} mehr getrunken als eingetragen.` : "Vorrat ist leer."));
      else if (fc.rate == null) card.append(h("p", "z-line", "Das Tempo zeigt die App nach 15 Minuten Fahrt."));
      else card.append(h("p", "z-line", `Tempo ${nf1.format(fc.rate)} Bier pro Stunde` + (fc.emptyAt ? ` · reicht bis etwa ${fmtTime(fc.emptyAt)}` : "")));
      if (arr && fc.enough != null && left > 0) {
        card.append(h("p", "z-line " + (fc.enough ? "is-good" : "is-bad"), fc.enough
          ? `Reicht bis zur Ankunft in ${arr.name} (${fmtTime(arr.plan)}).`
          : `Bis zur Ankunft in ${arr.name} (${fmtTime(arr.plan)}) fehlen etwa ${fc.missing} ${beerWord(fc.missing)}.`));
      }
    }
    const counts = T.beersBy(t);
    const ul = h("ul", "pot z-counts");
    members(t).sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0)).forEach((p) => {
      const li = h("li");
      li.append(chip(p, counts[p.id] || 0));
      ul.append(li);
    });
    card.append(ul);
    const acts = h("div", "z-links");
    acts.append(btn("link-btn", "Für andere zählen", () => openSheet({ kind: "beer" })));
    if (me && counts[me]) acts.append(btn("link-btn", "Mein letztes zurück", () => { dropBeer(me); ctx.toast("Dein letztes Bier ist wieder raus."); }));
    card.append(acts);
    return card;
  }
  function stopsCard(t, me, now) {
    const card = h("section", "z-card");
    const head = h("div", "z-card-head");
    head.append(h("h2", "z-card-title", "Verspätungs-Tipp"), btn("mini-btn ghost", "+ Station", () => openSheet({ kind: "addstop" })));
    card.append(head);
    const list = T.stopList(t);
    if (!list.length) card.append(h("p", "z-line", "Noch keine Station. Tragt ein, wo ihr ankommt oder umsteigt, mit der Zeit laut Fahrplan."));
    const ul = h("ul", "z-stops");
    const nMem = members(t).length;
    for (const s of list) {
      const li = h("li");
      const b = h("button", "z-stop");
      b.type = "button";
      const main = h("span", "z-stop-main");
      main.append(h("strong", null, s.name));
      const n = Object.keys(s.tips).length;
      let side, sub;
      if (s.real) {
        const sc = T.stopScore(s);
        side = h("span", "z-stop-v", plusMin(s.real.m));
        sub = sc.best.length ? `Am nächsten: ${listOf(sc.best.map(nameOf))}` : "Niemand hat getippt";
        b.classList.add("is-done");
      } else if (T.stopOpen(s, now)) {
        const mine = me && s.tips[me];
        side = h("span", "tipp-state" + (mine ? " is-mine" : ""), mine ? `Dein Tipp ${plusMin(mine.m)}` : "Tippen");
        sub = `an ${fmtTime(s.plan)} · Tipps bis ${fmtTime(T.stopLock(s))} · ${n} von ${nMem}`;
        if (me && T.isMember(t, me) && !mine) b.classList.add("is-due");
      } else {
        side = h("span", "tipp-state", "Auflösen");
        sub = `an ${fmtTime(s.plan)} · Tipps zu · ${n} ${n === 1 ? "Tipp" : "Tipps"}`;
        b.classList.add("is-wait");
      }
      main.append(h("small", null, sub));
      b.append(main, side);
      b.addEventListener("click", () => openSheet({ kind: "stop", id: s.id }));
      li.append(b);
      ul.append(li);
    }
    card.append(ul);
    card.append(h("p", "caption", RULES.stop));
    return card;
  }
  function gameTiles(t, me) {
    const box = h("div", "z-tiles");
    const td = todo(t, me);
    const tile = (iconId, title, sub, due, onClick) => {
      const b = h("button", "z-tile" + (due ? " is-due" : ""));
      b.type = "button";
      const txt = h("span", "z-tile-text");
      txt.append(h("strong", null, title), h("small", null, sub));
      b.append(icon(iconId, "z-tile-ico"), txt, icon("i-chev", "z-tile-chev"));
      b.addEventListener("click", onClick);
      return b;
    };
    const qSub = (kind, idle) => {
      const x = stepNow(kind, t, me);
      const out = me && T.isOut(t, kind, me) ? " · du setzt aus" : "";
      if (!x) return idle + out;
      const k = x.set.k;
      if (x.phase === "done") return `Runde ${k} vorbei · nächste Runde starten` + out;
      const q = x.q;
      const head = `Runde ${k} · Frage ${q.n} von ${T.SET_SIZE}`;
      if (x.phase === "reveal") return `${head} · Auflösung ansehen`;
      if (x.phase === "ask") return `${head} · du bist dran`;
      const miss = T.missing(t, q).length;
      if (x.phase === "wait") return `${head} · warte auf ${miss === 1 ? nameOf(T.missing(t, q)[0]) : miss + " andere"}`;
      return `${head} · ${answeredOf(t, q)} von ${T.playerIds(t, kind).length} fertig` + out;
    };
    box.append(tile("i-quiz", "FCA-Quiz", qSub("quiz", "Wer kennt den FCA am besten?"), td.quiz, () => openSheet({ kind: "quiz" })));
    box.append(tile("i-vote", "Wer würde eher …?", qSub("wwe", "Alle zeigen auf einen. Wer trinkt?"), td.wwe, () => openSheet({ kind: "wwe" })));
    const m = Z.maex;
    const mSub = m && m.tripId === t.id && m.phase !== "setup" ? `Läuft auf diesem Handy · ${nameOf(m.players[m.cur])} ist dran` : "Würfeln, ansagen, lügen. Ein Handy geht reihum.";
    box.append(tile("i-dice", "Mäxchen", mSub, false, () => openSheet({ kind: "maex" })));
    return box;
  }
  function bilanz(t) {
    const rows = T.tripTable(t).sort((a, b) => b.beers - a.beers || b.quiz - a.quiz);
    const box = h("div", "z-table");
    const head = h("div", "z-row z-row-head");
    ["", "Bier", "Quiz", "Tipp", "Mäxchen"].forEach((x, i) => head.append(h("span", null, x || "Name")));
    box.append(head);
    if (!rows.length) { box.append(h("p", "empty", "Noch keine Mitfahrer.")); return box; }
    const max = (k) => Math.max(...rows.map((r) => r[k]));
    for (const r of rows) {
      const p = person(r.pid);
      const row = h("div", "z-row");
      const who = h("span", "who");
      who.style.setProperty("--c", p.color);
      who.append(h("i", "dot"), h("span", null, p.name));
      row.append(who);
      for (const k of ["beers", "quiz", "hits", "maex"]) row.append(h("span", "num" + (r[k] && r[k] === max(k) ? " is-gold" : ""), String(r[k])));
      box.append(row);
    }
    box.append(h("p", "caption", "Quiz: richtige Antworten. Tipp: am nächsten an der Verspätung. Mäxchen: verlorene Runden."));
    return box;
  }

  /* ---------- Zug-Fenster ---------- */
  function openSheet(s) {
    Z.sheet = s;
    Z.as = null;
    Z.armed = null;
    els.sheet.hidden = false;
    ctx.syncBackdrop();
    renderSheet();
    els.sheet.scrollTop = 0;
  }
  function closeSheet() {
    if (els.sheet.hidden) return;
    els.sheet.hidden = true;
    Z.sheet = null;
    Z.as = null;
    Z.draft = {};
    ctx.syncBackdrop();
    renderView();
    renderDot();
  }
  function closeTop() {
    if (els.sheet.hidden) return false;
    if (Z.as) { Z.as = null; renderSheet(); return true; }
    closeSheet();
    return true;
  }
  function sheetBase(label, title, note) {
    els.label.textContent = label;
    els.title.textContent = title;
    els.note.textContent = note || "";
    els.note.hidden = !note;
    els.body.replaceChildren();
    els.actions.replaceChildren();
    els.actions.className = "sheet-actions";
    els.title.className = "presence-title";
  }
  function single(text = "Fertig", fn = closeSheet) {
    els.actions.className = "sheet-actions sheet-actions-single";
    els.actions.append(btn("sheet-next", text, fn));
  }
  function renderSheet() {
    if (els.sheet.hidden || !Z.sheet) return;
    if (typing()) { Z.pend = true; return; }
    const s = Z.sheet;
    const t = trip();
    if (s.kind !== "start" && s.kind !== "who" && !running()) { closeSheet(); return; }
    ({ who: sheetWho, start: sheetStart, members: sheetMembers, supply: sheetSupply, beer: sheetBeer, addstop: sheetAddStop,
      stop: sheetStop, quiz: sheetQuiz, wwe: sheetWwe, maex: sheetMaex })[s.kind](s, t);
  }

  function sheetWho(s) {
    const lost = lostMe();
    sheetBase(s.label || "Zugfahrt", "Wer bist du?", (lost ? `${nameOf(lost)} ist jetzt auf einem anderen Handy angemeldet. ` : "")
      + "Wird auf diesem Handy gemerkt, ändern geht unter Kader → Einstellungen. In der gemeinsamen Runde gibst du nur deine eigenen Tipps, Antworten und Biere ein; dein Name steht im Tippspiel oben.");
    const done = () => {
      if (s.onDone) setTimeout(s.onDone, 0);
      else if (s.back) setTimeout(() => openSheet({ kind: s.back }), 0);
    };
    const me = meId();
    const t = trip();
    const take = (p) => {
      setMe(p.id);
      if (running() && !T.isMember(trip(), p.id)) change((x) => { x.members[p.id] = Date.now(); });
      closeSheet();
      ctx.toast(`Gemerkt: Du bist ${p.name}.`);
      if (ctx.onMe) ctx.onMe();
      done();
    };
    const ul = h("ul", "tipp-people");
    const ps = st().players.slice().sort((a, b) => (a.guest ? 1 : 0) - (b.guest ? 1 : 0));
    for (const p of ps) {
      const li = h("li");
      const other = ownPhone(p.id);
      const tag = p.id === me ? stateTag(true, "Das bin ich", "") : h("span", "tipp-state", other ? "anderes Handy" : "Ich");
      li.append(personBtn(p, tag, () => {
        if (p.id === me) { closeSheet(); done(); return; }
        // Gehört schon einem anderen Handy: nur mit Admin-PIN (z. B. neues Handy oder App vom Home-Bildschirm)
        if (other) ctx.requireAdmin(`${p.name} übernehmen`, () => take(p), `${p.name} ist schon auf einem anderen Handy angemeldet. Ist das auch deins (neues Handy, App vom Home-Bildschirm)? Übernehmen darf nur der Admin.`);
        else take(p);
      }, (p.id === me ? " is-done" : "") + (other ? " is-other" : "")));
      ul.append(li);
    }
    if (!ps.length) ul.append(h("li", "empty", "Noch niemand im Kader."));
    els.body.append(ul);
    if (ctx.group) els.body.append(h("p", "caption", "„anderes Handy“: Diese Person spielt schon auf ihrem eigenen Handy. Wer kein eigenes Handy dabei hat, gibt über seinen Namen auf einem anderen Handy ein."));
    els.body.append(btn("link-btn tipp-who", "Niemand, nur zuschauen", () => { setMe(null); closeSheet(); if (ctx.onMe) ctx.onMe(); done(); }));
    single("Abbrechen");
  }

  function sheetStart() {
    const d = Z.draft.start || (Z.draft.start = {
      name: "", beers: 0,
      members: new Set(st().players.filter((p) => !p.guest && p.active).map((p) => p.id).concat(meId() ? [meId()] : []))
    });
    sheetBase("Zugfahrt", "Zugfahrt starten", "Gilt für alle Handys der Runde. Alles lässt sich später ändern.");
    const f = h("label", "z-field");
    f.append(h("span", null, "Ziel"));
    const inp = h("input");
    inp.type = "text";
    inp.maxLength = T.MAX_TRIP_NAME;
    inp.placeholder = "z. B. Bochum";
    inp.value = d.name;
    inp.enterKeyHint = "done";
    inp.addEventListener("input", () => { d.name = inp.value; });
    f.append(inp);
    els.body.append(f);
    els.body.append(h("p", "z-sub", "Wie viel Bier habt ihr dabei?"));
    els.body.append(stepper(d.beers, (v) => { d.beers = v; renderSheet(); }, { min: 0, max: 500, steps: [-1, 1, 6, 20], quick: [], fmt: (v) => `${v} ${beerWord(v)}` }));
    els.body.append(h("p", "z-sub", "Wer fährt mit?"));
    els.body.append(memberSwitches(d.members, () => renderSheet()));
    els.actions.append(btn("sheet-undo", "Abbrechen", closeSheet), btn("sheet-next", "Los geht's", () => {
      startTrip({ name: d.name, beers: d.beers, members: [...d.members] });
      closeSheet();
      ctx.toast(ctx.group ? "Gute Fahrt! Alle Handys der Runde sehen die Zugfahrt." : "Gute Fahrt!");
      if (ctx.group && !meId()) openSheet({ kind: "who" });
    }, !d.members.size));
  }
  function memberSwitches(set, onChange) {
    const ul = h("ul", "presence-list");
    for (const p of st().players) {
      const li = h("li");
      const lab = h("label");
      lab.style.setProperty("--c", p.color);
      const nm = h("span", "player-name", p.name);
      if (p.guest) nm.append(h("small", "player-meta", "Gast"));
      const sw = h("span", "switch");
      const cb = h("input");
      cb.type = "checkbox";
      cb.checked = set.has(p.id);
      cb.addEventListener("change", () => { if (cb.checked) set.add(p.id); else set.delete(p.id); onChange(); });
      sw.append(cb, h("span", "track"), h("span", "sr", `${p.name} fährt mit`));
      lab.append(h("span", "dot"), nm, sw);
      li.append(lab);
      ul.append(li);
    }
    return ul;
  }
  function sheetMembers(s, t) {
    sheetBase("Zugfahrt", "Wer fährt mit?", "Mitfahrer spielen mit. Bei Quiz und Wer würde eher wird aufgelöst, sobald alle geantwortet haben, die nicht aussetzen.");
    const set = new Set(T.memberIds(t));
    els.body.append(memberSwitches(set, () => {
      change((x) => {
        for (const id of Object.keys(x.members)) if (!set.has(id)) delete x.members[id];
        for (const id of set) if (!x.members[id]) x.members[id] = Date.now();
      });
    }));
    single();
  }
  function sheetSupply(s, t) {
    const d = Z.draft.supply || (Z.draft.supply = { n: 6 });
    sheetBase("Bier-Vorrat", "Nachschub", `Bisher eingetragen: ${T.supplyOf(t)} ${beerWord(T.supplyOf(t))}. Neues Bier dazu, z. B. nach dem Umsteigen.`);
    els.body.append(stepper(d.n, (v) => { d.n = v; renderSheet(); }, { min: 1, max: 200, steps: [-1, 1, 6, 20], fmt: (v) => `+${v} ${beerWord(v)}` }));
    const list = Object.values(t.supply).sort((a, b) => b.at - a.at);
    if (list.length) {
      const last = list[0];
      const key = "supplyDel";
      els.body.append(btn("link-btn tipp-who" + (Z.armed === key ? " is-armed" : ""), Z.armed === key ? "Wirklich löschen?" : `Letzten Eintrag löschen (${last.n} um ${fmtTime(last.at)})`, () => {
        if (!confirm2(key)) return;
        change((x) => { delete x.supply[last.id]; });
      }));
    }
    els.actions.append(btn("sheet-undo", "Abbrechen", closeSheet), btn("sheet-next", "Dazu", () => {
      const id = uid("s");
      change((x) => { x.supply[id] = { id, n: d.n, at: Date.now() }; });
      ctx.toast(`${d.n} ${beerWord(d.n)} Nachschub eingetragen.`);
      closeSheet();
    }));
  }
  function sheetBeer(s, t) {
    sheetBase("Bier-Vorrat", "Wer trinkt?", "Für alle ohne eigenes Handy: +1 zählt ein Bier. Wer sein eigenes Handy hat, zählt dort selbst (sonst nur mit Admin-PIN).");
    const counts = T.beersBy(t);
    const me = meId();
    const ul = h("ul", "z-beer-list");
    for (const p of members(t)) {
      const li = h("li", "z-beer-row" + (p.id !== me && ownPhone(p.id) ? " is-other" : ""));
      li.style.setProperty("--c", p.color);
      const nm = h("span", "player-name", p.name);
      if (p.id === me) nm.append(h("small", "player-meta", "Du"));
      else if (ownPhone(p.id)) nm.append(h("small", "player-meta", "eigenes Handy"));
      li.append(h("span", "dot"), nm, h("span", "z-beer-n", String(counts[p.id] || 0)));
      li.append(btn("mini-btn ghost", "−1", () => actFor(p.id, `Bier von ${p.name} zurücknehmen`, () => dropBeer(p.id)), !counts[p.id]));
      li.append(btn("mini-btn", "+1", () => actFor(p.id, `Bier für ${p.name} zählen`, () => { addBeer(p.id); ctx.toast(`Bier für ${p.name} gezählt.`); })));
      ul.append(li);
    }
    els.body.append(ul);
    els.body.append(btn("link-btn tipp-who", "Fehlt jemand? Mitfahrer ändern", () => openSheet({ kind: "members" })));
    single();
  }

  /* Station dazu */
  function sheetAddStop() {
    const d = Z.draft.stop || (Z.draft.stop = { name: "", time: "" });
    sheetBase("Verspätungs-Tipp", "Station dazu", "Wo kommt ihr an oder steigt um? Uhrzeit laut Fahrplan, nicht die aktuelle Prognose.");
    const f1 = h("label", "z-field");
    f1.append(h("span", null, "Bahnhof"));
    const a = h("input");
    a.type = "text";
    a.maxLength = T.MAX_STOP_NAME;
    a.placeholder = "z. B. Ulm Hbf";
    a.value = d.name;
    a.enterKeyHint = "next";
    a.addEventListener("input", () => { d.name = a.value; ok.disabled = !valid(); });
    f1.append(a);
    const f2 = h("label", "z-field");
    f2.append(h("span", null, "Ankunft laut Plan"));
    const b = h("input");
    b.type = "time";
    b.value = d.time;
    b.addEventListener("input", () => { d.time = b.value; ok.disabled = !valid(); });
    b.addEventListener("change", () => { d.time = b.value; ok.disabled = !valid(); });
    f2.append(b);
    els.body.append(f1, f2);
    const valid = () => !!T.cleanText(d.name, T.MAX_STOP_NAME) && T.planFromTime(d.time) != null;
    els.body.append(h("p", "caption", `Tippen geht bis ${T.LOCK_BEFORE / MIN} Minuten vor der geplanten Ankunft.`));
    const ok = btn("sheet-next", "Eintragen", () => {
      const plan = T.planFromTime(d.time);
      if (!valid()) return;
      const id = uid("st");
      change((x) => { x.stops[id] = { id, name: T.cleanText(d.name, T.MAX_STOP_NAME), plan, at: Date.now(), tips: {}, real: null }; });
      Z.draft.stop = null;
      openSheet({ kind: "stop", id });
    }, !valid());
    els.actions.append(btn("sheet-undo", "Abbrechen", closeSheet), ok);
  }

  /* Station: tippen, auflösen, Ergebnis */
  function sheetStop(s, t) {
    const x = t.stops[s.id];
    if (!x) { closeSheet(); return; }
    const now = Date.now();
    const open = T.stopOpen(x, now);
    const me = meId();
    const mem = members(t);
    const note = `Ankunft laut Plan ${fmtTime(x.plan)} · ` + (x.real ? (x.real.m ? `angekommen mit ${plusMin(x.real.m)}` : "pünktlich angekommen") : open ? `Tipps bis ${fmtTime(T.stopLock(x))}` : "Tipps sind zu");
    sheetBase("Verspätungs-Tipp", x.name, note);
    // Manuelles Ergebnis eintragen oder ändern
    if (s.manual) {
      const d = Z.draft.real || (Z.draft.real = { m: x.real ? x.real.m : T.delayNow(x, now) });
      els.body.append(h("p", "z-sub", "Wie viele Minuten Verspätung waren es?"));
      els.body.append(stepper(d.m, (v) => { d.m = v; renderSheet(); }, { min: 0, max: T.MAX_DELAY, quick: [0, 5, 10, 15, 20, 30, 45, 60], fmt: plusMin }));
      els.actions.append(btn("sheet-undo", "Zurück", () => { s.manual = false; Z.draft.real = null; renderSheet(); }),
        btn("sheet-next", "Eintragen", () => { setReal(x, d.m); s.manual = false; Z.draft.real = null; }));
      return;
    }
    if (x.real) {
      const sc = T.stopScore(x);
      const big = h("p", "z-result", plusMin(x.real.m));
      els.body.append(big);
      if (sc.best.length) els.body.append(group(sc.exact ? "Volltreffer: verteilt 4 Schlucke" : "Am nächsten: verteilt 2 Schlucke", "is-right", sc.rows.filter((r) => sc.best.includes(r.pid)), x.real.m));
      if (sc.worst.length) els.body.append(group("Am weitesten weg: trinkt 2 Schlucke", "is-wrong", sc.rows.filter((r) => sc.worst.includes(r.pid)), x.real.m));
      const rest = sc.rows.filter((r) => !sc.best.includes(r.pid) && !sc.worst.includes(r.pid));
      if (rest.length) els.body.append(group("Dazwischen", "", rest, x.real.m));
      if (!sc.rows.length) els.body.append(h("p", "empty", "Niemand hat getippt."));
      const key = "realEdit";
      els.body.append(btn("link-btn tipp-who" + (Z.armed === key ? " is-armed" : ""), Z.armed === key ? "Wirklich ändern?" : "Ergebnis ändern", () => {
        if (!confirm2(key)) return;
        s.manual = true;
        renderSheet();
      }));
      delLink(x);
      single();
      return;
    }
    if (open) {
      const who = Z.as || me;
      if (who) {
        const p = person(who);
        const d = Z.draft.tip && Z.draft.tip.pid === who ? Z.draft.tip : (Z.draft.tip = { pid: who, m: x.tips[who] ? x.tips[who].m : 5 });
        const line = h("div", "z-asline");
        line.append(h("span", null, "Tipp von"), chip(p));
        if (Z.as && me) line.append(btn("link-btn", "Zurück zu mir", () => { Z.as = null; Z.draft.tip = null; renderSheet(); }));
        els.body.append(line);
        els.body.append(stepper(d.m, (v) => { d.m = v; renderSheet(); }, { min: 0, max: T.MAX_DELAY, quick: [0, 5, 10, 15, 20, 30, 45, 60], fmt: plusMin }));
        els.actions.append(btn("sheet-undo", "Fertig", closeSheet), btn("sheet-next", x.tips[who] ? "Tipp ändern" : "Tipp abgeben", () => {
          change((tt) => {
            const y = tt.stops[x.id];
            if (!y || !T.stopOpen(y)) return;
            y.tips[who] = { m: d.m, at: Date.now() };
            if (!tt.members[who]) tt.members[who] = Date.now();
          });
          if (!T.stopOpen(x)) ctx.toast("Zu spät: Die Tipps sind schon zu.");
          else ctx.toast(`${p.name} tippt ${plusMin(d.m)}.`);
          Z.draft.tip = null;
          if (Z.as) Z.as = null;
          renderSheet();
        }));
      } else {
        els.body.append(h("p", "z-sub", "Wer tippt?"));
      }
      // Wer hat schon getippt (verdeckt bis zum Schluss)
      const ul = h("ul", "tipp-people");
      for (const p of mem) {
        const done = !!x.tips[p.id];
        const li = h("li");
        const mine = done && p.id === me;
        const other = p.id !== me && ownPhone(p.id);
        li.append(personBtn(p, stateTag(done, mine ? `${plusMin(x.tips[p.id].m)}` : "getippt", other ? "fehlt noch" : "Tippen"), () => {
          const go = () => { Z.as = p.id === me ? null : p.id; Z.draft.tip = null; renderSheet(); els.sheet.scrollTop = 0; };
          if (p.id === me) go(); else actFor(p.id, `Für ${p.name} tippen`, go);
        }, (done ? " is-done" : "") + (p.id === me ? " is-me" : "") + (other && !done ? " is-other" : "")));
        ul.append(li);
      }
      els.body.append(ul);
      els.body.append(h("p", "caption", "Die Tipps bleiben verdeckt, bis sie zu sind. Name antippen: für jemanden ohne eigenes Handy tippen."));
      if (!who) single();
      earlyLink(x);
      delLink(x);
      return;
    }
    // Tipps zu, noch nicht aufgelöst
    const rows = Object.entries(x.tips).map(([pid, v]) => ({ pid, m: v.m })).sort((a, b) => a.m - b.m);
    els.body.append(group("Die Tipps", "", rows, null));
    if (!rows.length) els.body.append(h("p", "empty", "Niemand hat getippt."));
    els.body.append(h("p", "caption", `„Angekommen“ antippen, sobald der Zug steht: Die App rechnet die Verspätung aus (jetzt wären es ${plusMin(T.delayNow(x, now))}).`));
    delLink(x);
    els.actions.append(btn("sheet-undo", "Von Hand", () => { s.manual = true; renderSheet(); }), btn("sheet-next", "Angekommen", () => setReal(x, T.delayNow(x))));
  }
  function earlyLink(x) {
    const key = "earlyReal";
    els.body.append(btn("link-btn tipp-who" + (Z.armed === key ? " is-armed" : ""), Z.armed === key ? "Tipps schließen und jetzt auflösen?" : "Schon angekommen? Jetzt auflösen", () => {
      if (!confirm2(key)) return;
      setReal(x, T.delayNow(x));
    }));
  }
  function delLink(x) {
    const key = "stopDel";
    els.body.append(btn("link-btn tipp-who z-del" + (Z.armed === key ? " is-armed" : ""), Z.armed === key ? "Wirklich löschen?" : "Station löschen", () => {
      if (!confirm2(key)) return;
      change((t) => { delete t.stops[x.id]; });
      closeSheet();
    }));
  }
  function setReal(x, m) {
    change((t) => { const y = t.stops[x.id]; if (y) y.real = { m, at: Date.now() }; });
    renderSheet();
  }
  function group(title, cls, rows, real) {
    const g = h("div", "rv-group " + cls);
    g.append(h("p", "rv-head", title));
    const ul = h("ul", "rv-list z-rv");
    for (const r of rows) {
      const p = person(r.pid);
      const li = h("li");
      li.style.setProperty("--c", p.color);
      li.append(h("span", "dot"), h("span", "rv-name", p.name), h("span", "z-rv-v", plusMin(r.m) + (real != null ? ` · ${r.diff === 0 ? "genau" : r.diff + " daneben"}` : "")));
      ul.append(li);
    }
    g.append(ul);
    return g;
  }

  /* Quiz und Wer würde eher */
  function sheetQuiz(s, t) { sheetQuestion("quiz", t); }
  function sheetWwe(s, t) { sheetQuestion("wwe", t); }
  // Ablauf je Handy (seit 1.17.0): Frage beantworten → warten, bis alle durch sind → Auflösung bleibt stehen, bis man selbst
  // „Weiter“ tippt → nächste Frage. Nach 10 Fragen das Ergebnis der Runde, dann die nächste Runde.
  function sheetQuestion(kind, t) {
    const label = kind === "quiz" ? "FCA-Quiz" : "Wer würde eher …?";
    const me = meId();
    const x = stepNow(kind, t, me);
    if (!x) {
      sheetBase(label, label, RULES[kind]);
      els.body.append(h("p", "z-sub", `Eine Runde hat ${T.SET_SIZE} Fragen. Jeder antwortet auf seinem eigenen Handy; die nächste Frage kommt, wenn alle durch sind und du die Auflösung gesehen hast.`));
      outToggle(kind, t, me);
      els.actions.append(btn("sheet-undo", "Fertig", closeSheet), btn("sheet-next", "Los geht's", () => newSet(kind)));
      return;
    }
    const set = x.set;
    // Für jemanden ohne eigenes Handy antworten (über seinen Namen)
    if (Z.as) {
      const q = openQ(kind, t);
      if (!q || !T.isMember(t, Z.as)) Z.as = null;
      else { askForm(kind, t, set, q, Z.as, me); return; }
    }
    const q = x.q;
    if (x.phase === "done") {
      sheetBase(`${label} · Runde ${set.k}`, set.endedAt && T.setQs(t, set).some((y) => !y.end) ? "Runde beendet" : "Runde vorbei", null);
      setResult(t, set);
      outToggle(kind, t, me);
      els.actions.append(btn("sheet-undo", "Fertig", closeSheet), btn("sheet-next", "Nächste Runde", () => newSet(kind)));
      return;
    }
    if (x.phase === "reveal") {
      sheetBase(`${label} · Runde ${set.k} · Frage ${q.n} von ${T.SET_SIZE}`, q.q, null);
      els.title.className = "z-qtext";
      els.body.append(h("p", "z-sub z-solved", "Aufgelöst"));
      if (kind === "quiz") quizReveal(q, me); else wweReveal(q, me);
      const last = q.n >= T.SET_SIZE || set.endedAt;
      els.actions.append(btn("sheet-undo", "Später", closeSheet),
        btn("sheet-next", last ? "Zum Ergebnis" : `Weiter zu Frage ${q.n + 1}`, () => { markSeen(t, q.id); renderAll(); els.sheet.scrollTop = 0; }));
      return;
    }
    if (x.phase === "watch") {
      sheetBase(`${label} · Runde ${set.k} · Frage ${q.n} von ${T.SET_SIZE}`, q.q, null);
      els.title.className = "z-qtext";
      if (me && T.isMember(t, me)) outBox(kind, me, true);
      else if (me) els.body.append(h("p", "z-sub", "Du fährst nicht mit. Mitfahrer ändern unter „Mitfahrer“."));
      else els.body.append(btn("link-btn tipp-who", "Wer bist du? Dann spielst du mit", () => openSheet({ kind: "who", back: kind })));
      peopleList(kind, t, q, me);
      waitActions(kind, t, set, q);
      return;
    }
    askForm(kind, t, set, q, me, me);
  }
  // Frage mit Antworten für eine Person (ich oder jemand ohne eigenes Handy)
  function askForm(kind, t, set, q, who, me) {
    const label = kind === "quiz" ? "FCA-Quiz" : "Wer würde eher …?";
    sheetBase(`${label} · Runde ${set.k} · Frage ${q.n} von ${T.SET_SIZE}`, q.q, null);
    els.title.className = "z-qtext";
    const p = person(who);
    if (who !== me) {
      const line = h("div", "z-asline");
      line.append(h("span", null, kind === "quiz" ? "Antwort von" : "Stimme von"), chip(p));
      line.append(btn("link-btn", me ? "Zurück zu mir" : "Zurück", () => { Z.as = null; renderSheet(); }));
      els.body.append(line);
    }
    if (T.isOut(t, kind, who)) {
      outBox(kind, who, who === me);
    } else {
      const mine = q.ans[who];
      const opts = h("div", kind === "quiz" ? "z-opts" : "z-opts z-opts-2");
      if (kind === "quiz") {
        for (const i of T.optOrder(q.id)) {
          const b = btn("z-opt", q.a[i], () => { answer(q, who, i); afterAnswer(); });
          b.setAttribute("aria-pressed", String(!!mine && mine.v === i));
          opts.append(b);
        }
      } else {
        for (const c of members(t).filter((c) => !T.isOut(t, "wwe", c.id))) {
          const b = h("button", "z-opt z-opt-p");
          b.type = "button";
          b.style.setProperty("--c", c.color);
          b.append(h("span", "dot"), h("span", null, c.name));
          b.setAttribute("aria-pressed", String(!!mine && mine.v === c.id));
          b.addEventListener("click", () => { answer(q, who, c.id); afterAnswer(); });
          opts.append(b);
        }
      }
      els.body.append(opts);
      if (mine) {
        const miss = T.missing(t, q);
        els.body.append(h("p", "tipp-ok", (kind === "quiz" ? "Gespeichert." : "Abgestimmt.") + (miss.length
          ? ` Warte auf ${listOf(miss.map(nameOf))}. Ändern geht bis zur Auflösung.` : " Ändern geht bis zur Auflösung.")));
        if (miss.length && ctx.offline()) els.body.append(h("p", "caption z-net", "Kein Netz: Antworten der anderen kommen an, sobald das Handy wieder Netz hat."));
      }
      els.body.append(btn("link-btn tipp-who", who === me ? "Ich setze aus" : `${p.name} setzt aus`, () => { Z.as = null; setOut(kind, who, true); }));
    }
    peopleList(kind, t, q, me);
    waitActions(kind, t, set, q);
  }
  // Wer ist bei dieser Frage fertig (Antworten bleiben verdeckt)
  function peopleList(kind, t, q, me) {
    els.body.append(h("p", "z-sub", `${answeredOf(t, q)} von ${T.playerIds(t, kind).length} ${kind === "quiz" ? "haben geantwortet" : "haben abgestimmt"}`));
    const ul = h("ul", "tipp-people");
    for (const p of members(t)) {
      const done = !!q.ans[p.id];
      const out = T.isOut(t, kind, p.id);
      const other = p.id !== me && ownPhone(p.id);
      const li = h("li");
      const tag = out ? h("span", "tipp-state", "setzt aus")
        : stateTag(done, "fertig", other ? "fehlt noch" : p.id === me ? "Du" : kind === "quiz" ? "Antworten" : "Abstimmen");
      li.append(personBtn(p, tag, () => {
        if (p.id === me) { Z.as = null; renderSheet(); els.sheet.scrollTop = 0; return; }
        actFor(p.id, kind === "quiz" ? `Für ${p.name} antworten` : `Für ${p.name} abstimmen`, () => { Z.as = p.id; renderSheet(); els.sheet.scrollTop = 0; });
      }, (out ? " is-out" : done ? " is-done" : "") + (p.id === me ? " is-me" : "") + (other && !done && !out ? " is-other" : "")));
      ul.append(li);
    }
    els.body.append(ul);
    els.body.append(h("p", "caption", RULES[kind] + " Aufgelöst wird, sobald alle durch sind, die nicht aussetzen. Name antippen: für jemanden ohne eigenes Handy."));
  }
  // Unten: nicht mehr warten (auflösen), Runde beenden, Fenster zu
  function waitActions(kind, t, set, q) {
    const endKey = "endset-" + kind;
    els.body.append(btn("link-btn tipp-who z-del" + (Z.armed === endKey ? " is-armed" : ""), Z.armed === endKey ? "Runde wirklich beenden?" : "Runde beenden", () => {
      if (!confirm2(endKey)) return;
      endSet(set);
    }));
    const key = "reveal-" + kind;
    const miss = T.missing(t, q);
    const a = Object.keys(q.ans).length;
    els.actions.append(
      btn("sheet-undo" + (Z.armed === key ? " is-armed" : ""), Z.armed === key ? "Wirklich auflösen?" : "Nicht mehr warten", () => {
        if (!a) { ctx.toast("Noch hat niemand geantwortet."); return; }
        if (!confirm2(key)) { ctx.toast(`Es fehlen noch: ${listOf(miss.map(nameOf))}. Nochmal tippen löst ohne sie auf.`); return; }
        reveal(q);
      }, !a || !miss.length),
      btn("sheet-next", "Fertig", closeSheet)
    );
  }
  // Ergebnis einer Runde
  function setResult(t, set) {
    const rows = T.setTable(t, set);
    const n = T.setQs(t, set).filter((q) => q.end).length;
    const box = h("div", "z-table z-settable");
    const head = h("div", "z-row z-row-head z-row-2");
    head.append(h("span", null, "Name"), h("span", null, set.kind === "quiz" ? "Richtig" : "Meiste Stimmen"));
    box.append(head);
    for (const r of rows) {
      const p = person(r.pid);
      const row = h("div", "z-row z-row-2");
      const who = h("span", "who");
      who.style.setProperty("--c", p.color);
      who.append(h("i", "dot"), h("span", null, p.name));
      row.append(who, h("span", "num" + (r.n && r.n === rows[0].n ? " is-gold" : ""), set.kind === "quiz" ? `${r.n} von ${r.of}` : String(r.n)));
      box.append(row);
    }
    if (!rows.length) box.append(h("p", "empty", "Niemand hat mitgemacht."));
    els.body.append(h("p", "z-sub", `${n} von ${T.SET_SIZE} Fragen gespielt.` + (rows.length && rows[0].n
      ? (set.kind === "quiz" ? ` Bester: ${listOf(rows.filter((r) => r.n === rows[0].n).map((r) => nameOf(r.pid)))}.` : "") : "")));
    els.body.append(box);
  }
  // Aussetzen: Hinweis mit „Wieder mitspielen“
  function outBox(kind, pid, isMe) {
    const box = h("div", "z-out");
    box.append(h("p", null, isMe ? "Du setzt bei diesem Spiel aus. Du wirst nicht abgewartet" + (kind === "wwe" ? " und stehst nicht zur Wahl." : ".")
      : `${nameOf(pid)} setzt bei diesem Spiel aus.`));
    box.append(btn("mini-btn", isMe ? "Wieder mitspielen" : `${nameOf(pid)} spielt wieder mit`, () => { Z.as = null; setOut(kind, pid, false); }));
    els.body.append(box);
  }
  // Auf der Start- und Auflösungsseite: eigener Schalter
  function outToggle(kind, t, me) {
    if (!me || !T.isMember(t, me)) return;
    if (T.isOut(t, kind, me)) outBox(kind, me, true);
    else els.body.append(btn("link-btn tipp-who", "Ich setze aus", () => setOut(kind, me, true)));
  }
  function afterAnswer() {
    // Handy wird herumgereicht: nach der Antwort zurück zur Liste bzw. zu mir
    Z.as = null;
    renderSheet();
  }
  function quizReveal(q, me) {
    const res = T.quizResult(q);
    if (me && q.ans[me]) els.body.append(h("p", "rv-me " + (q.ans[me].v === 0 ? "is-right" : "is-wrong"), q.ans[me].v === 0 ? "Du lagst richtig." : "Du lagst daneben."));
    else if (me && T.isMember(trip(), me)) els.body.append(h("p", "rv-me", "Du hast nicht geantwortet."));
    const opts = h("div", "z-opts");
    for (const i of T.optOrder(q.id)) {
      const by = Object.entries(q.ans).filter(([, x]) => x.v === i).map(([pid]) => nameOf(pid));
      const b = h("div", "z-opt is-static" + (i === 0 ? " is-right" : by.length ? " is-wrong" : ""));
      b.append(h("span", null, q.a[i]));
      if (by.length) b.append(h("small", null, listOf(by)));
      opts.append(b);
    }
    els.body.append(opts);
    const solo = res.right.length === 1 && res.wrong.length ? ` ${nameOf(res.right[0])} verteilt 3 Schlucke.` : "";
    if (!res.right.length && !res.wrong.length) els.body.append(h("p", "empty", "Niemand hat geantwortet."));
    else if (!res.wrong.length) els.body.append(h("p", "tipp-ok", `Alle richtig. Niemand trinkt.${solo}`));
    else els.body.append(h("p", "z-verdict", `Trinken: ${listOf(res.wrong.map(nameOf))}.${solo}`));
  }
  function wweReveal(q, me) {
    const res = T.wweResult(q);
    if (me && res.top.includes(me)) els.body.append(h("p", "rv-me is-wrong", "Du hast die meisten Stimmen."));
    const ul = h("ul", "z-votes");
    for (const r of res.rows) {
      const p = person(r.pid);
      const li = h("li", res.top.includes(r.pid) ? "is-top" : "");
      li.style.setProperty("--c", p.color);
      const nm = h("span", "z-vote-name");
      nm.append(h("span", "dot"), h("strong", null, p.name), h("small", null, listOf(r.by.map(nameOf))));
      li.append(nm, h("span", "z-vote-n", String(r.n)));
      ul.append(li);
    }
    els.body.append(ul);
    if (!res.rows.length) els.body.append(h("p", "empty", "Niemand hat abgestimmt."));
    else els.body.append(h("p", "z-verdict", `${listOf(res.top.map(nameOf))} ${res.top.length > 1 ? "trinken je" : "trinkt"} ${sips(res.rows[0].n)}.`));
  }

  /* Mäxchen: läuft nur auf diesem Handy (wird herumgereicht), verlorene Runden gehen in die Bilanz */
  function loadMaex() {
    try { const m = JSON.parse(lsGet(MAEX_KEY) || "null"); return m && Array.isArray(m.players) ? m : null; } catch (e) { return null; }
  }
  function saveMaex() { if (Z.maex) lsSet(MAEX_KEY, JSON.stringify(Z.maex)); else lsDel(MAEX_KEY); }
  function clearMaex() { Z.maex = null; saveMaex(); }
  function sheetMaex(s, t) {
    let m = Z.maex;
    if (m && m.tripId !== t.id) { clearMaex(); m = null; }
    if (!m || m.phase === "setup") { maexSetup(t); return; }
    const P = (i) => person(m.players[(i + m.players.length) % m.players.length]);
    const cur = P(m.cur);
    const rules = () => els.body.append(h("p", "caption", RULES.maex));
    const stopKey = "maexStop";
    const stopBtn = () => btn("link-btn tipp-who" + (Z.armed === stopKey ? " is-armed" : ""), Z.armed === stopKey ? "Wirklich beenden?" : "Spiel beenden", () => {
      if (!confirm2(stopKey)) return;
      clearMaex();
      renderSheet();
      renderView();
    });
    const go = (patch) => { Object.assign(m, patch); saveMaex(); Z.armed = null; renderSheet(); els.sheet.scrollTop = 0; };
    // Aufdecken oder Mäxchen glauben: Verlierer steht fest, kommt in die Bilanz
    const decide = (believed) => {
      let loser, n, kind;
      if (believed) { loser = m.players[m.cur]; n = 1; kind = "believed"; }
      else {
        const r = T.maexReveal(m.real, m.said);
        loser = r.lie ? m.players[m.saidBy] : m.players[m.cur];
        n = r.n;
        kind = r.lie ? "lie" : m.real === "21" ? "maex" : "true";
      }
      const id = uid("m");
      change((x) => { x.maex[id] = { id, pid: loser, at: Date.now(), n }; }, true);
      go({ phase: "reveal", res: { loser, n, kind } });
    };
    const saidLine = () => {
      const said = h("p", "z-said");
      said.append(h("span", null, `${P(m.saidBy).name} sagt`), h("strong", null, T.maexName(m.said)));
      els.body.append(said);
    };
    if (m.phase === "turn") {
      sheetBase("Mäxchen", `${cur.name} ist dran`, m.said ? null : "Neue Runde. Würfeln, heimlich anschauen, ansagen.");
      if (m.said) saidLine();
      if (m.said === "21") els.body.append(h("p", "caption", "Gegen ein Mäxchen kommt nichts mehr. Glauben heißt: einen Schluck trinken. Aufdecken: Ist es echt, trinkst du doppelt."));
      els.body.append(stopBtn());
      rules();
      if (!m.said) {
        els.actions.className = "sheet-actions sheet-actions-single";
        els.actions.append(btn("sheet-next", "Würfeln", () => go({ phase: "rolled", dice: [roll(), roll()] })));
      } else if (m.said === "21") {
        els.actions.append(btn("sheet-undo", "Aufdecken", () => decide(false)), btn("sheet-next", "Glaub ich", () => decide(true)));
      } else {
        els.actions.append(btn("sheet-undo", "Aufdecken", () => decide(false)), btn("sheet-next", "Glauben, würfeln", () => go({ phase: "rolled", dice: [roll(), roll()] })));
      }
      return;
    }
    if (m.phase === "rolled") {
      sheetBase("Mäxchen · nur du schaust", `${cur.name} würfelt`, m.said ? `Ansage davor: ${T.maexName(m.said)}. Du musst höher ansagen.` : null);
      const real = T.maexCode(m.dice[0], m.dice[1]);
      const dice = h("div", "z-dice");
      dice.append(die(m.dice[0]), die(m.dice[1]));
      els.body.append(dice);
      els.body.append(h("p", "z-sub", `Du hast ${T.maexName(real)}. Was sagst du an?`));
      const grid = h("div", "z-ann");
      for (const c of T.higherThan(m.said)) {
        grid.append(btn("z-ann-btn" + (c === real ? " is-true" : ""), c === "21" ? "Mäxchen" : c,
          () => go({ phase: "pass", said: c, real, saidBy: m.cur, cur: (m.cur + 1) % m.players.length, dice: null })));
      }
      els.body.append(grid);
      els.body.append(h("p", "caption", "Goldener Rand: das hast du wirklich. Alles andere ist geblufft."));
      return;
    }
    if (m.phase === "pass") {
      sheetBase("Mäxchen", `Handy an ${cur.name}`, null);
      saidLine();
      els.body.append(h("p", "z-sub", `Gib das Handy an ${cur.name} weiter. Die Würfel sind verdeckt.`));
      els.actions.className = "sheet-actions sheet-actions-single";
      els.actions.append(btn("sheet-next", `${cur.name} hat das Handy`, () => go({ phase: "turn" })));
      return;
    }
    if (m.phase === "reveal" && m.res) {
      const r = m.res;
      const loser = person(r.loser);
      const title = { believed: "Geglaubt", lie: "Gelogen!", maex: "Echtes Mäxchen!", true: "Stimmt!" }[r.kind];
      sheetBase("Mäxchen · aufgedeckt", title, null);
      if (r.kind !== "believed") {
        const dice = h("div", "z-dice");
        const [a, b] = m.real.split("").map(Number);
        dice.append(die(a), die(b));
        els.body.append(dice);
        els.body.append(h("p", "z-sub", `${P(m.saidBy).name} hat ${T.maexName(m.said)} angesagt, gewürfelt war ${T.maexName(m.real)}.`));
      }
      els.body.append(h("p", "z-verdict", `${loser.name} trinkt ${sips(r.n)} und fängt die nächste Runde an.`));
      els.body.append(stopBtn());
      const at = m.players.indexOf(r.loser);
      els.actions.className = "sheet-actions sheet-actions-single";
      els.actions.append(btn("sheet-next", "Nächste Runde", () => go({ phase: "turn", said: null, real: null, saidBy: null, res: null, cur: at < 0 ? 0 : at })));
      return;
    }
    clearMaex();
    maexSetup(t);
  }
  function maexSetup(t) {
    const order = Z.draft.maex || (Z.draft.maex = []);
    sheetBase("Mäxchen", "Wer spielt mit?", "In Sitzreihenfolge antippen. Das Handy geht dann der Reihe nach herum.");
    const ul = h("ul", "tipp-people");
    for (const p of members(t)) {
      const i = order.indexOf(p.id);
      const tag = h("span", "tipp-state" + (i >= 0 ? " is-order" : ""), i >= 0 ? String(i + 1) : "Dabei");
      const li = h("li");
      li.append(personBtn(p, tag, () => {
        const k = order.indexOf(p.id);
        if (k >= 0) order.splice(k, 1); else order.push(p.id);
        renderSheet();
      }, i >= 0 ? " is-done" : ""));
      ul.append(li);
    }
    els.body.append(ul);
    els.body.append(h("p", "caption", RULES.maex));
    els.actions.append(btn("sheet-undo", "Fertig", closeSheet), btn("sheet-next", "Los", () => {
      Z.maex = { tripId: t.id, players: order.slice(), cur: 0, phase: "turn", said: null, real: null, saidBy: null, dice: null, res: null };
      Z.draft.maex = null;
      saveMaex();
      renderSheet();
    }, order.length < 2));
  }

  /* ---------- Änderungen von anderen Handys ---------- */
  function afterRemote(old) {
    const t = trip();
    // Alle durch, aber noch nicht aufgelöst (die letzten Antworten kamen gleichzeitig von zwei Handys): jetzt auflösen
    if (t && !t.endedAt && settleQs(t)) ctx.persist(true);
    if (t && !t.endedAt) {
      if (!old || old.id !== t.id) {
        ctx.toast(`Zugfahrt gestartet${t.name ? " nach " + t.name : ""}. Mitspielen im Reiter „Zug“.`);
      } else {
        const msgs = [];
        for (const kind of ["quiz", "wwe"]) {
          const watching = Z.sheet && Z.sheet.kind === kind;
          const set = T.curSet(t, kind);
          if (!set || watching || T.isOut(t, kind, meId())) continue;
          const game = kind === "quiz" ? "Quizrunde" : "Runde Wer würde eher";
          const oldSet = T.curSet(old, kind);
          if (!oldSet || oldSet.id !== set.id) { msgs.push(`Neue ${game} mit ${T.SET_SIZE} Fragen. Mitspielen im Reiter „Zug“.`); continue; }
          const solved = T.setQs(t, set).filter((q) => q.end && old.qs[q.id] && !old.qs[q.id].end).pop();
          if (solved) {
            if (kind === "quiz") msgs.push(`Quiz, Frage ${solved.n} aufgelöst. Richtig war: ${solved.a[0]}.`);
            else { const r = T.wweResult(solved); if (r.top.length) msgs.push(`Abgestimmt: ${listOf(r.top.map(nameOf))} ${r.top.length > 1 ? "trinken" : "trinkt"}.`); }
          }
        }
        for (const s of T.stopList(t)) {
          const o = old.stops[s.id];
          if (s.real && (!o || !o.real) && !(Z.sheet && Z.sheet.kind === "stop" && Z.sheet.id === s.id)) {
            const sc = T.stopScore(s);
            msgs.push(`${s.name}: ${plusMin(s.real.m)}.` + (sc.best.length ? ` Am nächsten: ${listOf(sc.best.map(nameOf))}.` : ""));
          }
        }
        if (msgs.length) ctx.toast(msgs[msgs.length - 1]);
      }
    } else if (t && t.endedAt && old && old.id === t.id && !old.endedAt) {
      ctx.toast("Die Zugfahrt wurde beendet.");
      clearMaex();
    }
    renderAll();
  }

  function renderAll() {
    renderView();
    renderSheet();
    renderDot();
  }
  // Uhrzeiten und Sperrzeiten weiterlaufen lassen
  setInterval(() => { if (document.visibilityState === "visible" && running()) { renderDot(); if (!Z.sheet && !typing()) renderView(); } }, 30000);

  return {
    render: renderAll,
    renderDot,
    afterRemote,
    closeTop,
    isOpen: () => !els.sheet.hidden,
    busy: () => !els.sheet.hidden || typing(),
    onTab() {
      renderView();
      els.root.scrollTop = 0;
      if (ctx.group && running() && !meId() && !Z.askedWho) { Z.askedWho = true; openSheet({ kind: "who" }); }
    },
    openWho: () => openSheet({ kind: "who", label: "Dieses Handy" }),
    askWho,
    actFor,
    ownPhone,
    touchMe,
    meId,
    meName: () => { const id = meId(); return id ? nameOf(id) : null; }
  };
}
