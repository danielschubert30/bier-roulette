// FCA Bier-Roulette – Ablauf und Oberfläche.
import { load, save, hasSaved, normComp, LOG_MAX, MAX_WHEEL, MAX_ON_WHEEL, MAX_ROSTER, MAX_COMPS, PALETTE, rand, uid, cleanName, cleanTitle, newCompetition } from "./store.js";
import * as SYNC from "./sync.js";
import { createWheel, weightedIndex } from "./wheel.js";
import * as TP from "./tipp.js";
import * as SO from "./shootout.js";
import * as BK from "./backup.js";
import * as ST from "./stats.js";
import { setupSound, unlockAudio, tick, sting, whistle, kickSound, cheer, groan, champFanfare, buzz } from "./sound.js";
import { pick, wait, shuffle, hash, clone, pctF, nf1, beerWord, dayStart, todayKey, fmtDay, seasonStartOf, seasonEndOf, seasonLabel, dayKeyOf, dayTs, cap, fmtTime, fmtDur, shortDur } from "./util.js";
import { createZug } from "./zug.js";
import { SPIN_QUIPS, RESULT_QUIPS, FINAL_INTROS, CHAMPION_QUIPS, SHOT_TEXT, FCA_FACTS, TEMPO_QUIPS } from "./content.js";

const APP_VERSION = "1.17.0";
SYNC.setAppVersion(APP_VERSION);
const NS = "http://www.w3.org/2000/svg";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (id) => document.getElementById(id);

const els = {
  champPill: $("champPill"), champPillName: $("champPillName"),
  roundNo: $("roundNo"), roundState: $("roundState"), undoBtn: $("undoBtn"), presenceBtn: $("presenceBtn"),
  pot: $("pot"), notices: $("notices"),
  stageWheel: $("stageWheel"), stageFinal: $("stageFinal"), stageChamp: $("stageChamp"),
  stageGuest: $("stageGuest"), sgName: $("sgName"), sgText: $("sgText"), stageNote: $("stageNote"),
  wheel: $("wheel"), goal: $("goal"), goalBox: $("goalBox"), score: $("score"), finalCall: $("finalCall"), finalDecide: $("finalDecide"),
  champName: $("champName"), champMeta: $("champMeta"), champQuip: $("champQuip"), champOrder: $("champOrder"),
  ticker: $("ticker"), tickerLabel: $("tickerLabel"), tickerText: $("tickerText"),
  ctaZone: $("ctaZone"), cta: $("cta"), cancelSpin: $("cancelSpin"),
  modeSeg: $("modeSeg"), modeSpin: $("modeSpin"), modeTipp: $("modeTipp"), roundActions: $("roundActions"), wheelOnBtn: $("wheelOnBtn"),
  updateBar: $("updateBar"), updateBtn: $("updateBtn"),
  stageTipp: $("stageTipp"), stMatch: $("stMatch"), stSub: $("stSub"), stQs: $("stQs"), stKing: $("stKing"), stTable: $("stTable"),
  sheet: $("sheet"), sheetBackdrop: $("sheetBackdrop"), sheetLabel: $("sheetLabel"), sheetName: $("sheetName"),
  sheetMeta: $("sheetMeta"), sheetQuip: $("sheetQuip"), sheetUndo: $("sheetUndo"), sheetNext: $("sheetNext"),
  presenceSheet: $("presenceSheet"), presenceList: $("presenceList"), presenceNote: $("presenceNote"),
  presenceCancel: $("presenceCancel"), presenceOk: $("presenceOk"), guestForm: $("guestForm"), guestInput: $("guestInput"),
  guestRoster: $("guestRoster"), roleReg: $("roleReg"), roleGuest: $("roleGuest"),
  champCard: $("champCard"), rangeToday: $("rangeToday"), rangeSeason: $("rangeSeason"), rangeAll: $("rangeAll"),
  kpis: $("kpis"), table: $("table"), tippKingBox: $("tippKingBox"), tippKing: $("tippKing"), jokerBox: $("jokerBox"),
  sheetJoker: $("sheetJoker"), sheetJokerNote: $("sheetJokerNote"), seasonSeg: $("seasonSeg"), seasonMeta: $("seasonMeta"), saldo: $("saldo"), debts: $("debts"), honors: $("honors"),
  squadNote: $("squadNote"), roster: $("roster"), addForm: $("addForm"), nameInput: $("nameInput"), addBtn: $("addBtn"),
  roundTools: $("roundTools"), abortBtn: $("abortBtn"), soundToggle: $("soundToggle"), vibeToggle: $("vibeToggle"),
  resetBtn: $("resetBtn"), version: $("version"), toast: $("toast"),
  compBtn: $("compBtn"), compName: $("compName"), compSheet: $("compSheet"), compList: $("compList"),
  compForm: $("compForm"), compInput: $("compInput"), compCopy: $("compCopy"), compFca: $("compFca"), compClose: $("compClose"),
  pinSheet: $("pinSheet"), pinTitle: $("pinTitle"), pinNote: $("pinNote"), pinForm: $("pinForm"),
  pinInput: $("pinInput"), pinInput2: $("pinInput2"), pinOk: $("pinOk"), pinCancel: $("pinCancel"),
  adminInfo: $("adminInfo"), adminSet: $("adminSet"), adminRemove: $("adminRemove"), tempo: $("tempo"),
  tippBar: $("tippBar"), tippMatch: $("tippMatch"), tippSub: $("tippSub"), tippQs: $("tippQs"),
  tippSheet: $("tippSheet"), tippLabel: $("tippLabel"), tippTitle: $("tippTitle"), tippNote: $("tippNote"),
  tippBody: $("tippBody"), tippActions: $("tippActions"),
  revealSheet: $("revealSheet"), revealLabel: $("revealLabel"), revealTitle: $("revealTitle"), revealSrc: $("revealSrc"),
  revealBody: $("revealBody"), revealActions: $("revealActions"),
  syncDot: $("syncDot"), storeNote: $("storeNote"), groupInfo: $("groupInfo"), groupActions: $("groupActions"),
  joinForm: $("joinForm"), joinInput: $("joinInput"), connectForm: $("connectForm"), connectInput: $("connectInput"),
  groupSheet: $("groupSheet"), groupTitle: $("groupTitle"), groupText: $("groupText"), groupLink: $("groupLink"),
  groupSheetActions: $("groupSheetActions"), loading: $("loading"), loadingText: $("loadingText"), loadingBtn: $("loadingBtn"),
  zugSheet: $("zugSheet"), meInfo: $("meInfo"), meBtn: $("meBtn"),
  backupInfo: $("backupInfo"), backupBtn: $("backupBtn"), restoreBtn: $("restoreBtn"), snapshotBtn: $("snapshotBtn"), restoreInput: $("restoreInput"),
  tippRow: $("tippRow"), tippInvite: $("tippInvite"),
  history: $("history"), historyMeta: $("historyMeta"), debtsMeta: $("debtsMeta")
};

// Gemeinsame Runde? (Einladungslink mit ?g=… oder früher beigetreten). Sonst wie bisher nur auf diesem Handy.
function localIsFresh() {
  if (!hasSaved()) return true;
  return load().competitions.every((c) => !c.rounds.length && !c.round && !c.pending.length && !c.debts.length);
}
const URL_CODE = SYNC.codeFromUrl();
let GROUP = SYNC.savedGroup();
let joinOffer = null;
if (URL_CODE && URL_CODE !== GROUP) {
  if (!GROUP && localIsFresh()) { SYNC.saveGroup(URL_CODE); GROUP = URL_CODE; }
  else joinOffer = URL_CODE;
}
const STORE_KEY = GROUP ? SYNC.CACHE_KEY + GROUP : undefined;
const SNAP_KEY = "fca-bier-roulette:snapshot" + (GROUP ? ":" + GROUP : "");   // automatische Kopie vor dem Löschen (js/backup.js)
const root = load(STORE_KEY);
if (GROUP && !hasSaved(STORE_KEY)) {
  // Noch nichts von der Gruppe auf diesem Handy: Platzhalter anzeigen, bis der gemeinsame Stand da ist
  root._placeholder = true;
  root.competitions.forEach((c) => { c._ph = true; });
  if (hasSaved()) root.settings = { ...load().settings };
}
let state = root.competitions.find((c) => c.id === root.activeId) || root.competitions[0];   // aktive Meisterschaft
const ui = {
  tab: "game", range: "season", seasonStart: null, addAsGuest: false, renaming: null,
  spinning: false, shooting: false, sheetFor: null, sheetDebt: false, presenceCb: null,
  playingId: null,       // offenes Finale, das gerade nachgeholt wird
  champRoundId: null,    // Champion-Anzeige für ein nachgeholtes Finale
  armed: null, armTimer: null, newChamp: false, wheelSig: "", wheelIds: "", finalLine: null, lastQuip: -1,
  tipFor: null, tipDraft: null, tipDone: null,   // Tippspiel: wer gerade verdeckt tippt / zuletzt getippt hat
  reveals: [], revealing: null,   // Auflösungen, die noch angezeigt werden
  lastManual: null,               // letzte Auflösung per Knopf (für „Doch nicht“)
  remoteQ: [], remoteBusy: false, // Änderungen anderer Handys, die gerade nachgespielt werden
  guestBusy: false,               // „Weiter zum Finale“ (letzter Gast) wird gerade gesendet: kein zweiter Tipper
  prunedFor: null,                // Gäste heute schon aufgeräumt (Meisterschaft|Tag)
  hidePick: null,                 // Ziehung, die noch nicht verraten wird (Rad dreht noch)
  roundsDirty: false,             // fertige Runden kamen während einer Animation an
  sheetRemote: false,             // Ergebnis kam von einem anderen Handy
  creating: false, sync: { online: false, pending: false, ready: false, denied: false }
};

const wheel = createWheel(els.wheel, { logoHref: "assets/fca-logo.png" });

/* ---------- Hilfen ---------- */
function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function svg(tag, attrs = {}) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}
function btn(cls, text, onClick, disabled) {
  const b = h("button", cls, text);
  b.type = "button";
  b.disabled = !!disabled;
  b.addEventListener("click", onClick);
  return b;
}

// Verkleinert eine einzeilige Überschrift, bis sie in ihre Box passt.
function fitText(el, maxPx, minPx) {
  el.style.fontSize = maxPx + "px";
  const parent = el.parentElement;
  const cs = getComputedStyle(parent);
  const avail = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4;
  if (avail <= 0) return;
  let size = maxPx;
  for (let i = 0; i < 12 && el.scrollWidth > avail && size > minPx; i++) {
    size = Math.max(minPx, Math.floor(size * Math.min(0.97, avail / el.scrollWidth)));
    el.style.fontSize = size + "px";
  }
}
let toastTimer = null;
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, 3400);
}
let saveWarned = false;
// quiet: automatische Änderung (z. B. Gäste in den Topf), bei einem Zusammenstoß mit einem anderen Handy ohne Meldung
function persist(quiet) {
  if (root._placeholder) return;
  if (!save(root, STORE_KEY) && !saveWarned) {
    saveWarned = true;
    toast("Speichern klappt in diesem Browser nicht. Privater Modus?");
  }
  if (GROUP) SYNC.changed(state.id, !!quiet);
}
// Nur auf diesem Handy zwischenspeichern (Daten kamen von anderen Handys)
function saveLocal() {
  if (!root._placeholder) save(root, STORE_KEY);
}

/* ---------- Anwesenheit, Stammspieler und Gäste ---------- */
const activePlayers = () => state.players.filter((p) => !p.guest && p.active);   // Stammspieler, die mitspielen
const guestList = () => state.players.filter((p) => p.guest);
const presenceSet = () => !!state.presence && state.presence.day === todayKey();
function isGuestId(id) {
  const p = state.players.find((x) => x.id === id);
  if (p) return !!p.guest;
  const q = state.round && state.round.pot.find((x) => x.id === id);
  return !!(q && q.guest);
}
// Ohne Eintrag für heute gelten Stammspieler als da und Gäste als nicht da
const isPresent = (id) => (presenceSet() ? state.presence.ids.includes(id) : !isGuestId(id));
const presentGuests = () => guestList().filter((p) => isPresent(p.id));
const presentCount = () => activePlayers().filter((p) => isPresent(p.id)).length + presentGuests().length;
const guestSlots = () => Math.max(0, MAX_ON_WHEEL - activePlayers().length);

/* ---------- Runden und Daten ---------- */
// Auswertungen stehen in js/stats.js; hier jeweils für die aktive Meisterschaft (state)
const allRoundsAll = () => ST.allRounds(state);
const infoOf = (id, round) => ST.infoOf(state, id, round);
const duties = ST.duties;
const roundAt = (ts) => ST.roundAt(state, ts);
const fetchRecords = () => ST.fetchRecords(state);
const champion = () => ST.champion(state);
const titlesOf = (id) => ST.titlesOf(state, id);
const streakOf = (id) => ST.streakOf(state, id);
const computeTable = () => ST.computeTable(state, rangeStart());
const computeSaldo = (start) => ST.computeSaldo(state, start);
const tipGames = (c = state) => ST.tipGames(c);
const computeTippKing = () => ST.computeTippKing(state, ui.range);
const beerLog = (from) => ST.beerLog(state, from);
const gapsOf = ST.gapsOf;
const formerPlayer = (name) => ST.formerPlayer(state, name);
const guestLastSeen = (id) => ST.guestLastSeen(state, id);
function remaining(round) {
  const out = new Set(round.picks.filter((k) => k !== ui.hidePick).map((k) => k.id));
  return round.pot.filter((p) => !out.has(p.id));
}
const remainingRegs = (r) => remaining(r).filter((p) => !p.guest);
const remainingGuests = (r) => remaining(r).filter((p) => p.guest);
// Gastrunde: Sind nur noch zwei Stammspieler übrig, kommen zuerst die Gäste dran. Das Finale bleibt unter Stammspielern.
const isGuestRound = (r) => remainingRegs(r).length <= 2 && remainingGuests(r).length > 0;
const finalDue = (r) => !r.final && remainingRegs(r).length <= 2 && remainingGuests(r).length === 0;
function wheelList(r) {
  return isGuestRound(r) ? remainingGuests(r) : remaining(r);
}
// Gastrunde mit nur einem Gast: kein Rad. Er hat nicht verloren, deshalb holt er kein Bier: „Gastsieg“, dann Finale
// (Wunsch 05.12.2026: allein drehen ist planlos, und Bier holen ohne zu verlieren ist blöd)
const soloGuest = (r) => (r && !r.final && isGuestRound(r) && remainingGuests(r).length === 1 ? remainingGuests(r)[0] : null);
// Wer spielt das Finale? Für den Text in der Gastrunde
function finalistsLine(r) {
  const regs = remainingRegs(r);
  if (regs.length < 2) return "";
  const away = regs.filter((p) => !isPresent(p.id));
  let t = `Danach Elfmeterschießen: ${regs[0].name} gegen ${regs[1].name}.`;
  if (away.length === 1) t += ` ${away[0].name} fehlt heute, dann wird das Finale nachgeholt oder kampflos gewertet.`;
  if (away.length === 2) t += " Beide fehlen heute, dann wird das Finale nachgeholt.";
  return t;
}
function renderGuestStage(mode) {
  const r = state.round;
  const solo = mode === "spin" ? soloGuest(r) : null;
  const guestRound = mode === "spin" && r && !r.final && isGuestRound(r);
  els.stageGuest.hidden = !solo;
  if (solo) {
    els.stageWheel.hidden = true;
    els.sgName.textContent = solo.name;
    els.sgName.style.color = solo.color;
    els.sgText.textContent = "Gäste spielen kein Finale. Wer als Gast bis zum Schluss übrig bleibt, holt kein Bier und bekommt einen Gastsieg. " + finalistsLine(r);
    requestAnimationFrame(() => fitText(els.sgName, 56, 28));
  }
  els.stageNote.hidden = !(guestRound && !solo);
  if (guestRound && !solo) {
    const regs = remainingRegs(r);
    els.stageNote.textContent = regs.length === 2 ? `Gastrunde: Erst die Gäste. Finale: ${regs[0].name} gegen ${regs[1].name}.` : "Gastrunde: Erst die Gäste, das Finale bleibt unter Stammspielern.";
  }
}
// Gäste stehen nur im Topf, solange sie an diesem Abend da sind
function syncRoundMembers() {
  const r = state.round;
  if (!r || r.final || ui.spinning || ui.sheetFor) return;
  const picked = new Set(r.picks.map((k) => k.id));
  const before = r.pot.length;
  r.pot = r.pot.filter((p) => !p.guest || picked.has(p.id) || (isPresent(p.id) && state.players.some((x) => x.id === p.id)));
  let changed = r.pot.length !== before;
  for (const g of presentGuests()) {
    if (!r.pot.some((p) => p.id === g.id)) {
      r.pot.push({ id: g.id, name: g.name, color: g.color, active: false, guest: true });
      changed = true;
    }
  }
  if (changed) persist(true);
}
function joinRound(p) {
  const r = state.round;
  if (!r || r.pot.some((x) => x.id === p.id)) return;
  if (r.final) { toast(`${p.name} spielt ab der nächsten Runde mit.`); return; }
  r.pot.push({ id: p.id, name: p.name, color: p.color, active: true, guest: false });
  toast(`${p.name} ist ab sofort im Topf.`);
}
// Darf jemand die laufende Runde verlassen? Gibt den Grund zurück, wenn nicht.
function leaveBlocker(id) {
  const name = (state.players.find((x) => x.id === id) || {}).name || "Er";
  const finals = [state.round, ...state.pending].filter((r) => r && r.final && !r.final.winner);
  if (finals.some((r) => r.final.a === id || r.final.b === id)) return `${name} steht im Finale. Erst danach möglich.`;
  const r = state.round;
  if (r && !r.final && remainingRegs(r).some((p) => p.id === id) && remainingRegs(r).length <= 2) return `${name} ist schon unter den letzten zwei.`;
  return null;
}
function leaveRound(id) {
  const r = state.round;
  if (!r || r.final) return;
  if (remaining(r).some((p) => p.id === id)) r.pot = r.pot.filter((p) => p.id !== id);
}
function finalRound() {
  if (ui.playingId) return state.pending.find((r) => r.id === ui.playingId) || null;
  const r = state.round;
  return r && r.final && !r.final.winner ? r : null;
}
function champRound() {
  if (ui.champRoundId) {
    return state.rounds.find((r) => r.id === ui.champRoundId) ||
      (state.lastDone && state.lastDone.id === ui.champRoundId ? state.lastDone : null);
  }
  const r = state.round;
  return r && r.final && r.final.winner ? r : null;
}
function viewMode() {
  // Ein anderes Handy hat gedreht und gleich das Finale gestartet: erst das Rad zu Ende zeigen
  if (ui.hidePick && state.round && state.round.final && !state.round.final.winner && !ui.playingId) return "spin";
  if (ui.champRoundId && champRound()) return "champ";
  if (ui.playingId && finalRound()) return "final";
  const r = state.round;
  if (!r) return "idle";
  if (r.final) return r.final.winner ? "champ" : "final";
  return "spin";
}
function shownRound() {
  const m = viewMode();
  if (m === "champ") return champRound();
  if (m === "final") return finalRound();
  return state.round;
}
const openDebts = () => state.debts.filter((d) => !d.settledAt);
function newDebt(p, roundId, reason, at) {
  const d = { id: uid("d"), playerId: p.id, at, roundId, reason, name: p.name, color: p.color, settledAt: null, beers: null };
  state.debts.push(d);
  return d;
}

/* ---------- Ton, Vibration, Bildschirm ---------- */
setupSound(() => root.settings);   // Ton und Vibration: js/sound.js
let wakeLock = null, wantAwake = false;
async function keepAwake() {
  wantAwake = true;
  if (wakeLock || !("wakeLock" in navigator)) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
  } catch (e) { wakeLock = null; }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (wantAwake) keepAwake();
  zug.touchMe();    // eigenes Handy im gemeinsamen Stand frisch halten (seit 1.17.0)
  renderAll(false); // neuer Abend? Dann fragt die App wieder nach der Anwesenheit
  pollLive(true);   // Tippspiel: gleich den aktuellen Stand holen
  catchUp();
});

/* ---------- Ticker ---------- */
const decks = { fact: [], quip: [] };
function drawFrom(kind) {
  const src = kind === "fact" ? FCA_FACTS : SPIN_QUIPS;
  if (!decks[kind].length) decks[kind] = shuffle(src.map((_, i) => i));
  return src[decks[kind].pop()];
}
function spinLine() {
  if (state.fca && FCA_FACTS.length && rand() < 0.6) return { label: "FCA-Fakt", text: drawFrom("fact") };
  return { label: "Ansage", text: drawFrom("quip") };
}
function setTicker(label, text) {
  if (els.tickerLabel.textContent === label && els.tickerText.textContent === text) return;
  els.tickerLabel.textContent = label;
  els.tickerText.textContent = text;
  els.ticker.classList.remove("is-swapping");
  void els.ticker.offsetWidth;
  els.ticker.classList.add("is-swapping");
}
function finalNeedsDecision(r) {
  const f = r.final;
  return f.shots.length === 0 && (!isPresent(f.a) || !isPresent(f.b));
}
function tickerFor(mode) {
  if (mode === "idle") {
    const n = activePlayers().length;
    if (n < 2) return { label: "Kader", text: "Schalte im Kader mindestens zwei Stammspieler ein." };
    if (!presenceSet()) return { label: "Bereit", text: `Neue Runde mit ${n} im Topf. Vor dem ersten Dreh fragt die App, wer heute da ist.` };
    const g = presentGuests().length;
    return { label: "Bereit", text: `${presentCount() - g} von ${n} Stammspielern da` + (g ? ` plus ${g} ${g === 1 ? "Gast" : "Gäste"}` : "") + ". Wer fehlt, wird ausgegraut." };
  }
  if (mode === "spin") {
    const r = state.round;
    const list = wheelList(r);
    const no = r.picks.filter((k) => !k.absent && !k.free).length + 1;
    if (isGuestRound(r)) {
      return { label: `Gastrunde · Bier Nr. ${no}`, text: "Nur noch die Gäste sind auf dem Rad. Das Finale bleibt unter Stammspielern." };
    }
    const away = list.filter((p) => !isPresent(p.id)).length;
    const ws = list.map((p) => weightFor(p.id));
    const sum = ws.reduce((a, b) => a + b, 0);
    const lo = Math.min(...ws) / sum, hi = Math.max(...ws) / sum;
    const risk = hi - lo < 0.005 ? `Risiko je ${pctF.format(1 / list.length)}.` : `Risiko ${pctF.format(lo)} bis ${pctF.format(hi)}, je nach Tipps.`;
    return {
      label: `Bier Nr. ${no}`,
      text: `${list.length} im Topf` + (away ? `, davon ${away} heute nicht da` : "") + `. ${risk}` + lastBeerNote()
    };
  }
  if (mode === "final") {
    const r = finalRound();
    if (finalNeedsDecision(r)) return { label: "Finale", text: "Ein Finalist fehlt heute. Ihr entscheidet: nachholen oder kampflos." };
    return ui.finalLine || { label: "Finale", text: FINAL_INTROS[0] };
  }
  const r = champRound(), f = r.final;
  const l = infoOf(f.loser, r).name;
  const next = ui.champRoundId ? " Danach geht die laufende Runde weiter." : " Danach geht es mit allen von vorne los.";
  return f.forfeit
    ? { label: "Runde vorbei", text: `${l} fehlte und verliert kampflos. Die Bierschuld bleibt offen.` + next }
    : { label: "Runde vorbei", text: `${l} holt das letzte Bier.` + next };
}

/* ---------- Spielablauf ---------- */
function startRound() {
  const regs = activePlayers();
  if (regs.length < 2) return false;
  const pot = regs.map((p) => ({ id: p.id, name: p.name, color: p.color, active: true, guest: false }))
    .concat(presentGuests().map((p) => ({ id: p.id, name: p.name, color: p.color, active: false, guest: true })));
  state.round = { id: uid("r"), startedAt: Date.now(), pot, picks: [], final: null };
  ui.newChamp = false;
  ui.wheelSig = "";
  if (finalDue(state.round)) startFinal();
  persist();
  return true;
}
// Gibt zurück, ob das Finale begonnen hat. Ohne zwei Stammspieler kein Finale (darf nicht vorkommen; dann hilft Rückgängig).
function startFinal() {
  const r = state.round;
  const rem = remainingRegs(r);
  if (rem.length < 2) return false;
  r.final = SO.newFinal(rem[0].id, rem[1].id, rand);
  const a = infoOf(rem[0].id, r).name, b = infoOf(rem[1].id, r).name;
  ui.finalLine = { label: "Finale", text: `${a} gegen ${b}. ${pick(FINAL_INTROS)}` };
  if (!finalNeedsDecision(r)) whistle();
  return true;
}

async function onCta() {
  unlockAudio();
  keepAwake();
  if (ui.sync && ui.sync.outdated) { toast("Neue Fassung der App: Bitte erst oben neu laden."); return; }
  if (tippOnly()) { openTipp(); return; }
  const mode = viewMode();
  if (mode === "champ") { finishChamp(); return; }
  if (mode === "final" || ui.spinning || ui.sheetFor || ui.guestBusy) return;
  if (!presenceSet()) { openPresence(onCta); return; }
  if (presentCount() < 1) {
    toast("Niemand ist als anwesend eingetragen.");
    openPresence(onCta);
    return;
  }
  if (mode === "idle" && !startRound()) {
    toast("Mindestens zwei Stammspieler im Kader einschalten.");
    return;
  }
  if (viewMode() !== "spin") { renderAll(true); return; }
  if (soloGuest(state.round)) { await guestThrough(); return; }
  await spin();
}

function finishChamp() {
  if (ui.champRoundId) {
    ui.champRoundId = null;
  } else {
    state.round = null;
    ui.finalLine = null;
    persist();
  }
  ui.newChamp = false;
  renderAll(true);
}

