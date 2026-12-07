// Prüfungen vor jeder Veröffentlichung (ohne Browser). Start im Projektordner: node tests/pruefung.mjs
// 1. Versionsnummern: APP_VERSION in js/app.js und VERSION in sw.js müssen gleich sein (sonst sehen Handys die alte Fassung).
// 2. Offline-Liste: Jede Datei der App steht in SHELL in sw.js (sonst startet die App ohne Netz nicht), und jeder Eintrag gibt es.
// 3. Keine fremden Server beim Start (Schriften und Skripte kommen aus dem Projekt).
import { readFileSync, readdirSync, existsSync } from "node:fs";
let fails = 0;
const t = (name, ok, info = "") => { if (!ok) fails++; console.log((ok ? "ok   " : "FEHLER ") + name + (info ? `  (${info})` : "")); };
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const list = (dir, ext) => readdirSync(new URL("../" + dir, import.meta.url)).filter((f) => f.endsWith(ext)).map((f) => `${dir}/${f}`);

const app = (read("js/app.js").match(/const APP_VERSION = "([^"]+)"/) || [])[1];
const sw = (read("sw.js").match(/const VERSION = "v([^"]+)"/) || [])[1];
t("Versionsnummern gleich (js/app.js und sw.js)", app && app === sw, `App ${app}, sw.js v${sw}`);

const shell = [...read("sw.js").match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const need = ["index.html", "manifest.webmanifest", ...list("js", ".js"), ...list("css", ".css"), ...list("vendor/firebase", ".js"), ...list("vendor/fonts", ".woff2"), ...list("assets", ".png")];
const missing = need.filter((f) => !shell.includes(f));
t("Alle Dateien der App stehen in der Offline-Liste (sw.js)", !missing.length, missing.join(", "));
const gone = shell.filter((f) => f !== "./" && !existsSync(new URL("../" + f, import.meta.url)));
t("Jeder Eintrag der Offline-Liste gibt es", !gone.length, gone.join(", "));

const html = read("index.html");
const external = [...html.matchAll(/<(?:link|script)[^>]+(?:href|src)="(https?:[^"]+)"/g)].map((m) => m[1]);
t("Beim Start keine Dateien von fremden Servern", !external.length, external.join(", "));

console.log(fails ? `${fails} FEHLER` : "Alle Prüfungen bestanden");
process.exitCode = fails ? 1 : 0;
