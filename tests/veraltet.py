# Ein Handy mit veraltetem Stand darf fremde Ziehungen nicht löschen (02.12.2026: Schaufis Ziehung vom 22.11. war weg).
# Echtes Rückgängig wirkt weiter. Mit nachgebauter Firebase (tests/fakefb).
# Start: im Projektordner "python3 -m http.server 8080", dann "python3 tests/veraltet.py".
import json, time, sys, os, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE + "/fakefb")
from fakeserver import FakeFirestore, SKIP_WHO
from playwright.sync_api import sync_playwright

OUT, FAKE, KEY = tempfile.gettempdir(), HERE + "/fakefb", "fca-bier-roulette:v1"
URL = "http://localhost:8080/"
srv = FakeFirestore()
results, errors = [], []
now = int(time.time() * 1000)

def check(name, ok, info=""):
    results.append(ok)
    print(("ok   " if ok else "FEHLER ") + name + (f"  ({info})" if info else ""), flush=True)

def route_fake(route):
    name = route.request.url.split("/")[-1].split("?")[0]
    route.fulfill(status=200, content_type="application/javascript", body=open(f"{FAKE}/{name}").read())

def phone(b, name, motion="reduce", standalone=False):
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                        reduced_motion=motion, service_workers="block")
    ctx.expose_binding("__fb", srv.handler)
    ctx.add_init_script(SKIP_WHO)   # „Wer bist du?“ nicht fragen (prüft tests/wer.py)
    ctx.route("**/vendor/firebase/*.js", route_fake)
    ctx.route("https://api.openligadb.de/**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="[]"))
    if standalone:
        ctx.add_init_script("Object.defineProperty(navigator, 'standalone', { get: () => true });")
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    pg.on("console", lambda m: errors.append(f"{name} console: {m.text}") if m.type == "error" and "ERR_" not in m.text and "Failed to load resource" not in m.text else None)
    return ctx, pg

def vis(pg, s): return pg.locator(s).is_visible()
def txt(pg, s): return (pg.text_content(s) or "").strip()
def server_state(code):
    s, d = srv.comp(code)
    return s
def server_tips(code):
    s = server_state(code)
    return sorted((s.get("tipp") or {}).get("tips", {}).keys()) if s else []
PUMP = []   # eine Seite, über die gewartet wird (die Test-Datenbank antwortet nur, während Playwright arbeitet)
def wait_until(fn, ms=10000):
    t0 = time.time()
    while time.time() - t0 < ms / 1000:
        if fn(): return True
        PUMP[0].wait_for_timeout(150)
    return fn()
def wait_sheet(pg, t=10000):
    pg.wait_for_selector("#sheet:not([hidden])", timeout=t); pg.wait_for_timeout(150)
def close_sheet(pg):
    if vis(pg, "#sheet"): pg.click("#sheetNext"); pg.wait_for_timeout(250)
def person_row(pg, name):
    return pg.locator(".tipp-person", has_text=name)
def do_tip(pg, name, answers=("FCA", "Ja", "Nein")):
    if not vis(pg, "#tippSheet"): pg.click("#tippBar"); pg.wait_for_timeout(250)
    person_row(pg, name).click(); pg.wait_for_timeout(150)
    qs = pg.locator("#tippBody .tq")
    for i, a in enumerate(answers):
        qs.nth(i).locator(".tq-opt", has_text=a).first.click(); pg.wait_for_timeout(60)
    pg.click("#tippActions .sheet-next"); pg.wait_for_timeout(300)
def close_tipp(pg):
    if vis(pg, "#tippSheet"): pg.click("#tippActions .sheet-next"); pg.wait_for_timeout(250)

P = [{"id": f"p{i+1}", "name": n, "color": c, "active": True, "guest": False}
     for i, (n, c) in enumerate(zip(["Betzmeister", "Cousin", "Demharter M.", "Emilio", "Schaufi", "Schubi", "Flo"],
                                    ["#c8102e", "#1f6fb2", "#c88a0c", "#7b3fa0", "#0f8a6b", "#d4572a", "#3d5a80"]))]

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])
    ctxA, A = phone(b, "A", motion="no-preference")   # A dreht mit echter Animation (rund 5 Sekunden)
    ctxB, B = phone(b, "B")
    PUMP.append(A)

    # Daniels Handy: FCA-Meisterschaft, heute alle da außer Flo
    A.goto(URL); A.wait_for_timeout(400)
    day = A.evaluate("""(() => { const d = new Date(); if (d.getHours() < 6) d.setDate(d.getDate() - 1);
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })()""")
    root = {"version": 2, "activeId": "c1", "settings": {"sound": False, "vibrate": False}, "admin": None,
            "competitions": [{"id": "c1", "name": "FCA-Spieltage", "createdAt": now - 864e5 * 30, "fca": True, "players": P,
                              "round": None, "rounds": [], "pending": [], "debts": [],
                              "presence": {"day": day, "ids": [x["id"] for x in P if x["name"] != "Flo"]}}]}
    A.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); A.reload(); A.wait_for_timeout(700)
    A.click('.tab[data-tab="squad"]'); A.wait_for_timeout(200)
    A.locator("#groupActions .btn", has_text="Gemeinsam starten").click()
    A.wait_for_url("**/?g=*", timeout=15000); A.wait_for_timeout(800)
    code = A.url.split("?g=")[1]
    A.click("#groupSheetActions .sheet-undo"); A.wait_for_timeout(200)
    A.click('.tab[data-tab="game"]'); A.wait_for_timeout(300)
    B.goto(f"{URL}?g={code}"); B.wait_for_selector("#loading", state="hidden", timeout=10000); B.wait_for_timeout(500)


    def picks():
        r = server_state(code)["round"]
        return [x["id"] for x in r["picks"]] if r else []
    def settle(pg):
        # offene Ergebnisse schließen; nach einem Fehlenden dreht die App von selbst nach.
        # Läuft das Nachdrehen noch (Abbrechen-Knopf sichtbar oder „Saufen?“ gesperrt), weiter warten.
        for _ in range(8):
            pg.wait_for_timeout(1800)
            if vis(pg, "#sheet"): pg.click("#sheetNext"); continue
            if not vis(pg, "#cancelSpin") and (pg.locator("#cta:not([disabled])").count() or not vis(pg, "#cta")) and not vis(pg, "#sheet"):
                pg.wait_for_timeout(1500)
                if not vis(pg, "#sheet") and not vis(pg, "#cancelSpin"): return
    def spin(pg):
        settle(pg)
        if vis(pg, "#sheet"): close_sheet(pg); settle(pg)
        pg.wait_for_selector("#cta:not([disabled])", timeout=20000)
        pg.click("#cta"); pg.wait_for_timeout(300)
        if vis(pg, "#presenceSheet"): pg.click("#presenceOk"); pg.wait_for_timeout(300)
        wait_sheet(pg, 15000); name = txt(pg, "#sheetName"); close_sheet(pg); settle(pg); return name
    def stale(pg, n):
        # Zwischenstand auf dem Handy um n Ziehungen zurücksetzen, Abgleich-Daten bleiben (wie nach Schließen mitten im Nachdrehen mit alter Fassung)
        pg.evaluate(f"""(() => {{ const k = 'fca-bier-roulette:g:{code}'; const r = JSON.parse(localStorage.getItem(k));
            const c = r.competitions[0]; c.round.picks = c.round.picks.slice(0, c.round.picks.length - {n}); localStorage.setItem(k, JSON.stringify(r)); }})()""")

    # A dreht dreimal, B schaut zu
    A.click('.tab[data-tab="game"]'); A.wait_for_timeout(300)
    while len(picks()) < 3: spin(A)
    settle(B)
    p3 = picks()
    check("Mindestens drei Ziehungen auf dem Server", len(p3) >= 3, str(p3))

    # 1) B mit altem Stand (letzte Ziehung fehlt), Server unverändert, B tippt -> Ziehung bleibt
    B.goto("about:blank"); B.goto(f"{URL}?g={code}"); B.wait_for_timeout(200)
    stale(B, 1); B.reload(); B.wait_for_selector("#loading", state="hidden", timeout=10000); B.wait_for_timeout(3000)
    check("Gleich nach dem Start: Server unverändert", picks() == p3, f"{picks()} statt {p3}")
    for _ in range(3):
        if vis(B, "#sheet"): B.click("#sheetNext"); B.wait_for_timeout(300)
    do_tip(B, "Emilio"); close_tipp(B); B.wait_for_timeout(1500)
    check("Alter Stand, Server unverändert: Ziehung bleibt", picks() == p3, f"{picks()} statt {p3}")
    cb = json.loads(B.evaluate(f"localStorage.getItem('fca-bier-roulette:g:{code}')"))["competitions"][0]
    check("B hat die Ziehung wieder", len(cb["round"]["picks"]) == len(p3), str(len(cb["round"]["picks"])))

    # 2) Wie am 02.12.: B mit altem Stand, inzwischen hat A getippt (Server neuer) -> Ziehung bleibt
    B.goto("about:blank")
    do_tip(A, "Cousin"); close_tipp(A); A.wait_for_timeout(800)
    B.goto(f"{URL}?g={code}"); B.wait_for_timeout(200)
    stale(B, 2); B.reload(); B.wait_for_selector("#loading", state="hidden", timeout=10000); B.wait_for_timeout(3000)
    for _ in range(3):
        if vis(B, "#sheet"): B.click("#sheetNext"); B.wait_for_timeout(300)
    do_tip(B, "Schaufi"); close_tipp(B); B.wait_for_timeout(1500)
    check("Alter Stand, Server inzwischen neuer: beide Ziehungen bleiben", picks() == p3 and "p5" in server_tips(code) and "p2" in server_tips(code), f"{picks()} Tipps {server_tips(code)}")

    # 3) Echtes Rückgängig auf A wirkt weiterhin, auch auf B
    for pg in (A, B):
        if vis(pg, "#sheet"): pg.click("#sheetNext"); pg.wait_for_timeout(300)
    A.click("#undoBtn"); A.wait_for_timeout(1200)
    check("Rückgängig nimmt die letzte Ziehung zurück", picks() == p3[:-1], str(picks()))
    B.wait_for_timeout(1500)
    cb = json.loads(B.evaluate(f"localStorage.getItem('fca-bier-roulette:g:{code}')"))["competitions"][0]
    check("B übernimmt das Rückgängig", [x["id"] for x in cb["round"]["picks"]] == p3[:-1], str([x["id"] for x in cb["round"]["picks"]]))

    # 4) Aus Versehen gedrückt: Abbrechen in den ersten Sekunden, auf beiden Handys bleibt alles beim Alten
    for pg in (A, B): settle(pg)
    before = picks()
    A.wait_for_selector("#cta:not([disabled])", timeout=20000)
    A.click("#cta"); A.wait_for_timeout(250)
    if vis(A, "#presenceSheet"): A.click("#presenceOk"); A.wait_for_timeout(250)
    shown = vis(A, "#cancelSpin")
    A.click("#cancelSpin"); A.wait_for_timeout(1500)
    check("Abbrechen-Knopf erscheint und bricht ab", shown and txt(A, "#toast") == "Dreh abgebrochen." and not vis(A, "#sheet"), txt(A, "#toast"))
    B.wait_for_timeout(5000)
    check("Server und B: kein neuer Dreh", picks() == before and not vis(B, "#sheet"), f"{picks()} statt {before}, B-Fenster {vis(B, '#sheet')}")
    check("Saufen-Knopf ist wieder da", vis(A, "#cta") and not vis(A, "#cancelSpin"))
    A.wait_for_timeout(2500)
    # Nach den ersten Sekunden verschwindet Abbrechen
    A.click("#cta"); A.wait_for_timeout(300)
    if vis(A, "#presenceSheet"): A.click("#presenceOk"); A.wait_for_timeout(300)
    A.wait_for_timeout(2600)
    check("Nach gut 2 Sekunden kein Abbrechen mehr", not vis(A, "#cancelSpin"))
    wait_sheet(A, 15000); close_sheet(A); settle(A)
    check("Dieser Dreh zählt", len(picks()) >= len(before) + 1, str(picks()))

    print("Seitenfehler:", [e for e in errors if "Service Worker" not in e][:10])
    b.close()
print(f"\n{results.count(True)} von {len(results)} Prüfungen bestanden")
sys.exit(0 if results and all(results) else 1)