// Abbrechen: nur in den ersten Sekunden, solange noch niemand sieht, wo das Rad hält (sonst könnte der Gezogene neu würfeln)
const CANCEL_MS = 2200;
function showCancel(on) {
  els.cancelSpin.hidden = !on;
  els.cta.hidden = on;
}
function cancelSpin() {
  if (!ui.spinning || !ui.cancelOpen) return;
  ui.cancelled = true;
  ui.cancelOpen = false;
  showCancel(false);
  wheel.stop();
}
// Den eben gedrehten Dreh wieder herausnehmen (Abbrechen)
function dropPick(rec) {
  const r = state.round;
  const i = r ? r.picks.indexOf(rec) : -1;
  if (i < 0 || i !== r.picks.length - 1) return false;
  r.picks.pop();
  r.undos = (r.undos || 0) + 1;
  if (rec.debtId) state.debts = state.debts.filter((d) => d.id !== rec.debtId);
  logEvent("cancel", []);   // ohne Namen: wo das Rad gehalten hätte, bleibt offen
  persist();
  return true;
}
// Letzter Gast ist durch: als Ziehung ohne Bier eintragen (free), dann startet das Finale.
// Bis der Server antwortet, ist der Knopf gesperrt. Ein zweiter Tipper drehte sonst das Rad mit den beiden Finalisten,
// und danach hing das Spiel auf allen Handys (Durchsicht 07.12.2026).
async function guestThrough() {
  const r = state.round;
  const g = soloGuest(r);
  if (!g || ui.spinning || ui.guestBusy) return;
  ui.guestBusy = true;
  els.cta.disabled = true;
  try {
    r.picks.push({ id: g.id, at: Date.now(), absent: false, beers: null, debtId: null, free: true });
    persist();
    if (GROUP) {
      const res = await SYNC.commitNow(state.id, 5000);
      if (res === "conflict") { toast("Ein anderes Handy war schneller."); return; }
    }
    toast(`${g.name} ist durch: Gastsieg, kein Bier.`);
  } finally {
    ui.guestBusy = false;
    renderAll(true);
  }
}
async function spin() {
  if (!els.revealSheet.hidden || !els.tippSheet.hidden || ui.remoteBusy || ui.spinning || ui.guestBusy) return;
  const r = state.round;
  // Absicherung: Steht das Finale an (oder läuft schon), wird nicht mehr gedreht
  if (!r || r.final || finalDue(r)) {
    if (r && !r.final && remainingRegs(r).length < 2) toast("Hier stimmt etwas nicht. Bitte die letzte Ziehung mit Rückgängig zurücknehmen.");
    renderAll(true);
    return;
  }
  syncWheel(false);
  const solo = !!soloGuest(r) && wheel.players.length === 1;   // nur ein Gast: nichts zu drehen
  ui.spinning = true;
  ui.cancelled = false;
  ui.cancelOpen = !solo;
  els.cancelSpin.style.setProperty("--cancel-ms", CANCEL_MS + "ms");
  if (!solo) showCancel(true);
  const cancelTimer = solo ? null : setTimeout(() => { ui.cancelOpen = false; showCancel(false); }, CANCEL_MS);
  const aborted = (rec) => {
    clearTimeout(cancelTimer);
    showCancel(false);
    ui.spinning = false;
    ui.hidePick = null;
    if (rec) dropPick(rec);
    toast("Dreh abgebrochen.");
    renderAll(true);
    drainRemote();
  };
  const line = tempoLine();
  // Ergebnis zuerst festlegen und (in der Gruppe) hochladen; so dreht nie jemand gleichzeitig mit
  const idx = weightedIndex(wheel.weights, rand());   // Chance = Feldgröße (Tippspiel), sonst für alle gleich
  const p = wheel.players[idx];
  const absent = !isPresent(p.id);
  const rec = { id: p.id, at: Date.now(), absent, beers: absent ? null : presentCount(), debtId: null };
  const by = meId();
  if (by) rec.by = by;   // wer gedreht hat: nur gespeichert, nirgends angezeigt (Statistik „Am Rad“ auf Daniels Wunsch entfernt)
  if (absent) rec.debtId = newDebt(p, r.id, "pick", rec.at).id;
  r.picks.push(rec);
  ui.hidePick = rec;
  persist();
  renderChrome();
  if (GROUP) {
    setTicker("Moment", "Das Rad wird für alle angeworfen …");
    const res = await SYNC.commitNow(state.id, 5000);
    if (res === "conflict") {
      clearTimeout(cancelTimer);
      showCancel(false);
      ui.spinning = false;
      ui.hidePick = null;
      toast("Ein anderes Handy hat gerade gedreht.");
      renderAll(true);
      drainRemote();
      return;
    }
    // ohne Netz: Der Dreh zählt hier und wird nachgetragen, sobald wieder Netz da ist
  }
  if (ui.cancelled) { aborted(rec); return; }
  setTicker(line.label, line.text);
  const swap = reduceMotion || solo ? null : setTimeout(() => {
    if (!ui.spinning) return;
    const l = spinLine();
    setTicker(l.label, l.text);
  }, 2900);
  renderNotices();
  const landed = solo ? idx : await wheel.spinTo(idx, {
    rnd: rand,
    duration: reduceMotion ? 1100 : 5200 + rand() * 900,
    turns: reduceMotion ? 1 : 6 + Math.floor(rand() * 3),
    onTick: tick,
    reduceMotion
  });
  clearTimeout(swap);
  if (landed === -1 || ui.cancelled) { aborted(rec); return; }
  clearTimeout(cancelTimer);
  showCancel(false);
  if (landed !== idx) console.warn("Rad: Zeiger und Ergebnis weichen ab", landed, idx);
  ui.spinning = false;
  ui.hidePick = null;
  wheel.highlight(p.id);
  if (absent) { groan(); buzz(80); }
  else {
    if (!reduceMotion) wheel.celebrate(p.color);
    sting();
    buzz([40, 40, 110]);
  }
  openSheet(p, absent);
  renderChrome();
  renderNotices();
  drainRemote();
}

function resultTexts(p) {
  const ev = duties(allRoundsAll());
  const mine = ev.filter((e) => e.id === p.id);
  const total = mine.length;
  const today = mine.filter((e) => e.at >= dayStart()).length;
  let meta = `holt zum ${total}. Mal`;
  if (today > 1) meta += ` · heute schon ${today}×`;

  const stats = [];
  let forced = null;
  const todayGaps = gapsOf(beerLog(dayStart()));
  const lastGap = todayGaps[todayGaps.length - 1];
  if (lastGap && lastGap.id === p.id && Date.now() - lastGap.at < 120000) {
    meta += ` · ${shortDur(lastGap.ms)} nach dem letzten Bier`;
    const seasonGaps = gapsOf(beerLog(seasonStartOf()));
    const prevSeason = seasonGaps.slice(0, -1).map((x) => x.ms);
    const prevToday = todayGaps.slice(0, -1).map((x) => x.ms);
    if (prevSeason.length >= 5 && lastGap.ms < Math.min(...prevSeason)) forced = `Saisonrekord im Biertempo: nur ${fmtDur(lastGap.ms)} seit dem letzten Bier.`;
    else if (prevToday.length >= 2 && lastGap.ms < Math.min(...prevToday)) forced = `Tagesrekord im Biertempo: nur ${fmtDur(lastGap.ms)} seit dem letzten Bier.`;
    else if (lastGap.ms >= 3600000) stats.push(`${cap(fmtDur(lastGap.ms))} Durststrecke sind vorbei. Endlich.`);
  }
  const champ = champion();
  if (champ && champ.id === p.id) stats.push("Ausgerechnet der amtierende Champion. Die Krone wackelt.");
  if (total === 1) stats.push("Premiere: das allererste Bier in der ewigen Statistik.");
  const picks = state.round.picks;
  if (picks.length === 1) {
    let s = 1;
    for (let i = state.rounds.length - 1; i >= 0; i--) {
      const first = state.rounds[i].picks[0];
      if (first && first.id === p.id) s++;
      else break;
    }
    if (s >= 2) stats.push(`${s}. Runde in Folge als Erster raus. Das nennt man Konstanz.`);
  }
  if (today >= 3) stats.push(`Heute schon das ${today}. Mal. Am Bierstand kennt man dich jetzt.`);
  const counts = new Map();
  ev.forEach((e) => counts.set(e.id, (counts.get(e.id) || 0) + 1));
  const max = Math.max(...counts.values());
  const leaders = [...counts.values()].filter((v) => v === max).length;
  if (total >= 3 && total === max && leaders === 1) stats.push(`Alleiniger Spitzenreiter der ewigen Bierholer-Tabelle: ${total}× dran.`);

  let quip;
  if (forced) quip = forced;
  else if (stats.length && rand() < 0.75) quip = stats[0];
  else {
    let i = Math.floor(rand() * RESULT_QUIPS.length);
    if (i === ui.lastQuip) i = (i + 1) % RESULT_QUIPS.length;
    ui.lastQuip = i;
    quip = RESULT_QUIPS[i];
  }
  return { meta, quip };
}

function openSheet(p, absent, remote) {
  ui.sheetFor = p.id;
  ui.sheetDebt = absent;
  ui.sheetRemote = !!remote;
  const lastTwo = finalDue(state.round);
  els.sheet.classList.toggle("is-debt", absent);
  els.sheet.style.setProperty("--c", p.color);
  els.sheetName.textContent = p.name;
  if (absent) {
    els.sheetLabel.textContent = "Bierschuld:";
    els.sheetMeta.textContent = "fehlt heute · fliegt raus und schuldet eine Runde";
    els.sheetQuip.textContent = lastTwo ? "Damit steht das Finale fest." : remote ? "Fürs aktuelle Bier wird gleich nachgedreht." : "Fürs aktuelle Bier wird gleich nachgedreht.";
    els.sheetNext.textContent = lastTwo ? "Weiter zum Finale" : remote ? "Weiter" : "Nachdrehen";
  } else {
    const { meta, quip } = resultTexts(p);
    els.sheetLabel.textContent = "Bierholer:";
    els.sheetMeta.textContent = meta;
    els.sheetQuip.textContent = quip;
    els.sheetNext.textContent = lastTwo ? "Weiter zum Finale" : "Weiter";
  }
  const last = state.round && state.round.picks[state.round.picks.length - 1];
  const jk = absent || !last || last.id !== p.id ? [] : jokersOf(p.id);
  els.sheetJoker.hidden = !jk.length;
  if (jk.length) els.sheetJokerNote.textContent = `Rad dreht neu, ${p.name} bleibt drin` + (jk.length > 1 ? ` · noch ${jk.length}` : "");
  els.sheet.hidden = false;
  els.sheetBackdrop.hidden = false;
  fitText(els.sheetName, 84, 34);
  setTimeout(() => els.sheetNext.focus({ preventScroll: true }), 60);
}
function closeSheet() {
  els.sheet.hidden = true;
  syncBackdrop();
  ui.sheetFor = null;
  ui.sheetDebt = false;
  ui.sheetRemote = false;
}
function sheetNext() {
  if (!ui.sheetFor) return;
  unlockAudio();
  const respin = ui.sheetDebt && !ui.sheetRemote;   // nachgedreht wird nur auf dem Handy, das gedreht hat
  closeSheet();
  wheel.highlight(null);
  const r = state.round;
  if (r && finalDue(r)) {
    if (startFinal()) persist(true);
    renderAll(true);
    return;
  }
  renderAll(true);
  if (respin && viewMode() === "spin") spin();
}
function canUndo() {
  const r = state.round;
  if (!r || ui.spinning || ui.shooting || ui.playingId) return false;
  if (r.final) return !r.final.winner && r.final.shots.length === 0 && r.picks.length > 0;
  return r.picks.length > 0;
}
function undoLast() {
  if (!canUndo()) return;
  const r = state.round;
  if (r.final) { r.final = null; ui.finalLine = null; }
  const k = r.picks.pop();
  r.undos = (r.undos || 0) + 1;   // bewusst zurückgenommen (für den Abgleich, siehe freshen in js/sync.js)
  if (k.debtId) state.debts = state.debts.filter((d) => d.id !== k.debtId);
  logEvent("undo", [k.id]);
  persist();
  closeSheet();
  wheel.highlight(null);
  toast(`${infoOf(k.id, r).name} ist wieder im Topf.`);
  renderAll(true);
}

/* ---------- Finale: nachholen oder kampflos ---------- */
function postponeFinal(r) {
  r.final.postponed = true;
  if (!state.pending.some((x) => x.id === r.id)) state.pending.push(r);
  if (state.round && state.round.id === r.id) state.round = null;
  ui.finalLine = null;
  persist();
  toast("Finale verschoben. Für heute startet eine neue Runde.");
  renderAll(true);
}
function decideFinal(r, winnerId, forfeit) {
  const f = r.final;
  f.winner = winnerId;
  f.loser = SO.other(f, winnerId);
  f.endedAt = Date.now();
  if (forfeit) {
    f.forfeit = true;
    f.debtId = newDebt(infoOf(f.loser, r), r.id, "forfeit", f.endedAt).id;
  } else {
    f.beers = presentCount();
  }
  if (state.pending.some((x) => x.id === r.id)) {
    state.pending = state.pending.filter((x) => x.id !== r.id);
    ui.playingId = null;
    ui.champRoundId = r.id;
  }
  if (!state.rounds.some((x) => x.id === r.id)) state.rounds.push(clone(r));
  state.lastDone = clone(r);
  ui.newChamp = true;
  persist();
}
function forfeitFinal(r, awayId) {
  decideFinal(r, SO.other(r.final, awayId), true);
  champFanfare();
  buzz([60, 40, 220]);
  renderAll(true);
}
function playPending(r) {
  if (ui.spinning || ui.shooting || ui.sheetFor) return;
  unlockAudio();
  ui.playingId = r.id;
  const a = infoOf(r.final.a, r).name, b = infoOf(r.final.b, r).name;
  ui.finalLine = { label: "Nachholfinale", text: `${a} gegen ${b}. Jetzt wird nachgeholt.` };
  whistle();
  renderAll(true);
}
function settleDebt(d) {
  if (!presenceSet()) { openPresence(() => settleDebt(d)); return; }
  d.settledAt = Date.now();
  d.beers = presentCount();
  persist();
  toast(`Eingelöst: ${d.name} hat ${d.beers} ${beerWord(d.beers)} geholt.`);
  renderAll(false);
}

