// Kleine Hilfen ohne Bildschirm: Zufall, Zeit, Abend (bis 6 Uhr früh), Saison (Juli bis Juni), Zahlen und Texte.
// Aus js/app.js ausgelagert (1.14.0, Durchsicht 07.12.2026), unverändert.
import { rand } from "./store.js";

export const pick = (list) => list[Math.floor(rand() * list.length)];
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function hash(s) {
  let x = 0;
  for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0;
  return x;
}
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const pctF = new Intl.NumberFormat("de-DE", { style: "percent", maximumFractionDigits: 0 });
export const nf1 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const beerWord = (n) => (n === 1 ? "Bier" : "Biere");
// Ein „Abend“ geht bis 6 Uhr früh – wer nach Mitternacht noch dreht, gehört zum selben Abend.
export function dayStart(ts = Date.now()) {
  const d = new Date(ts);
  if (d.getHours() < 6) d.setDate(d.getDate() - 1);
  d.setHours(6, 0, 0, 0);
  return d.getTime();
}
export function todayKey() {
  const d = new Date(dayStart());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function fmtDay(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "") + " " +
    d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" });
}
// Saison wie in der Bundesliga: 1. Juli bis 30. Juni
export function seasonStartOf(ts = Date.now()) {
  const d = new Date(ts);
  return new Date(d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1, 6, 1).getTime();
}
export const seasonEndOf = (start) => new Date(new Date(start).getFullYear() + 1, 6, 1).getTime();
export function seasonLabel(start) {
  const y = new Date(start).getFullYear();
  return `Saison ${y}/${String((y + 1) % 100).padStart(2, "0")}`;
}
export function dayKeyOf(ts) {
  const d = new Date(dayStart(ts));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const dayTs = (d) => { const [y, m, dd] = d.split("-").map(Number); return new Date(y, m - 1, dd, 12).getTime(); };
export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const fmtTime = (ts) => new Date(ts).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
export function fmtDur(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 1) return "unter einer Minute";
  if (m < 60) return `${m} ${m === 1 ? "Minute" : "Minuten"}`;
  const hh = Math.floor(m / 60), mm = m % 60;
  return mm ? `${hh} Std ${mm} Min` : `${hh} ${hh === 1 ? "Stunde" : "Stunden"}`;
}
export function shortDur(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  return m < 60 ? `${m} Min` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} Std`;
}
