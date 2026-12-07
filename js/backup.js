// Datensicherung (seit 1.14.0, Durchsicht 07.12.2026): alle Meisterschaften als Datei herunterladen und wieder einspielen,
// dazu eine automatische Kopie auf dem Handy, bevor etwas gelöscht wird (Zurücksetzen, Meisterschaft löschen, Einspielen,
// oder ein anderes Handy löscht Runden). Ohne Oberfläche; die Knöpfe stehen in js/app.js (Kader → Einstellungen).
import { normComp, MAX_COMPS } from "./store.js";

const TYPE = "fca-bier-roulette-sicherung";
const KEEP_MS = 10 * 60000;   // eine automatische Kopie wird 10 Minuten lang nicht überschrieben (sie soll den Stand VOR dem Löschen halten)

// Inhalt einer Sicherung: alle Meisterschaften mit Runden, Statistik, Schulden und Tipp-Archiv. Ohne Admin-PIN und Einstellungen.
export function makeBackup(root, app) {
  const comps = root.competitions.filter((c) => !c._ph).map((c) => {
    const copy = JSON.parse(JSON.stringify(c));
    delete copy._ph;
    return copy;
  });
  return { typ: TYPE, fassung: 1, app: String(app || ""), at: Date.now(), activeId: root.activeId, competitions: comps };
}

// Datei lesen und prüfen. Wirft einen Fehler mit verständlichem Text, wenn es keine Sicherung ist.
export function parseBackup(text) {
  let raw;
  try { raw = typeof text === "string" ? JSON.parse(text) : text; } catch (e) { throw new Error("Die Datei ist keine Sicherung vom Bier-Roulette."); }
  if (!raw || raw.typ !== TYPE || !Array.isArray(raw.competitions)) throw new Error("Die Datei ist keine Sicherung vom Bier-Roulette.");
  const comps = [];
  const seen = new Set();
  raw.competitions.forEach((c, i) => {
    if (!c || typeof c !== "object") return;
    const n = normComp(c, `Meisterschaft ${i + 1}`, false);
    if (seen.has(n.id)) return;
    seen.add(n.id);
    comps.push(n);
  });
  if (!comps.length) throw new Error("In der Sicherung steht keine Meisterschaft.");
  return { at: Number(raw.at) || 0, app: String(raw.app || ""), activeId: String(raw.activeId || ""), competitions: comps.slice(0, MAX_COMPS) };
}

// Kurzbeschreibung für die Rückfrage, z. B. „FCA-Spieltage (12 Runden), Vatertagstour (3 Runden)“
export function summary(b) {
  return b.competitions.map((c) => `${c.name} (${c.rounds.length} ${c.rounds.length === 1 ? "Runde" : "Runden"})`).join(", ");
}

export function fileName(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `bier-roulette-sicherung-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

// Sicherung in den Stand einspielen: Meisterschaften mit derselben Kennung werden ersetzt, andere kommen dazu,
// alle übrigen bleiben unverändert. Gibt die Kennungen der geänderten Meisterschaften zurück.
// Läuft in einer Meisterschaft dieselbe Runde wie in der Sicherung, zählt das Einspielen als bewusstes Zurücknehmen
// (round.undos höher), sonst hielte der Abgleich den eingespielten Stand für veraltet (freshen in js/sync.js).
export function applyBackup(root, b) {
  const changed = [];
  for (const c of b.competitions) {
    const i = root.competitions.findIndex((x) => x.id === c.id);
    const copy = JSON.parse(JSON.stringify(c));
    if (i >= 0) {
      const old = root.competitions[i];
      if (copy.round && old.round && old.round.id === copy.round.id) {
        copy.round.undos = Math.max(copy.round.undos || 0, old.round.undos || 0) + 1;
      }
      root.competitions[i] = copy;
    } else {
      if (root.competitions.length >= MAX_COMPS) continue;
      root.competitions.push(copy);
    }
    changed.push(c.id);
  }
  return changed;
}

/* ---------- Automatische Kopie auf dem Handy ---------- */
export function loadSnapshot(key) {
  try {
    const s = JSON.parse(localStorage.getItem(key) || "null");
    return s && s.data && Array.isArray(s.data.competitions) ? s : null;
  } catch (e) {
    return null;
  }
}
// Kopie des jetzigen Stands, bevor etwas gelöscht wird. Eine Kopie, die jünger als 10 Minuten ist, bleibt stehen
// (mehrere Löschungen kurz hintereinander: Es zählt der Stand vor der ersten). force: immer neu (vor dem Einspielen).
export function saveSnapshot(key, root, reason, app, force) {
  if (!root || root._placeholder || !root.competitions.some((c) => !c._ph)) return false;
  const old = loadSnapshot(key);
  if (!force && old && Date.now() - old.at < KEEP_MS) return false;
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), reason: String(reason || ""), data: makeBackup(root, app) }));
    return true;
  } catch (e) {
    return false;   // Speicher voll: lieber ohne Kopie weiter als gar nicht
  }
}