/* ---------- Elfmeterschießen ---------- */
let goalBuilt = false, keeperG = null, ballG = null, shotText = null;
function buildGoal() {
  const g = els.goal;
  g.replaceChildren();
  g.append(svg("rect", { class: "goal-net", x: 50, y: 36, width: 260, height: 114 }));
  for (let x = 63; x < 310; x += 13) g.append(svg("line", { class: "goal-netline", x1: x, y1: 36, x2: x, y2: 150 }));
  for (let y = 49; y < 150; y += 13) g.append(svg("line", { class: "goal-netline", x1: 50, y1: y, x2: 310, y2: y }));
  g.append(svg("path", { class: "goal-ground", d: "M0 150 H360 M24 198 H336 M24 198 L50 150 M336 198 L310 150" }));
  g.append(svg("circle", { class: "goal-spot", cx: 180, cy: 233, r: 2.5 }));
  g.append(svg("path", { class: "goal-frame", d: "M50 150 V36 H310 V150" }));

  keeperG = svg("g", { class: "keeper" });
  keeperG.append(
    svg("rect", { class: "keeper-dark", x: 169, y: 122, width: 9, height: 28, rx: 3 }),
    svg("rect", { class: "keeper-dark", x: 182, y: 122, width: 9, height: 28, rx: 3 }),
    svg("rect", { class: "keeper-dark", x: 166, y: 110, width: 28, height: 16, rx: 4 }),
    svg("rect", { class: "keeper-shirt", x: 140, y: 82, width: 28, height: 10, rx: 5 }),
    svg("rect", { class: "keeper-shirt", x: 192, y: 82, width: 28, height: 10, rx: 5 }),
    svg("rect", { class: "keeper-shirt", x: 164, y: 78, width: 32, height: 38, rx: 9 }),
    svg("circle", { class: "keeper-skin", cx: 139, cy: 87, r: 7 }),
    svg("circle", { class: "keeper-skin", cx: 221, cy: 87, r: 7 }),
    svg("circle", { class: "keeper-skin", cx: 180, cy: 66, r: 11 })
  );
  g.append(keeperG);

  ballG = svg("g", { class: "ball" });
  ballG.append(
    svg("circle", { class: "ball-body", cx: 180, cy: 222, r: 11 }),
    svg("polygon", { class: "ball-patch", points: "180,216.5 185.2,220.3 183.2,226.4 176.8,226.4 174.8,220.3" })
  );
  g.append(ballG);

  const zones = [["L", 50, 87, 93.5], ["C", 137, 86, 180], ["R", 223, 87, 266.5]];
  for (const [aim, x, w, cx] of zones) {
    const z = svg("rect", { class: "goal-zone", x, y: 36, width: w, height: 114, "data-aim": aim, role: "button", tabindex: "0" });
    z.setAttribute("aria-label", { L: "Links schießen", C: "In die Mitte schießen", R: "Rechts schießen" }[aim]);
    z.addEventListener("click", () => shoot(aim));
    z.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); shoot(aim); } });
    g.append(z, svg("circle", { class: "goal-zone-target", cx, cy: 92, r: 20 }));
  }
  shotText = svg("text", { class: "shot-text", x: 180, y: 128, "text-anchor": "middle" });
  g.append(shotText);
  goalBuilt = true;
}
function aimPoint(aim, result) {
  const x = { L: 92, C: 180, R: 268 }[aim];
  if (result === "over") return { x: x + (aim === "L" ? -8 : aim === "R" ? 8 : 0), y: 6, s: 0.5 };
  if (result === "post") return aim === "L" ? { x: 52, y: 80, s: 0.6 } : aim === "R" ? { x: 308, y: 80, s: 0.6 } : { x: 180, y: 38, s: 0.6 };
  return { x, y: aim === "C" ? 72 : 86, s: 0.6 };
}
const DIVES = {
  L: "translate(-74px, -6px) rotate(-64deg)",
  C: "translate(0px, -18px)",
  R: "translate(74px, -6px) rotate(64deg)"
};
async function animateShot(res) {
  const pt = aimPoint(res.aim, res.result);
  const dx = pt.x - 180, dy = pt.y - 222;
  const dur = reduceMotion ? 20 : 540;
  const end = `translate(${dx}px, ${dy}px) scale(${pt.s})`;
  kickSound();
  keeperG.animate([{ transform: "translate(0px, 0px) rotate(0deg)" }, { transform: DIVES[res.dive] }],
    { duration: dur, delay: reduceMotion ? 0 : 60, easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" });
  await ballG.animate([{ transform: "translate(0px, 0px) scale(1)" }, { transform: end }],
    { duration: dur, easing: "cubic-bezier(.15,.7,.3,1)", fill: "forwards" }).finished.catch(() => {});
  if (res.result === "save" || res.result === "post") {
    const bx = res.result === "post" ? (res.aim === "L" ? -40 : res.aim === "R" ? 40 : 0) : dx * 0.4;
    const by = res.result === "post" && res.aim === "C" ? dy - 30 : -40;
    await ballG.animate([{ transform: end }, { transform: `translate(${bx}px, ${by}px) scale(0.8)` }],
      { duration: reduceMotion ? 20 : 380, easing: "ease-out", fill: "forwards" }).finished.catch(() => {});
  }
}
function resetGoal() {
  if (!goalBuilt) return;
  keeperG.getAnimations().forEach((a) => a.cancel());
  ballG.getAnimations().forEach((a) => a.cancel());
}
function showShotText(txt) {
  shotText.textContent = txt;
  shotText.classList.remove("is-on");
  void shotText.getBoundingClientRect();
  shotText.classList.add("is-on");
}
async function shoot(aim) {
  const r = finalRound();
  if (!r || ui.shooting || ui.remoteBusy || finalNeedsDecision(r)) return;
  const f = r.final;
  unlockAudio();
  keepAwake();
  ui.shooting = true;
  els.goal.classList.remove("is-ready");
  renderNotices();
  const by = SO.nextShooter(f);
  const res = SO.resolveShot(aim, rand);
  const shot = { by, aim: res.aim, dive: res.dive, result: res.result, at: Date.now() };
  f.shots.push(shot);
  const w = SO.decide(f);
  if (w) decideFinal(r, w, false);
  else persist();
  els.finalCall.textContent = `${infoOf(by, r).name} läuft an …`;
  if (GROUP) {
    const c = await SYNC.commitNow(state.id, 5000);
    if (c === "conflict") {
      ui.shooting = false;
      toast("Ein anderes Handy hat gerade geschossen.");
      renderAll(true);
      drainRemote();
      return;
    }
  }
  await playShot(r, shot, w);
  drainRemote();
}
// Schuss zeigen (eigener oder von einem anderen Handy); der Stand enthält ihn schon
async function playShot(r, shot, w) {
  const f = r.final;
  await animateShot(shot);
  showShotText(pick(SHOT_TEXT[shot.result]));
  if (shot.result === "goal") { cheer(); buzz(60); } else groan();
  const a = infoOf(f.a, r).name, b = infoOf(f.b, r).name;
  if (w) {
    renderFinalScore(r);
    els.finalCall.textContent = `${infoOf(w, r).name} gewinnt ${SO.scoreLine(f)}.`;
    await wait(reduceMotion ? 600 : 1700);
    resetGoal();
    ui.shooting = false;
    champFanfare();
    buzz([60, 40, 60, 40, 220]);
    renderAll(true);
    return;
  }
  const both = SO.taken(f, f.a) >= SO.KICKS && SO.taken(f, f.b) >= SO.KICKS;
  ui.finalLine = { label: both ? "Sudden Death" : "Elfmeterschießen", text: `${a} ${SO.goals(f, f.a)} : ${SO.goals(f, f.b)} ${b}` };
  setTicker(ui.finalLine.label, ui.finalLine.text);
  renderFinalScore(r);
  await wait(reduceMotion ? 500 : 1250);
  resetGoal();
  ui.shooting = false;
  renderGame(false);
}

/* ---------- Darstellung: Spiel ---------- */
function syncWheel(animate) {
  const mode = viewMode();
  const base = mode === "spin" ? wheelList(state.round) : mode === "idle" ? activePlayers().concat(presentGuests()) : [];
  const list = base.map((p) => ({ id: p.id, name: p.name, color: p.color, absent: !isPresent(p.id), w: weightFor(p.id) }));
  const sig = list.map((p) => p.id + p.color + p.name + (p.absent ? "-" : "+") + p.w.toFixed(2)).join("|");
  if (sig === ui.wheelSig) return;
  if (ui.revealing) return;   // Feldgrößen ändern sich erst sichtbar, wenn das Auflösungs-Fenster zu ist
  const ids = list.map((p) => p.id + p.name).join("|");
  const sameIds = ids === ui.wheelIds;
  ui.wheelSig = sig;
  ui.wheelIds = ids;
  wheel.draw(list, "Kader einschalten", { morph: !reduceMotion });
  const rotor = els.wheel.querySelector(".wheel-rotor");
  if (animate && !sameIds && !reduceMotion && rotor && rotor.animate) {
    rotor.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
  }
}

function chip(p, cls, no, tag) {
  const li = h("li", "chip" + (cls ? " " + cls : ""));
  li.style.setProperty("--c", p.color);
  if (no) li.append(h("span", "chip-no", `${no}.`));
  li.append(h("span", "dot"), h("span", null, p.name));
  if (!no && jokersOf(p.id).length) {
    const jk = icon("i-joker", "chip-joker");
    jk.setAttribute("aria-label", "hat einen Joker");
    jk.setAttribute("role", "img");
    jk.removeAttribute("aria-hidden");
    li.append(jk);
  }
  if (tag) li.append(h("span", "chip-tag", tag));
  if (!no) {
    const tm = tipMarks(p.id);
    if (tm) li.append(tm);
  }
  return li;
}

function renderChrome() {
  if (tippOnly()) { renderTippOnly(); return; }
  const mode = viewMode();
  const r = shownRound();
  if (ui.playingId && mode === "final") els.roundNo.textContent = "Nachholfinale";
  else if (mode === "champ" && ui.champRoundId) els.roundNo.textContent = "Nachholfinale";
  else els.roundNo.textContent = `Runde ${mode === "champ" ? state.rounds.length : state.rounds.length + 1}`;

  let stateText = "";
  if (mode === "idle") stateText = `${activePlayers().length + presentGuests().length} im Topf`;
  else if (mode === "spin") stateText = isGuestRound(r) ? "Gastrunde" : `Bier Nr. ${r.picks.filter((k) => !k.absent && !k.free && k !== ui.hidePick).length + 1}`;
  else if (mode === "final") stateText = "Finale";
  else stateText = "Entschieden";
  els.roundState.textContent = stateText;

  els.pot.replaceChildren();
  if (mode === "idle") {
    for (const p of activePlayers()) els.pot.append(chip(p, isPresent(p.id) ? "" : "is-absent", null, isPresent(p.id) ? null : "fehlt"));
    for (const p of presentGuests()) els.pot.append(chip(p, "", null, "Gast"));
  } else if (r) {
    const order = new Map(r.picks.filter((k) => k !== ui.hidePick).map((k, i) => [k.id, { no: i + 1, debt: k.absent }]));
    if (r.final && r.final.loser) order.set(r.final.loser, { no: r.picks.length + 1, debt: r.final.forfeit });
    for (const p of r.pot) {
      const out = order.get(p.id);
      if (out) { els.pot.append(chip(p, "is-out" + (out.debt ? " is-debt" : ""), out.no, out.debt ? "Schuld" : p.guest ? "Gast" : null)); continue; }
      const inFinal = r.final && (r.final.a === p.id || r.final.b === p.id);
      const away = !isPresent(p.id) && mode !== "champ";
      els.pot.append(chip(p, (inFinal ? "is-final" : "") + (away ? " is-absent" : ""), null, away ? "fehlt" : p.guest ? "Gast" : null));
    }
  }

  els.pot.classList.toggle("is-dense", els.pot.children.length > 5 || !!els.pot.querySelector(".tmarks"));
  els.undoBtn.hidden = !((mode === "spin" || mode === "final") && canUndo() && !ui.sheetFor);
  const busy = ui.spinning || ui.shooting || !!ui.sheetFor;
  els.presenceBtn.disabled = busy;
  const gHere = presentGuests().length;
  els.presenceBtn.textContent = presenceSet()
    ? `${presentCount() - gHere}/${activePlayers().length} da` + (gHere ? ` +${gHere}` : "")
    : "Wer ist da?";
  els.presenceBtn.classList.toggle("is-due", !presenceSet());

  els.ctaZone.hidden = mode === "final";
  if (mode === "champ") {
    els.cta.textContent = ui.champRoundId ? "Weiter" : "Neue Runde";
    els.cta.classList.add("is-gold");
    els.cta.disabled = ui.shooting;
  } else {
    const solo = mode === "spin" ? soloGuest(state.round) : null;
    els.cta.textContent = solo ? "Weiter zum Finale" : "Saufen?";
    els.cta.classList.remove("is-gold");
    els.cta.disabled = ui.spinning || ui.guestBusy;
  }

  const c = champion();
  els.champPill.hidden = !c;
  els.compName.textContent = state.name;
  els.compBtn.disabled = busy;
  if (c) els.champPillName.textContent = c.info.name;
}

function notice(color, strongText, rest, small, actions) {
  const row = h("div", "notice");
  row.style.setProperty("--c", color);
  const t = h("div", "notice-text");
  t.append(h("strong", null, strongText), document.createTextNode(" " + rest));
  if (small) t.append(h("small", null, small));
  const a = h("div", "notice-actions");
  actions.forEach((x) => a.append(x));
  row.append(t, a);
  return row;
}
function renderNotices() {
  els.notices.replaceChildren();
  if (tippOnly()) return;
  const mode = viewMode();
  const busy = ui.spinning || ui.shooting || !!ui.sheetFor || mode === "final" || mode === "champ";
  for (const r of state.pending) {
    const f = r.final;
    const a = infoOf(f.a, r), b = infoOf(f.b, r);
    const away = [f.a, f.b].filter((id) => !isPresent(id));
    const actions = [];
    let small = `verschoben, Runde vom ${fmtDay(r.startedAt)}`;
    if (away.length === 0) {
      actions.push(btn("mini-btn", "Jetzt spielen", () => playPending(r), busy));
    } else if (away.length === 1) {
      const awayName = infoOf(away[0], r).name;
      small = `${awayName} fehlt heute`;
      const key = "ff:" + r.id;
      const armed = ui.armed === key;
      actions.push(btn("mini-btn ghost" + (armed ? " is-armed" : ""), armed ? `${awayName} verliert?` : "Kampflos", () => {
        if (ui.armed === key) { disarm(); requireAdmin("Kampflos werten", () => forfeitFinal(r, away[0])); }
        else { arm(key); renderNotices(); }
      }, busy));
    } else {
      small = "beide fehlen heute";
    }
    els.notices.append(notice(PALETTE[2], "Offenes Finale:", `${a.name} gegen ${b.name}`, small, actions));
  }
  const due = presenceSet() ? openDebts().filter((d) => isPresent(d.playerId)) : [];
  due.slice(0, 2).forEach((d) => {
    const key = "pay:" + d.id;
    const armed = ui.armed === key;
    const n = presentCount();
    const p = infoOf(d.playerId);
    els.notices.append(notice(p.color, p.name, "schuldet eine Runde", `seit ${fmtDay(d.at)}` + (d.reason === "forfeit" ? " · Finale kampflos verloren" : ""), [
      btn("mini-btn" + (armed ? " is-armed" : ""), armed ? `${n} ${beerWord(n)} geholt?` : "Eingelöst", () => {
        if (ui.armed === key) { disarm(); settleDebt(d); }
        else { arm(key); renderNotices(); }
      }, ui.spinning || ui.shooting || !!ui.sheetFor)
    ]));
  });
  if (due.length > 2) els.notices.append(h("p", "caption", `… und ${due.length - 2} weitere offene Bierschulden in der Statistik.`));
}

function renderFinalScore(r) {
  const f = r.final;
  const order = [f.first, SO.other(f, f.first)];
  const up = f.winner || finalNeedsDecision(r) ? null : SO.nextShooter(f);
  els.score.replaceChildren();
  for (const id of order) {
    const p = infoOf(id, r);
    const row = h("div", "score-row" + (id === up && !ui.shooting ? " is-up" : ""));
    row.style.setProperty("--c", p.color);
    const name = h("div", "score-name");
    name.append(h("span", "dot"), h("span", null, p.name));
    const marks = h("div", "marks");
    if (!isPresent(id) && f.shots.length === 0) {
      marks.append(h("span", "chip-tag", "fehlt"));
    } else {
      const shots = f.shots.filter((s) => s.by === id);
      const slots = Math.max(SO.KICKS, shots.length);
      for (let i = Math.max(0, slots - 7); i < slots; i++) {
        const s = shots[i];
        marks.append(h("span", "mark" + (s ? (s.result === "goal" ? " is-goal" : " is-miss") : "")));
      }
    }
    row.append(name, marks, h("span", "score-num", String(SO.goals(f, id))));
    els.score.append(row);
  }
}
function renderDecide(r) {
  const f = r.final;
  const away = [f.a, f.b].filter((id) => !isPresent(id));
  const box = els.finalDecide;
  box.replaceChildren();
  const p = h("p", "decide-text");
  if (away.length === 2) {
    p.append(document.createTextNode("Beide Finalisten fehlen heute. Das Finale wird beim nächsten Treffen nachgeholt."));
  } else {
    p.append(h("strong", null, infoOf(away[0], r).name), document.createTextNode(" fehlt heute. Wie soll das Finale entschieden werden?"));
  }
  box.append(p);
  if (ui.playingId) {
    box.append(btn("btn", "Weiter warten", () => { ui.playingId = null; renderAll(true); }));
  } else {
    box.append(btn("btn", "Nächstes Mal nachholen", () => postponeFinal(r)));
  }
  if (away.length === 1) {
    const name = infoOf(away[0], r).name;
    const key = "ffnow:" + r.id;
    const armed = ui.armed === key;
    box.append(btn("btn ghost" + (armed ? " is-armed" : ""), armed ? `Sicher? ${name} schuldet dann das Bier` : `${name} verliert kampflos`, () => {
      if (ui.armed === key) { disarm(); requireAdmin("Kampflos werten", () => forfeitFinal(r, away[0])); }
      else { arm(key); renderDecide(r); }
    }));
    box.append(h("p", "caption", `Ist ${name} doch da? Oben bei „Anwesenheit“ einschalten.`));
  }
}
function renderFinal() {
  const r = finalRound();
  renderFinalScore(r);
  const decide = finalNeedsDecision(r);
  els.finalDecide.hidden = !decide;
  els.goalBox.hidden = decide;
  els.finalCall.hidden = decide;
  if (decide) { renderDecide(r); return; }
  if (!goalBuilt) buildGoal();
  els.goal.classList.toggle("is-ready", !ui.shooting);
  if (!ui.shooting) {
    els.finalCall.replaceChildren(h("strong", null, infoOf(SO.nextShooter(r.final), r).name), document.createTextNode(" schießt. Tippe ins Tor."));
  }
}

function renderChampion() {
  const r = champRound(), f = r.final;
  const w = infoOf(f.winner, r), l = infoOf(f.loser, r);
  els.champName.textContent = w.name;
  els.champMeta.textContent = f.forfeit
    ? `Titel Nr. ${titlesOf(f.winner)} · kampflos, ${l.name} fehlte`
    : `Titel Nr. ${titlesOf(f.winner)} · ${SO.scoreLine(f)} im Elfmeterschießen gegen ${l.name}`;
  els.champQuip.textContent = CHAMPION_QUIPS[hash(r.id) % CHAMPION_QUIPS.length];
  const holers = r.picks.filter((k) => !k.free).map((k) => infoOf(k.id, r).name + (k.absent ? " (Schuld)" : ""))
    .concat([l.name + (f.forfeit ? " (Schuld)" : "")]);
  els.champOrder.textContent = "Bierholer dieser Runde: " + holers.map((n, i) => `${i + 1}. ${n}`).join(", ");
  els.stageChamp.classList.toggle("is-new", ui.newChamp);
  requestAnimationFrame(() => fitText(els.champName, 76, 32));
}

function renderGame(animate) {
  if (logPresence()) persist(true);
  ensureTipGame();
  ensurePatrons();
  ensureJokers();
  pruneGuests();
  syncRoundMembers();
  if (tippOnly()) { renderTippOnly(); maybeReveal(); return; }
  els.stageTipp.hidden = true;
  els.pot.hidden = false;
  els.wheelOnBtn.hidden = true;
  els.presenceBtn.hidden = false;
  els.ctaZone.hidden = false;
  let mode = viewMode();
  if (mode === "spin" && finalDue(state.round) && !ui.sheetFor && !ui.spinning && !ui.remoteBusy && startFinal()) {
    persist(true);
    mode = "final";
  }
  els.stageWheel.hidden = !(mode === "idle" || mode === "spin");
  renderGuestStage(mode);
  els.stageFinal.hidden = mode !== "final";
  els.stageChamp.hidden = mode !== "champ";
  if (mode === "idle" || mode === "spin") syncWheel(animate);
  if (mode === "final") renderFinal();
  if (mode === "champ") renderChampion();
  renderChrome();
  renderModeSeg();
  renderTipBar();
  renderNotices();
  if (!ui.spinning && !ui.shooting) {
    const t = tickerFor(mode);
    setTicker(t.label, t.text);
  }
  maybeReveal();
}

// „+ Gast tippt mit“ bei Nur tippen: Gast aus dem Kader wählen oder neu eintragen, dann gleich tippen
function guestPicker(g, people) {
  if (!ui.guestPick) return btn("link-btn tipp-who tipp-guest-open", "+ Gast tippt mit", () => { ui.guestPick = true; renderTipp(); showGuestPicker(); });
  const box = h("div", "tipp-guests");
  box.append(h("p", "kicker", "Welcher Gast tippt mit?"));
  const known = guestList().filter((p) => !people.some((x) => x.id === p.id));
  if (known.length) {
    const chips = h("div", "chips");
    for (const p of known) chips.append(btn("mini-btn ghost", p.name, () => { ui.guestPick = false; tipFor(p.id); }));
    box.append(chips);
  }
  const form = h("form", "add");
  form.autocomplete = "off";
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = 18;
  input.placeholder = "Neuer Gast";
  input.setAttribute("aria-label", "Name des Gasts");
  const go = btn("btn", "Tippt mit");
  go.type = "submit";
  form.append(input, go);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const p = addPlayer(input.value, true, true);
    if (!p) return;
    ui.guestPick = false;
    tipFor(p.id);
  });
  box.append(form);
  box.append(btn("link-btn", "Abbrechen", () => { ui.guestPick = false; renderTipp(); }));
  return box;
}
function showGuestPicker() {
  const box = els.tippBody.querySelector(".tipp-guests");
  if (box) box.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
}
// Text für die WhatsApp-Gruppe (Wunsch 02.12.2026): vor dem Anpfiff Einladung zum Tippen, danach der Stand
function tipShareText(g) {
  const m = g.match && g.match.id ? g.match : null;
  const title = m ? `${m.fcaFirst ? "FCA" : m.opp} – ${m.fcaFirst ? m.opp : "FCA"}` : "FCA-Spiel";
  const lines = [`*Tippspiel ${title}*`];
  const people = tipPeople(g);
  if (!tipLocked(g)) {
    lines.push((m && m.kickoff ? `Anpfiff ${kickText(m.kickoff)}. ` : "") + "Bitte bis zum Anpfiff tippen, zählt für den Tippkönig und den Joker.");
    const done = people.filter((p) => g.tips[p.id]).map((p) => p.name);
    const miss = people.filter((p) => !g.tips[p.id] && !p.guest).map((p) => p.name);
    lines.push("Drei Fragen: Wer trifft zuerst? Fällt ein Tor bis zur 30. Minute? Führt der FCA zur Halbzeit?");
    if (done.length) lines.push(`Schon getippt: ${done.join(", ")}`);
    if (miss.length) lines.push(`Fehlt noch: ${miss.join(", ")}`);
  } else {
    for (const q of TP.QUESTIONS) {
      const r = g.results[q.id];
      lines.push(`${q.text} ${r ? TP.optLabel(r.v, oppOf(g)) : "offen"}`);
    }
    const decided = TP.QUESTIONS.filter((q) => g.results[q.id]).length;
    const rows = Object.keys(g.tips).map((pid) => ({ name: tipPerson(g, pid).name, ...TP.scoreOf(g, pid) }))
      .sort((a, b) => b.right - a.right || a.wrong - b.wrong || a.name.localeCompare(b.name, "de"));
    lines.push("");
    if (!rows.length) lines.push("Heute hat niemand getippt.");
    else if (!decided) lines.push(`Getippt haben: ${rows.map((r) => r.name).join(", ")}`);
    else lines.push(`${decided === 3 ? "Richtig" : "Richtig bisher"}: ${rows.map((r) => `${r.name} ${r.right}`).join(", ")}`);
    const fresh = (state.jokers || []).filter((j) => j.season === curSeason() && Date.now() - j.wonAt < 864e5);
    if (fresh.length) lines.push(`Neuer Joker: ${fresh.map((j) => j.name).join(", ")}`);
    const top = seasonKing();
    if (top) lines.push(`Tippkönig der Saison: ${top.name} mit ${top.right} richtigen`);
    const pr = TP.jokerProgress(tipGames(), todayKey());
    const left = pr.need - pr.done;
    lines.push(`Nächster Joker in ${left} ${left === 1 ? "Tippspiel" : "Tippspielen"}`);
  }
  if (GROUP) lines.push("", SYNC.inviteUrl(GROUP));
  return lines.join("\n");
}
function seasonKing() {
  const saved = ui.range;
  ui.range = "season";
  const top = computeTippKing().rows[0];
  ui.range = saved;
  return top && top.right ? top : null;
}
async function shareText(text) {
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === "AbortError") return; }
  }
  const w = window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
  if (w) return;
  try { await navigator.clipboard.writeText(text); toast("Text kopiert. Jetzt in die WhatsApp-Gruppe einfügen."); }
  catch (e) { toast("Teilen klappt auf diesem Gerät nicht."); }
}
// Tippspiel-Fenster direkt mit dem Formular für diesen Spieler öffnen
function tipFor(pid) {
  const p = state.players.find((x) => x.id === pid);
  if (meId() !== pid && zug.ownPhone(pid)) { zug.actFor(pid, `Für ${p ? p.name : "andere"} tippen`, () => tipFor2(pid)); return; }
  tipFor2(pid);
}
function tipFor2(pid) {
  openTipp();
  if (els.tippSheet.hidden) return;
  ui.tipFor = pid;
  ui.tipDraft = { first: null, early: null, half: null };
  renderTipp();
  els.tippSheet.scrollTop = 0;
}
function renderModeSeg() {
  els.modeSeg.hidden = !state.fca || !tipGame();
  const m = eveningMode();
  els.modeSpin.setAttribute("aria-pressed", String(m === "spin"));
  els.modeTipp.setAttribute("aria-pressed", String(m === "tipp"));
  const busy = busyNow() || ui.remoteBusy;
  els.modeSpin.disabled = busy;
  els.modeTipp.disabled = busy;
}
// Nur tippen: Spiel, Stand der drei Fragen, Tippkönig; unten der Knopf zum Tippen
function renderTippOnly() {
  const g = tipGame();
  els.stageWheel.hidden = true;
  els.stageGuest.hidden = true;
  els.stageFinal.hidden = true;
  els.stageChamp.hidden = true;
  els.stageTipp.hidden = false;
  els.pot.hidden = true;
  els.tippBar.hidden = true;
  els.notices.replaceChildren();
  els.undoBtn.hidden = true;
  els.presenceBtn.hidden = true;
  els.wheelOnBtn.hidden = !state.fca;
  els.wheelOnBtn.disabled = busyNow();
  const wArmed = ui.armed === "wheelOn";
  els.wheelOnBtn.textContent = wArmed ? "Wirklich?" : "Mit Saufen";
  els.wheelOnBtn.classList.toggle("is-armed", wArmed);
  els.roundNo.textContent = "Tippspiel";
  els.roundState.textContent = "";   // die Karte sagt schon „Heute nur Tippspiel“ (auf schmalen Handys sonst abgeschnitten)
  renderModeSeg();
  const m = g && g.match && g.match.id ? g.match : null;
  els.stMatch.textContent = m ? `${m.fcaFirst ? "FCA" : m.opp} – ${m.fcaFirst ? m.opp : "FCA"}` : "FCA-Spiel";
  const n = tipCount(g);
  const locked = g ? tipLocked(g) : false;
  const people = g ? tipPeople(g).length : 0;
  els.stSub.textContent = (m ? (locked ? "Tipps sind zu" : `Anpfiff ${kickText(m.kickoff)}`) : "Kein Spiel in den Live-Daten, Ergebnisse per Knopf")
    + ` · ${n} von ${Math.max(n, people)} haben getippt`
    + (unsentTips(g).length ? ` · ${unsentTips(g).length} noch nicht gesendet` : "");
  els.stQs.replaceChildren();
  for (const q of TP.QUESTIONS) {
    const r = g && g.results[q.id];
    const li = h("li");
    const a = h("span", "a" + (r ? " is-set" : ""), r ? (r.v === "void" ? "zählt nicht" : TP.optLabel(r.v, oppOf(g))) : "offen");
    if (r && r.v !== "void") {
      const right = Object.keys(g.tips).filter((pid) => g.tips[pid][q.id] === r.v).length;
      a.append(h("small", null, `${right} von ${n} richtig`));
    }
    li.append(h("span", "q", q.text), a);
    els.stQs.append(li);
  }
  const top = seasonKing();
  const pr = TP.jokerProgress(tipGames(), todayKey());
  els.stKing.replaceChildren();
  if (top) {
    els.stKing.append(document.createTextNode("Tippkönig der Saison: "), h("b", null, top.name), document.createTextNode(` mit ${top.right} richtigen. `));
  }
  const left = pr.need - pr.done;
  els.stKing.append(document.createTextNode(`Nächster Joker in ${left} ${left === 1 ? "Tippspiel" : "Tippspielen"}.`));
  // Vor dem Anpfiff: wer hat getippt (Name antippen zum Tippen); danach die Tabelle
  els.stTable.replaceChildren();
  if (g && !locked) {
    const ul = h("ul", "tipp-people st-people");
    const me = meId();
    for (const p of meFirst(tipPeople(g))) {
      const done = !!g.tips[p.id];
      const waiting = done && SYNC.tipSent(state.id, p.id) === false;
      const li = h("li");
      const b = h("button", "tipp-person" + (done ? " is-done" : "") + (waiting ? " is-wait" : "") + (p.id === me ? " is-me" : ""));
      b.type = "button";
      b.style.setProperty("--c", p.color);
      const other = p.id !== me && zug.ownPhone(p.id);
      if (other && !done) b.classList.add("is-other");
      const st = h("span", "tipp-state");
      if (waiting) st.append(icon("i-wait"), document.createTextNode("nicht gesendet"));
      else if (done) st.append(icon("i-check"), document.createTextNode("getippt"));
      else st.textContent = other ? "fehlt noch" : "Tippen";
      const nm = h("span", "player-name", p.name);
      const tags = [p.id === me ? "Du" : "", p.guest ? "Gast" : ""].filter(Boolean);
      if (tags.length) nm.append(h("small", "player-meta", tags.join(" · ")));
      b.append(h("span", "dot"), nm, st);
      b.addEventListener("click", () => tipFor(p.id));
      li.append(b);
      ul.append(li);
    }
    els.stTable.append(ul);
  } else if (g && n) {
    els.stTable.append(tipTable(g, true).t);
  } else if (g) {
    els.stTable.append(h("p", "caption", "Heute hat niemand getippt."));
  }
  if (g) {
    const links = h("div", "st-links");
    if (locked) links.append(btn("link-btn st-more", "Tippstand öffnen", openTipp));
    else links.append(btn("link-btn st-more st-guest", "+ Gast tippt mit", () => { openTipp(); ui.guestPick = true; renderTipp(); showGuestPicker(); }));
    links.append(btn("link-btn st-more st-share", locked ? "Per WhatsApp teilen" : "Per WhatsApp einladen", () => shareText(tipShareText(g))));
    els.stTable.append(links);
  }
  els.ctaZone.hidden = true;
  const c = champion();
  els.champPill.hidden = !c;
  els.compName.textContent = state.name;
  if (c) els.champPillName.textContent = c.info.name;
}

/* ---------- Anwesenheits-Abfrage ---------- */
function openPresence(cb) {
  if (ui.spinning || ui.shooting || ui.sheetFor) return;
  ui.presenceCb = cb || null;
  renderModeSeg();
  els.presenceList.replaceChildren();
  els.presenceList.append(h("li", "presence-head", "Stammspieler"));
  for (const p of activePlayers()) els.presenceList.append(presenceRow(p, presenceSet() ? isPresent(p.id) : true));
  const guests = guestList();
  if (guests.length) {
    els.presenceList.append(h("li", "presence-head", `Gäste · höchstens ${guestSlots()} heute`));
    for (const p of guests) els.presenceList.append(presenceRow(p, isPresent(p.id)));
  }
  els.guestInput.value = "";
  els.presenceNote.textContent = "Wer fehlt, bleibt im Topf. Wird er gezogen, fliegt er raus und schuldet eine Runde, die er beim nächsten Mal einlöst. Gäste kommen nur heute aufs Rad.";
  els.presenceSheet.hidden = false;
  els.sheetBackdrop.hidden = false;
  setTimeout(() => els.presenceOk.focus({ preventScroll: true }), 60);
}
function presenceRow(p, checked) {
  const li = h("li");
  const lab = h("label");
  lab.style.setProperty("--c", p.color);
  const cbx = document.createElement("input");
  cbx.type = "checkbox";
  cbx.id = "here-" + p.id;
  cbx.value = p.id;
  cbx.dataset.guest = p.guest ? "1" : "";
  cbx.checked = checked;
  cbx.addEventListener("change", () => {
    if (!cbx.checked || !p.guest) return;
    const guestsOn = els.presenceList.querySelectorAll('input[data-guest="1"]:checked').length;
    if (guestsOn > guestSlots()) {
      cbx.checked = false;
      toast(`Das Rad hat ${MAX_ON_WHEEL} Felder. Heute passen höchstens ${guestSlots()} Gäste dazu.`);
    }
  });
  const sw = h("span", "switch");
  sw.append(cbx, h("span", "track"));
  const name = h("span", "player-name", p.name);
  if (p.guest) name.append(h("span", "guest-tag", "Gast"));
  lab.append(h("span", "dot"), name, sw);
  li.append(lab);
  return li;
}
function addGuestHere(raw) {
  const p = addPlayer(raw, true, true);
  if (!p) return;
  if (!els.presenceList.querySelector('input[data-guest="1"]')) {
    els.presenceList.append(h("li", "presence-head", `Gäste · höchstens ${guestSlots()} heute`));
  }
  const on = els.presenceList.querySelectorAll('input[data-guest="1"]:checked').length < guestSlots();
  els.presenceList.append(presenceRow(p, on));
  if (!on) toast(`Das Rad ist voll. ${p.name} ist eingetragen, aber heute nicht auf dem Rad.`);
  els.guestInput.value = "";
}
function closePresence(apply) {
  if (els.presenceSheet.hidden) return;
  const cb = ui.presenceCb;
  ui.presenceCb = null;
  if (apply) {
    const ids = [...els.presenceList.querySelectorAll("input:checked")].map((x) => x.value);
    state.presence = { day: todayKey(), ids };
    logPresence();
    persist();
  }
  els.presenceSheet.hidden = true;
  syncBackdrop();
  renderAll(false);
  if (apply && cb) cb();
}

