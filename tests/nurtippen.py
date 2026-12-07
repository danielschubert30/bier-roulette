# Schalter Saufen / Nur tippen: Auswärtsspiel = nur tippen, kein Rad, keine Paten, Auflösung ohne Prozente; umschalten auf beiden Handys.
# Start: im Projektordner "python3 -m http.server 8080", dann "python3 tests/nurtippen.py" (W=360 für schmale Handys).
import json, time, sys, os, tempfile
from datetime import datetime, timezone
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE + "/fakefb")
from fakeserver import FakeFirestore, SKIP_WHO
from playwright.sync_api import sync_playwright

OUT, FAKE, KEY = tempfile.gettempdir(), HERE + "/fakefb", "fca-bier-roulette:v1"
URL, MIN = "http://localhost:8080/", 60000
srv = FakeFirestore()
results, errors = [], []
now = int(time.time() * 1000)

def check(name, ok, info=""):
    results.append(ok)
    print(("ok   " if ok else "FEHLER ") + name + (f"  ({info})" if info else ""), flush=True)

# Live-Daten: Anpfiff vor 4 Minuten, noch kein Tor
def iso(ms): return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
FEED = {"kickoff": now - 4 * MIN, "goals": [], "end": [0, 0], "home": False}
def match_json():
    fca = {"teamId": 95, "teamName": "FC Augsburg", "shortName": "Augsburg"}
    opp = {"teamId": 134, "teamName": "SV Werder Bremen", "shortName": "Bremen"}
    e1, e2 = (FEED["end"][0], FEED["end"][1]) if FEED["home"] else (FEED["end"][1], FEED["end"][0])
    res = [{"resultID": 1, "resultName": "Endergebnis", "pointsTeam1": e1, "pointsTeam2": e2, "resultOrderID": 2, "resultTypeID": 2}]
    return {"matchID": 77001, "matchDateTimeUTC": iso(FEED["kickoff"]), "matchDateTime": "", "leagueShortcut": "bl1",
            "team1": fca if FEED["home"] else opp, "team2": opp if FEED["home"] else fca, "matchIsFinished": False, "matchResults": res,
            "goals": [{"goalID": i, "scoreTeam1": a if FEED["home"] else b, "scoreTeam2": b if FEED["home"] else a, "matchMinute": m, "goalGetterName": "X"} for i, (a, b, m) in enumerate(FEED["goals"])]}
def live(route):
    url = route.request.url
    body = [match_json()] if url.endswith("/getmatchdata/bl1") else match_json() if url.endswith("/77001") else []
    route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(body))
def route_fake(route):
    name = route.request.url.split("/")[-1].split("?")[0]
    route.fulfill(status=200, content_type="application/javascript", body=open(f"{FAKE}/{name}").read())

