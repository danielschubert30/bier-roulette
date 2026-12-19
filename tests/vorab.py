# Vorab tippen (1.17.0, Wunsch 19.12.2026): Am Vortag getippt, zeigte die App sofort richtig/falsch, obwohl das Spiel
# erst am nächsten Tag war, und am Spieltag waren die Tipps weg. Jetzt sucht die App das nächste Spiel bis 3 Tage voraus.
# - Freitagabend: Spiel vom Samstag steht im Tippspiel, „schon tippen“, kein Knopf „Tipps zu“, keine Ergebnisse.
# - Samstag früh: derselbe Tipp ist noch da. Nach dem Anpfiff kommt die Auflösung vom Live-Ticker.
# - Freitag ohne Netz getippt: Am Samstag gehört der Tipp zum Spiel vom Samstag.
# Uhrzeit fest eingestellt (Playwright clock). Start: im Projektordner "python3 -m http.server 8080", dann "python3 tests/vorab.py".
import json, os, sys, tempfile
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright

URL, KEY = "http://localhost:8080/", "fca-bier-roulette:v1"
W = int(os.environ.get("W", "390"))
results, errors = [], []
def check(name, ok, info=""):
    results.append(bool(ok))
    print(("ok   " if ok else "FEHLER ") + name + (f"  ({info})" if info else ""), flush=True)
def vis(pg, s): return pg.locator(s).is_visible()
def txt(pg, s): return (pg.text_content(s) or "").replace("\xa0", " ").strip()
ms = lambda *a: int(datetime(*a).timestamp() * 1000)      # Ortszeit des Browsers = Ortszeit hier
iso = lambda t: datetime.fromtimestamp(t / 1000, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

FRI, SAT = "2026-12-11", "2026-12-12"
KO = ms(2026, 12, 12, 15, 30)
LIVE = {"down": False, "goals": []}
def match():
    return {"matchID": 88001, "matchDateTimeUTC": iso(KO), "matchDateTime": "", "leagueShortcut": "bl1",
            "team1": {"teamId": 95, "teamName": "FC Augsburg", "shortName": "Augsburg"},
            "team2": {"teamId": 134, "teamName": "SV Werder Bremen", "shortName": "Bremen"},
            "matchIsFinished": False, "matchResults": [], "goals": LIVE["goals"]}
def live(route):
    if LIVE["down"]: return route.fulfill(status=503, body="down", headers={"Access-Control-Allow-Origin": "*"})
    url = route.request.url
    body = [match()] if url.endswith("/bl1") else match() if url.endswith("/88001") else []
    route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(body))

P = [{"id": f"p{i+1}", "name": n, "color": c, "active": True, "guest": False}
     for i, (n, c) in enumerate(zip(["Betzmeister", "Cousin", "Demharter M.", "Emilio"], ["#c8102e", "#1f6fb2", "#c88a0c", "#7b3fa0"]))]
root = {"version": 2, "activeId": "c1", "settings": {"sound": False, "vibrate": False}, "admin": None,
        "competitions": [{"id": "c1", "name": "FCA-Spieltage", "createdAt": ms(2026, 11, 1), "fca": True, "players": P,
                          "round": None, "rounds": [], "pending": [], "debts": [], "tipp": None, "tippArchive": [], "presence": None}]}

def phone(b, name):
    ctx = b.new_context(viewport={"width": W, "height": 800 if W < 380 else 844}, is_mobile=True, has_touch=True,
                        reduced_motion="reduce", service_workers="block")
    ctx.route("https://api.openligadb.de/**", live)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    return ctx, pg
def at(pg, t):
    pg.clock.set_fixed_time(t / 1000); pg.reload(); pg.wait_for_timeout(1200)