/* ---------- Darstellung: Statistik ---------- */
function rangeStart() {
  if (ui.range === "today") return dayStart();
  if (ui.range === "season") return seasonStartOf();
  return 0;
}
// Anwesenheit je Abend für den Bier-Saldo merken (Wunsch 05.12.2026: wer fehlt, bekommt kein Bier).
// Der letzte Stand des Abends gilt, so zählt auch eine spätere Korrektur (Emilio wurde am 05.12. erst später als fehlend eingetragen).
function logPresence() {
  const p = state.presence;
  if (!p || !p.day) return false;
  const log = state.presenceLog || (state.presenceLog = {});
  const ids = [...new Set(p.ids)].sort();
  if (JSON.stringify(log[p.day] || null) === JSON.stringify(ids)) return false;
  log[p.day] = ids;
  const keys = Object.keys(log).sort();
  while (keys.length > 400) delete log[keys.shift()];
  return true;
}
function kpi(label, value, sub, color) {
  const d = h("div", "kpi");
  const s = h("strong", null, value);
  // Lange Werte (z. B. „3 gleichauf“, „Demharter M.“) kleiner, sonst bricht die schmale Kachel mitten im Wort um
  const longest = Math.max(...String(value).split(/\s+/).map((w) => w.length));
  if (longest > 6) s.classList.add("is-long");
  if (color) { d.style.setProperty("--c", color); s.style.color = "var(--c)"; }
  d.append(h("span", null, label), s, h("em", null, sub || " "));
  return d;
}
function crownIcon() {
  const s = svg("svg", { "aria-hidden": "true" });
  s.append(svg("use", { href: "#i-crown" }));
  return s;
}
function whoCell(p) {
  const who = h("div", "who");
  who.style.setProperty("--c", p.color);
  const name = h("span", null, p.name);
  if (p.guest) name.append(h("span", "guest-tag", "Gast"));
  who.append(h("span", "dot"), name);
  return who;
}
function renderStats() {
  const c = champion();
  els.champCard.replaceChildren();
  els.champCard.classList.toggle("is-empty", !c);
  els.champCard.append(crownIcon());
  if (c) {
    const streak = streakOf(c.id), t = titlesOf(c.id);
    els.champCard.append(h("div", "champ-card-name", c.info.name));
    els.champCard.append(h("div", "champ-card-meta",
      `Amtierender Champion seit ${fmtDay(c.since)} · ${t} ${t === 1 ? "Titel" : "Titel gesamt"}` + (streak > 1 ? ` · ${streak}× in Folge` : "")));
  } else {
    els.champCard.append(h("div", "champ-card-name", "Noch frei"));
    els.champCard.append(h("div", "champ-card-meta", "Wer das erste Finale gewinnt, holt sich die Krone."));
  }

  els.rangeToday.setAttribute("aria-pressed", String(ui.range === "today"));
  els.rangeSeason.setAttribute("aria-pressed", String(ui.range === "season"));
  els.rangeAll.setAttribute("aria-pressed", String(ui.range === "all"));
  const { rows, roundsDone, got, first } = computeTable();
  els.kpis.replaceChildren();
  const since = ui.range === "today" ? "seit 6 Uhr" : ui.range === "season" ? seasonLabel(seasonStartOf()).replace("Saison ", "") :
    first ? "seit " + new Date(first).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "";
  els.kpis.append(kpi("Runden", String(roundsDone), since));
  els.kpis.append(kpi("Geholt", String(got), "mal jemand dran"));
  const top = rows[0];
  if (top && top.got > 0) {
    const tied = rows.filter((r) => r.got === top.got).length;
    els.kpis.append(tied > 1 ? kpi("Pechvogel", `${tied} gleichauf`, `je ${top.got}× dran`) : kpi("Pechvogel", top.name, `${top.got}× dran`, top.color));
  } else {
    els.kpis.append(kpi("Pechvogel", "–", "noch offen"));
  }

  els.table.replaceChildren();
  if (!rows.length) {
    els.table.append(h("p", "empty", ui.range === "today" ? "Heute wurde noch nicht gelost." : "In diesem Zeitraum wurde noch nicht gelost."));
  } else {
    const t = h("div", "table");
    const head = h("div", "t-head");
    ["Spieler", "Geholt", "Titel", "Finale"].forEach((x) => head.append(h("span", null, x)));
    t.append(head);
    const max = Math.max(1, ...rows.map((r) => r.got));
    for (const r of rows) {
      const row = h("div", "t-row");
      row.style.setProperty("--c", r.color);
      const bar = h("div", "bar");
      const fill = h("i");
      fill.style.width = r.got ? `calc(${(r.got / max) * 100}% - 24px)` : "3px";
      bar.append(fill, h("b", null, String(r.got)));
      row.append(whoCell(r), bar, h("span", "num" + (r.titles ? " is-gold" : ""), String(r.titles)), h("span", "num", String(r.finals)));
      t.append(row);
    }
    els.table.append(t);
  }

  renderHistory();
  renderTempo();
  renderTippKing();
  renderSaldo();
  renderDebtList();
  renderHonors();
  fitKpis(views.stats);
}
// Lange Werte in den Kacheln so weit verkleinern, bis sie hineinpassen (nur wenn sichtbar, sonst lässt sich nicht messen)
function fitKpis(root) {
  root.querySelectorAll(".kpi strong.is-long").forEach((s) => {
    if (!s.clientWidth) return;
    let size = 19;
    s.style.fontSize = size + "px";
    while (s.scrollWidth > s.clientWidth + 1 && size > 12) s.style.fontSize = --size + "px";
  });
}
/* Tippkönig: richtige Antworten im Tippspiel je Spieler (Zeitraum wie oben: Heute, Saison, Gesamt) */
function renderJokers() {
  const box = els.jokerBox;
  box.replaceChildren();
  if (!state.fca) return;
  const pr = TP.jokerProgress(tipGames(), todayKey());
  box.append(h("h3", "kicker", "Joker"));
  const open = (state.jokers || []).filter((j) => !j.usedAt && j.season === curSeason());
  const used = (state.jokers || []).filter((j) => j.usedAt && j.season === curSeason());
  if (open.length) {
    const ul = h("ul", "joker-list");
    for (const j of open) {
      const li = h("li");
      li.style.setProperty("--c", j.color);
      li.append(icon("i-joker", "chip-joker"), h("span", "dot"), h("b", null, j.name), h("span", null, ` Spiele ${(j.block - 1) * TP.JOKER_EVERY + 1} bis ${j.block * TP.JOKER_EVERY}, ${j.right} richtig`));
      ul.append(li);
    }
    box.append(ul);
  }
  const usedTxt = used.length ? ` Eingesetzt: ${used.map((j) => j.name).join(", ")}.` : "";
  const left = pr.need - pr.done;
  box.append(h("p", "caption", `Nach je ${pr.need} Tippspielen bekommt der Beste einen Joker. Bis zum nächsten: noch ${left} ${left === 1 ? "Tippspiel" : "Tippspiele"}.${usedTxt}`
    + (open.length ? "" : " Gerade hat niemand einen.")));
}
function renderTippKing() {
  const any = state.fca || tipGames().some((g) => Object.keys(g.tips).length);
  els.tippKingBox.hidden = !any;
  if (!any) return;
  renderJokers();
  els.tippKing.replaceChildren();
  const { games, rows } = computeTippKing();
  const decided = rows.reduce((n, r) => n + r.right + r.wrong, 0);
  if (!rows.length || !decided) {
    els.tippKing.append(h("p", "empty", rows.length ? "Noch keine Frage entschieden." : ui.range === "today" ? "Heute wurde noch nicht getippt." : "In diesem Zeitraum wurde noch nicht getippt."));
    return;
  }
  const top = rows[0];
  const tied = rows.filter((r) => r.right === top.right).length;
  els.tippKing.append(h("p", "caption", (tied > 1 ? `${tied} gleichauf mit je ${top.right} richtigen Antworten` : `Tippkönig: ${top.name} mit ${top.right} richtigen Antworten`)
    + ` · ${games} ${games === 1 ? "Spiel" : "Spiele"}`));
  const t = h("div", "table");
  const head = h("div", "s-head k");
  ["Spieler", "Richtig", "Spiele", "Quote"].forEach((x) => head.append(h("span", null, x)));
  t.append(head);
  for (const r of rows) {
    const row = h("div", "s-row k");
    const n = r.right + r.wrong;
    row.append(whoCell(r), h("span", "num" + (r.right === top.right && r.right > 0 ? " is-gold" : ""), String(r.right)), h("span", "num", String(r.games)),
      h("span", "num", n ? `${Math.round((100 * r.right) / n)}\u00a0%` : "–"));
    t.append(row);
  }
  els.tippKing.append(t);
}
function renderSaldo() {
  const starts = new Set([seasonStartOf()]);
  for (const x of fetchRecords()) starts.add(seasonStartOf(x.at));
  const list = [...starts].sort((a, b) => b - a);
  if (ui.seasonStart == null || !starts.has(ui.seasonStart)) ui.seasonStart = list[0];
  // Nur eine Saison: kein Umschalter, nur die Angabe. Mehrere: schlanke Knöpfe wie bei Heute/Saison/Gesamt.
  els.seasonMeta.textContent = list.length === 1 ? seasonLabel(list[0]) : "";
  els.seasonSeg.hidden = list.length < 2;
  els.seasonSeg.replaceChildren();
  if (list.length > 1) {
    for (const s of list) {
      const y = new Date(s).getFullYear();
      const b = btn(null, `${String(y % 100).padStart(2, "0")}/${String((y + 1) % 100).padStart(2, "0")}`, () => { ui.seasonStart = s; renderSaldo(); });
      b.setAttribute("aria-pressed", String(s === ui.seasonStart));
      b.setAttribute("aria-label", seasonLabel(s));
      els.seasonSeg.append(b);
    }
  }
  els.saldo.replaceChildren();
  const res = computeSaldo(ui.seasonStart);
  if (!res) {
    els.saldo.append(h("p", "empty", "In dieser Saison wurde noch kein Bier geholt."));
    return;
  }
  els.saldo.append(h("p", "caption", `Wer öfter holen musste, hat verloren, das bleibt. Ausgeglichen wird nur die Rundengröße: Jedes Mal Holen zählt im Schnitt ${nf1.format(res.avg)} Bier (${res.count}× geholt), wer für mehr Leute geholt hat, ist im Plus. Wer gefehlt hat, bekommt die verpassten Biere gutgeschrieben.`));
  const t = h("div", "table");
  const head = h("div", "s-head");
  ["Spieler", "Geholt", "Soll", "Saldo"].forEach((x) => head.append(h("span", null, x)));
  t.append(head);
  for (const r of res.rows) {
    const row = h("div", "s-row");
    const sign = Math.abs(r.diff) < 0.05 ? "±0,0" : (r.diff > 0 ? "+" : "−") + nf1.format(Math.abs(r.diff));
    const cell = whoCell(r);
    if (r.missed) cell.querySelector("span:not(.dot)").append(h("small", "player-meta", `${r.missed} verpasst`));
    row.append(cell, h("span", "num", String(r.given)), h("span", "num", nf1.format(r.soll)),
      h("span", "num " + (r.diff > 0.05 ? "plus" : r.diff < -0.05 ? "minus" : ""), sign));
    t.append(row);
  }
  els.saldo.append(t);
  // Ausgleich zum Auf- und Zuklappen (Wunsch 08.12.2026); der Kopf sagt schon, wie viele Biere offen sind
  const fold = h("details", "fold fold-sub");
  fold.dataset.fold = "ausgleich";
  const sum = h("summary");
  const total = res.transfers.reduce((n, x) => n + x.n, 0);
  sum.append(h("h3", "kicker", "Ausgleich"), h("span", "fold-meta", res.transfers.length ? `${total} ${beerWord(total)} offen` : "alles ausgeglichen"), icon("i-chev", "fold-chev"));
  fold.append(sum);
  setupFold(fold);
  els.saldo.append(fold);
  if (!res.transfers.length) {
    fold.append(h("p", "empty", "Alles ausgeglichen. Keiner liegt ein ganzes Bier daneben."));
    return;
  }
  const ul = h("ul", "transfers");
  for (const x of res.transfers) {
    const li = h("li");
    const a = h("b", null, x.from.name), b = h("b", null, x.to.name);
    a.style.color = x.from.color;
    b.style.color = x.to.color;
    li.append(a, document.createTextNode(" gibt "), b, document.createTextNode(" aus"), h("span", "amount", `${x.n} ${beerWord(x.n)}`));
    ul.append(li);
  }
  fold.append(ul);
}
function renderDebtList() {
  els.debts.replaceChildren();
  const open = openDebts();
  els.debtsMeta.textContent = open.length ? `${open.length} offen` : "keine";
  if (!open.length) {
    els.debts.append(h("p", "empty", "Keine offenen Bierschulden."));
    return;
  }
  const ul = h("ul", "debt-list");
  for (const d of open) {
    const key = "pay:" + d.id;
    const armed = ui.armed === key;
    const p = infoOf(d.playerId);
    const n = presentCount();
    const label = !presenceSet() ? "Eingelöst" : armed ? `${n} ${beerWord(n)} geholt?` : "Eingelöst";
    const li = h("li");
    li.append(notice(p.color, p.name, "schuldet eine Runde", `seit ${fmtDay(d.at)}` + (d.reason === "forfeit" ? " · Finale kampflos verloren" : " · gezogen, als er fehlte"), [
      btn("mini-btn" + (armed ? " is-armed" : ""), label, () => {
        if (!presenceSet() || ui.armed === key) { disarm(); settleDebt(d); }
        else { arm(key); renderDebtList(); }
      })
    ]));
    ul.append(li);
  }
  els.debts.append(ul);
}
function renderHonors() {
  els.honors.replaceChildren();
  if (!state.rounds.length) {
    els.honors.append(h("p", "empty", "Hier stehen bald alle Champions."));
    return;
  }
  const ol = h("ol", "honors");
  const list = state.rounds.slice().reverse();
  for (const r of list.slice(0, 20)) {
    const f = r.final;
    const w = infoOf(f.winner, r), l = infoOf(f.loser, r);
    const li = h("li");
    const name = h("span", "honor-name", w.name);
    name.style.color = w.color;
    li.append(crownIcon(), name, h("span", "honor-date", fmtDay(f.endedAt || r.startedAt)));
    li.append(h("span", "honor-meta", (f.forfeit ? `kampflos gegen ${l.name}` : `${SO.scoreLine(f)} i. E. gegen ${l.name}`) + ` · ${r.pot.length} Spieler`));
    ol.append(li);
  }
  els.honors.append(ol);
  if (list.length > 20) els.honors.append(h("p", "caption", `… und ${list.length - 20} ältere Runden.`));
}

/* ---------- Darstellung: Kader ---------- */
function arm(key) {
  clearTimeout(ui.armTimer);
  ui.armed = key;
  ui.armTimer = setTimeout(() => { ui.armed = null; renderAll(false); }, 3500);
}
function disarm() {
  clearTimeout(ui.armTimer);
  ui.armed = null;
}
function renderSquad() {
  const me = zug.meName();
  els.meInfo.textContent = me ? `Dieses Handy gehört ${me}. Im Tippspiel steht dein Name oben, und bei der Zugfahrt siehst du deine Biere, Tipps und Fragen.`
    : "Noch nicht festgelegt. Dann steht dein Name im Tippspiel oben, und bei der Zugfahrt sieht jeder seine eigenen Biere, Tipps und Fragen.";
  els.meBtn.textContent = me ? "Ändern" : "Festlegen";
  const mode = viewMode();
  const running = !!state.round && (mode === "spin" || mode === "final") && !ui.playingId;
  const activeN = activePlayers().length;
  els.squadNote.textContent = `${activeN} von höchstens ${MAX_WHEEL} Stammspielern spielen mit, dazu passen an einem Abend Gäste bis zu ${MAX_ON_WHEEL} Feldern aufs Rad.`;
  const ev = duties(allRoundsAll());
  const removeBtn = (p) => {
    const armed = ui.armed === "rm:" + p.id;
    const rm = h("button", "icon-btn" + (armed ? " is-armed" : ""), armed ? "Löschen?" : "×");
    rm.type = "button";
    rm.setAttribute("aria-label", armed ? `${p.name} wirklich löschen` : `${p.name} aus dem Kader löschen`);
    rm.addEventListener("click", () => {
      if (ui.armed === "rm:" + p.id) { disarm(); requireAdmin("Löschen", () => removePlayer(p.id)); }
      else { arm("rm:" + p.id); renderSquad(); }
    });
    return rm;
  };
  const nameCell = (p) => {
    const got = ev.filter((e) => e.id === p.id).length;
    const titles = titlesOf(p.id);
    const wins = p.guest ? allRoundsAll().reduce((n, r) => n + r.picks.filter((k) => k.free && k.id === p.id).length, 0) : 0;
    const debts = openDebts().filter((d) => d.playerId === p.id).length;
    const name = h("div", "player-name", p.name);
    name.append(h("span", "player-meta", `${got}× dran` + (p.guest ? (wins ? ` · ${wins} ${wins === 1 ? "Gastsieg" : "Gastsiege"}` : "") : ` · ${titles} Titel`) + (debts ? ` · ${debts} offene Schuld` : "")));
    return name;
  };

  els.roster.replaceChildren();
  for (const p of state.players.filter((x) => !x.guest)) {
    const li = h("li", "player" + (p.active ? "" : " is-off"));
    li.style.setProperty("--c", p.color);
    const sw = h("label", "switch");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.id = "on-" + p.id;
    cb.checked = p.active;
    cb.addEventListener("change", () => toggleActive(p.id, cb.checked));
    sw.append(cb, h("span", "track"), h("span", "sr", `${p.name} spielt mit`));
    // Zurück zum Gast (Wunsch 19.12.2026: Gäste aus Versehen aufgenommen), zweimal tippen
    const gKey = "toguest:" + p.id;
    const down = btn("mini-btn ghost player-down" + (ui.armed === gKey ? " is-armed" : ""), ui.armed === gKey ? "Gast?" : "Gast", () => {
      if (ui.armed !== gKey) { arm(gKey); renderSquad(); return; }
      disarm();
      demotePlayer(p.id);
    });
    down.title = "Zum Gast machen";
    down.setAttribute("aria-label", ui.armed === gKey ? `${p.name} wirklich zum Gast machen` : `${p.name} zum Gast machen`);
    li.classList.add("has-down");
    li.append(h("span", "dot"), nameCell(p), down, sw, removeBtn(p));
    els.roster.append(li);
  }
  if (!state.players.some((x) => !x.guest)) els.roster.append(h("li", "empty", "Noch keine Stammspieler."));

  els.guestRoster.replaceChildren();
  for (const p of guestList()) {
    const li = h("li", "player is-guest");
    li.style.setProperty("--c", p.color);
    const up = btn("mini-btn ghost", "Aufnehmen", () => promoteGuest(p.id));
    up.title = "Zum Stammspieler machen";
    li.append(h("span", "dot"), nameCell(p), up, removeBtn(p));
    els.guestRoster.append(li);
  }
  if (!guestList().length) els.guestRoster.append(h("li", "empty", "Noch keine Gäste. Am einfachsten im Spiel unter „Anwesenheit“ eintragen."));

  els.roleReg.setAttribute("aria-pressed", String(!ui.addAsGuest));
  els.roleGuest.setAttribute("aria-pressed", String(ui.addAsGuest));
  const full = state.players.length >= MAX_ROSTER;
  els.nameInput.disabled = full;
  els.addBtn.disabled = full;
  els.nameInput.placeholder = full ? `Kader voll (max. ${MAX_ROSTER})` : ui.addAsGuest ? "Name des Gastes" : "Name des Stammspielers";

  els.roundTools.hidden = !running;
  const abortArmed = ui.armed === "abort";
  els.abortBtn.textContent = abortArmed ? "Wirklich abbrechen?" : "Runde abbrechen";
  els.abortBtn.classList.toggle("is-armed", abortArmed);

  els.adminInfo.textContent = hasAdmin()
    ? "Rückgängig, Löschen, Runde abbrechen, Kampflos und Zurücksetzen nur mit PIN. Nach der Eingabe bleibt es eine Minute frei."
    : "Noch keine PIN. Jeder am Handy darf rückgängig machen, löschen und zurücksetzen.";
  els.adminSet.textContent = hasAdmin() ? "Ändern" : "Festlegen";
  renderGroup();
  els.adminRemove.hidden = !hasAdmin();
  renderBackup();
  els.soundToggle.checked = root.settings.sound;
  els.vibeToggle.checked = root.settings.vibrate;
  const resetArmed = ui.armed === "reset";
  els.resetBtn.textContent = resetArmed ? "Wirklich löschen?" : "Zurücksetzen";
  els.resetBtn.classList.toggle("is-armed", resetArmed);
  els.resetBtn.disabled = !state.rounds.length && !state.round && !state.pending.length && !state.debts.length;
}
function toggleActive(id, on) {
  const p = state.players.find((x) => x.id === id);
  if (!p) return;
  if (on && activePlayers().length >= MAX_WHEEL) {
    toast(`Höchstens ${MAX_WHEEL} Stammspieler spielen mit.`);
    renderSquad();
    return;
  }
  if (!on) {
    const why = leaveBlocker(id);
    if (why) { toast(why); renderSquad(); return; }
  }
  p.active = on;
  if (on) {
    if (presenceSet() && !state.presence.ids.includes(id)) state.presence.ids.push(id);
    joinRound(p);
  } else if (state.round && remaining(state.round).some((x) => x.id === id)) {
    leaveRound(id);
    toast(`${p.name} verlässt die laufende Runde ohne Bierschuld.`);
  }
  persist();
  renderSquad();
  renderGame(false);
}
/* Gäste aufräumen (Daniel, 07.12.2026): Wer als Gast eine Saison lang (365 Tage) nicht da war, wird aus dem Kader genommen.
   Die Statistik bleibt (Namen und Farben stehen auch in den Runden). Kommt er wieder, bekommt er beim Eintragen seine alte Kennung
   zurück (formerPlayer). Von Hand löschen geht weiterhin jederzeit. */
const GUEST_IDLE = 365 * 864e5;
function pruneGuests() {
  if (root._placeholder || busyNow() || ui.remoteBusy) return;
  if (GROUP && !(ui.sync && ui.sync.ready)) return;   // erst mit dem gemeinsamen Stand entscheiden
  const key = state.id + "|" + todayKey();
  if (ui.prunedFor === key) return;
  ui.prunedFor = key;
  const now = Date.now();
  let dated = false;
  for (const p of guestList()) if (!p.addedAt) { p.addedAt = now; dated = true; }   // ältere Gäste: ab heute gezählt
  const inRound = new Set(state.round ? state.round.pot.map((x) => x.id) : []);
  const gone = guestList().filter((p) => !inRound.has(p.id) && !isPresent(p.id) && now - guestLastSeen(p.id) > GUEST_IDLE);
  if (gone.length) {
    const ids = new Set(gone.map((p) => p.id));
    state.players = state.players.filter((p) => !ids.has(p.id));
    if (state.presence) state.presence.ids = state.presence.ids.filter((x) => !ids.has(x));
    toast(`Eine Saison nicht da, aus dem Kader genommen: ${gone.map((p) => p.name).join(", ")}. Die Statistik bleibt.`);
  }
  if (dated || gone.length) persist(true);
}
// Legt einen Stammspieler oder Gast an. inSheet: aus der Anwesenheits-Abfrage (dort wird die Anwesenheit erst beim Übernehmen gespeichert).
function addPlayer(raw, guest, inSheet) {
  const name = cleanName(raw);
  if (!name) { toast("Bitte einen Namen eingeben."); return null; }
  if (state.players.length >= MAX_ROSTER) { toast(`Höchstens ${MAX_ROSTER} im Kader.`); return null; }
  if (state.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) { toast(`${name} ist schon im Kader.`); return null; }
  const used = new Set(state.players.map((p) => p.color.toLowerCase()));
  // War jemand mit diesem Namen schon einmal dabei (z. B. Gast, der nach einer Saison aus dem Kader genommen wurde),
  // bekommt er seine alte Kennung zurück: Die Statistik läuft dann weiter wie vorher.
  const former = formerPlayer(name);
  const color = former && !used.has(former.color.toLowerCase()) ? former.color
    : PALETTE.find((c) => !used.has(c)) || PALETTE[state.players.length % PALETTE.length];
  const p = { id: former ? former.id : uid(guest ? "g" : "p"), name, color, active: false, guest: !!guest };
  if (guest) p.addedAt = Date.now();
  if (!guest) p.active = activePlayers().length < MAX_WHEEL;
  state.players.push(p);
  if (!inSheet) {
    if (!guest) {
      if (presenceSet()) state.presence.ids.push(p.id);
      if (p.active) joinRound(p);
      else toast(`${name} ist im Kader, aber ausgeschaltet. Es spielen schon ${MAX_WHEEL} mit.`);
    } else if (presenceSet() && presentGuests().length < guestSlots()) {
      state.presence.ids.push(p.id);
      toast(`${name} ist heute als Gast dabei.`);
    } else {
      toast(`${name} ist als Gast eingetragen. Unter „Anwesenheit“ kommt er aufs Rad.`);
    }
  }
  persist();
  if (!inSheet) { renderSquad(); renderGame(false); }
  return p;
}
function promoteGuest(id) {
  const p = state.players.find((x) => x.id === id);
  if (!p) return;
  p.guest = false;
  p.active = activePlayers().length < MAX_WHEEL;
  const r = state.round;
  const inPot = r && r.pot.find((x) => x.id === id);
  if (inPot) { inPot.guest = false; inPot.active = true; }
  else if (p.active) joinRound(p);
  persist();
  toast(p.active ? `${p.name} ist jetzt Stammspieler.` : `${p.name} ist jetzt Stammspieler, aber ausgeschaltet. Es spielen schon ${MAX_WHEEL} mit.`);
  renderSquad();
  renderGame(false);
}
// Stammspieler wird wieder Gast (seit 1.17.0): Statistik und Kennung bleiben. In der laufenden Runde bleibt er im Topf,
// wenn er heute da ist (dann als Gast), sonst verlässt er sie ohne Bierschuld. Nicht im Finale und nicht unter den letzten zwei.
function demotePlayer(id) {
  const p = state.players.find((x) => x.id === id);
  if (!p || p.guest) return;
  const why = leaveBlocker(id);
  if (why) { toast(why); renderSquad(); return; }
  const here = isPresent(id);
  p.guest = true;
  p.active = false;
  p.addedAt = Date.now();
  if (presenceSet() && here && !state.presence.ids.includes(id)) state.presence.ids.push(id);
  const r = state.round;
  let note = "";
  if (r && !r.final && remaining(r).some((x) => x.id === id)) {
    const inPot = r.pot.find((x) => x.id === id);
    if (here && presenceSet() && presentGuests().length <= guestSlots()) { inPot.guest = true; inPot.active = false; note = " Heute bleibt er als Gast im Topf."; }
    else { leaveRound(id); note = " Er verlässt die laufende Runde ohne Bierschuld."; }
  }
  persist();
  toast(`${p.name} ist jetzt Gast.${note} Die Statistik bleibt.`);
  renderSquad();
  renderGame(false);
}
function removePlayer(id) {
  const p = state.players.find((x) => x.id === id);
  if (!p) return;
  const why = leaveBlocker(id);
  if (why) { toast(why); renderSquad(); return; }
  const wasInRound = state.round && remaining(state.round).some((x) => x.id === id);
  leaveRound(id);
  state.players = state.players.filter((x) => x.id !== id);
  if (state.presence) state.presence.ids = state.presence.ids.filter((x) => x !== id);
  persist();
  toast(`${p.name} ist nicht mehr im Kader` + (wasInRound ? " und verlässt die Runde ohne Bierschuld." : ".") + " Die Statistik bleibt.");
  renderSquad();
  renderGame(false);
}

/* ---------- Fenster ---------- */
function syncBackdrop() {
  els.sheetBackdrop.hidden = ![els.sheet, els.presenceSheet, els.compSheet, els.pinSheet, els.tippSheet, els.revealSheet, els.groupSheet, els.zugSheet].some((x) => !x.hidden);
}