def phone(b, name):
    ctx = b.new_context(viewport={"width": int(os.environ.get("W", "390")), "height": 800 if os.environ.get("W") == "360" else 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                        reduced_motion="reduce", service_workers="block")
    ctx.expose_binding("__fb", srv.handler)
    ctx.add_init_script(SKIP_WHO)   # „Wer bist du?“ nicht fragen (prüft tests/wer.py)
    ctx.route("**/vendor/firebase/*.js", route_fake)
    ctx.route("https://api.openligadb.de/**", live)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    pg.on("console", lambda m: errors.append(f"{name} console: {m.text}") if m.type == "error" and "ERR_" not in m.text and "Failed to load resource" not in m.text and "vibrate" not in m.text else None)
    return ctx, pg

def vis(pg, s): return pg.locator(s).is_visible()
def txt(pg, s): return (pg.text_content(s) or "").strip()
def cache(pg, code):
    r = json.loads(pg.evaluate(f"localStorage.getItem('fca-bier-roulette:g:{code}')") or "null")
    return r["competitions"][0] if r else None
def seg_angles(pg):
    return dict(pg.evaluate("""() => [...document.querySelectorAll('#wheel .wheel-seg')].map(p => {
        const n = p.getAttribute('d').match(/-?[\\d.]+/g).map(Number);
        if (n.length < 10) return [p.dataset.id, 360];
        const ang = (x, y) => (Math.atan2(x - 200, -(y - 200)) * 180 / Math.PI + 360) % 360;
        let s = (ang(n[9], n[10]) - ang(n[2], n[3]) + 360) % 360; return [p.dataset.id, Math.round(s * 10) / 10]; })"""))
def close_reveals(pg, seen):
    for _ in range(8):
        if not vis(pg, "#revealSheet"): return
        seen.append(txt(pg, "#revealTitle"))
        pg.click("#revealActions .sheet-next"); pg.wait_for_timeout(450)

P = [{"id": f"p{i+1}", "name": n, "color": c, "active": True, "guest": False}
     for i, (n, c) in enumerate(zip(["Betzmeister", "Cousin", "Demharter M.", "Emilio", "Schaufi", "Schubi", "Flo"],
                                    ["#c8102e", "#1f6fb2", "#c88a0c", "#7b3fa0", "#0f8a6b", "#d4572a", "#3d5a80"]))]

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])
    ctxA, A = phone(b, "A")
    ctxB, B = phone(b, "B")
    A.goto(URL); A.wait_for_timeout(400)
    day = A.evaluate("""(() => { const d = new Date(); if (d.getHours() < 6) d.setDate(d.getDate() - 1);
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })()""")
    tip = lambda name, first, at: {"first": first, "early": "yes", "half": "no", "at": at, "name": name, "color": "#d4572a"}
    # Laufende Runde vom letzten Heimspiel: Emilio und Flo sind schon raus. Heute Auswärtsspiel, Anpfiff vor 4 Minuten.
    round_ = {"id": "rlauf", "startedAt": now - 864e5 * 10, "pot": P, "final": None,
              "picks": [{"id": "p4", "at": now - 864e5 * 10 + 60 * MIN, "absent": False, "beers": 6, "debtId": None},
                        {"id": "p7", "at": now - 864e5 * 10 + 90 * MIN, "absent": True, "beers": None, "debtId": None}]}
    game = {"day": day, "match": {"id": 77001, "kickoff": FEED["kickoff"], "team1": "SV Werder Bremen", "team2": "FC Augsburg", "opp": "Bremen", "fcaFirst": False, "searched": now},
            "tips": {"p1": tip("Betzmeister", "opp", now - 60 * MIN), "p4": tip("Emilio", "fca", now - 50 * MIN), "p6": tip("Schubi", "fca", now - 40 * MIN)},
            "results": {}, "liveSays": {}, "locked": None, "patron": {}, "seen": {}}
    root = {"version": 2, "activeId": "c1", "settings": {"sound": False, "vibrate": False}, "admin": None,
            "competitions": [{"id": "c1", "name": "FCA-Spieltage", "createdAt": now - 864e5 * 30, "fca": True, "players": P,
                              "round": round_, "rounds": [], "pending": [], "debts": [], "tipp": game, "tippArchive": []}]}
    A.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); A.reload(); A.wait_for_timeout(900)
    close_reveals(A, [])
    A.click('.tab[data-tab="squad"]'); A.wait_for_timeout(200)
    A.locator("#groupActions .btn", has_text="Gemeinsam starten").click()
    A.wait_for_url("**/?g=*", timeout=15000); A.wait_for_timeout(800)
    code = A.url.split("?g=")[1]
    A.click("#groupSheetActions .sheet-undo"); A.wait_for_timeout(300)
    A.click('.tab[data-tab="game"]'); A.wait_for_timeout(300)
    B.goto(f"{URL}?g={code}"); B.wait_for_selector("#loading", state="hidden", timeout=10000); B.wait_for_timeout(900)
    seenB = []; close_reveals(B, seenB)

    def server(code): return srv.comp(code)[0]
    def tippview(pg): return vis(pg, "#stageTipp") and not vis(pg, "#wheel") and not vis(pg, "#pot") and not vis(pg, "#cta")
    # 1) Auswärtsspiel: von selbst „Nur tippen“ auf beiden Handys, keine Paten
    A.screenshot(path=f"{OUT}/n-1-nurtippen.png")
    check("A: Auswärtsspiel zeigt „Nur tippen“ statt Rad, ohne großen Knopf", tippview(A) and A.get_attribute("#modeTipp", "aria-pressed") == "true", txt(A, "#stSub"))
    check("B genauso", tippview(B))
    check("Karte zeigt Spiel und Stand", "Bremen" in txt(A, "#stMatch") and "Tipps sind zu" in txt(A, "#stSub") and "3 von" in txt(A, "#stSub"), txt(A, "#stMatch") + " | " + txt(A, "#stSub"))
    check("Keine Paten ohne Rad", server(code)["tipp"].get("patron") in ({}, None) and "Pate zugelost" not in seenB, str(server(code)["tipp"].get("patron")))
    # 2) Nach Anpfiff: Tabelle direkt auf der Karte, Spalte „Richtig“ statt „Feld“
    head = A.locator("#stTable .tipp-table .tt-head").inner_text().replace("\n", " ") if A.locator("#stTable .tipp-table").count() else ""
    tab = A.locator("#stTable .tipp-table").inner_text().replace("\n", " ") if A.locator("#stTable .tipp-table").count() else ""
    check("Karte zeigt die Tipp-Tabelle mit „Richtig“", "RICHTIG" in head.upper() and "FELD" not in head.upper() and all(n in tab for n in ("Betzmeister", "Emilio", "Schubi")) and "Cousin" not in tab, tab)
    A.locator("#stTable .st-more", has_text="Tippstand öffnen").click(); A.wait_for_timeout(400)
    note = txt(A, "#tippNote")
    check("„Tippstand öffnen“: Live-Ticker läuft, keine Knöpfe zum Eintragen", vis(A, "#tippSheet") and A.locator(".tres-opts").count() == 0
          and A.locator(".tres-note", has_text="automatisch").count() == 3 and "automatisch" in note, note)
    A.screenshot(path=f"{OUT}/n-1b-tippstand.png")
    A.click("#tippActions .sheet-next"); A.wait_for_timeout(300)
    # 3) Tor: Auflösung ohne Prozente
    FEED.update(goals=[(1, 0, 8)], end=[1, 0])
    A.reload(); A.wait_for_selector("#revealSheet:not([hidden])", timeout=10000); A.wait_for_timeout(300)
    rv = A.locator("#revealBody").inner_text().replace("\n", " ")
    A.screenshot(path=f"{OUT}/n-2-aufloesung.png")
    check("Auflösung nur „Richtig“ / „Daneben“, ohne Prozente", "RICHTIG" in rv.upper() and "%" not in rv and "FELD" not in rv.upper(), rv)
    close_reveals(A, [])
    A.wait_for_timeout(300)
    st = A.locator("#stQs").inner_text().replace("\n", " ")
    check("Karte zeigt die Auflösung", "FCA" in st and "von 3 richtig" in st, st)
    # 4) Umschalten auf „Saufen“: Rad zurück auf beiden Handys, jetzt werden Paten gelost
    check("Oben nur ein kleiner Knopf „Mit Saufen“", vis(A, "#wheelOnBtn") and not vis(A, "#modeSeg"))
    A.click("#wheelOnBtn"); A.wait_for_timeout(200); A.click("#wheelOnBtn"); A.wait_for_timeout(1500)   # zweimal: Rückfrage
    B.wait_for_timeout(1500)
    seenA = []; close_reveals(A, seenA)
    check("A: Rad und „Saufen?“ wieder da", vis(A, "#wheel") and txt(A, "#cta") == "Saufen?" and vis(A, "#pot"), txt(A, "#cta"))
    check("Kein Statistik-Kasten unter dem Rad", not vis(A, "#ticker"))
    close_reveals(B, [])
    check("B schaltet mit um", vis(B, "#wheel") and txt(B, "#cta") == "Saufen?")
    check("Mit Rad: Paten für Emilio (raus, getippt)", list((server(code)["tipp"].get("patron") or {}).keys()) == ["p4"] and "Pate zugelost" in seenA, f"{server(code)['tipp'].get('patron')} {seenA}")
    # 5) Zurück auf „Nur tippen“ auf B
    close_reveals(B, []); close_reveals(A, [])
    B.click("#presenceBtn"); B.wait_for_timeout(400)
    check("Umschalten auf „Nur tippen“ steckt in „Wer ist da?“", vis(B, "#modeSeg"))
    B.click("#modeTipp"); B.wait_for_timeout(1500); A.wait_for_timeout(1200)
    close_reveals(A, [])
    check("Zurück auf „Nur tippen“ (von B aus), A folgt", tippview(B) and tippview(A), f"A stage {vis(A, '#stageTipp')} wheel {vis(A, '#wheel')} pot {vis(A, '#pot')} cta {txt(A, '#cta')} | B {tippview(B)} {B.get_attribute('#modeTipp', 'aria-pressed')} A {tippview(A)} {A.get_attribute('#modeTipp', 'aria-pressed')} Server {server(code).get('evening')} A-Fenster {vis(A, '#revealSheet')} {vis(A, '#sheet')}")
    check("Kein waagrechtes Überlaufen", not A.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    # 6) Heimspiel ohne Einstellung: Rad (frisches Handy ohne Gruppe)
    ctxC, C = phone(b, "C")
    FEED.update(home=True, kickoff=now + 60 * MIN, goals=[], end=[0, 0])
    C.goto(URL); C.wait_for_timeout(2500)
    close_reveals(C, [])
    check("Heimspiel: von selbst „Saufen“", vis(C, "#wheel") and C.get_attribute("#modeSpin", "aria-pressed") == "true", C.get_attribute("#modeSpin", "aria-pressed"))
    FEED.update(home=False)
    C.evaluate("(() => { const r = JSON.parse(localStorage.getItem('fca-bier-roulette:v1')); const c = r.competitions[0]; if (c.tipp) c.tipp.match = null; localStorage.setItem('fca-bier-roulette:v1', JSON.stringify(r)); })()")
    C.reload(); C.wait_for_timeout(2500)
    names = C.locator("#stTable .tipp-person").count()
    check("Auswärtsspiel vor Anpfiff: Namen direkt auf der Karte", tippview(C) and names >= 5, f"{names} | {txt(C, '#stSub')}")
    C.screenshot(path=f"{OUT}/n-3-tippen.png")
    C.locator("#stTable .tipp-person", has_text="Cousin").click(); C.wait_for_timeout(400)
    check("Name antippen öffnet gleich das Tipp-Formular", vis(C, "#tippSheet") and txt(C, "#tippTitle") == "Cousin" and C.locator(".tq").count() == 3, txt(C, "#tippTitle"))
    for q in range(3): C.locator(".tq").nth(q).locator(".tq-opt").first.click(); C.wait_for_timeout(100)
    C.click("#tippActions .sheet-next"); C.wait_for_timeout(300)
    C.click("#tippActions .sheet-next"); C.wait_for_timeout(400)
    st = C.locator("#stTable .tipp-person", has_text="Cousin").inner_text()
    check("Danach steht Cousin auf der Karte als getippt", not vis(C, "#tippSheet") and "getippt" in st, st)
    # 7) Ohne Live-Daten (Spiel nicht gefunden, Anpfiff vorbei): Ergebnisse von Hand möglich
    C.evaluate("""(() => { const r = JSON.parse(localStorage.getItem('fca-bier-roulette:v1')); const g = r.competitions[0].tipp;
        g.match = null; g.locked = Date.now() - 600000; r.competitions[0].evening = {day: g.day, mode: 'tipp'}; localStorage.setItem('fca-bier-roulette:v1', JSON.stringify(r)); })()""")
    C.route("https://api.openligadb.de/**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="[]"))
    C.reload(); C.wait_for_timeout(1500); close_reveals(C, [])
    C.locator("#stTable .st-more", has_text="Tippstand öffnen").click(); C.wait_for_timeout(400)
    check("Ohne Live-Daten: Knöpfe zum Eintragen da", C.locator(".tres-opts").count() == 3, txt(C, "#tippNote"))
    print("Seitenfehler:", [e for e in errors if "Service Worker" not in e][:10])
    b.close()
print(f"\n{results.count(True)} von {len(results)} Prüfungen bestanden")
sys.exit(0 if results and all(results) else 1)
