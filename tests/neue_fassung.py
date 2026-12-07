# Offline-Teil der App (sw.js): neue Fassung, Start ohne Netz und bei schwachem Netz (Durchsicht 07.12.2026).
# Ein eigener Testserver ahmt GitHub Pages nach: Jede Datei darf 10 Minuten zwischengespeichert werden (max-age=600).
# Geprüft wird:
#  1. Eine neue Fassung kommt vollständig an, auch wenn das Handy die alten Dateien noch zwischengespeichert hat
#     (früher landete die alte js/app.js in der neuen Fassung, „Neu laden“ half bis zu 10 Minuten nicht).
#  2. Start ohne Netz.
#  3. Eine Fehlerseite (404) oder eine andere geöffnete Datei ersetzt nicht die gespeicherte App.
#  Dazu: Die Schriften kommen auch ohne Netz (seit 1.14.0 im Projekt statt von Google).
#  4. Schwaches Netz: Antwortet der Server nicht, startet die App nach etwa 3 Sekunden aus dem Speicher
#     (früher wartete sie, bis der Server antwortete oder aufgab).
# Start: "python3 tests/neue_fassung.py" (eigener Server auf Port 8092, kein http.server nötig).
import os, re, shutil, sys, tempfile, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
PORT = 8092
URL = f"http://localhost:{PORT}/"
HANG = {"on": False, "s": 25}
DOWN = {"on": False}   # kein Netz: Der Server antwortet gar nicht (der Offline-Schalter des Browsers gilt nicht für den Offline-Teil)
results = []

def check(name, ok, info=""):
    results.append(bool(ok))
    print(("ok   " if ok else "FEHLER ") + name + (f"  ({info})" if info else ""), flush=True)

# Kopie der App, damit eine „neue Fassung“ veröffentlicht werden kann, ohne das Projekt zu ändern
SITE = tempfile.mkdtemp(prefix="bier-site-")
for name in ("index.html", "manifest.webmanifest", "sw.js"):
    shutil.copy(os.path.join(REPO, name), SITE)
for name in ("css", "js", "assets", "vendor"):
    shutil.copytree(os.path.join(REPO, name), os.path.join(SITE, name))
OLD = re.search(r'APP_VERSION = "([^"]+)"', open(os.path.join(SITE, "js/app.js")).read()).group(1)

class Pages(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=SITE, **kw)
    def end_headers(self):
        self.send_header("Cache-Control", "max-age=600")   # wie GitHub Pages
        super().end_headers()
    def log_message(self, *a):
        pass
    def do_GET(self):
        if DOWN["on"]:
            self.close_connection = True   # Verbindung zu, keine Antwort
            return
        if HANG["on"] and self.path.split("?")[0] in ("/", "/index.html"):
            time.sleep(HANG["s"])   # Netz da, aber es kommt nichts durch
        try:
            super().do_GET()
        except (BrokenPipeError, ConnectionResetError):
            pass

srv = ThreadingHTTPServer(("localhost", PORT), Pages)
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()

def publish(new):
    """Neue Fassung „veröffentlichen“: Versionsnummern in sw.js und js/app.js ändern (Zeitstempel neuer)."""
    for rel, pat, rep in (("js/app.js", r'APP_VERSION = "[^"]+"', f'APP_VERSION = "{new}"'), ("sw.js", r'VERSION = "[^"]+"', f'VERSION = "v{new}"')):
        path = os.path.join(SITE, rel)
        text = open(path).read()
        open(path, "w").write(re.sub(pat, rep, text, count=1))
        t = time.time() + 30
        os.utime(path, (t, t))

def version(pg, timeout_ms=15000):
    """Angezeigte App-Fassung (wartet, falls die Seite gerade neu lädt)"""
    end = time.time() + timeout_ms / 1000
    while time.time() < end:
        try:
            v = (pg.text_content("#version", timeout=1000) or "").strip()
            if v:
                return v
        except Exception:
            pass
        time.sleep(0.25)
    return ""