/* ---------- Aufklappen und Verlauf (seit 1.16.0, Wunsch 08.12.2026) ---------- */
// Jedes Handy merkt sich, welche Abschnitte der Statistik auf- oder zugeklappt sind
const FOLD_KEY = "fca-bier-roulette:fold";
function foldState() {
  try { return JSON.parse(localStorage.getItem(FOLD_KEY) || "{}") || {}; } catch (e) { return {}; }
}
function setupFold(d) {
  const k = d.dataset.fold;
  const s = foldState();
  if (k in s) d.open = !!s[k];
  d.addEventListener("toggle", () => {
    const st = foldState();
    st[k] = d.open;
    try { localStorage.setItem(FOLD_KEY, JSON.stringify(st)); } catch (e) { /* egal */ }
  });
}
// Protokoll: was zurückgenommen wurde, wann und von welchem Handy (geteilt, für alle Handys sichtbar)
function logEvent(kind, ids) {
  const by = meId();
  state.log = (state.log || []).concat({ id: uid("e"), at: Date.now(), kind, ids, ...(by ? { by } : {}) }).slice(-LOG_MAX);
}
const whenText = (ts) => {
  const d = new Date(ts);
  return d.toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "") + " " + d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }) + ", " + fmtTime(ts);
};
const HISTORY_N = 10;
// Alle Ereignisse, neueste zuerst: Ziehungen, entschiedene Finals, eingelöste Schulden und das Protokoll
function historyEvents() {
  const ev = [];
  for (const r of allRoundsAll()) {
    r.picks.forEach((k, i) => ev.push({ type: "pick", at: k.at, r, k, i }));
    if (r.final && r.final.winner && r.final.endedAt) ev.push({ type: "final", at: r.final.endedAt, r });
  }
  for (const d of state.debts) if (d.settledAt) ev.push({ type: "settle", at: d.settledAt, d });
  for (const e of state.log || []) ev.push({ type: "log", at: e.at, e });
  return ev.sort((a, b) => b.at - a.at);
}
function roundLabel(r) {
  const n = state.rounds.findIndex((x) => x.id === r.id);
  if (n >= 0) return `Runde ${n + 1}`;
  if (state.round && state.round.id === r.id) return "laufende Runde";
  return `offenes Finale vom ${fmtDay(r.startedAt).split(" ")[1]}`;
}
// Ziehungen der laufenden Runde lassen sich zurücknehmen, solange im Finale noch nicht geschossen wurde
function canRollback(r) {
  return !!state.round && r.id === state.round.id && !(r.final && (r.final.shots.length || r.final.winner))
    && !ui.spinning && !ui.shooting && !ui.sheetFor && !ui.playingId && !ui.remoteBusy;
}
const byText = (id) => (id ? `von ${infoOf(id).name}` : "");
function renderHistory() {
  const box = els.history;
  box.replaceChildren();
  const ev = historyEvents();
  const last = ev.find((x) => x.type === "pick");
  els.historyMeta.textContent = last ? `Zuletzt: ${infoOf(last.k.id, last.r).name}, ${whenText(last.at)}` : "noch nichts";
  if (!ev.length) { box.append(h("p", "empty", "Noch nichts passiert.")); return; }
  const ul = h("ul", "hist");
  for (const x of ev.slice(0, HISTORY_N)) {
    const li = h("li");
    const main = h("div", "hist-main");
    const text = h("span", "hist-text");
    const meta = [whenText(x.at)];
    let color = "var(--chalk-4)";
    if (x.type === "pick") {
      const p = infoOf(x.k.id, x.r);
      color = p.color;
      text.append(h("b", null, p.name), document.createTextNode(x.k.free ? " ist durch: Gastsieg" : x.k.absent ? " gezogen, fehlte: Bierschuld" : " gezogen"));
      meta.push(roundLabel(x.r));
      if (x.k.by) meta.push(`gedreht ${byText(x.k.by)}`);
    } else if (x.type === "final") {
      const f = x.r.final, w = infoOf(f.winner, x.r), l = infoOf(f.loser, x.r);
      color = w.color;
      text.append(h("b", null, w.name), document.createTextNode(f.forfeit ? ` ist Champion, ${l.name} verliert kampflos` : ` ist Champion, ${l.name} holt das letzte Bier`));
      meta.push(roundLabel(x.r));
    } else if (x.type === "settle") {
      const p = infoOf(x.d.playerId);
      color = p.color;
      text.append(h("b", null, p.name), document.createTextNode(` löst die Bierschuld ein` + (x.d.beers ? ` (${x.d.beers} ${beerWord(x.d.beers)})` : "")));
    } else {
      const e = x.e, names = e.ids.map((id) => infoOf(id).name);
      li.classList.add("is-log");
      const t = {
        undo: `Zurückgenommen: ${names.join(", ")} wieder im Topf`,
        rollback: `${names.length} Ziehungen zurückgenommen: ${names.join(", ")}`,
        joker: `Joker: ${names.join(", ")} bleibt im Topf`,
        cancel: "Dreh abgebrochen",
        abort: names.length ? `Runde abgebrochen (${names.length} ${names.length === 1 ? "Ziehung" : "Ziehungen"})` : "Runde abgebrochen",
        reset: "Statistik zurückgesetzt"
      }[e.kind];
      text.append(document.createTextNode(t));
      if (e.by) meta.push(byText(e.by));
    }
    const dot = h("span", "dot");
    dot.style.setProperty("--c", color);
    main.append(text, h("span", "hist-meta", meta.join(" · ")));
    li.append(dot, main);
    if (x.type === "pick" && canRollback(x.r)) {
      const n = x.r.picks.length - x.i;
      const key = "rb:" + x.r.id + ":" + x.i;
      const armed = ui.armed === key;
      li.append(btn("mini-btn ghost" + (armed ? " is-armed" : ""), armed ? (n === 1 ? "Zurücknehmen?" : `${n} zurücknehmen?`) : "Ab hier zurück", () => {
        if (ui.armed !== key) { arm(key); renderHistory(); return; }
        disarm();
        requireAdmin("Zurücknehmen", () => rollbackTo(x.r.id, x.k));
      }));
    } else {
      li.append(h("span"));
    }
    ul.append(li);
  }
  box.append(ul, h("p", "caption", `Die letzten ${HISTORY_N} Ereignisse für alle Handys. „Ab hier zurück“ nimmt diese und alle späteren Ziehungen der laufenden Runde zurück (mit Admin-PIN, falls festgelegt). Geht nicht mehr, sobald im Finale geschossen wurde.`));
}
// Mehrere Ziehungen auf einmal zurücknehmen: ab der gewählten Ziehung bis zur letzten (Wunsch 08.12.2026).
// Gesucht wird die Ziehung selbst (Spieler und Zeit), nicht ihre Stelle: Während die PIN abgefragt wird, kann ein anderes Handy weitergedreht haben.
function rollbackTo(roundId, pk) {
  const r = state.round;
  const i = r && r.id === roundId ? r.picks.findIndex((k) => k.id === pk.id && k.at === pk.at) : -1;
  if (i < 0 || !canRollback(r)) { toast("Das geht gerade nicht mehr."); renderAll(false); return; }
  const gone = r.picks.slice(i);
  if (r.final) { r.final = null; ui.finalLine = null; }
  r.picks = r.picks.slice(0, i);
  r.undos = (r.undos || 0) + 1;   // bewusst zurückgenommen (siehe freshen in js/sync.js)
  const debtIds = new Set(gone.map((k) => k.debtId).filter(Boolean));
  if (debtIds.size) state.debts = state.debts.filter((d) => !debtIds.has(d.id));
  logEvent(gone.length === 1 ? "undo" : "rollback", gone.map((k) => k.id));
  persist();
  wheel.highlight(null);
  const names = gone.map((k) => infoOf(k.id, r).name);
  toast(gone.length === 1 ? `${names[0]} ist wieder im Topf.` : `${gone.length} Ziehungen zurückgenommen: ${names.join(", ")} sind wieder im Topf.`);
  renderAll(true);
}

/* ---------- Biertempo ---------- */
function sinceLastBeer() {
  const log = beerLog(dayStart());
  return log.length ? Date.now() - log[log.length - 1].at : null;
}
function tempoBucket(ms) {
  const m = ms / 60000;
  return m < 10 ? "turbo" : m < 20 ? "fast" : m < 35 ? "normal" : m < 60 ? "slow" : "drought";
}
function tempoLine() {
  const gap = sinceLastBeer();
  if (gap == null) return { label: "Anstich", text: pick(TEMPO_QUIPS.first) };
  return { label: `Takt · ${shortDur(gap)}`, text: cap(pick(TEMPO_QUIPS[tempoBucket(gap)]).replace("{t}", fmtDur(gap))) };
}
function lastBeerNote() {
  const gap = sinceLastBeer();
  return gap == null ? "" : ` Letztes Bier vor ${fmtDur(gap)}.`;
}
function timeline(log) {
  const start = log[0].at;
  const end = Math.max(log[log.length - 1].at, start + 60000);
  const wrap = h("div", "timeline");
  const track = h("div", "tl-track");
  for (const e of log) {
    const i = infoOf(e.id);
    const d = h("span", "tl-dot");
    d.style.setProperty("--c", i.color);
    d.style.left = `${((e.at - start) / (end - start)) * 100}%`;
    d.title = `${fmtTime(e.at)} ${i.name}`;
    track.append(d);
  }
  const axis = h("div", "tl-axis");
  axis.append(h("span", null, fmtTime(start)), h("span", null, `${log.length} ${beerWord(log.length)}`), h("span", null, fmtTime(end)));
  wrap.append(track, axis);
  return wrap;
}
function record(label, value, meta) {
  const li = h("li");
  li.append(h("span", "rec-label", label), h("span", "rec-value", value), h("span", "rec-meta", meta));
  return li;
}
function renderTempo() {
  const box = els.tempo;
  box.replaceChildren();
  const today = beerLog(dayStart());
  const season = beerLog(seasonStartOf());
  if (!today.length && !season.length) {
    box.append(h("p", "empty", "Sobald Biere geholt werden, misst die App hier den Takt zwischen den Bieren."));
    return;
  }
  if (today.length) {
    const g = gapsOf(today);
    const k = h("div", "kpis");
    k.append(kpi("Heute", String(today.length), `${beerWord(today.length)} seit ${fmtTime(today[0].at)}`));
    if (g.length) {
      const avg = g.reduce((t, x) => t + x.ms, 0) / g.length;
      const fast = g.reduce((a, b) => (b.ms < a.ms ? b : a));
      const fi = infoOf(fast.id);
      k.append(kpi("Ø Takt", shortDur(avg), "zwischen zwei Bieren"));
      k.append(kpi("Bestzeit", shortDur(fast.ms), fi.name, fi.color));
    } else {
      k.append(kpi("Ø Takt", "–", "ab zwei Bieren"));
      k.append(kpi("Bestzeit", "–", "ab zwei Bieren"));
    }
    box.append(k, timeline(today));
  } else {
    box.append(h("p", "empty", "Heute wurde noch kein Bier geholt."));
  }
  const sg = gapsOf(season);
  if (sg.length) {
    const fast = sg.reduce((a, b) => (b.ms < a.ms ? b : a));
    const slow = sg.reduce((a, b) => (b.ms > a.ms ? b : a));
    const avg = sg.reduce((t, x) => t + x.ms, 0) / sg.length;
    const ul = h("ul", "records");
    ul.append(
      record("Schnellstes Bier der Saison", shortDur(fast.ms), `${infoOf(fast.id).name} · ${fmtDay(fast.at)}, ${fmtTime(fast.at)}`),
      record("Längste Durststrecke", shortDur(slow.ms), `bis ${infoOf(slow.id).name} holte · ${fmtDay(slow.at)}, ${fmtTime(slow.at)}`),
      record("Ø Takt der Saison", shortDur(avg), `aus ${sg.length} Abständen an ${new Set(season.map((x) => dayStart(x.at))).size} Abenden`)
    );
    box.append(ul);
  }
}
// Ticker in Ruhe regelmäßig auffrischen („Letztes Bier vor …“)
setInterval(() => {
  if (document.visibilityState !== "visible" || ui.tab !== "game" || ui.spinning || ui.shooting || ui.sheetFor) return;
  const t = tickerFor(viewMode());
  setTicker(t.label, t.text);
}, 30000);

/* ---------- Admin ---------- */
const ADMIN_WINDOW = 60 * 1000;   // nach der PIN-Eingabe eine Minute frei
let adminUntil = 0;
const pinFlow = { mode: null, cb: null };
const hasAdmin = () => !!root.admin;
function toHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function hashPin(pin, salt) {
  const data = new TextEncoder().encode(salt + ":" + pin);
  if (crypto.subtle) return toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", data)));
  // Notlösung ohne sichere Verbindung (nur lokal beim Testen)
  let x = 0x811c9dc5;
  for (const b of data) x = Math.imul(x ^ b, 16777619) >>> 0;
  return x.toString(16).padStart(8, "0").repeat(8);
}
function randomSalt() {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return toHex(a);
}
// Führt eine geschützte Aktion aus – mit PIN, falls ein Admin festgelegt ist
// note: eigener Text im PIN-Fenster (sonst „… darf nur der Admin.“)
function requireAdmin(what, fn, note) {
  if (!hasAdmin() || Date.now() < adminUntil) { fn(); return; }
  openPin("check", what, fn, note);
}
function openPin(mode, what, cb, note) {
  pinFlow.mode = mode;
  pinFlow.cb = cb || null;
  els.pinInput.value = "";
  els.pinInput2.value = "";
  els.pinInput2.hidden = mode !== "set";
  els.pinTitle.textContent = mode === "set" ? "Neue Admin-PIN" : "Admin-PIN";
  els.pinNote.textContent = mode === "set"
    ? "4 bis 8 Ziffern, zweimal eingeben. Gut merken: Ohne PIN lassen sich diese Funktionen nicht mehr freischalten."
    : note || `${what} darf nur der Admin.`;
  els.pinOk.textContent = mode === "set" ? "Speichern" : "Freischalten";
  els.pinSheet.hidden = false;
  els.sheetBackdrop.hidden = false;
  setTimeout(() => els.pinInput.focus(), 80);
}
function closePin() {
  els.pinSheet.hidden = true;
  pinFlow.mode = null;
  pinFlow.cb = null;
  syncBackdrop();
}
async function submitPin() {
  const pin = els.pinInput.value.trim();
  if (!/^[0-9]{4,8}$/.test(pin)) { toast("Die PIN hat 4 bis 8 Ziffern."); return; }
  const cb = pinFlow.cb;
  if (pinFlow.mode === "set") {
    if (pin !== els.pinInput2.value.trim()) { toast("Die beiden Eingaben sind unterschiedlich."); return; }
    const salt = randomSalt();
    root.admin = { salt, hash: await hashPin(pin, salt) };
    adminUntil = Date.now() + ADMIN_WINDOW;
    persist();
    if (GROUP) SYNC.setAdmin(root.admin);
    closePin();
    toast("Admin-PIN gespeichert.");
    renderSquad();
    if (cb) cb();
    return;
  }
  if (!root.admin || (await hashPin(pin, root.admin.salt)) !== root.admin.hash) {
    els.pinInput.value = "";
    toast("Falsche PIN.");
    buzz(150);
    return;
  }
  adminUntil = Date.now() + ADMIN_WINDOW;
  closePin();
  if (cb) cb();
}

/* ---------- Meisterschaften ---------- */
const busyNow = () => ui.spinning || ui.shooting || !!ui.sheetFor || ui.guestBusy;
function lastChampOf(c) {
  const r = c.rounds[c.rounds.length - 1];
  if (!r) return null;
  const id = r.final.winner;
  const p = c.players.find((x) => x.id === id) || r.pot.find((x) => x.id === id);
  return p ? p.name : null;
}
function resetUi() {
  disarm();
  closeSheet();
  els.tippSheet.hidden = true;
  els.revealSheet.hidden = true;
  syncBackdrop();
  ui.tipFor = null;
  ui.tipDraft = null;
  ui.reveals = [];
  ui.revealing = null;
  ui.lastManual = null;
  ui.wheelIds = "";
  resetGoal();
  wheel.highlight(null);
  ui.playingId = null;
  ui.champRoundId = null;
  ui.newChamp = false;
  ui.finalLine = null;
  ui.wheelSig = "";
  ui.seasonStart = null;
  ui.renaming = null;
}
function openComp() {
  if (busyNow()) return;
  ui.renaming = null;
  els.compInput.value = "";
  els.compCopy.checked = true;
  els.compFca.checked = false;
  renderCompList();
  els.compSheet.hidden = false;
  els.sheetBackdrop.hidden = false;
}
function closeComp() {
  els.compSheet.hidden = true;
  ui.renaming = null;
  syncBackdrop();
}
function renderCompList() {
  els.compList.replaceChildren();
  for (const c of root.competitions) {
    const active = c.id === state.id;
    const li = h("li", "comp" + (active ? " is-active" : ""));
    if (ui.renaming === c.id) {
      const f = h("form", "comp-rename");
      const inp = document.createElement("input");
      inp.type = "text";
      inp.id = "renameInput";
      inp.maxLength = 24;
      inp.value = c.name;
      inp.setAttribute("aria-label", "Neuer Name");
      const ok = h("button", "mini-btn", "OK");
      ok.type = "submit";
      f.append(inp, ok);
      f.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = cleanTitle(inp.value);
        if (name) c.name = name;
        ui.renaming = null;
        persist();
        renderCompList();
        renderChrome();
      });
      li.append(f);
      els.compList.append(li);
      setTimeout(() => inp.focus(), 40);
      continue;
    }
    const main = h("button", "comp-main");
    main.type = "button";
    const champ = lastChampOf(c);
    const n = c.rounds.length;
    main.append(
      h("span", "comp-name", c.name),
      h("span", "comp-meta", `${n} ${n === 1 ? "Runde" : "Runden"} · ${champ ? "Champion " + champ : "noch kein Champion"}` + (active ? " · aktiv" : ""))
    );
    main.addEventListener("click", () => switchComp(c.id));
    li.append(main);
    const acts = h("div", "comp-actions");
    if (active) acts.append(btn("mini-btn ghost", "Umbenennen", () => { ui.renaming = c.id; renderCompList(); }));
    if (root.competitions.length > 1) {
      const key = "comp:" + c.id;
      const armed = ui.armed === key;
      const del = btn("icon-btn" + (armed ? " is-armed" : ""), armed ? "Löschen?" : "×", () => {
        if (ui.armed === key) { disarm(); requireAdmin("Meisterschaft löschen", () => deleteComp(c.id)); }
        else { arm(key); renderCompList(); }
      });
      del.setAttribute("aria-label", armed ? `${c.name} mit allen Daten löschen` : `${c.name} löschen`);
      acts.append(del);
    }
    li.append(acts);
    els.compList.append(li);
  }
}
function switchComp(id) {
  if (busyNow()) return;
  if (id === state.id) { closeComp(); return; }
  const c = root.competitions.find((x) => x.id === id);
  if (!c) return;
  resetUi();
  root.activeId = c.id;
  state = c;
  persist();
  closeComp();
  renderAll(true);
  toast(`Jetzt aktiv: ${c.name}`);
  pollLive(true);
}
function createComp() {
  const name = cleanTitle(els.compInput.value);
  if (!name) { toast("Bitte einen Namen eingeben."); return; }
  if (root.competitions.length >= MAX_COMPS) { toast(`Höchstens ${MAX_COMPS} Meisterschaften.`); return; }
  if (root.competitions.some((c) => c.name.toLowerCase() === name.toLowerCase())) { toast(`„${name}“ gibt es schon.`); return; }
  const players = els.compCopy.checked ? state.players.map((p) => ({ ...p })) : [];
  const c = newCompetition(name, els.compFca.checked, players);
  root.competitions.push(c);
  persist();
  switchComp(c.id);
  if (!players.length) toast(`„${name}“ angelegt. Trag im Kader die Mitspieler ein.`);
}
function deleteComp(id) {
  const c = root.competitions.find((x) => x.id === id);
  if (!c || root.competitions.length < 2) return;
  snapshot(`vor dem Löschen von „${c.name}“`);
  root.competitions = root.competitions.filter((x) => x.id !== id);
  if (GROUP) SYNC.removeComp(id);
  if (state.id === id) {
    resetUi();
    state = root.competitions[0];
    root.activeId = state.id;
  }
  persist();
  toast(`„${c.name}“ gelöscht.`);
  renderCompList();
  renderAll(true);
}

/* ---------- Tippspiel ---------- */
// Drei feste Fragen vor dem Anpfiff (Regeln und Auswertung in js/tipp.js). Nur bei Meisterschaften mit „FCA-Spieltag“.
const tippOn = () => !!state.fca;
// Tippspiel von heute oder für ein kommendes Spiel (vorab tippen, seit 1.17.0: day = Abend des Spiels)
const tipGame = () => (tippOn() && state.tipp && state.tipp.day >= todayKey() ? state.tipp : null);
const todayGame = () => { const g = tipGame(); return g && g.day === todayKey() ? g : null; };
const tipCount = (g) => (g ? Object.keys(g.tips).length : 0);
const tipLocked = (g) => TP.isLocked(g, Date.now());
const oppOf = (g) => (g && g.match && g.match.opp) || "Gegner";
const fieldPct = (w) => `${Math.round(w * 100)}\u00a0%`;
// Früheres Tippspiel ins Archiv (gleicher Abend: zusammenführen statt doppelt)
function archiveGame(c, g) {
  const copy = clone(g);
  copy.seen = {};
  const i = c.tippArchive.findIndex((x) => x.day === g.day);
  if (i >= 0) c.tippArchive[i] = SYNC.unionGame(c.tippArchive[i], copy);
  else c.tippArchive.push(copy);
  c.tippArchive.sort((a, b) => (a.day < b.day ? -1 : 1));
  if (c.tippArchive.length > 60) c.tippArchive.splice(0, c.tippArchive.length - 60);
}
function ensureTipGame() {
  if (!tippOn()) return null;
  const day = todayKey();
  if (state.tipp && state.tipp.day >= day) return state.tipp;
  // Am Vortag getippt (Spiel noch nicht gefunden oder noch nicht angepfiffen): Die Tipps gehören zum kommenden Spiel
  if (TP.earlyTips(state.tipp, day, dayStart())) {
    const m = state.tipp.match;
    state.tipp.day = m && m.id && m.kickoff ? dayKeyOf(m.kickoff) : day;
    if (state.tipp.day < day) state.tipp.day = day;
    persist(true);
    return state.tipp;
  }
  if (state.tipp && tipCount(state.tipp)) archiveGame(state, state.tipp);
  state.tipp = TP.newGame(day);
  ui.reveals = [];
  persist(true);
  return state.tipp;
}
/* Heute saufen oder nur tippen (Wunsch 02.12.2026). Gilt für den Abend und alle Handys.
   Ohne Einstellung: Heimspiel = saufen, Auswärtsspiel = nur tippen (laut Live-Daten). */