def saved(pg): return json.loads(pg.evaluate(f"localStorage.getItem('{KEY}')"))["competitions"][0]
def tip(pg, name, answers):
    pg.locator("#tippBody .tipp-person", has_text=name).first.click(); pg.wait_for_timeout(200)
    for i, a in enumerate(answers):
        pg.locator("#tippBody .tq").nth(i).locator(".tq-opt", has_text=a).first.click(); pg.wait_for_timeout(60)
    pg.click("#tippActions .sheet-next"); pg.wait_for_timeout(400)

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])

    # 1) Freitagabend: das Spiel vom Samstag ist schon da
    ctxA, A = phone(b, "A")
    A.clock.set_fixed_time(ms(2026, 12, 11, 20, 0) / 1000)   # Sekunden
    A.goto(URL); A.wait_for_timeout(300)
    A.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); A.reload(); A.wait_for_timeout(1200)
    A.click("#tippBar"); A.wait_for_timeout(600)
    note = txt(A, "#tippNote")
    check("Freitag: Spiel vom Samstag im Tippspiel, „Ihr könnt schon tippen“", "Bremen" in note and "15:30" in note and "schon tippen" in note, note)
    check("Kein Knopf „Tipps zu“ (das Spiel ist bekannt)", A.locator("#tippActions .sheet-undo").count() == 0 and "am" in txt(A, "#tippBody"), txt(A, "#tippActions"))
    tip(A, "Betzmeister", ("FCA", "Ja", "Nein"))
    A.screenshot(path=os.path.join(tempfile.gettempdir(), "vorab-1-freitag.png"))
    c = saved(A)
    check("Tipp gehört zum Spiel am Samstag", c["tipp"]["day"] == SAT and "p1" in c["tipp"]["tips"] and c["tipp"]["match"]["id"] == 88001, json.dumps({k: c["tipp"][k] for k in ("day", "match")})[:160])
    check("Keine Ergebnisse, nichts gesperrt", c["tipp"]["results"] == {} and not c["tipp"]["locked"] and A.locator(".tres").count() == 0)
    A.click("#tippActions .sheet-next"); A.wait_for_timeout(300)
    check("Leiste: „gegen Bremen · Sa 15:30“", "Bremen" in txt(A, "#tippMatch") and "Sa" in txt(A, "#tippMatch") and "entschieden" not in txt(A, "#tippSub"), txt(A, "#tippMatch") + " | " + txt(A, "#tippSub"))
    check("Kein „Nur tippen“ am Freitag (Auswärtsspiel-Regel gilt nur am Spieltag)", vis(A, "#stageWheel") or not vis(A, "#stageTipp"))

    # 2) Samstag früh: derselbe Tipp, dann Anpfiff und Tor in der 5. Minute
    at(A, ms(2026, 12, 12, 10, 0))
    c = saved(A)
    check("Samstag: Tipp ist noch da", c["tipp"]["day"] == SAT and "p1" in c["tipp"]["tips"] and not c["tippArchive"], json.dumps(c["tipp"]["tips"])[:80])
    check("Leiste zeigt nur die Uhrzeit", txt(A, "#tippMatch").endswith("15:30") and "Sa" not in txt(A, "#tippMatch"), txt(A, "#tippMatch"))
    LIVE["goals"] = [{"goalID": 1, "scoreTeam1": 1, "scoreTeam2": 0, "matchMinute": 5, "goalGetterName": "X", "isPenalty": False, "isOwnGoal": False, "isOvertime": False}]
    at(A, ms(2026, 12, 12, 15, 45))
    A.wait_for_timeout(800)
    c = saved(A)
    res = {k: v["v"] for k, v in c["tipp"]["results"].items()}
    check("Nach dem Anpfiff: Auflösung vom Live-Ticker", res.get("first") == "fca" and res.get("early") == "yes", json.dumps(res))
    check("Auflösungsfenster: Betzmeister lag richtig", vis(A, "#revealSheet") and "BETZMEISTER" in A.locator("#revealBody").inner_text().upper(), txt(A, "#revealTitle") if vis(A, "#revealSheet") else "kein Fenster")

    # 3) Freitag ohne Netz getippt: am Samstag gehört der Tipp zum Spiel
    ctxB, B = phone(b, "B")
    LIVE["down"], LIVE["goals"] = True, []
    B.clock.set_fixed_time(ms(2026, 12, 11, 21, 0) / 1000)
    B.goto(URL); B.wait_for_timeout(300)
    B.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); B.reload(); B.wait_for_timeout(1200)
    B.click("#tippBar"); B.wait_for_timeout(600)
    check("Ohne Netz: kein Knopf „Tipps zu“ (könnte ja ein Spiel morgen sein)", B.locator("#tippActions .sheet-undo").count() == 0, txt(B, "#tippNote"))
    tip(B, "Cousin", ("Gegner", "Nein", "Nein"))
    c = saved(B)
    check("Tipp liegt im Freitag (Spiel noch unbekannt)", c["tipp"]["day"] == FRI and "p2" in c["tipp"]["tips"], c["tipp"]["day"])
    LIVE["down"] = False
    at(B, ms(2026, 12, 12, 9, 0))
    c = saved(B)
    check("Samstag mit Netz: Tipp gehört zum Spiel vom Samstag, nichts im Archiv",
          c["tipp"]["day"] == SAT and "p2" in c["tipp"]["tips"] and (c["tipp"].get("match") or {}).get("id") == 88001 and not c["tippArchive"],
          json.dumps({"day": c["tipp"]["day"], "match": c["tipp"].get("match"), "archiv": len(c["tippArchive"])})[:200])
    check("Kein waagrechtes Überlaufen", not A.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    check("Keine Seitenfehler", not errors, "; ".join(errors[:3]))
    b.close()
print(f"\n{results.count(True)} von {len(results)} Prüfungen bestanden")
sys.exit(0 if results and all(results) else 1)
