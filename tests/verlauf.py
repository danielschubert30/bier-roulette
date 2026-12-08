# Verlauf in der Statistik und „Ab hier zurück“ (1.16.0, Wunsch 08.12.2026, Anlass: Flo wurde am 07.12. um 22:09 gezogen,
# und niemand wusste, warum). Zwei Handys mit „Das bin ich“:
# - Verlauf zugeklappt mit „Zuletzt: Name, Datum, Uhrzeit“, aufgeklappt die letzten 10 Ereignisse mit „gedreht von“.
# - „Ab hier zurück“ nimmt mehrere Ziehungen der laufenden Runde auf einmal zurück; das andere Handy sieht es, das Protokoll nennt wer.
# - Rückgängig steht ebenfalls im Protokoll. Mit Admin-PIN wird gefragt. Nach dem ersten Elfmeter geht Zurücknehmen nicht mehr.
# - Aufgeklappt oder zugeklappt merkt sich jedes Handy (auch den Ausgleich beim Bier-Saldo).
# Start: im Projektordner "python3 -m http.server 8080", dann "python3 tests/verlauf.py" (W=360 für schmale Handys).
import json, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE + "/fakefb")
from fakeserver import FakeFirestore, SKIP_WHO
from playwright.sync_api import sync_playwright

FAKE, KEY, URL = HERE + "/fakefb", "fca-bier-roulette:v1", "http://localhost:8080/"
W = int(os.environ.get("W", "390"))
srv = FakeFirestore()
results, errors = [], []
now = int(time.time() * 1000)

def check(name, ok, info=""):
    results.append(bool(ok))
    print(("ok   " if ok else "FEHLER ") + name + (f"  ({info})" if info else ""), flush=True)
def route_fake(route):
    name = route.request.url.split("/")[-1].split("?")[0]
    route.fulfill(status=200, content_type="application/javascript", body=open(f"{FAKE}/{name}").read())