function eveningMode() {
  if (!state.fca) return "spin";
  const e = state.evening;
  if (e && e.day === todayKey()) return e.mode;
  const g = todayGame();   // ein Spiel von morgen macht heute kein „Nur tippen“
  return g && g.match && g.match.id && g.match.fcaFirst === false ? "tipp" : "spin";
}
// Nur-tippen-Ansicht, aber nie mitten in einem Dreh, Schuss oder offenen Ergebnis
const tippOnly = () => eveningMode() === "tipp" && !ui.spinning && !ui.shooting && !ui.sheetFor && !ui.playingId;
function setEvening(mode) {
  if (busyNow() || eveningMode() === mode) return;
  state.evening = { day: todayKey(), mode };
  persist();
  toast(mode === "tipp" ? "Heute nur Tippspiel, ohne Saufen." : "Heute mit Saufen: Es wird gedreht.");
  renderAll(true);
}
// Paten für Ausgeschiedene: sobald die Tipps zu sind (Regeln in js/tipp.js, patronsFor)
function ensurePatrons() {
  if (eveningMode() === "tipp") return;   // ohne Rad keine Paten
  const g = tipGame();
  if (!g || !state.round || !tipLocked(g)) return;
  const next = TP.patronsFor(g, state.round, TP.lockTime(g));
  if (TP.patronSig({ patron: next }) === TP.patronSig(g)) return;
  g.patron = next;
  persist(true);
}
function personOf(id) {
  const p = state.players.find((x) => x.id === id) || (state.round && state.round.pot.find((x) => x.id === id));
  return p || { id, name: "?", color: PALETTE[0] };
}
/* Joker für den Tippkönig: je 5 Tippspiele einer Saison (Regeln in js/tipp.js, jokerAwards) */
const curSeason = () => TP.seasonOfDay(todayKey());
const jokersOf = (pid) => (state.jokers || []).filter((j) => j.playerId === pid && !j.usedAt && j.season === curSeason());
function ensureJokers() {
  if (!state.fca) return;
  if (!state.jokers) state.jokers = [];
  const have = new Set(state.jokers.map((j) => j.id));
  const add = TP.jokerAwards(tipGames(), todayKey()).filter((a) => !have.has(a.id));
  if (!add.length) return;
  for (const a of add) {
    const p = state.players.find((x) => x.id === a.playerId);
    state.jokers.push({ id: a.id, playerId: a.playerId, name: p ? p.name : a.name, color: p ? p.color : a.color,
      season: a.season, block: a.block, right: a.right, wonAt: Date.now(), usedAt: null, roundId: null });
  }
  persist(true);
}
// Joker-Fenster einmal pro Handy
const JOKER_SEEN = "fca-bier-roulette:jokers-seen";
function jokersSeen() { try { return new Set(JSON.parse(localStorage.getItem(JOKER_SEEN) || "[]")); } catch (e) { return new Set(); } }
function markJokersSeen(ids) {
  const s = jokersSeen();
  ids.forEach((x) => s.add(x));
  try { localStorage.setItem(JOKER_SEEN, JSON.stringify([...s].slice(-200))); } catch (e) { /* egal */ }
}
function newJokers() {
  const seen = jokersSeen();
  return (state.jokers || []).filter((j) => !j.usedAt && j.season === curSeason() && !seen.has(j.id) && Date.now() - j.wonAt < 4 * 864e5);
}
// Gezogener setzt seinen Joker ein: Ziehung zurück, er bleibt im Topf, das Rad dreht für dieses Bier neu
function useJoker() {
  const r = state.round;
  const k = r && r.picks[r.picks.length - 1];
  const pid = ui.sheetFor;
  const j = pid && jokersOf(pid)[0];
  if (!k || k.id !== pid || k.absent || !j || ui.spinning || ui.remoteBusy) { toast("Der Joker geht hier nicht mehr."); return; }
  if (r.final) { r.final = null; ui.finalLine = null; }
  r.picks.pop();
  r.undos = (r.undos || 0) + 1;
  j.usedAt = Date.now();
  j.roundId = r.id;
  logEvent("joker", [pid]);
  persist();
  const name = infoOf(pid, r).name;
  closeSheet();
  wheel.highlight(null);
  sting();
  buzz([30, 40, 30, 40, 90]);
  toast(`Joker! ${name} bleibt im Topf. Das Rad dreht neu.`);
  renderAll(true);
  setTimeout(() => { if (viewMode() === "spin" && !busyNow() && !ui.remoteBusy) spin(); }, 1300);
}
// In der laufenden Runde schon gezogen (für den Hinweis beim Tippen)
const outOfRound = (id) => !!state.round && !state.round.final && state.round.picks.some((k) => k.id === id);
function weightFor(id) {
  const g = tipGame();
  return g ? TP.weightOf(g, id) : 1;
}
function tipPerson(g, pid) {
  const p = state.players.find((x) => x.id === pid);
  if (p) return p;
  const t = g.tips[pid];
  return { id: pid, name: t ? t.name : "?", color: t ? t.color : PALETTE[0] };
}
// Wer heute tippen kann: alle Stammspieler, die mitspielen (wer fehlt, tippt von zu Hause, sein Feld ist ja auf dem Rad),
// anwesende Gäste, dazu alle, die schon getippt haben. Anwesende zuerst.
function tipPeople(g) {
  const regs = activePlayers();
  // Nur tippen: alle Stammspieler, Gäste nur wenn heute da (oder schon getippt); weitere über „+ Gast tippt mit“ (Wunsch 02.12.2026)
  const list = eveningMode() === "tipp" ? regs.concat(presentGuests())
    : regs.filter((p) => isPresent(p.id)).concat(presentGuests(), regs.filter((p) => !isPresent(p.id)));
  if (g) for (const pid of Object.keys(g.tips)) if (!list.some((p) => p.id === pid)) list.push(tipPerson(g, pid));
  return list;
}
// Tipps, die auf diesem Handy abgegeben, aber noch nicht beim Server angekommen sind
function unsentTips(g) {
  if (!GROUP || !g) return [];
  return Object.keys(g.tips).filter((pid) => SYNC.tipSent(state.id, pid) === false);
}
function icon(id, cls) {
  const s = svg("svg", { class: cls || "ico", "aria-hidden": "true" });
  s.append(svg("use", { href: "#" + id }));
  return s;
}
function kickText(ts) {
  if (!ts) return "";
  return dayStart(ts) === dayStart() ? fmtTime(ts) : `${fmtDay(ts).split(" ")[0]} ${fmtTime(ts)}`;
}
function matchLine(g) {
  const m = g.match;
  if (m && m.id) return `${m.fcaFirst ? "FCA" : m.opp} gegen ${m.fcaFirst ? m.opp : "FCA"}, Anpfiff ${kickText(m.kickoff)}`
    + (dayKeyOf(m.kickoff) > todayKey() ? ". Ihr könnt schon tippen, ausgewertet wird beim Spiel" : "");
  if (m) return "Kein FCA-Spiel in den nächsten Tagen in den Live-Daten. Getippt wird trotzdem, aufgelöst dann per Knopf.";
  return LIVE.failed ? "Live-Daten gerade nicht erreichbar. Getippt wird trotzdem." : "Suche das heutige FCA-Spiel …";
}
function liveLine(g) {
  if (!g.match || !g.match.id) return "Ohne Live-Daten: Wer es im Stadion sieht, tippt das Ergebnis an.";
  if (manualAllowed(g)) return "Live-Ticker gerade nicht erreichbar. Wer es sieht, tippt das Ergebnis an.";
  if (LIVE.ok) return `Live-Ticker zuletzt ${fmtTime(LIVE.ok)}. Die Auflösung kommt automatisch.`;
  return "Live-Ticker wird abgefragt …";
}
// Ergebnisse von Hand nur, wenn keine Live-Daten kommen (Wunsch 02.12.2026: aus Versehen von Hand eingetragen,
// obwohl der Ticker lief). Erlaubt: Spiel nicht in den Live-Daten, Abfragezeit vorbei, oder Ticker auf diesem Handy
// seit 5 Minuten durchgehend nicht erreichbar und auch kein anderes Handy hat Live-Ergebnisse geliefert.
function manualAllowed(g) {
  const m = g && g.match;
  if (!m || !m.id) return true;
  const now = Date.now();
  if (m.kickoff && now > m.kickoff + 150 * 60000) return true;
  const liveSeen = Object.keys(g.liveSays || {}).length > 0 || TP.QUESTIONS.some((q) => g.results[q.id] && g.results[q.id].src === "live");
  return LIVE.failed && !liveSeen && !!LIVE.failSince && now - LIVE.failSince >= 5 * 60000;
}
// Nachträglich auswerten (Wunsch 02.12.2026): Hatte während des Spiels niemand die App offen (typisch bei Auswärtsspielen
// mit „Nur tippen“), holt die App beim nächsten Öffnen das Endergebnis. Auch für Spiele der letzten Tage, die schon im Archiv liegen.
const CATCH = { busy: false, tried: {} };
async function catchUp() {
  if (CATCH.busy || root._placeholder || document.visibilityState !== "visible" || !tippOn()) return;
  const now = Date.now();
  const open = (g) => g && g.match && g.match.id && g.match.kickoff && tipCount(g)
    && now > g.match.kickoff + 150 * 60000 && now < g.match.kickoff + 5 * 864e5
    && TP.QUESTIONS.some((q) => !g.results[q.id])
    && !(CATCH.tried[g.day] && now - CATCH.tried[g.day] < 10 * 60000);
  const cur = tipGame();
  const list = [cur, ...(state.tippArchive || [])].filter(open);
  if (!list.length) return;
  CATCH.busy = true;
  const comp = state;
  let changedArch = [];
  try {
    for (const g of list) {
      CATCH.tried[g.day] = Date.now();
      let one = null;
      try {
        const raw = await getJson(`/getmatchdata/${g.match.id}`);
        one = TP.readMatch(Array.isArray(raw) ? raw[0] : raw);
      } catch (e) { continue; }
      if (!one || one.id !== g.match.id) continue;
      // Während des Abrufs kann das Archiv vom Server ersetzt worden sein: das Spiel frisch nachschlagen
      const target = comp.tipp && comp.tipp.day === g.day ? comp.tipp : (comp.tippArchive || []).find((x) => x.day === g.day);
      if (!target) continue;
      const changed = TP.applyLive(target, TP.evaluate(one, Date.now()), Date.now());
      if (!changed.length) continue;
      if (target === comp.tipp) changed.forEach(queueReveal);
      else changedArch.push(target.day);
    }
  } finally {
    CATCH.busy = false;
  }
  if (comp !== state) return;
  if (changedArch.length) {
    changedArch.forEach((d) => SYNC.archiveChanged(comp.id, d));
    saveLocal();
    const days = changedArch.map((d) => fmtDay(dayTs(d)));
    toast(`Tippspiel vom ${days.join(", ")} nachträglich ausgewertet.`);
  }
  if (changedArch.length || ui.reveals.length) {
    persist(true);
    ensureJokers();
    renderTipBar();
    if (!ui.spinning && !ui.shooting) renderChrome();
    if (!els.tippSheet.hidden && !ui.tipFor) renderTipp();
    if (ui.tab === "stats") renderStats();
    maybeReveal();
  }
}
// Drei kleine Punkte am Namen: richtig, daneben, offen
function tipMarks(id) {
  const g = tipGame();
  if (!g || !g.tips[id] || !tipLocked(g)) return null;
  const s = TP.scoreOf(g, id);
  const wrap = h("span", "tmarks");
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", `Tipps: ${s.right} richtig, ${s.wrong} daneben, ${s.open} offen`);
  s.marks.forEach((m) => wrap.append(h("i", "tm tm-" + m)));
  return wrap;
}

function renderTipBar() {
  const bar = els.tippBar;
  els.tippInvite.hidden = true;
  if (tippOnly()) { bar.hidden = true; els.tippRow.hidden = true; if (!els.stageTipp.hidden) renderTippOnly(); return; }
  const g = tipGame();
  const mode = viewMode();
  const n = tipCount(g);
  const locked = g ? tipLocked(g) : false;
  const show = !!g && (mode === "idle" || mode === "spin") && !(locked && n === 0);
  bar.hidden = !show;
  els.tippRow.hidden = !show;
  if (!show) return;
  bar.disabled = ui.spinning || ui.shooting || !!ui.sheetFor;
  const me = meId();
  const mine = !locked && !!me && !g.tips[me] && tipPeople(g).some((p) => p.id === me);   // mein eigener Tipp fehlt noch
  els.tippInvite.hidden = !inviteDue(g, locked);
  els.tippInvite.disabled = bar.disabled;
  els.tippRow.classList.toggle("has-invite", !els.tippInvite.hidden);
  const m = g.match && g.match.id ? g.match : null;
  els.tippMatch.textContent = m ? `gegen ${m.opp}` + (locked ? "" : ` · ${kickText(m.kickoff)}`) : "";
  els.tippQs.replaceChildren();
  let sub;
  const unsent = unsentTips(g).length;
  if (unsent) {
    sub = unsent === 1 ? "1 Tipp noch nicht gesendet" : `${unsent} Tipps noch nicht gesendet`;
  } else if (!locked) {
    sub = mine ? "Dein Tipp fehlt noch" : n ? `${n} von ${Math.max(n, tipPeople(g).length)} getippt` : "Vor dem Anpfiff tippen";
  } else {
    const done = TP.QUESTIONS.filter((q) => g.results[q.id]).length;
    sub = done === 3 ? "Alles entschieden" : `${done} von 3 entschieden`;
    for (const q of TP.QUESTIONS) {
      const r = g.results[q.id];
      els.tippQs.append(h("i", "tq-dot" + (r ? (r.v === "void" ? " is-void" : " is-done") : "")));
    }
  }
  els.tippSub.textContent = sub;
  bar.classList.toggle("is-due", (!locked && n === 0) || unsent > 0 || mine);
}
// Einladen-Knopf neben der Tippspiel-Leiste (seit 1.15.0): ab 2 Stunden vor dem Anpfiff, solange Stammspieler-Tipps fehlen
const INVITE_BEFORE = 120 * 60000;
function inviteDue(g, locked) {
  if (!GROUP || !g || locked) return false;
  const ko = g.match && g.match.id && g.match.kickoff;
  if (!ko || Date.now() < ko - INVITE_BEFORE) return false;
  return tipPeople(g).some((p) => !g.tips[p.id] && !p.guest);
}

/* Tipp-Fenster */
function openTipp() {
  if (busyNow() || !els.revealSheet.hidden) return;
  if (zug.askWho("Tippspiel", openTipp)) return;   // einmal pro Handy: wem gehört es? (dein Name steht dann oben)
  const g = ensureTipGame();
  if (!g) return;
  ui.tipDone = null;
  ui.tipFor = null;
  ui.tipDraft = null;
  ui.guestPick = false;
  disarm();
  els.tippSheet.hidden = false;
  els.sheetBackdrop.hidden = false;
  renderTipp();
  els.tippSheet.scrollTop = 0;
  pollLive(true);
}
function closeTipp() {
  if (els.tippSheet.hidden) return;
  els.tippSheet.hidden = true;
  ui.tipFor = null;
  ui.tipDraft = null;
  disarm();
  syncBackdrop();
  renderAll(true);
}
function renderTipp() {
  if (els.tippSheet.hidden) return;
  const g = tipGame();
  if (!g) { closeTipp(); return; }
  const locked = tipLocked(g);
  els.tippBody.replaceChildren();
  els.tippActions.replaceChildren();
  els.tippActions.className = "sheet-actions";
  els.tippLabel.textContent = "Tippspiel";
  if (ui.tipFor && locked) {
    ui.tipFor = null;
    ui.tipDraft = null;
    toast("Anpfiff ist durch, die Tipps sind zu.");
  }
  if (ui.tipFor) renderTipForm(g);
  else if (!locked) renderTipList(g);
  else renderTipLive(g);
}
function renderTipList(g) {
  els.tippTitle.textContent = "Wer tippt?";
  els.tippNote.textContent = matchLine(g);
  if (!GROUP) {
    // Typischer Fall: App vom Home-Bildschirm, die noch nicht mit der Runde verbunden ist
    const warn = h("div", "tipp-warn");
    warn.append(h("p", null, "Nur auf diesem Handy: Tipps hier sieht kein anderes Handy. Spielt ihr gemeinsam, erst den Einladungslink einfügen."));
    warn.append(btn("link-btn", "Einladungslink einfügen", () => { closeTipp(); openConnect(); }));
    els.tippBody.append(warn);
  }
  if (ui.tipDone) {
    const sent = SYNC.tipSent(state.id, ui.tipDone.id);
    const ok = h("p", "tipp-ok" + (sent === false ? " is-wait" : ""));
    if (sent === false) {
      ok.append(icon("i-wait"), document.createTextNode(`${ui.tipDone.name}: gespeichert, aber noch nicht gesendet. Die App schickt ihn, sobald Netz da ist. Bitte bis dahin offen lassen.`));
    } else {
      const self = ui.tipDone.id === meId();
      ok.append(icon("i-check"), document.createTextNode(`${self ? "Du hast" : ui.tipDone.name + " hat"} getippt${sent ? ", der Tipp ist angekommen" : ""}.${self ? "" : " Handy zurückgeben."}`));
    }
    ok.setAttribute("role", "status");
    els.tippBody.append(ok);
  }
  const ul = h("ul", "tipp-people");
  const people = meFirst(tipPeople(g));
  const me = meId();
  for (const p of people) {
    const done = !!g.tips[p.id];
    const waiting = done && SYNC.tipSent(state.id, p.id) === false;
    const li = h("li");
    const b = h("button", "tipp-person" + (done ? " is-done" : "") + (waiting ? " is-wait" : "") + (p.id === me ? " is-me" : ""));
    b.type = "button";
    b.style.setProperty("--c", p.color);
    const other = p.id !== me && zug.ownPhone(p.id);   // tippt auf seinem eigenen Handy (seit 1.17.0)
    if (other && !done) b.classList.add("is-other");
    const st = h("span", "tipp-state");
    if (waiting) st.append(icon("i-wait"), document.createTextNode("nicht gesendet"));
    else if (done) st.append(icon("i-check"), document.createTextNode("getippt"));
    else st.textContent = other ? "fehlt noch" : "Tippen";
    const nm = h("span", "player-name", p.name);
    const meta = [];
    const wheelOn = eveningMode() !== "tipp";
    if (wheelOn && !p.guest && !isPresent(p.id)) meta.push("heute nicht da, tippt von zu Hause");
    if (wheelOn && outOfRound(p.id)) meta.push("schon raus: Tipps helfen einem Paten");
    if (p.guest) meta.unshift("Gast");
    if (p.id === me) meta.unshift("Du");
    if (meta.length) nm.append(h("small", "player-meta", meta.join(" · ")));
    b.append(h("span", "dot"), nm, st);
    b.addEventListener("click", () => zug.actFor(p.id, `Für ${p.name} tippen`, () => {
      if (els.tippSheet.hidden || tipLocked(g)) return;
      ui.tipDone = null;
      ui.tipFor = p.id;
      ui.tipDraft = { first: null, early: null, half: null };
      disarm();
      renderTipp();
      els.tippSheet.scrollTop = 0;
    }));
    li.append(b);
    ul.append(li);
  }
  if (!people.length) ul.append(h("li", "empty", "Im Kader spielt gerade niemand mit."));
  els.tippBody.append(ul);
  if (eveningMode() === "tipp") els.tippBody.append(guestPicker(g, people));
  els.tippBody.append(btn("link-btn tipp-who", "Per WhatsApp zum Tippen einladen", () => shareText(tipShareText(g))));
  if (eveningMode() !== "tipp") els.tippBody.append(btn("link-btn tipp-who", "Fehlt jemand? Anwesenheit ändern", () => { closeTipp(); openPresence(openTipp); }));
  if (eveningMode() === "tipp") els.tippBody.append(h("p", "caption", "Drei Fragen, immer dieselben. Heute wird nicht gedreht: Jede richtige Antwort zählt für den Tippkönig und den Joker. Getippt wird bis kurz nach Anpfiff."));
  else els.tippBody.append(h("p", "caption", "Drei Fragen, immer dieselben. Jede richtige Antwort macht dein Feld auf dem Rad 20\u00a0% kleiner, jede falsche 20\u00a0% größer. Gilt den ganzen Abend. Wer heute fehlt, tippt mit dem Link von zu Hause. Wer in der Runde schon raus ist, bekommt beim Anpfiff einen Paten zugelost: Seine richtigen Antworten machen das Feld des Paten kleiner."));
  const ko = g.match && g.match.kickoff;
  // „Tipps zu“ nur, wenn sicher ist, dass das Spiel nicht in den Live-Daten steht (gesucht, nichts gefunden),
  // oder der Ticker seit 5 Minuten nicht erreichbar ist. Sonst schließen die Tipps beim Anpfiff von selbst.
  // (Bis 1.16 stand der Knopf schon da, solange gesucht wurde, und am Vortag immer: dann gab es Ergebnisse vor dem Spiel.)
  const noData = (g.match && !g.match.id && g.match.searched) || (!g.match && LIVE.failed && LIVE.failSince && Date.now() - LIVE.failSince >= 5 * 60000);
  if (ko || !noData) {
    if (ko) els.tippBody.append(h("p", "caption", `Die Tipps schließen automatisch ${dayKeyOf(ko) > todayKey() ? "am" : "um"} ${kickText(ko + TP.LOCK_GRACE)}.`));
    els.tippActions.className = "sheet-actions sheet-actions-single";
    els.tippActions.append(btn("sheet-next", "Fertig", closeTipp));
    return;
  }
  const key = "tipplock";
  const armed = ui.armed === key;
  const lock = btn("sheet-undo" + (armed ? " is-armed" : ""), armed ? "Wirklich? Anpfiff war?" : "Anpfiff: Tipps zu", () => {
    if (ui.armed !== key) { arm(key); renderTipp(); return; }
    disarm();
    g.locked = Date.now();
    persist();
    renderTipp();
    renderGame(false);
  });
  els.tippActions.append(lock, btn("sheet-next", "Fertig", closeTipp));
}
function renderTipForm(g) {
  const p = tipPerson(g, ui.tipFor);
  const d = ui.tipDraft;
  els.tippLabel.textContent = "Tippspiel · verdeckt";
  els.tippTitle.textContent = p.name;
  els.tippNote.textContent = "Nur du schaust hin. Die Tipps bleiben bis zum Anpfiff verdeckt."
    + (outOfRound(p.id) ? " Du bist in dieser Runde schon raus: Deine richtigen Antworten helfen einem Paten, der beim Anpfiff zugelost wird." : "");
  TP.QUESTIONS.forEach((q, i) => {
    const box = h("div", "tq");
    box.append(h("p", "tq-text", `${i + 1}. ${q.text}`));
    const row = h("div", "tq-opts");
    for (const v of q.opts) {
      const b = btn("tq-opt", TP.optLabel(v, oppOf(g)), () => { d[q.id] = v; renderTipp(); });
      b.setAttribute("aria-pressed", String(d[q.id] === v));
      row.append(b);
    }
    box.append(row);
    els.tippBody.append(box);
  });
  els.tippBody.append(h("p", "caption", "Fällt im ganzen Spiel kein Tor, zählt Frage 1 nicht. Unentschieden zur Pause heißt bei Frage 3 Nein."));
  const ready = TP.QUESTIONS.every((q) => d[q.id]);
  els.tippActions.append(
    btn("sheet-undo", "Zurück", () => { ui.tipFor = null; ui.tipDraft = null; renderTipp(); }),
    btn("sheet-next", "Tipp abgeben", () => submitTip(g, p), !ready)
  );
}
function submitTip(g, p) {
  if (tipLocked(g)) { ui.tipFor = null; renderTipp(); toast("Zu spät: Die Tipps sind schon zu."); return; }
  const d = ui.tipDraft;
  g.tips[p.id] = { first: d.first, early: d.early, half: d.half, at: Date.now(), name: p.name, color: p.color };
  ui.tipFor = null;
  ui.tipDraft = null;
  ui.tipDone = { id: p.id, name: p.name };
  persist();
  renderTipp();
  renderTipBar();
  els.tippSheet.scrollTop = 0;
}
const MANUAL_OPTS = {
  first: [["fca", 0], ["opp", 0], ["void", 90]],
  early: [["yes", 0], ["no", 30]],
  half: [["yes", 45], ["no", 45]]
};
const MANUAL_LATER = { first: "„Kein Tor“ geht ab der 90. Minute.", early: "„Nein“ geht ab der 30. Minute.", half: "Geht ab der Halbzeit." };
function renderTipLive(g) {
  const done = TP.QUESTIONS.filter((q) => g.results[q.id]).length;
  els.tippTitle.textContent = done === 3 ? "Alles entschieden" : "Läuft";
  els.tippNote.textContent = (g.match && g.match.id ? matchLine(g) + ". " : "") + liveLine(g);
  const now = Date.now();
  const ko = g.match && g.match.kickoff;
  const opp = oppOf(g);
  const list = h("div", "tres-list");
  TP.QUESTIONS.forEach((q, i) => {
    const r = g.results[q.id];
    const box = h("div", "tres" + (r ? " is-done" : ""));
    const top = h("div", "tres-top");
    top.append(h("span", "tres-q", `${i + 1}. ${q.text}`));
    box.append(top);
    if (r) {
      top.append(h("span", "tres-v" + (r.v === "void" ? " is-void" : ""), TP.optLabel(r.v, opp)));
      const meta = h("div", "tres-meta");
      meta.append(h("span", null, (r.src === "live" ? "laut Live-Ticker" : "von Hand eingetragen") + `, ${fmtTime(r.at)}`));
      meta.append(btn("link-btn", "Ändern", () => requireAdmin("Tipp-Auflösung ändern", () => clearResult(q.id))));
      box.append(meta);
      const ls = g.liveSays[q.id];
      if (r.src === "manual" && ls && ls !== r.v) {
        const hint = h("div", "tres-hint");
        hint.append(h("span", null, `Live-Ticker meldet: ${TP.optLabel(ls, opp)}`),
          btn("mini-btn ghost", "Übernehmen", () => requireAdmin("Live-Ergebnis übernehmen", () => setResult(q.id, ls, "live"))));
        box.append(hint);
      }
    } else if (!manualAllowed(g)) {
      top.append(h("span", "tres-v is-open", "offen"));
      box.append(h("p", "tres-note", q.id === "half" ? "Kommt automatisch vom Live-Ticker, in der Halbzeitpause." : "Kommt automatisch vom Live-Ticker."));
    } else {
      top.append(h("span", "tres-v is-open", "offen"));
      const row = h("div", "tres-opts");
      let later = false;
      for (const [v, min] of MANUAL_OPTS[q.id]) {
        const ok = !ko || now >= ko + min * 60000;
        if (!ok) later = true;
        row.append(btn("mini-btn ghost", v === "void" ? "Kein Tor" : TP.optLabel(v, opp), () => setResult(q.id, v, "manual"), !ok));
      }
      box.append(row);
      if (later) box.append(h("p", "tres-note", MANUAL_LATER[q.id]));
      else if (q.id === "half" && g.match && g.match.id) box.append(h("p", "tres-note", "Live-Daten erst in der Halbzeitpause (wegen Nachspielzeit). Schneller: Pausenstand hier antippen."));
    }
    list.append(box);
  });
  els.tippBody.append(list);

  const noWheel = eveningMode() === "tipp";
  els.tippBody.append(h("h3", "kicker tipp-kicker", noWheel ? "Tipps" : "Tipps und Feldgröße"));
  const { t, pat, pates } = tipTable(g, noWheel);
  els.tippBody.append(t);
  els.tippBody.append(btn("link-btn tipp-who", "Stand per WhatsApp teilen", () => shareText(tipShareText(g))));
  const none = tipPeople(g).filter((p) => !g.tips[p.id] && !pates.has(p.id));
  if (noWheel) {
    if (none.length) els.tippBody.append(h("p", "caption", `Ohne Tipp: ${none.map((p) => p.name).join(", ")}.`));
    els.tippBody.append(h("p", "caption", "Heute wird nicht gedreht. Die richtigen Antworten zählen für den Tippkönig und den Joker."));
    els.tippActions.className = "sheet-actions sheet-actions-single";
    els.tippActions.append(btn("sheet-next", "Fertig", closeTipp));
    return;
  }
  if (none.length) els.tippBody.append(h("p", "caption", `Ohne Tipp, Feld bleibt normal: ${none.map((p) => p.name).join(", ")}.`));
  if (Object.keys(pat).length) els.tippBody.append(h("p", "caption", "Paten: Wer beim Anpfiff schon raus war, hilft mit jeder richtigen Antwort seinem Paten (Feld 20\u00a0% kleiner)."));
  els.tippBody.append(h("p", "caption", "100 % ist ein normales Feld. Jede richtige Antwort nimmt 20\u00a0% weg, jede falsche legt 20\u00a0% drauf. Die Chance, gezogen zu werden, entspricht der Feldgröße."));
  els.tippActions.className = "sheet-actions sheet-actions-single";
  els.tippActions.append(btn("sheet-next", "Fertig", closeTipp));
}
// Tabelle der Tipps: mit Rad Feldgröße, ohne Rad Zahl der richtigen Antworten
function tipTable(g, noWheel) {
  const t = h("div", "table tipp-table");
  const head = h("div", "tt-row tt-head");
  head.append(h("span", null, "Spieler"), ...TP.QUESTIONS.map((q) => h("span", null, q.short)), h("span", null, noWheel ? "Richtig" : "Feld"));
  t.append(head);
  const pat = noWheel ? {} : g.patron || {};
  const pates = new Set(Object.values(pat));
  const ids = Object.keys(g.tips).concat([...pates].filter((id) => !g.tips[id]));
  const tippers = ids.map((pid) => (g.tips[pid] ? tipPerson(g, pid) : personOf(pid)))
    .sort((a, b) => (noWheel ? TP.scoreOf(g, b.id).right - TP.scoreOf(g, a.id).right : TP.weightOf(g, a.id) - TP.weightOf(g, b.id)) || a.name.localeCompare(b.name, "de"));
  for (const p of tippers) {
    const s = TP.scoreOf(g, p.id);
    const tip = g.tips[p.id];
    const row = h("div", "tt-row");
    const who = whoCell(p);
    const notes = [];
    if (pat[p.id]) notes.push(`Pate: ${personOf(pat[p.id]).name}`);
    const kids = Object.keys(pat).filter((t) => pat[t] === p.id).map((t) => tipPerson(g, t).name);
    if (kids.length) notes.push(`Pate von ${kids.join(", ")}`);
    if (notes.length) who.lastChild.append(h("small", "player-meta", notes.join(" · ")));
    row.append(who);
    TP.QUESTIONS.forEach((q, i) => {
      if (!tip) { row.append(h("span", "tt-cell tt-none", "–")); return; }
      const v = tip[q.id];
      row.append(h("span", "tt-cell tt-" + s.marks[i], v === "opp" ? "Geg." : TP.optLabel(v)));
    });
    if (noWheel) row.append(h("span", "num tt-w", String(s.right)));
    else {
      const w = TP.weightOf(g, p.id);
      row.append(h("span", "num tt-w" + (w < 1 ? " plus" : w > 1 ? " minus" : ""), fieldPct(w)));
    }
    t.append(row);
  }
  return { t, pat, pates };
}
function setResult(qid, v, src) {
  const g = tipGame();
  if (!g) return;
  if (g.match && g.match.kickoff && Date.now() < g.match.kickoff) { toast("Das Spiel hat noch nicht angefangen."); return; }
  const prev = g.results[qid];
  if (prev && prev.v === v && prev.src === src) return;
  ui.lastManual = src === "manual" ? { qid, prev: prev ? { ...prev } : null, prevSeen: g.seen[qid], prevLocked: g.locked } : null;
  g.results[qid] = { v, at: Date.now(), src };
  if (!g.locked) g.locked = Date.now();
  persist();
  queueReveal(qid);
  renderTipp();
  renderTipBar();
  renderChrome();
  maybeReveal();
}
function clearResult(qid) {
  const g = tipGame();
  if (!g) return;
  delete g.results[qid];
  delete g.seen[qid];
  persist();
  toast("Frage ist wieder offen. Jetzt das richtige Ergebnis antippen.");
  renderAll(true);
}