def wait_version(pg, want, timeout_ms=15000):
    end = time.time() + timeout_ms / 1000
    v = ""
    while time.time() < end:
        v = version(pg, 2000)
        if v == want:
            return v
        time.sleep(0.3)
    return v

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": int(os.environ.get("W", "390")), "height": 844}, is_mobile=True, has_touch=True,
                        reduced_motion="reduce", service_workers="allow")
    # Keine Umleitungen (route): Die schalten den Zwischenspeicher des Browsers ab, um den es hier gerade geht.
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    cdp = ctx.new_cdp_session(pg)
    # „Mehr als 10 Minuten später“: Zwischenspeicher des Browsers leeren, der gespeicherte Stand der App bleibt
    later = lambda: cdp.send("Network.clearBrowserCache")

    pg.goto(URL)
    ready = pg.evaluate("navigator.serviceWorker.ready.then(() => new Promise((r) => setTimeout(() => r(!!navigator.serviceWorker.controller), 500)))")
    pg.reload(); pg.wait_for_timeout(1500)   # alles einmal über den Offline-Teil laden (füllt auch den Zwischenspeicher des Browsers)
    check("Offline-Teil läuft, App zeigt ihre Fassung", ready and version(pg) == OLD, f"{version(pg)}")

    # 1) Neue Fassung, während die alten Dateien noch im Zwischenspeicher des Browsers liegen
    publish("9.9.9")
    pg.evaluate("navigator.serviceWorker.getRegistration().then((r) => r && r.update())")
    got = wait_version(pg, "9.9.9", 20000)
    check("Neue Fassung kommt vollständig an (nicht die zwischengespeicherte alte js/app.js)", got == "9.9.9", got)
    pg.reload(); pg.wait_for_timeout(1500)
    pg.reload(); got2 = version(pg)
    check("Auch beim nächsten Start bleibt die neue Fassung", got2 == "9.9.9", got2)
    cur = got2 or OLD   # weitere Prüfungen mit der Fassung, die jetzt läuft

    # 2) Start ohne Netz
    later()
    ctx.set_offline(True); DOWN["on"] = True
    try:
        pg.reload(timeout=15000)
    except Exception as e:
        print("Neuladen ohne Netz:", str(e)[:120])
    got3 = version(pg)
    check("Start ohne Netz", got3 == cur, got3)
    fonts = pg.evaluate("document.fonts.ready.then(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family))")
    check("Ohne Netz: Schriften aus dem Speicher (seit 1.14.0 im Projekt)", "Barlow Condensed" in fonts and "Big Shoulders Display" in fonts, ", ".join(sorted(set(fonts))))
    ctx.set_offline(False); DOWN["on"] = False

    # 3) Fehlerseite oder eine andere Datei im Browser ersetzt nicht die gespeicherte App
    pg.goto(URL + "manifest.webmanifest"); pg.wait_for_timeout(500)
    res = pg.goto(URL + "gibt-es-nicht")
    pg.wait_for_timeout(800)
    later()
    ctx.set_offline(True); DOWN["on"] = True
    try:
        pg.goto(URL, timeout=15000)
    except Exception as e:
        print("Start ohne Netz nach 404:", str(e)[:120])
    got4 = version(pg, 5000)
    check("Nach einer 404-Seite und einer anderen Datei startet ohne Netz trotzdem die App", res is not None and res.status == 404 and got4 == cur, f"Status {res.status if res else None}, Fassung '{got4}'")
    ctx.set_offline(False); DOWN["on"] = False

    # 4) Schwaches Netz: Server antwortet nicht
    later()
    HANG["on"] = True
    t0 = time.time()
    try:
        pg.goto(URL, timeout=40000, wait_until="commit")
    except Exception as e:
        print("Start bei schwachem Netz:", str(e)[:120])
    got5 = version(pg, 40000)
    secs = time.time() - t0
    HANG["on"] = False
    check("Schwaches Netz: App startet nach wenigen Sekunden aus dem Speicher", got5 == cur and secs < 8, f"{secs:.1f} s, Fassung '{got5}'")
    check("Keine Seitenfehler", not errors, "; ".join(errors[:3]))
    b.close()
srv.shutdown()
shutil.rmtree(SITE, ignore_errors=True)
print(f"\n{results.count(True)} von {len(results)} Prüfungen bestanden")
sys.exit(0 if all(results) else 1)