def phone(b, name):
    ctx = b.new_context(viewport={"width": W, "height": 800 if W < 380 else 844}, is_mobile=True, has_touch=True,
                        reduced_motion="reduce", service_workers="block")
    ctx.expose_binding("__fb", srv.handler)
    ctx.add_init_script(SKIP_WHO)
    ctx.route("**/vendor/firebase/*.js", route_fake)
    ctx.route("https://api.openligadb.de/**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="[]"))
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    return ctx, pg
def vis(pg, s): return pg.locator(s).is_visible()
def txt(pg, s): return (pg.text_content(s) or "").strip()
def tab(pg, t): pg.click(f'.tab[data-tab="{t}"]'); pg.wait_for_timeout(300)
def close_sheet(pg):
    for _ in range(3):
        if vis(pg, "#sheet"): pg.click("#sheetNext"); pg.wait_for_timeout(400)
def spin(pg, other):
    tab(pg, "game"); pg.click("#cta"); pg.wait_for_selector("#sheet:not([hidden])", timeout=15000); pg.wait_for_timeout(300)
    close_sheet(pg); other.wait_for_timeout(1500); close_sheet(other)
def server_round(code):
    for path, d in srv.docs.items():
        if path.startswith(f"groups/{code}/comps/") and path.count("/") == 3:
            s = json.loads(d["s"])
            return s.get("round"), s.get("log") or []
    return None, []
def set_me(pg, name):
    tab(pg, "squad"); pg.click("#meBtn"); pg.wait_for_timeout(300)
    pg.locator("#zugBody .tipp-person", has_text=name).first.click(); pg.wait_for_timeout(500)
def history(pg):
    """Verlauf aufklappen (falls zu) und Zeilen lesen"""
    tab(pg, "stats")
    if not pg.evaluate("document.getElementById('historyFold').open"):
        pg.click("#historyFold > summary"); pg.wait_for_timeout(200)
    return [li.inner_text().replace("\n", " ") for li in pg.locator("#history .hist li").all()]

P = [{"id": f"p{i+1}", "name": n, "color": c, "active": True, "guest": False}
     for i, (n, c) in enumerate(zip(["Betzmeister", "Cousin", "Demharter M.", "Emilio", "Schaufi", "Schubi"], ["#c8102e", "#1f6fb2", "#c88a0c", "#7b3fa0", "#0f8a6b", "#d4572a"]))]
NAMES = {p["id"]: p["name"] for p in P}

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])
    ctxA, A = phone(b, "A")
    A.goto(URL); A.wait_for_timeout(400)
    day = A.evaluate("""(() => { const d = new Date(); if (d.getHours() < 6) d.setDate(d.getDate() - 1);
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })()""")
    root = {"version": 2, "activeId": "c1", "settings": {"sound": False, "vibrate": False}, "admin": None,
            "competitions": [{"id": "c1", "name": "FCA-Spieltage", "createdAt": now - 864e5 * 30, "fca": False, "players": P,
                              "round": None, "rounds": [], "pending": [], "debts": [], "tipp": None, "tippArchive": [],
                              "presence": {"day": day, "ids": [x["id"] for x in P]}}]}
    A.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); A.reload(); A.wait_for_timeout(900)
    tab(A, "squad")
    A.locator("#groupActions .btn", has_text="Gemeinsam starten").click()
    A.wait_for_url("**/?g=*", timeout=15000); A.wait_for_timeout(1200)
    code = A.url.split("?g=")[1]
    A.click("#groupSheetActions .sheet-undo"); A.wait_for_timeout(300)
    set_me(A, "Betzmeister")
    ctxB, B = phone(b, "B")
    B.goto(f"{URL}?g={code}"); B.wait_for_selector("#loading", state="hidden", timeout=10000); B.wait_for_timeout(900)
    set_me(B, "Cousin")

    # 1) Vier Drehs, je zwei von A und B
    spin(A, B); spin(A, B); spin(B, A); spin(B, A)
    r, log = server_round(code)
    check("Vier Ziehungen, jede weiß, wer gedreht hat", [k.get("by") for k in r["picks"]] == ["p1", "p1", "p2", "p2"], json.dumps([k.get("by") for k in r["picks"]]))
    tab(A, "stats")
    last = NAMES[r["picks"][-1]["id"]]
    check("Verlauf ist anfangs zugeklappt", not A.evaluate("document.getElementById('historyFold').open"))
    meta = txt(A, "#historyMeta")
    check("Zugeklappt steht dran, wer zuletzt gezogen wurde, mit Datum und Uhrzeit", meta.startswith(f"Zuletzt: {last},") and ":" in meta.split(",")[-1], meta)
    rows = history(A)
    check("Aufgeklappt: vier Ziehungen, neueste zuerst, mit „gedreht von“", len(rows) == 4 and NAMES[r["picks"][-1]["id"]].upper() in rows[0].upper()
          and "gedreht von Cousin" in rows[0] and "gedreht von Betzmeister" in rows[3], " | ".join(rows)[:220])
    check("Jede Ziehung der laufenden Runde hat „Ab hier zurück“", A.locator("#history .hist .mini-btn", has_text="Ab hier zurück").count() == 4)

    # 2) Ab der zweiten Ziehung zurück: drei auf einmal
    keep = NAMES[r["picks"][0]["id"]]
    btn = A.locator("#history .hist li").nth(2).locator(".mini-btn")
    btn.click(); A.wait_for_timeout(200)
    check("Erster Tipp fragt nach („3 zurücknehmen?“)", txt(A, "#history .hist li:nth-child(3) .mini-btn") == "3 zurücknehmen?", txt(A, "#history .hist li:nth-child(3) .mini-btn"))
    A.locator("#history .hist li").nth(2).locator(".mini-btn").click(); A.wait_for_timeout(1200)
    r, log = server_round(code)
    check("Server: nur noch die erste Ziehung", [NAMES[k["id"]] for k in r["picks"]] == [keep], json.dumps([k["id"] for k in r["picks"]]))
    check("Protokoll: drei zurückgenommen, von Betzmeister", log and log[-1]["kind"] == "rollback" and len(log[-1]["ids"]) == 3 and log[-1].get("by") == "p1", json.dumps(log[-1:]))
    B.wait_for_timeout(1200)
    rowsB = history(B)
    check("Anderes Handy: Verlauf zeigt die Rücknahme mit Namen", rowsB and "3 Ziehungen zurückgenommen" in rowsB[0] and "von Betzmeister" in rowsB[0], rowsB[0] if rowsB else "")
    tab(B, "game")
    check("Anderes Handy: drei sind wieder im Topf", txt(B, "#roundState") == "Bier Nr. 2", txt(B, "#roundState"))

    # 3) Rückgängig (runder Pfeil) steht auch im Verlauf
    B.click("#undoBtn"); B.wait_for_timeout(1200)
    r, log = server_round(code)
    check("Rückgängig: Protokoll „Zurückgenommen“ von Cousin", not r["picks"] and log[-1]["kind"] == "undo" and log[-1].get("by") == "p2", json.dumps(log[-1:]))
    rows = history(B)
    check("Verlauf: „Zurückgenommen: … wieder im Topf · von Cousin“", rows and rows[0].startswith(f"Zurückgenommen: {keep} wieder im Topf") and "von Cousin" in rows[0], rows[0] if rows else "")

    # 4) Mit Admin-PIN wird gefragt
    tab(A, "squad"); A.click("#adminSet"); A.wait_for_timeout(200)
    A.fill("#pinInput", "1234"); A.fill("#pinInput2", "1234"); A.click("#pinOk"); A.wait_for_timeout(600)
    spin(A, B); spin(A, B)
    B.reload(); B.wait_for_selector("#loading", state="hidden", timeout=10000); B.wait_for_timeout(900)
    history(B)
    B.locator("#history .hist .mini-btn", has_text="Ab hier zurück").last.click(); B.wait_for_timeout(150)
    B.locator("#history .hist .mini-btn.is-armed").click(); B.wait_for_timeout(400)
    asked = vis(B, "#pinSheet")
    if asked: B.click("#pinCancel"); B.wait_for_timeout(300)
    r, log = server_round(code)
    check("Mit PIN: fragt nach, ohne PIN bleibt alles", asked and len(r["picks"]) == 2, f"PIN-Fenster {asked}, Ziehungen {len(r['picks'])}")

    # 5) Nach dem ersten Elfmeter kein Zurücknehmen mehr
    for _ in range(4):
        tab(A, "game")
        if vis(A, "#stageFinal"): break
        spin(A, B)
    tab(A, "game")
    if vis(A, "#stageFinal") and A.locator("#goal.is-ready").count():
        A.locator('.goal-zone[data-aim="L"]').click(force=True); A.wait_for_timeout(2500)
    B.wait_for_timeout(2500); close_sheet(B)
    history(B)
    check("Nach dem ersten Elfmeter: kein „Ab hier zurück“ mehr", vis(A, "#stageFinal") and B.locator("#history .hist .mini-btn").count() == 0,
          f"Finale {vis(A, '#stageFinal')}, Knöpfe {B.locator('#history .hist .mini-btn').count()}")

    # 6) Aufgeklappt bleibt aufgeklappt (pro Handy), Ausgleich lässt sich aufklappen
    tab(A, "stats")
    A.evaluate("document.getElementById('historyFold').open = true"); A.wait_for_timeout(100)
    aus = A.locator("#saldo details.fold-sub")
    had = aus.count() == 1 and not A.evaluate("document.querySelector('#saldo details.fold-sub').open")
    if aus.count(): A.click("#saldo details.fold-sub > summary"); A.wait_for_timeout(200)
    A.click('details[data-fold="honors"] > summary'); A.wait_for_timeout(200)   # Ehrentafel zuklappen
    A.reload(); A.wait_for_timeout(1200); tab(A, "stats")
    st = A.evaluate("""() => ({ hist: document.getElementById('historyFold').open, honors: document.querySelector('details[data-fold="honors"]').open,
        aus: !!document.querySelector('#saldo details.fold-sub') && document.querySelector('#saldo details.fold-sub').open })""")
    check("Ausgleich ist anfangs zugeklappt und lässt sich aufklappen", had, "")
    check("Nach dem Neustart: Verlauf und Ausgleich offen, Ehrentafel zu (wie zuletzt)", st == {"hist": True, "honors": False, "aus": True}, json.dumps(st))
    check("Anderes Handy unabhängig: Ehrentafel dort offen", B.evaluate("document.querySelector('details[data-fold=\"honors\"]').open"))
    check("Kein waagrechtes Überlaufen", not A.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    check("Keine Seitenfehler", not errors, "; ".join(errors[:3]))
    b.close()
print(f"\n{results.count(True)} von {len(results)} Prüfungen bestanden")
sys.exit(0 if results and all(results) else 1)