/* Auflösung anzeigen */
function queueReveal(qid) {
  if (!ui.reveals.includes(qid)) ui.reveals.push(qid);
}
const revealBlocked = () => ui.spinning || ui.shooting || !!ui.sheetFor || !els.revealSheet.hidden ||
  !els.presenceSheet.hidden || !els.compSheet.hidden || !els.pinSheet.hidden || (!els.tippSheet.hidden && !!ui.tipFor);
function maybeReveal() {
  const g = tipGame();
  if (!g) { ui.reveals = []; }
  if (revealBlocked()) return;
  if (!g) { const nj = newJokers(); if (nj.length) openJokerReveal(nj); return; }
  const sig = TP.patronSig(g);
  if (sig && g.seen.patron !== sig && eveningMode() !== "tipp") { openPatronReveal(g, sig); return; }
  // auch Auflösungen, die noch nie gezeigt wurden (z. B. weil die App zu war)
  for (const q of TP.QUESTIONS) {
    const r = g.results[q.id];
    if (r && g.seen[q.id] !== r.v) queueReveal(q.id);
  }
  while (ui.reveals.length) {
    const qid = ui.reveals.shift();
    const r = g.results[qid];
    if (!r || g.seen[qid] === r.v) continue;
    openReveal(g, qid);
    return;
  }
  const nj = newJokers();
  if (nj.length) openJokerReveal(nj);
}
function openJokerReveal(list) {
  markJokersSeen(list.map((j) => j.id));
  ui.revealing = { qid: "joker" };
  const names = list.map((j) => j.name);
  const j0 = list[0];
  const from = (j0.block - 1) * TP.JOKER_EVERY + 1;
  els.revealLabel.textContent = "Tippkönig · Joker";
  els.revealTitle.textContent = `Joker für ${names.length > 1 ? names.slice(0, -1).join(", ") + " und " + names[names.length - 1] : names[0]}`;
  els.revealSrc.textContent = `${list.length > 1 ? "Gleichauf vorn" : "Bester Tipper"} der Spiele ${from} bis ${from + TP.JOKER_EVERY - 1} dieser Saison, ${j0.right} richtige Antworten`;
  const body = els.revealBody;
  body.replaceChildren();
  const ul = h("ul", "rv-list rv-pairs");
  for (const j of list) {
    const li = h("li");
    const x = h("span", "rv-who");
    x.style.setProperty("--c", j.color);
    x.append(h("span", "dot"), h("span", "rv-name", j.name));
    li.append(x, h("span", "rv-arrow", "Joker"), icon("i-joker", "rv-joker"));
    ul.append(li);
  }
  body.append(ul, h("p", "caption", "Wird er gezogen, fragt die App: Joker einsetzen? Dann dreht das Rad für dieses Bier neu und er bleibt im Topf. Man kann ihn auch aufheben. Gilt bis zum Saisonende."));
  const acts = els.revealActions;
  acts.replaceChildren();
  acts.className = "sheet-actions sheet-actions-single";
  acts.append(btn("sheet-next", ui.tab === "game" ? "Zum Rad" : "Weiter", closeReveal));
  els.revealSheet.hidden = false;
  els.sheetBackdrop.hidden = false;
  els.revealSheet.scrollTop = 0;
  champFanfare();
}
function revealGroup(title, people, cls, iconId, delta) {
  const box = h("div", "rv-group " + cls);
  box.append(h("p", "rv-head", title));
  if (!people.length) {
    box.append(h("p", "rv-empty", "niemand"));
    return box;
  }
  const ul = h("ul", "rv-list");
  for (const p of people) {
    const li = h("li");
    li.style.setProperty("--c", p.color);
    const nm = h("span", "rv-name", p.name);
    if (p.note) nm.append(h("small", "player-meta", p.note));
    li.append(icon(iconId, "rv-ico"), h("span", "dot"), nm, h("span", "rv-w", delta));
    ul.append(li);
  }
  box.append(ul);
  return box;
}
function openPatronReveal(g, sig) {
  g.seen.patron = sig;
  persist();
  ui.revealing = { qid: "patron" };
  const pairs = Object.keys(g.patron).map((t) => [tipPerson(g, t), personOf(g.patron[t])]);
  els.revealLabel.textContent = "Tippspiel · Anpfiff";
  els.revealTitle.textContent = pairs.length === 1 ? "Pate zugelost" : "Paten zugelost";
  els.revealSrc.textContent = `Für ${pairs.length === 1 ? "einen, der" : pairs.length + ", die"} in dieser Runde schon raus ${pairs.length === 1 ? "ist" : "sind"}`;
  const body = els.revealBody;
  body.replaceChildren();
  const ul = h("ul", "rv-list rv-pairs");
  for (const [a, b] of pairs) {
    const li = h("li");
    const x = h("span", "rv-who"), y = h("span", "rv-who");
    x.style.setProperty("--c", a.color);
    y.style.setProperty("--c", b.color);
    x.append(h("span", "dot"), h("span", "rv-name", a.name));
    y.append(h("span", "dot"), h("span", "rv-name", b.name));
    li.append(x, h("span", "rv-arrow", "hilft"), y);
    ul.append(li);
  }
  body.append(ul, h("p", "caption", "Jede richtige Antwort eines Ausgeschiedenen macht das Feld seines Paten 20\u00a0% kleiner. Falsche Antworten zählen für den Paten nicht."));
  const acts = els.revealActions;
  acts.replaceChildren();
  acts.className = "sheet-actions sheet-actions-single";
  const more = TP.QUESTIONS.some((q) => g.results[q.id] && g.seen[q.id] !== g.results[q.id].v);
  acts.append(btn("sheet-next", more ? "Nächste" : ui.tab === "game" && els.tippSheet.hidden ? "Zum Rad" : "Weiter", closeReveal));
  els.revealSheet.hidden = false;
  els.sheetBackdrop.hidden = false;
  els.revealSheet.scrollTop = 0;
  sting();
}
function openReveal(g, qid) {
  const r = g.results[qid];
  const qi = TP.QUESTIONS.findIndex((q) => q.id === qid);
  const correction = g.seen[qid] != null && g.seen[qid] !== r.v;
  g.seen[qid] = r.v;
  persist();
  ui.revealing = { qid };
  els.revealLabel.textContent = correction ? `Korrektur · Frage ${qi + 1}` : `Tippspiel · Frage ${qi + 1} von 3`;
  els.revealTitle.textContent = TP.resultText(qid, r.v, oppOf(g));
  els.revealSrc.textContent = (r.src === "live" ? "Laut Live-Ticker" : "Von Hand eingetragen") + `, ${fmtTime(r.at)} Uhr`;
  const body = els.revealBody;
  body.replaceChildren();
  const tippers = Object.keys(g.tips).map((pid) => tipPerson(g, pid));
  const me = meId();
  if (me && g.tips[me] && r.v !== "void") {
    const ok = g.tips[me][qid] === r.v;
    body.append(h("p", "rv-me " + (ok ? "is-right" : "is-wrong"), ok ? "Du lagst richtig." : "Du lagst daneben."));
  }
  if (r.v === "void") {
    body.append(h("p", "rv-void", "Diese Frage zählt nicht. Kein Feld ändert sich."));
  } else {
    const pct = `${Math.round(TP.STEP * 100)}\u00a0%`;
    const right = tippers.filter((p) => g.tips[p.id][qid] === r.v)
      .map((p) => (g.patron && g.patron[p.id] ? { ...p, note: `Pate ${personOf(g.patron[p.id]).name}: auch \u2212${pct}` } : p));
    const wrong = tippers.filter((p) => g.tips[p.id][qid] !== r.v);
    const noWheel = eveningMode() === "tipp";
    body.append(
      revealGroup(noWheel ? "Richtig" : "Richtig · Feld wird kleiner", noWheel ? right.map((p) => ({ ...p, note: null })) : right, "is-right", "i-check", noWheel ? "" : `\u2212${Math.round(TP.STEP * 100)}\u00a0%`),
      revealGroup(noWheel ? "Daneben" : "Daneben · Feld wird größer", wrong, "is-wrong", "i-cross", noWheel ? "" : `+${Math.round(TP.STEP * 100)}\u00a0%`)
    );
  }
  const acts = els.revealActions;
  acts.replaceChildren();
  const more = ui.reveals.some((x) => g.results[x] && g.seen[x] !== g.results[x].v);
  const canTakeBack = r.src === "manual" && ui.lastManual && ui.lastManual.qid === qid;
  acts.className = "sheet-actions" + (canTakeBack ? "" : " sheet-actions-single");
  if (canTakeBack) acts.append(btn("sheet-undo", "Doch nicht", takeBackManual));
  acts.append(btn("sheet-next", more ? "Nächste" : ui.tab === "game" && els.tippSheet.hidden ? "Zum Rad" : "Weiter", closeReveal));
  els.revealSheet.hidden = false;
  els.sheetBackdrop.hidden = false;
  els.revealSheet.scrollTop = 0;
  sting();
  buzz([30, 50, 30]);
}
function closeReveal() {
  if (els.revealSheet.hidden) return;
  els.revealSheet.hidden = true;
  ui.revealing = null;
  syncBackdrop();
  renderAll(true);   // jetzt wachsen/schrumpfen die Felder sichtbar
}
function takeBackManual() {
  const g = tipGame();
  const lm = ui.lastManual;
  if (!g || !lm) return;
  if (lm.prev) g.results[lm.qid] = lm.prev;
  else delete g.results[lm.qid];
  if (lm.prevSeen) g.seen[lm.qid] = lm.prevSeen;
  else delete g.seen[lm.qid];
  g.locked = lm.prevLocked;
  ui.lastManual = null;
  ui.reveals = ui.reveals.filter((x) => x !== lm.qid);
  persist();
  closeReveal();
  toast("Zurückgenommen.");
}

