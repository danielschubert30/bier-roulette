# Gastrunde (Wunsch 05.12.2026): mit mehreren Gästen Rad nur mit Gästen plus Erklärung, mit nur einem Gast Text statt Rad.
# Start: im Projektordner "python3 -m http.server 8080", dann "python3 tests/gastrunde.py" (W=360 für schmale Handys).
import json, time, sys, os, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE + "/fakefb")
from fakeserver import FakeFirestore, SKIP_WHO
from playwright.sync_api import sync_playwright

OUT, FAKE, KEY = tempfile.gettempdir(), HERE + "/fakefb", "fca-bier-roulette:v1"
URL = "http://localhost:8080/"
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
    ctx = b.new_context(viewport={"width": W, "height": 800 if W < 380 else 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                        reduced_motion="reduce", service_workers="block")
    ctx.expose_binding("__fb", srv.handler)
    ctx.add_init_script(SKIP_WHO)   # „Wer bist du?“ nicht fragen (prüft tests/wer.py)
    ctx.route("**/vendor/firebase/*.js", route_fake)
    ctx.route("https://api.openligadb.de/**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="[]"))
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    pg.on("console", lambda m: errors.append(f"{name} console: {m.text}") if m.type == "error" and "ERR_" not in m.text and "Failed to load resource" not in m.text and "vibrate" not in m.text else None)
    return ctx, pg
def vis(pg, s): return pg.locator(s).is_visible()
def txt(pg, s): return (pg.text_content(s) or "").strip()
def close_reveals(pg):
    for _ in range(8):
        if not vis(pg, "#revealSheet"): return
        pg.click("#revealActions .sheet-next"); pg.wait_for_timeout(400)

names = ["Betzmeister", "Cousin", "Demharter M.", "Emilio", "Schaufi"]
cols = ["#c8102e", "#1f6fb2", "#c88a0c", "#7b3fa0", "#0f8a6b"]
P = [{"id": f"p{i+1}", "name": n, "color": c, "active": True, "guest": False} for i, (n, c) in enumerate(zip(names, cols))]
G = [{"id": "g1", "name": "Düdo", "color": "#3d5a80", "active": False, "guest": True},
     {"id": "g2", "name": "Paul", "color": "#5b8c2a", "active": False, "guest": True}]
pot = [{k: p[k] for k in ("id", "name", "color", "active", "guest")} for p in P + G]

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])
    ctxA, A = phone(b, "A")
    A.goto(URL); A.wait_for_timeout(400)
    day = A.evaluate("""(() => { const d = new Date(); if (d.getHours() < 6) d.setDate(d.getDate() - 1);
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })()""")
    # Cousin, Demharter, Schaufi schon raus: übrig Betzmeister, Emilio (fehlt) und zwei Gäste
    picks = [{"id": pid, "at": now - (40 - i) * 60000, "absent": False, "beers": 6, "debtId": None} for i, pid in enumerate(["p2", "p3", "p5"])]
    root = {"version": 2, "activeId": "c1", "settings": {"sound": False, "vibrate": False}, "admin": None,
            "competitions": [{"id": "c1", "name": "FCA-Spieltage", "createdAt": now - 864e5 * 30, "fca": True, "players": P + G,
                              "round": {"id": "r1", "startedAt": now - 3600000, "pot": pot, "picks": picks, "final": None},
                              "rounds": [], "pending": [], "debts": [], "tipp": None, "tippArchive": [],
                              "presence": {"day": day, "ids": ["p1", "p2", "p3", "p5", "g1", "g2"]}}]}
    A.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); A.reload(); A.wait_for_timeout(900)
    close_reveals(A)
    A.click('.tab[data-tab="squad"]'); A.wait_for_timeout(200)
    A.locator("#groupActions .btn", has_text="Gemeinsam starten").click()
    A.wait_for_url("**/?g=*", timeout=15000); A.wait_for_timeout(800)
    code = A.url.split("?g=")[1]
    A.click("#groupSheetActions .sheet-undo"); A.wait_for_timeout(300)
    A.click('.tab[data-tab="game"]'); A.wait_for_timeout(300)
    ctxB, B = phone(b, "B")
    B.goto(f"{URL}?g={code}"); B.wait_for_selector("#loading", state="hidden", timeout=10000); B.wait_for_timeout(900)
    close_reveals(B)

    # 1) Zwei Gäste: Rad nur mit den Gästen und ein Satz dazu
    note = txt(A, "#stageNote")
    check("Zwei Gäste: Rad mit Erklärung", vis(A, "#wheel") and vis(A, "#stageNote") and "Finale: Betzmeister gegen Emilio" in note and not vis(A, "#stageGuest"), note)
    check("Rad hat nur die zwei Gäste", A.evaluate("document.querySelectorAll('#wheel .seg, #wheel [data-id]').length") in (0, 2) and "Gastrunde" in txt(A, "#roundState"))
    A.screenshot(path=f"{OUT}/gr-1-zwei.png")
    A.click("#cta"); A.wait_for_timeout(300)
    A.wait_for_selector("#sheet:not([hidden])", timeout=12000); A.wait_for_timeout(300)
    first = txt(A, "#sheetName")
    check("Gezogen wird ein Gast", first in ("Düdo", "Paul"), first)
    B.wait_for_selector("#sheet:not([hidden])", timeout=12000); B.wait_for_timeout(300)
    A.click("#sheetNext"); A.wait_for_timeout(400)
    B.click("#sheetNext"); B.wait_for_timeout(400)
    other = "Paul" if first == "Düdo" else "Düdo"

    # 2) Nur noch ein Gast: Text statt Rad, er ist durch und holt kein Bier
    text = txt(A, "#stageGuest")
    check("Ein Gast: Text statt Rad", vis(A, "#stageGuest") and not vis(A, "#wheel") and other.upper() in txt(A, "#sgName").upper()
          and "holt kein Bier" in text and "Gastsieg" in text and "Betzmeister gegen Emilio" in text and "Emilio fehlt heute" in text, text)
    check("B zeigt denselben Text", vis(B, "#stageGuest") and not vis(B, "#wheel") and other.upper() in txt(B, "#sgName").upper())
    check("Knopf heißt „Weiter zum Finale“", txt(A, "#cta") == "Weiter zum Finale", txt(A, "#cta"))
    A.screenshot(path=f"{OUT}/gr-2-einer.png")
    picks_before = len(json.loads(srv.docs[f"groups/{code}/comps/c1"]["s"])["round"]["picks"])
    # Doppeltipp, bevor der Server antwortet (Durchsicht 07.12.2026): Früher drehte der zweite Tipper das Rad
    # mit den beiden Finalisten, danach hing das Spiel auf allen Handys.
    A.evaluate("() => { const b = document.getElementById('cta'); b.click(); b.click(); }")
    A.wait_for_timeout(400)
    check("Kein Ergebnisfenster, Meldung Gastsieg", not vis(A, "#sheet") and "Gastsieg" in txt(A, "#toast"), txt(A, "#toast"))
    A.wait_for_timeout(600); B.wait_for_timeout(1200)
    check("Danach Finale (Emilio fehlt: nachholen oder kampflos)", vis(A, "#stageFinal") and not vis(A, "#stageGuest"), txt(A, "#stageFinal")[:120])
    check("B: kein Dreh, auch Finale, Meldung Gastsieg", not vis(B, "#sheet") and vis(B, "#stageFinal"), txt(B, "#toast"))
    s = json.loads(srv.docs[f"groups/{code}/comps/c1"]["s"])
    last = s["round"]["picks"][-1]
    check("Server: letzter Gast ohne Bier (Gastsieg)", last["id"] in ("g1", "g2") and last.get("free") is True and not last.get("beers"), json.dumps(last))
    check("Doppeltipp: genau eine Ziehung dazu, Finale steht", len(s["round"]["picks"]) == picks_before + 1 and s["round"].get("final") is not None,
          f'{picks_before} -> {len(s["round"]["picks"])}, Finale {bool(s["round"].get("final"))}')
    A.click('.tab[data-tab="stats"]'); A.wait_for_timeout(300)
    tab = A.locator("#view-stats").inner_text() if A.locator("#view-stats").count() else ""
    A.click('.tab[data-tab="squad"]'); A.wait_for_timeout(300)
    roster = A.locator("#guestRoster").inner_text()
    check("Kader zeigt den Gastsieg", "1 Gastsieg" in roster, roster.replace("\n", " | ")[:300])
    A.click('.tab[data-tab="game"]'); A.wait_for_timeout(300)
    check("Kein waagrechtes Überlaufen", not A.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    page_errors = [e for e in errors if "Service Worker" not in e]
    check("Keine Seitenfehler", not page_errors, "; ".join(page_errors[:3]))

    # 3) Absicherung: Runde mit nur noch einem Stammspieler und ohne Finale (so blieb sie nach dem Doppeltipp-Fehler stehen).
    #    Die App darf nicht hängen: kein Dreh, Hinweis auf Rückgängig, danach startet das Finale.
    ctxC, C = phone(b, "C")
    C.goto(URL); C.wait_for_timeout(400)
    broken = json.loads(json.dumps(root))
    broken["competitions"][0]["players"] = P
    broken["competitions"][0]["round"] = {"id": "r9", "startedAt": now - 3600000, "pot": [{k: p[k] for k in ("id", "name", "color", "active", "guest")} for p in P],
                                          "picks": [{"id": pid, "at": now - (40 - i) * 60000, "absent": False, "beers": 5, "debtId": None} for i, pid in enumerate(["p2", "p3", "p4", "p5"])], "final": None}
    broken["competitions"][0]["presence"]["ids"] = ["p1", "p2", "p3", "p4", "p5"]
    C.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(broken))})"); errors.clear(); C.reload(); C.wait_for_timeout(900)
    check("Kaputter Stand: App läuft, Rückgängig sichtbar", not [e for e in errors if "Service Worker" not in e] and vis(C, "#undoBtn"), "; ".join(errors[:2]))
    C.click("#cta"); C.wait_for_timeout(400)
    check("Kaputter Stand: kein Dreh, Hinweis auf Rückgängig", not vis(C, "#sheet") and "Rückgängig" in txt(C, "#toast"), txt(C, "#toast"))
    C.click("#undoBtn"); C.wait_for_timeout(600)
    check("Nach Rückgängig: Finale der letzten zwei", vis(C, "#stageFinal") and not [e for e in errors if "Service Worker" not in e], txt(C, "#stageFinal")[:60])
    b.close()
print(f"\n{results.count(True)} von {len(results)} Prüfungen bestanden")
sys.exit(0 if results and all(results) else 1)