/* Live-Daten: OpenLigaDB */
const LIVE = { busy: false, last: 0, ok: 0, failed: false, failSince: 0 };
async function getJson(path) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(TP.API + path, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
// Fragt höchstens einmal pro Minute ab: das heutige FCA-Spiel suchen, ab Anpfiff den Stand holen
async function pollLive(force) {
  const g = tipGame();
  if (!g || LIVE.busy || root._placeholder || document.visibilityState !== "visible") return;
  const now = Date.now();
  const m = g.match;
  const needSearch = !m || (!m.id && (!m.searched || now - m.searched > 15 * 60000));
  const needData = !!(m && m.id && tipCount(g) && m.kickoff && now >= m.kickoff && now <= m.kickoff + 150 * 60000);
  if (!needSearch && !needData) return;
  if (now - LIVE.last < (force ? 15000 : 55000)) return;
  LIVE.busy = true;
  LIVE.last = now;
  const before = JSON.stringify([g.match, g.results, g.liveSays, g.locked, g.day]);
  try {
    if (needSearch) {
      // Das nächste FCA-Spiel von heute bis 3 Tage voraus (vorab tippen, seit 1.17.0; vorher nur heute)
      const from = dayStart(), to = from + TP.LOOKAHEAD * 864e5;
      let found = null;
      for (const lg of TP.LEAGUES) {
        try {
          const m = TP.pickMatch(await getJson(`/getmatchdata/${lg}`), from, to);
          if (m && (!found || m.kickoff < found.kickoff)) found = m;
        } catch (e) {
          if (lg === TP.LEAGUES[0]) throw e;   // nur die 1. Liga zählt als „nicht erreichbar“; Pokal fehlt dort manchmal ganz
        }
        if (found && found.kickoff < from + 864e5) break;   // Spiel von heute: fertig
      }
      const later = found && dayKeyOf(found.kickoff) > g.day;
      // Spiel an einem späteren Tag: Das Tippspiel zieht dorthin, solange hier noch nichts entschieden ist
      if (later && (Object.keys(g.results).length || g.locked)) found = null;
      if (later && found) g.day = dayKeyOf(found.kickoff);
      g.match = found ? TP.matchMeta(found, Date.now())
        : { id: null, kickoff: null, team1: "", team2: "", opp: "", fcaFirst: true, searched: Date.now() };
      if (found) takeLive(g, found);
    } else {
      const raw = await getJson(`/getmatchdata/${m.id}`);
      const one = TP.readMatch(Array.isArray(raw) ? raw[0] : raw);
      if (one) {
        g.match = TP.matchMeta(one, m.searched || Date.now());
        takeLive(g, one);
      }
    }
    LIVE.ok = Date.now();
    LIVE.failed = false;
    LIVE.failSince = 0;
  } catch (e) {
    LIVE.failed = true;
    if (!LIVE.failSince) LIVE.failSince = Date.now();
  } finally {
    LIVE.busy = false;
    if (JSON.stringify([g.match, g.results, g.liveSays, g.locked, g.day]) !== before) persist(true);
    if (tipGame() === g) {
      renderTipBar();
      if (!ui.spinning && !ui.shooting) renderChrome();
      if (!els.tippSheet.hidden && !ui.tipFor) renderTipp();
      maybeReveal();
    }
  }
}
function takeLive(g, m) {
  if (!tipCount(g)) return;   // ohne Tipps gibt es nichts aufzulösen
  TP.applyLive(g, TP.evaluate(m, Date.now()), Date.now()).forEach(queueReveal);
}
// Regelmäßig: Live-Daten, automatische Tipp-Sperre zum Anpfiff, ausstehende Auflösungen
setInterval(() => {
  if (document.visibilityState !== "visible" || !tippOn()) return;
  ensureTipGame();
  pollLive(false);
  catchUp();
  renderTipBar();
  if (!els.tippSheet.hidden && !ui.tipFor) renderTipp();
  if (!ui.spinning && !ui.shooting) renderChrome();
  maybeReveal();
}, 20000);

/* ---------- Gemeinsam spielen: Änderungen anderer Handys ---------- */
function assignShared(c, shared) {
  const seen = c.tipp && shared.tipp && c.tipp.day === shared.tipp.day ? c.tipp.seen || {} : {};
  if (c.tipp && shared.tipp && c.tipp.day < shared.tipp.day && Object.keys(c.tipp.tips).length && !TP.carriesOver(c.tipp, shared.tipp)) archiveGame(c, c.tipp);
  for (const k of SYNC.SHARED) c[k] = shared[k] == null ? null : clone(shared[k]);
  if (!Array.isArray(c.players)) c.players = [];
  if (!Array.isArray(c.pending)) c.pending = [];
  if (!Array.isArray(c.debts)) c.debts = [];
  if (c.tipp) c.tipp.seen = seen;
}
// Was ist auf dem anderen Handy passiert? Ein neuer Dreh, ein neuer Schuss oder ein neuer Champion.
const PICK_FRESH = 3 * 60000;
function remoteEvents(old, neu) {
  const ev = {};
  const or = old.round, nr = neu.round;
  // Neuer Dreh: in derselben Runde eine Ziehung mehr, oder eine neue Runde mit der ersten Ziehung
  if (nr && (!nr.final || (!nr.final.shots.length && !nr.final.winner)) && nr.picks.length) {
    const prev = or && or.id === nr.id ? (or.final ? -1 : or.picks.length) : 0;
    const last = nr.picks[nr.picks.length - 1];
    const oldLast = or && or.id === nr.id && or.picks.length ? or.picks[or.picks.length - 1] : null;
    if (nr.picks.length === prev + 1) ev.pick = last;
    else if (oldLast && !or.final && nr.picks.length === or.picks.length && oldLast.at !== last.at) ev.pick = last;   // Joker und gleich neu gedreht
    // Nur frische Drehs vorspielen. Eine alte, nachgetragene Ziehung (z. B. von Hand ergänzt, 02.12.2026) sah sonst aus wie
    // ein neuer Dreh, und jemand hat ihn prompt zurückgenommen.
    if (ev.pick && Math.abs(Date.now() - ev.pick.at) > PICK_FRESH) delete ev.pick;
  }
  // Neuer Schuss: im laufenden oder nachgeholten Finale ein Schuss mehr (auch der erste, wenn das Finale gerade erst begann)
  const finals = (st) => [st.round, ...(st.pending || [])].filter((r) => r && r.final);
  const oldF = finals(old);
  const cands = finals(neu).concat(neu.lastDone ? [neu.lastDone] : []);
  const best = (id) => cands.filter((x) => x.id === id).sort((a, b) => b.final.shots.length - a.final.shots.length)[0];
  const ids = oldF.map((r) => r.id).concat(or && !or.final ? [or.id] : []);
  for (const id of ids) {
    const o = oldF.find((r) => r.id === id);
    const n = best(id);
    if (!n) continue;
    const pending = (old.pending || []).some((x) => x.id === id);
    if (n.final.shots.length === (o ? o.final.shots.length : 0) + 1) {
      ev.shot = { roundId: id, shot: n.final.shots[n.final.shots.length - 1], winner: n.final.winner, pending };
      break;
    }
    if (o && n.final.winner && !o.final.winner) ev.champ = { roundId: id, pending };
  }
  return ev;
}
function hookRemote(cid, shared, info) {
  let c = root.competitions.find((x) => x.id === cid);
  if (!c) {
    c = normComp({ ...shared, id: cid, rounds: [], tippArchive: [] }, shared.name || "Meisterschaft", !!shared.fca);
    root.competitions.push(c);
    root.competitions.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    saveLocal();
    SYNC.applied(cid, info.seq);
    if (!els.compSheet.hidden) renderCompList();
    return;
  }
  // Eigene Änderung verworfen: zurück auf den gemeinsamen Ausgangsstand, dann den fremden Stand nachspielen
  if (info.dropped && info.base && c === state) assignShared(c, info.base);
  ui.remoteQ = ui.remoteQ.filter((x) => x.c !== c);
  ui.remoteQ.push({ c, shared, info });
  drainRemote();
}
async function drainRemote() {
  if (ui.remoteBusy || ui.spinning || ui.shooting) return;
  const item = ui.remoteQ.shift();
  if (!item) {
    // Fertige Runden kamen während einer Animation an: jetzt anzeigen
    if (ui.roundsDirty) {
      ui.roundsDirty = false;
      renderChrome();
      if (ui.tab === "stats") renderStats();
    }
    return;
  }
  ui.remoteBusy = true;
  try {
    await applyRemote(item);
  } catch (e) {
    console.error(e);
    assignShared(item.c, item.shared);
    renderAll(false);
  } finally {
    ui.remoteBusy = false;
    saveLocal();
    SYNC.applied(item.c.id, item.info.seq);   // erst jetzt darf dieses Handy wieder hochladen
  }
  drainRemote();
}
const otherSheetOpen = () => [els.presenceSheet, els.compSheet, els.pinSheet, els.tippSheet, els.revealSheet, els.groupSheet, els.zugSheet].some((x) => !x.hidden);
async function applyRemote({ c, shared, info }) {
  if (c !== state) {
    assignShared(c, shared);
    if (!els.compSheet.hidden) renderCompList();
    return;
  }
  const oldTrip = state.trip;   // Zugfahrt: neue Fragen, Auflösungen und Stationen melden
  const ev = remoteEvents({ round: state.round, pending: state.pending }, shared);
  const through = ev.pick && ev.pick.free ? ev.pick : null;   // letzter Gast ist durch: kein Dreh
  if (through) delete ev.pick;
  // Joker auf einem anderen Handy eingesetzt
  const usedNow = (shared.jokers || []).filter((j) => j.usedAt && (state.jokers || []).some((o) => o.id === j.id && !o.usedAt));
  if (usedNow.length) {
    if (ui.sheetFor && usedNow.some((j) => j.playerId === ui.sheetFor)) { closeSheet(); wheel.highlight(null); }
    toast(`Joker! ${usedNow[0].name} bleibt im Topf. Das Rad dreht neu.`);
  } else if (ui.sheetFor && !ev.pick && state.round && shared.round && shared.round.id === state.round.id
    && !shared.round.picks.some((k) => k.id === ui.sheetFor)) {
    // auf einem anderen Handy abgebrochen oder zurückgenommen
    closeSheet();
    wheel.highlight(null);
    toast("Der Dreh wurde zurückgenommen.");
  }
  const watching = ui.tab === "game" && document.visibilityState === "visible" && !otherSheetOpen();
  if (through) toast(`${infoOf(through.id).name} ist durch: Gastsieg, kein Bier.`);
  if (ev.pick && watching) {
    await remoteSpin(ev.pick, shared);
  } else if (ev.shot && watching) {
    await remoteShot(ev, shared);
  } else {
    assignShared(state, shared);
    if (ev.shot && ev.shot.winner) ev.champ = { roundId: ev.shot.roundId, pending: ev.shot.pending };
    if (ev.champ) {
      if (ev.champ.pending) { ui.playingId = null; ui.champRoundId = ev.champ.roundId; }
      ui.newChamp = true;
      champFanfare();
    }
    renderAll(false);
    if (ev.pick && !otherSheetOpen() && !ui.sheetFor) showRemotePick(ev.pick);
  }
  if (info.dropped && !info.quiet) toast("Ein anderes Handy war schneller. Der Stand ist wieder aktuell.");
  else if (state === c) zug.afterRemote(oldTrip);
}
async function remoteSpin(pick, shared) {
  if (ui.sheetFor) closeSheet();
  wheel.highlight(null);
  const line = tempoLine();   // Takt vor diesem Bier
  ui.playingId = null;
  ui.champRoundId = null;
  assignShared(state, shared);
  // Rad und Namen zeigen den Stand vor dem Dreh, bis das Rad steht
  ui.hidePick = state.round.picks[state.round.picks.length - 1];
  ui.spinning = true;
  ui.wheelSig = "";
  renderGame(false);
  const idx = wheel.players.findIndex((p) => p.id === pick.id);
  if (idx >= 0 && !els.stageWheel.hidden) {
    setTicker(line.label, line.text);
    await wheel.spinTo(idx, {
      rnd: rand,
      duration: reduceMotion ? 900 : 4300 + rand() * 600,
      turns: reduceMotion ? 1 : 5,
      onTick: tick,
      reduceMotion
    });
  }
  ui.spinning = false;
  ui.hidePick = null;
  showRemotePick(pick);
}
function showRemotePick(pick) {
  const p = infoOf(pick.id, state.round);
  wheel.highlight(p.id);
  if (pick.absent) { groan(); buzz(80); }
  else {
    if (!reduceMotion) wheel.celebrate(p.color);
    sting();
    buzz([40, 40, 110]);
  }
  openSheet(p, pick.absent, true);
  renderChrome();
  renderNotices();
}
async function remoteShot(ev, shared) {
  if (ui.sheetFor) closeSheet();
  assignShared(state, shared);
  const r = [state.round, ...state.pending, state.lastDone]
    .filter((x) => x && x.id === ev.roundId && x.final && x.final.shots.length)
    .sort((a, b) => b.final.shots.length - a.final.shots.length)[0];
  if (!r) { renderAll(false); return; }
  const f = r.final;
  // Tor mit dem Stand vor diesem Schuss zeigen
  const prev = { ...r, final: { ...f, shots: f.shots.slice(0, -1), winner: null, loser: null } };
  ui.shooting = true;
  ui.champRoundId = null;
  if (ev.pending) ui.playingId = ev.roundId;
  els.stageWheel.hidden = true;
  els.stageGuest.hidden = true;
  els.stageChamp.hidden = true;
  els.stageFinal.hidden = false;
  els.ctaZone.hidden = true;
  els.finalDecide.hidden = true;
  els.goalBox.hidden = false;
  els.finalCall.hidden = false;
  if (!goalBuilt) buildGoal();
  els.goal.classList.remove("is-ready");
  renderFinalScore(prev);
  els.finalCall.textContent = `${infoOf(ev.shot.by, r).name} läuft an …`;
  if (ev.winner) {
    if (ev.pending) { ui.playingId = null; ui.champRoundId = ev.roundId; }
    ui.newChamp = true;
  }
  await playShot(r, ev.shot, ev.winner);
}

/* ---------- Gemeinsam spielen: Verbindung und Einstellungen ---------- */
function hookRemoved(cid) {
  const c = root.competitions.find((x) => x.id === cid);
  if (!c) return;
  snapshot(`„${c.name}“ auf einem anderen Handy gelöscht`);
  root.competitions = root.competitions.filter((x) => x.id !== cid);
  if (!root.competitions.length) {
    const n = newCompetition("FCA-Spieltage", true, null);
    root.competitions.push(n);
  }
  if (state.id === cid) {
    resetUi();
    state = root.competitions[0];
    root.activeId = state.id;
    toast(`„${c.name}“ wurde auf einem anderen Handy gelöscht.`);
  }
  saveLocal();
  if (!els.compSheet.hidden) renderCompList();
  renderAll(false);
}
function hookRounds(cid, rounds) {
  const c = root.competitions.find((x) => x.id === cid);
  if (!c) return;
  const keep = new Set(rounds.map((r) => r.id));
  if (c.rounds.some((r) => !keep.has(r.id))) snapshot(`Runden von „${c.name}“ auf einem anderen Handy gelöscht`);
  c.rounds = rounds;
  saveLocal();
  if (c !== state) return;
  if (ui.spinning || ui.shooting || ui.remoteBusy) { ui.roundsDirty = true; return; }
  renderChrome();
  if (ui.tab === "stats") renderStats();
}
function hookTipps(cid, games, removed) {
  const c = root.competitions.find((x) => x.id === cid);
  if (!c) return;
  if (removed && removed.length && c.tippArchive.some((g) => removed.includes(g.day))) snapshot(`Tipp-Archiv von „${c.name}“ auf einem anderen Handy gelöscht`);
  if (removed && removed.length) c.tippArchive = c.tippArchive.filter((g) => !removed.includes(g.day));
  for (const g of games) archiveGame(c, g);
  saveLocal();
  if (c === state && ui.tab === "stats") renderStats();
}
function hookGroup(g) {
  root.admin = g.admin;
  saveLocal();
  if (ui.tab === "squad") renderSquad();
}
function hookStatus(st) {
  const wasReady = ui.sync && ui.sync.ready;
  ui.sync = st;
  if (st.ready && !wasReady) setTimeout(() => zug.touchMe(), 0);
  els.updateBar.hidden = !st.outdated;
  renderSyncDot();
  if (ui.tab === "squad" && !ui.armed) renderGroup();
  renderTipBar();
  if (!els.tippSheet.hidden && !ui.tipFor && !ui.armed) renderTipp();
}
function hookReady() {
  if (!root._placeholder) return;
  root.competitions = root.competitions.filter((c) => !c._ph);
  delete root._placeholder;
  if (!root.competitions.length) root.competitions.push(newCompetition("FCA-Spieltage", true, null));
  state = root.competitions.find((c) => c.id === root.activeId) || root.competitions[0];
  root.activeId = state.id;
  resetUi();
  els.loading.hidden = true;
  saveLocal();
  renderAll(true);
  pollLive(true);
  catchUp();
}
function hookGroupMissing() {
  if (!root._placeholder) { toast("Diese gemeinsame Runde gibt es auf dem Server nicht mehr."); return; }
  els.loadingText.textContent = "Diese gemeinsame Runde gibt es nicht. Ist der Link vollständig?";
  els.loadingBtn.hidden = false;
}
function renderSyncDot() {
  const d = els.syncDot;
  d.hidden = !GROUP;
  if (!GROUP) return;
  const st = ui.sync;
  const cls = st.denied ? "is-off" : !st.online ? "is-off" : st.pending ? "is-wait" : "is-ok";
  const label = st.denied ? "Kein Zugriff auf den gemeinsamen Stand" : !st.online ? "Offline: Änderungen werden nachgetragen" : st.pending ? "Wird hochgeladen" : "Gemeinsamer Stand ist aktuell";
  d.className = "sync-dot " + cls;
  d.title = label;
  d.setAttribute("aria-label", label);
  els.storeNote.textContent = "Gemeinsamer Stand, auf diesem Handy zwischengespeichert";
}
function renderGroup() {
  els.groupActions.replaceChildren();
  if (!GROUP) {
    els.groupInfo.textContent = "Gerade nur auf diesem Handy. Starte eine gemeinsame Runde: Dein Stand wird hochgeladen, und alle mit dem Link sehen live dasselbe und können mitdrehen.";
    els.groupActions.append(btn("btn", ui.creating ? "Lade hoch …" : "Gemeinsam starten", startGroup, ui.creating));
    els.joinForm.hidden = false;
    return;
  }
  const st = ui.sync;
  els.groupInfo.textContent = (st.denied ? "Kein Zugriff auf den gemeinsamen Stand. "
    : !st.online ? "Gerade offline. Was du änderst, wird nachgetragen, sobald wieder Netz da ist. "
    : st.pending ? "Wird hochgeladen … " : "Verbunden. ") + "Alle mit dem Link sehen denselben Stand und können mitdrehen.";
  els.groupActions.append(btn("btn", "Link teilen", shareInvite));
  const armed = ui.armed === "leave";
  els.groupActions.append(btn("btn ghost" + (armed ? " is-armed" : ""), armed ? "Wirklich verlassen?" : "Verlassen", () => {
    if (ui.armed !== "leave") { arm("leave"); renderSquad(); return; }
    disarm();
    leaveGroup();
  }));
  els.joinForm.hidden = true;
}
async function startGroup() {
  if (ui.creating || busyNow()) return;
  if (navigator.onLine === false) { toast("Dafür braucht das Handy kurz Internet."); return; }
  ui.creating = true;
  renderGroup();
  try {
    const code = await SYNC.createGroup(root);
    save(root, SYNC.CACHE_KEY + code);
    SYNC.saveGroup(code);
    try { sessionStorage.setItem("fca-invite", "1"); } catch (e) { /* egal */ }
    location.replace(SYNC.inviteUrl(code));
  } catch (e) {
    console.error(e);
    ui.creating = false;
    renderGroup();
    toast("Hochladen hat nicht geklappt. Ist das Handy online?");
  }
}
async function shareInvite() {
  const url = SYNC.inviteUrl(GROUP);
  if (navigator.share) {
    try {
      await navigator.share({ title: "FCA Bier-Roulette", text: "Unser Bier-Roulette: Link öffnen, dann siehst du live mit und kannst mitdrehen. Wer die App schon auf dem Home-Bildschirm hat: Link in der App unter Kader, Gemeinsam spielen einfügen.", url });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast("Link kopiert. Jetzt in die Gruppe schicken.");
  } catch (e) {
    openGroupSheet("invite");
  }
}
// Neue Fassung laden: erst nach der neuen Fassung schauen, dann neu laden (die App lädt bei einem Wechsel ohnehin selbst neu)
async function reloadApp() {
  els.updateBtn.disabled = true;
  els.updateBtn.textContent = "Lädt …";
  const wait = new Promise((res) => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("controllerchange", res, { once: true });
    setTimeout(res, 6000);
  });
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) await reg.update();
  } catch (e) { /* egal, trotzdem neu laden */ }
  await wait;
  location.reload();
}
function leaveGroup() {
  SYNC.forgetGroup();
  location.replace(location.pathname);
}
function openGroupSheet(kind, code) {
  if (busyNow()) return;
  const acts = els.groupSheetActions;
  acts.replaceChildren();
  els.groupLink.hidden = true;
  els.connectForm.hidden = true;
  if (kind === "invite") {
    els.groupTitle.textContent = "Läuft gemeinsam";
    els.groupText.textContent = "Dein Stand ist hochgeladen. Schick jetzt den Link an die anderen: Wer ihn öffnet, sieht live mit und kann mitdrehen. Tipp: Danach die App neu zum Home-Bildschirm hinzufügen.";
    els.groupLink.hidden = false;
    els.groupLink.textContent = SYNC.inviteUrl(GROUP);
    acts.append(btn("sheet-undo", "Fertig", closeGroupSheet), btn("sheet-next", "Link teilen", shareInvite));
  } else {
    els.groupTitle.textContent = "Mitspielen?";
    els.groupText.textContent = "Ab jetzt siehst du denselben Stand wie alle anderen und kannst mitdrehen. Dein bisheriger Stand auf diesem Handy bleibt gespeichert und kommt zurück, wenn du die gemeinsame Runde verlässt.";
    acts.append(btn("sheet-undo", "Abbrechen", closeGroupSheet), btn("sheet-next", "Mitspielen", () => doJoin(code)));
  }
  els.groupSheet.hidden = false;
  els.sheetBackdrop.hidden = false;
}
// Verbinden per eingefügtem Link. Typisch: App vom Home-Bildschirm (iPhone) mit eigenem, leerem Speicher.
const CONNECT_KEY = "fca-bier-roulette:connect-asked";
const isStandalone = () => (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
function askedConnect() { try { return localStorage.getItem(CONNECT_KEY) === "1"; } catch (e) { return false; } }
function openConnect(first) {
  if (busyNow()) return;
  const acts = els.groupSheetActions;
  acts.replaceChildren();
  els.groupLink.hidden = true;
  els.connectForm.hidden = false;
  els.connectInput.value = "";
  els.groupTitle.textContent = "Mit eurer Runde verbinden";
  els.groupText.textContent = (first ? "Die App auf dem Home-Bildschirm hat einen eigenen Speicher und weiß noch nicht, zu welcher Runde du gehörst. " : "")
    + "Kopiere den Einladungslink aus der WhatsApp-Gruppe und füge ihn hier ein. Dann siehst du denselben Stand wie alle anderen, und deine Tipps kommen bei allen an.";
  acts.append(
    btn("sheet-undo", first ? "Nur hier spielen" : "Abbrechen", () => {
      if (first) { try { localStorage.setItem(CONNECT_KEY, "1"); } catch (e) { /* egal */ } }
      closeGroupSheet();
    }),
    btn("sheet-next", "Verbinden", submitConnect)
  );
  els.groupSheet.hidden = false;
  els.sheetBackdrop.hidden = false;
}
function submitConnect() {
  const c = SYNC.codeFromText(els.connectInput.value);
  if (!c) { toast("Das ist kein gültiger Einladungslink."); els.connectInput.focus(); return; }
  doJoin(c);
}
function closeGroupSheet() {
  els.groupSheet.hidden = true;
  els.connectForm.hidden = true;
  syncBackdrop();
  renderAll(false);
}
async function doJoin(code) {
  if (navigator.onLine === false) { toast("Zum Beitreten braucht das Handy kurz Internet."); return; }
  const b = els.groupSheetActions.querySelector(".sheet-next");
  const label = b ? b.textContent : "Mitspielen";
  if (b) { b.disabled = true; b.textContent = "Prüfe …"; }
  try {
    if (!(await SYNC.groupExists(code))) {
      toast("Diese gemeinsame Runde gibt es nicht. Ist der Link vollständig?");
      if (b) { b.disabled = false; b.textContent = label; }
      return;
    }
  } catch (e) {
    toast("Gerade keine Verbindung. Bitte gleich nochmal.");
    if (b) { b.disabled = false; b.textContent = label; }
    return;
  }
  SYNC.saveGroup(code);
  location.replace(SYNC.inviteUrl(code));
}

/* ---------- Datensicherung (js/backup.js, seit 1.14.0) ---------- */
let snapInfo;   // {at, reason} der automatischen Kopie (zwischengespeichert, die Kopie selbst kann groß sein)
function snapMeta() {
  if (snapInfo === undefined) { const s = BK.loadSnapshot(SNAP_KEY); snapInfo = s ? { at: s.at, reason: s.reason } : null; }
  return snapInfo;
}
// Automatische Kopie, bevor etwas gelöscht wird (nur auf diesem Handy)
function snapshot(reason, force) {
  if (!BK.saveSnapshot(SNAP_KEY, root, reason, APP_VERSION, force)) return;
  snapInfo = undefined;
  if (ui.tab === "squad") renderBackup();
}
function renderBackup() {
  const s = snapMeta();
  els.backupInfo.textContent = "Alle Meisterschaften mit Runden, Statistik und Tipps als Datei. Ab und zu herunterladen und gut aufheben, z. B. in WhatsApp an dich selbst schicken."
    + (s ? ` Automatische Kopie vom ${fmtDay(s.at)}, ${fmtTime(s.at)} Uhr (${s.reason}): „Zurückholen“.` : "");
  els.snapshotBtn.hidden = !s;
  const busy = busyNow() || !!root._placeholder;
  els.backupBtn.disabled = busy;
  els.restoreBtn.disabled = busy;
  els.snapshotBtn.disabled = busy;
}
async function downloadBackup() {
  const name = BK.fileName(new Date());
  const file = new File([JSON.stringify(BK.makeBackup(root, APP_VERSION))], name, { type: "application/json" });
  // Am Handy: Teilen-Menü (In Dateien sichern, WhatsApp …); sonst ganz normal herunterladen
  if (navigator.canShare && navigator.share) {
    try {
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Bier-Roulette Sicherung" }); return; }
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  toast(`Sicherung gespeichert: ${name}`);
}
// Rückfrage im Fenster der Gruppe (Titel, Text, zwei Knöpfe)
function openConfirm(title, text, okLabel, onOk) {
  if (busyNow()) return;
  els.groupSheetActions.replaceChildren(
    btn("sheet-undo", "Abbrechen", closeGroupSheet),
    btn("sheet-next", okLabel, () => { closeGroupSheet(); onOk(); })
  );
  els.groupLink.hidden = true;
  els.connectForm.hidden = true;
  els.groupTitle.textContent = title;
  els.groupText.textContent = text;
  els.groupSheet.hidden = false;
  els.sheetBackdrop.hidden = false;
}
function offerRestore(b, what) {
  const date = b.at ? `${fmtDay(b.at)}, ${fmtTime(b.at)} Uhr` : "unbekannt";
  openConfirm(`${what} einspielen?`,
    `Stand vom ${date}: ${BK.summary(b)}. Diese Meisterschaften werden durch den Stand der Sicherung ersetzt` + (GROUP ? ", für alle Handys der Gruppe" : "")
    + ". Andere Meisterschaften bleiben. Der jetzige Stand wird vorher automatisch kopiert.",
    "Einspielen", () => requireAdmin("Sicherung einspielen", () => doRestore(b)));
}
function doRestore(b) {
  if (root._placeholder || busyNow()) return;
  snapshot("vor dem Einspielen", true);
  const ids = BK.applyBackup(root, b);
  if (!ids.length) { toast(`Kein Platz: höchstens ${MAX_COMPS} Meisterschaften.`); return; }
  resetUi();
  ui.prunedFor = null;
  if (!root.competitions.some((c) => c.id === root.activeId)) root.activeId = b.activeId;
  state = root.competitions.find((c) => c.id === root.activeId) || root.competitions[0];
  root.activeId = state.id;
  if (!save(root, STORE_KEY)) toast("Speichern klappt in diesem Browser nicht. Privater Modus?");
  if (GROUP) ids.forEach((id) => SYNC.changed(id, false));
  toast(`Sicherung vom ${b.at ? fmtDay(b.at) : "?"} eingespielt.`);
  renderAll(true);
}
async function pickRestoreFile() {
  const f = els.restoreInput.files && els.restoreInput.files[0];
  els.restoreInput.value = "";
  if (!f) return;
  let b;
  try { b = BK.parseBackup(await f.text()); } catch (e) { toast(e.message || "Die Datei ist keine Sicherung vom Bier-Roulette."); return; }
  offerRestore(b, "Sicherung");
}
function offerSnapshot() {
  const s = BK.loadSnapshot(SNAP_KEY);
  if (!s) { snapInfo = undefined; renderBackup(); return; }
  let b;
  try { b = BK.parseBackup(s.data); } catch (e) { toast(e.message); return; }
  b.at = s.at;
  offerRestore(b, "Automatische Kopie");
}

/* ---------- Wem gehört dieses Handy? (gemeinsam mit der Zugfahrt, js/zug.js) ---------- */
function meId() { return zug.meId(); }
// Eigener Name zuerst (Tippspiel), sonst bleibt die Reihenfolge
function meFirst(list) {
  const me = meId();
  return me ? list.slice().sort((a, b) => (b.id === me) - (a.id === me)) : list;
}

/* ---------- Bereiche ---------- */
const views = { game: $("view-game"), trip: $("view-trip"), stats: $("view-stats"), squad: $("view-squad") };
// Zugfahrt (seit 1.14.0): eigener Reiter, Oberfläche in js/zug.js
const zug = createZug({
  getState: () => state, persist, toast, group: GROUP, syncBackdrop, requireAdmin,
  isTab: () => ui.tab === "trip",
  ready: () => !root._placeholder && !!(ui.sync && ui.sync.ready),
  offline: () => !!GROUP && !(ui.sync && ui.sync.online),
  onMe: () => { if (ui.tab === "squad") renderSquad(); renderTipBar(); if (!els.tippSheet.hidden && !ui.tipFor) renderTipp(); }
});
function switchTab(tab) {
  ui.tab = tab;
  document.body.dataset.tab = tab;
  for (const k in views) views[k].hidden = k !== tab;
  document.querySelectorAll(".tab").forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  disarm();
  if (tab === "stats") { renderStats(); views.stats.scrollTop = 0; }
  if (tab === "squad") { renderSquad(); views.squad.scrollTop = 0; }
  if (tab === "trip") zug.onTab();
  if (tab === "game") renderGame(false);
}
function renderAll(animate) {
  renderGame(animate);
  if (!els.tippSheet.hidden) renderTipp();
  if (ui.tab === "stats") renderStats();
  if (ui.tab === "squad") renderSquad();
  zug.render();
}

/* ---------- Ereignisse ---------- */
els.cta.addEventListener("click", onCta);
els.undoBtn.addEventListener("click", () => requireAdmin("Rückgängig", undoLast));
els.presenceBtn.addEventListener("click", () => openPresence(null));
els.presenceOk.addEventListener("click", () => closePresence(true));
els.presenceCancel.addEventListener("click", () => closePresence(false));
els.sheetNext.addEventListener("click", sheetNext);
els.sheetJoker.addEventListener("click", useJoker);
els.cancelSpin.addEventListener("click", cancelSpin);
els.modeSpin.addEventListener("click", () => { setEvening("spin"); renderModeSeg(); });
els.modeTipp.addEventListener("click", () => { closePresence(false); setEvening("tipp"); });
// Mit Saufen gilt für alle Handys: erst nach zweitem Tippen (Wunsch 02.12.2026)
els.wheelOnBtn.addEventListener("click", () => {
  if (ui.armed !== "wheelOn") {
    arm("wheelOn");
    els.wheelOnBtn.textContent = "Wirklich?";
    els.wheelOnBtn.classList.add("is-armed");
    toast("Nochmal tippen: Heute mit Saufen, gilt für alle Handys.");
    return;
  }
  disarm();
  setEvening("spin");
});
els.updateBtn.addEventListener("click", reloadApp);
els.sheetUndo.addEventListener("click", () => requireAdmin("Rückgängig", undoLast));
function closeTopSheet() {
  if (!els.pinSheet.hidden) closePin();
  else if (zug.closeTop()) { /* Zug-Fenster geschlossen */ }
  else if (!els.groupSheet.hidden) closeGroupSheet();
  else if (!els.revealSheet.hidden) closeReveal();
  else if (!els.tippSheet.hidden) {
    if (ui.tipFor) { ui.tipFor = null; ui.tipDraft = null; renderTipp(); }
    else closeTipp();
  }
  else if (!els.compSheet.hidden) closeComp();
  else if (!els.presenceSheet.hidden) closePresence(false);
  else if (ui.sheetFor) sheetNext();
}
els.sheetBackdrop.addEventListener("click", closeTopSheet);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeTopSheet(); });
els.compBtn.addEventListener("click", openComp);
els.compClose.addEventListener("click", closeComp);
els.compForm.addEventListener("submit", (e) => { e.preventDefault(); createComp(); });
els.pinForm.addEventListener("submit", (e) => { e.preventDefault(); submitPin(); });
els.pinCancel.addEventListener("click", closePin);
els.adminSet.addEventListener("click", () => {
  if (hasAdmin()) requireAdmin("PIN ändern", () => openPin("set"));
  else openPin("set");
});
els.adminRemove.addEventListener("click", () => requireAdmin("PIN entfernen", () => {
  root.admin = null;
  adminUntil = 0;
  persist();
  if (GROUP) SYNC.setAdmin(null);
  toast("Admin-PIN entfernt. Alle dürfen wieder alles.");
  renderSquad();
}));
document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
  if (ui.spinning || ui.shooting) return;
  switchTab(b.dataset.tab);
}));
els.champPill.addEventListener("click", () => { if (!ui.spinning && !ui.shooting) switchTab("stats"); });
els.tippBar.addEventListener("click", openTipp);
els.tippInvite.addEventListener("click", () => { const g = tipGame(); if (g && !busyNow()) shareText(tipShareText(g)); });
els.meBtn.addEventListener("click", () => zug.openWho());
els.joinForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const c = SYNC.codeFromText(els.joinInput.value);
  if (!c) { toast("Das ist kein gültiger Einladungslink."); return; }
  openGroupSheet("join", c);
});
els.loadingBtn.addEventListener("click", leaveGroup);
els.connectForm.addEventListener("submit", (e) => { e.preventDefault(); submitConnect(); });
els.rangeToday.addEventListener("click", () => { ui.range = "today"; renderStats(); });
els.rangeSeason.addEventListener("click", () => { ui.range = "season"; renderStats(); });
els.rangeAll.addEventListener("click", () => { ui.range = "all"; renderStats(); });
els.addForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (addPlayer(els.nameInput.value, ui.addAsGuest, false)) els.nameInput.value = "";
});
els.roleReg.addEventListener("click", () => { ui.addAsGuest = false; renderSquad(); });
els.roleGuest.addEventListener("click", () => { ui.addAsGuest = true; renderSquad(); });
els.guestForm.addEventListener("submit", (e) => {
  e.preventDefault();
  addGuestHere(els.guestInput.value);
});
els.abortBtn.addEventListener("click", () => {
  if (ui.armed !== "abort") { arm("abort"); renderSquad(); return; }
  disarm();
  requireAdmin("Runde abbrechen", abortRound);
});
function abortRound() {
  if (state.round) logEvent("abort", state.round.picks.map((k) => k.id));
  if (state.round) state.debts = state.debts.filter((d) => d.roundId !== state.round.id || d.settledAt);
  state.round = null;
  ui.finalLine = null;
  persist();
  toast("Runde abgebrochen. Die nächste startet mit dem aktuellen Kader.");
  renderSquad();
  renderGame(false);
}
els.resetBtn.addEventListener("click", () => {
  if (ui.armed !== "reset") { arm("reset"); renderSquad(); return; }
  disarm();
  requireAdmin("Statistik zurücksetzen", resetStats);
});
function resetStats() {
  snapshot(`vor dem Zurücksetzen von „${state.name}“`);
  logEvent("reset", []);
  if (GROUP) SYNC.clearHistory(state.id);
  state.rounds = [];
  state.lastDone = null;
  state.round = null;
  state.pending = [];
  state.debts = [];
  state.tippArchive = [];
  ui.finalLine = null;
  ui.playingId = null;
  ui.champRoundId = null;
  persist();
  toast(`Statistik von „${state.name}“ gelöscht. Der Kader bleibt.`);
  renderSquad();
  renderGame(false);
}
els.backupBtn.addEventListener("click", downloadBackup);
els.restoreBtn.addEventListener("click", () => { if (!busyNow()) els.restoreInput.click(); });
els.restoreInput.addEventListener("change", pickRestoreFile);
els.snapshotBtn.addEventListener("click", offerSnapshot);
els.soundToggle.addEventListener("change", () => {
  root.settings.sound = els.soundToggle.checked;
  if (root.settings.sound) unlockAudio();
  persist();
});
els.vibeToggle.addEventListener("change", () => {
  root.settings.vibrate = els.vibeToggle.checked;
  persist();
});

/* ---------- Start ---------- */
document.querySelectorAll("details.fold[data-fold]").forEach(setupFold);
els.version.textContent = APP_VERSION;
persist(true); // ältere Speicherstände gleich im neuen Format sichern
if (state.round && state.round.final && state.round.final.winner && !state.rounds.some((r) => r.id === state.round.id)) {
  state.rounds.push(clone(state.round));
  persist(true);
}
renderAll(false);
pollLive(true);
catchUp();
renderSyncDot();
if (GROUP) {
  if (root._placeholder) {
    els.loading.hidden = false;
    setTimeout(() => {
      if (root._placeholder && els.loadingBtn.hidden) els.loadingText.textContent = "Dauert länger als sonst. Beim ersten Öffnen braucht die App einmal kurz Internet.";
    }, 12000);
  }
  SYNC.start(GROUP, root, {
    onRemote: hookRemote, onRemoved: hookRemoved, onRounds: hookRounds, onGroup: hookGroup, onTipps: hookTipps,
    onStatus: hookStatus, onReady: hookReady, onGroupMissing: hookGroupMissing
  });
  let invite = false;
  try { invite = sessionStorage.getItem("fca-invite") === "1"; sessionStorage.removeItem("fca-invite"); } catch (e) { /* egal */ }
  if (invite) openGroupSheet("invite");
}
if (joinOffer) openGroupSheet("join", joinOffer);
else if (GROUP && SYNC.codeFromUrl() !== GROUP) {
  // Einladungslink in der Adresse behalten: Wer jetzt „Zum Home-Bildschirm“ wählt, nimmt die Runde mit
  try { history.replaceState(null, "", SYNC.inviteUrl(GROUP)); } catch (e) { /* egal */ }
}
if (!GROUP && !joinOffer && isStandalone() && localIsFresh() && !askedConnect()) openConnect(true);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    ui.wheelSig = "";
    renderGame(false);
    if (!els.sheet.hidden) fitText(els.sheetName, 84, 34);
  });
}

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  const hadSw = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").then((reg) => {
    // Bleibt die App lange offen, beim Zurückkehren nach einer neuen Fassung schauen
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
  }).catch(() => {});
  // Neue Fassung ist da: einmal neu laden, sobald gerade nichts läuft. Sonst sieht ein Handy sie erst beim übernächsten Öffnen,
  // und alte und neue Fassung spielen länger nebeneinander.
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadSw || reloading) return;
    const go = () => {
      const busy = busyNow() || ui.remoteBusy || ui.remoteQ.length || ui.tipFor || ui.creating || zug.busy()
        || [els.pinSheet, els.groupSheet, els.presenceSheet, els.compSheet, els.revealSheet, els.tippSheet].some((x) => !x.hidden)
        || (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName));
      if (busy) { setTimeout(go, 3000); return; }
      reloading = true;
      location.reload();
    };
    go();
  });
}
