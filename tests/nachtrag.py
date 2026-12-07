# 1.12.0: Ergebnis nachträglich holen, Knöpfe erst nach 5 Minuten ohne Live-Daten, Gäste bei „Nur tippen“,
# WhatsApp-Text, Rückfrage bei „Mit Saufen“, Schutz vor alten App-Fassungen.
# Start: im Projektordner "python3 -m http.server 8080", dann "python3 tests/nachtrag.py" (W=360 für schmale Handys).
import json, time, sys, os, re, tempfile
from datetime import datetime, timezone
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE + "/fakefb")
from fakeserver import FakeFirestore, SKIP_WHO
from playwright.sync_api import sync_playwright

OUT, FAKE, KEY = tempfile.gettempdir(), HERE + "/fakefb", "fca-bier-roulette:v1"
URL, MIN = "http://localhost:8080/", 60000
W = int(os.environ.get("W", "390"))
srv = FakeFirestore()
results, errors = [], []
now = int(time.time() * 1000)

def check(name, ok, info=""):
    results.append(bool(ok))
    print(("ok   " if ok else "FEHLER ") + name + (f"  ({info})" if info else ""), flush=True)
def iso(ms): return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

# Live-Daten: 77001 = heute (Auswärtsspiel, vor 4 Stunden), 77002 = gestern. Beide fertig.
LIVE_UP = {"on": False}
def match_json(mid, ko, goals, end):
    fca = {"teamId": 95, "teamName": "FC Augsburg", "shortName": "Augsburg"}
    opp = {"teamId": 134, "teamName": "SV Werder Bremen", "shortName": "Bremen"}
    return {"matchID": mid, "matchDateTimeUTC": iso(ko), "matchDateTime": "", "leagueShortcut": "bl1", "team1": opp, "team2": fca,
            "matchIsFinished": True,
            "matchResults": [{"resultID": 1, "resultName": "Endergebnis", "pointsTeam1": end[0], "pointsTeam2": end[1], "resultOrderID": 2, "resultTypeID": 2},
                             {"resultID": 2, "resultName": "Halbzeit", "pointsTeam1": 0, "pointsTeam2": 1, "resultOrderID": 1, "resultTypeID": 1}],
            "goals": [{"goalID": i, "scoreTeam1": a, "scoreTeam2": b, "matchMinute": m, "goalGetterName": "X", "isPenalty": False} for i, (a, b, m) in enumerate(goals)]}
KO_TODAY, KO_YDAY = now - 240 * MIN, now - 24 * 60 * MIN
def live(route):
    url = route.request.url
    if not LIVE_UP["on"]:
        route.fulfill(status=503, body="down", headers={"Access-Control-Allow-Origin": "*"}); return
    body = match_json(77001, KO_TODAY, [(0, 1, 12), (1, 1, 70)], [1, 1]) if url.endswith("/77001") \
        else match_json(77002, KO_YDAY, [(0, 1, 50)], [0, 1]) if url.endswith("/77002") else []
    route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(body))
def route_fake(route):
    name = route.request.url.split("/")[-1].split("?")[0]
    route.fulfill(status=200, content_type="application/javascript", body=open(f"{FAKE}/{name}").read())
def phone(b, name, livefn=live, clock=False):
    ctx = b.new_context(viewport={"width": W, "height": 800 if W < 380 else 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                        reduced_motion="reduce", service_workers="block")
    ctx.expose_binding("__fb", srv.handler)
    ctx.add_init_script(SKIP_WHO)   # „Wer bist du?“ nicht fragen (prüft tests/wer.py)
    ctx.route("**/vendor/firebase/*.js", route_fake)
    ctx.route("https://api.openligadb.de/**", livefn)
    pg = ctx.new_page()
    if clock: pg.clock.install()
    pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    pg.on("console", lambda m: errors.append(f"{name} console: {m.text}") if m.type == "error" and "ERR_" not in m.text and "Failed to load resource" not in m.text and "vibrate" not in m.text else None)
    return ctx, pg
def vis(pg, s): return pg.locator(s).is_visible()
def txt(pg, s): return (pg.text_content(s) or "").strip()
def close_reveals(pg, seen=None):
    for _ in range(10):
        if not vis(pg, "#revealSheet"): return
        if seen is not None: seen.append(txt(pg, "#revealTitle"))
        pg.click("#revealActions .sheet-next"); pg.wait_for_timeout(450)
def cache(pg, code):
    r = json.loads(pg.evaluate(f"localStorage.getItem('fca-bier-roulette:g:{code}')") or "null")
    return r["competitions"][0] if r else None
def stub_share(pg): pg.evaluate("Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.__shared = d.text; } })")
def answer_form(pg):
    for q in range(3): pg.locator(".tq").nth(q).locator(".tq-opt").first.click(); pg.wait_for_timeout(80)
    pg.click("#tippActions .sheet-next"); pg.wait_for_timeout(300)

P = [{"id": f"p{i+1}", "name": n, "color": c, "active": True, "guest": False}
     for i, (n, c) in enumerate(zip(["Betzmeister", "Cousin", "Demharter M.", "Emilio", "Schaufi", "Schubi", "Flo"],
                                    ["#c8102e", "#1f6fb2", "#c88a0c", "#7b3fa0", "#0f8a6b", "#d4572a", "#3d5a80"]))]
GUEST = {"id": "g1", "name": "Gast Hans", "color": "#5b8c2a", "active": False, "guest": True}
tip = lambda name, first, early, half: {"first": first, "early": early, "half": half, "at": now - 300 * MIN, "name": name, "color": "#d4572a"}

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])
    ctxA, A = phone(b, "A")
    A.goto(URL); A.wait_for_timeout(400)
    day, yday = A.evaluate("""(() => { const k = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
        const d = new Date(); if (d.getHours() < 6) d.setDate(d.getDate() - 1); const y = new Date(d); y.setDate(y.getDate() - 1); return [k(d), k(y)]; })()""")
    meta = lambda mid, ko: {"id": mid, "kickoff": ko, "team1": "SV Werder Bremen", "team2": "FC Augsburg", "opp": "Bremen", "fcaFirst": False, "searched": ko - 600 * MIN}
    today = {"day": day, "match": meta(77001, KO_TODAY), "results": {}, "liveSays": {}, "locked": KO_TODAY + 3 * MIN, "patron": {}, "seen": {},
             "tips": {"p1": tip("Betzmeister", "opp", "yes", "no"), "p6": tip("Schubi", "fca", "yes", "no"), "p4": tip("Emilio", "opp", "no", "no")}}
    yesterday = {"day": yday, "match": meta(77002, KO_YDAY), "results": {}, "liveSays": {}, "locked": KO_YDAY + 3 * MIN, "patron": {}, "seen": {},
                 "tips": {"p1": tip("Betzmeister", "fca", "no", "no"), "p2": tip("Cousin", "opp", "no", "no")}}
    root = {"version": 2, "activeId": "c1", "settings": {"sound": False, "vibrate": False}, "admin": None,
            "competitions": [{"id": "c1", "name": "FCA-Spieltage", "createdAt": now - 864e5 * 30, "fca": True, "players": P + [GUEST],
                              "round": None, "rounds": [], "pending": [], "debts": [], "tipp": today, "tippArchive": [yesterday],
                              "evening": {"day": day, "mode": "tipp"}}]}
    A.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); A.reload(); A.wait_for_timeout(1200)
    close_reveals(A)
    check("Ohne Live-Daten bleibt alles offen (Ausgangslage)", not today["results"] and A.locator("#stQs .a.is-set").count() == 0)
    A.click('.tab[data-tab="squad"]'); A.wait_for_timeout(200)
    A.locator("#groupActions .btn", has_text="Gemeinsam starten").click()
    A.wait_for_url("**/?g=*", timeout=15000); A.wait_for_timeout(800)
    code = A.url.split("?g=")[1]
    A.click("#groupSheetActions .sheet-undo"); A.wait_for_timeout(300)
    A.click('.tab[data-tab="game"]'); A.wait_for_timeout(300)
    ver = txt(A, "#version")
    tipdoc = lambda: json.loads((srv.docs.get(f"groups/{code}/comps/c1/tipps/{yday}") or {}).get("g") or "{}")
    check("Gestriges Spiel liegt ohne Ergebnis auf dem Server", tipdoc().get("results") == {}, str(tipdoc().get("results")))

    # 1) Live-Daten gehen wieder, App neu geöffnet: heute und gestern werden nachträglich ausgewertet
    LIVE_UP["on"] = True
    A.reload(); A.wait_for_timeout(2500)
    seen = []; close_reveals(A, seen)
    c = cache(A, code)
    check("Heute nachträglich ausgewertet (alle drei Fragen)", sorted(c["tipp"]["results"].keys()) == ["early", "first", "half"]
          and c["tipp"]["results"]["first"]["v"] == "fca", json.dumps(c["tipp"]["results"]))
    check("Auflösungen werden angezeigt", len(seen) >= 3, str(seen))
    arch = [g for g in c["tippArchive"] if g["day"] == yday]
    check("Gestern (schon im Archiv) nachträglich ausgewertet", arch and arch[0]["results"].get("first", {}).get("v") == "fca", json.dumps(arch[0]["results"] if arch else None))
    for _ in range(20):
        if tipdoc().get("results"): break
        A.wait_for_timeout(500)
    check("…und auf dem Server nachgetragen", tipdoc().get("results", {}).get("first", {}).get("v") == "fca", json.dumps(tipdoc().get("results")))
    s, d = srv.comp(code)
    check("Server merkt sich die App-Fassung", d.get("app") == ver and re.match(r"^\d+\.\d+\.\d+$", ver or ""), f"{d.get('app')} / {ver}")
    A.click('.tab[data-tab="stats"]'); A.wait_for_timeout(300); A.click("#rangeSeason"); A.wait_for_timeout(300)
    king = A.locator("#tippKing").inner_text().replace("\n", " ")
    check("Tippkönig zählt beide Spiele", "Betzmeister" in king and "Cousin" in king, king)
    A.click('.tab[data-tab="game"]'); A.wait_for_timeout(300)

    # 2) WhatsApp-Text mit dem Stand
    stub_share(A)
    A.locator("#stTable .st-share").click(); A.wait_for_timeout(300)
    shared = A.evaluate("window.__shared") or ""
    check("WhatsApp-Text: Stand, Richtige, Tippkönig, Link", "*Tippspiel Bremen – FCA*" in shared and "Wer trifft zuerst? FCA" in shared
          and "Richtig:" in shared and "Tippkönig der Saison" in shared and f"?g={code}" in shared, shared.replace("\n", " | "))

    # 3) „Mit Saufen“ erst nach Rückfrage
    A.click("#wheelOnBtn"); A.wait_for_timeout(300)
    check("Erstes Tippen auf „Mit Saufen“ fragt nur nach", txt(A, "#wheelOnBtn") == "Wirklich?" and vis(A, "#stageTipp"), txt(A, "#wheelOnBtn"))
    A.wait_for_timeout(4000)
    check("Ohne zweites Tippen bleibt es bei Nur tippen", txt(A, "#wheelOnBtn") == "Mit Saufen" and vis(A, "#stageTipp"))

    # 4) Neuere App-Fassung hat geschrieben: dieses Handy lädt nichts mehr hoch und bittet ums Neuladen
    path = f"groups/{code}/comps/c1"
    srv.ver += 1; srv.docs[path] = {**srv.docs[path], "app": "9.9.9", "rev": srv.docs[path]["rev"] + 1}
    srv.vers[path] = srv.ver; srv.changes.append((srv.ver, path))
    A.wait_for_timeout(2500)
    check("Hinweis „Neue Fassung, bitte neu laden“", vis(A, "#updateBar") and "neu laden" in txt(A, "#updateBar").lower(), txt(A, "#updateBar"))
    rev0 = srv.docs[path]["rev"]
    A.click("#wheelOnBtn"); A.wait_for_timeout(200); A.click("#wheelOnBtn"); A.wait_for_timeout(2000)
    close_reveals(A)
    check("Nach zweitem Tippen: Rad da", vis(A, "#wheel"))
    check("Veraltetes Handy lädt nichts hoch", srv.docs[path]["rev"] == rev0 and json.loads(srv.docs[path]["s"]).get("evening", {}).get("mode") == "tipp",
          f"rev {rev0} -> {srv.docs[path]['rev']}")
    A.click("#cta"); A.wait_for_timeout(300)
    check("Drehen gesperrt mit Hinweis", "neu laden" in txt(A, "#toast").lower() and not vis(A, "#sheet"), txt(A, "#toast"))
    A.screenshot(path=f"{OUT}/na-1-veraltet.png")

    # 5) Nur tippen vor dem Anpfiff (nur auf dem Handy): Gäste, WhatsApp-Einladung
    ctxC, C = phone(b, "C")
    C.goto(URL); C.wait_for_timeout(400)
    rootC = json.loads(json.dumps(root))
    rootC["competitions"][0].update(tippArchive=[], tipp={**today, "match": meta(77009, now + 60 * MIN), "locked": None, "tips": {"p1": tip("Betzmeister", "opp", "yes", "no")}})
    C.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(rootC))})"); C.reload(); C.wait_for_timeout(1200)
    names = [x.strip() for x in C.locator("#stTable .tipp-person .player-name").all_inner_texts()]
    check("Nur tippen: Liste ohne Gäste vom letzten Mal", len(names) == 7 and not any("Hans" in n for n in names), str(names))
    C.locator("#stTable .st-guest").click(); C.wait_for_timeout(400)
    check("„+ Gast tippt mit“ zeigt die Gäste aus dem Kader", vis(C, ".tipp-guests") and C.locator(".tipp-guests .mini-btn", has_text="Gast Hans").count() == 1)
    C.screenshot(path=f"{OUT}/na-2-gast.png")
    C.locator(".tipp-guests .mini-btn", has_text="Gast Hans").click(); C.wait_for_timeout(300)
    check("Gast antippen öffnet gleich sein Formular", txt(C, "#tippTitle") == "Gast Hans", txt(C, "#tippTitle"))
    answer_form(C)
    C.locator(".tipp-guest-open").click(); C.wait_for_timeout(300)
    C.fill(".tipp-guests input", "Paul"); C.locator(".tipp-guests .btn").click(); C.wait_for_timeout(300)
    check("Neuer Gast: eintragen und gleich tippen", txt(C, "#tippTitle") == "Paul", txt(C, "#tippTitle"))
    answer_form(C)
    C.click("#tippActions .sheet-next"); C.wait_for_timeout(400)
    names = C.locator("#stTable").inner_text()
    check("Beide Gäste stehen jetzt mit „getippt“ auf der Karte", "GAST HANS" in names.upper() and "PAUL" in names.upper() and "3 von 9" in txt(C, "#stSub"), txt(C, "#stSub"))
    stub_share(C)
    C.locator("#stTable .st-share").click(); C.wait_for_timeout(300)
    shared = C.evaluate("window.__shared") or ""
    check("WhatsApp-Einladung: Anpfiff, wer schon getippt hat, wer fehlt", "Bitte bis zum Anpfiff tippen" in shared and "Schon getippt: Betzmeister, Gast Hans, Paul" in shared
          and "Fehlt noch: Cousin" in shared, shared.replace("\n", " | "))
    check("Kein waagrechtes Überlaufen", not C.evaluate("document.documentElement.scrollWidth > window.innerWidth"))

    # 6) Live-Ticker nicht erreichbar: Knöpfe zum Eintragen erst nach 5 Minuten
    down = lambda r: r.fulfill(status=503, body="down", headers={"Access-Control-Allow-Origin": "*"})
    ctxD, D = phone(b, "D", livefn=down, clock=True)
    D.goto(URL); D.wait_for_timeout(400)
    rootD = json.loads(json.dumps(root))
    rootD["competitions"][0].update(tippArchive=[], evening=None, presence={"day": day, "ids": [x["id"] for x in P]},
                                     tipp={**today, "match": {**meta(77010, now - 10 * MIN), "fcaFirst": True}, "locked": None})
    D.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(rootD))})"); D.reload(); D.wait_for_timeout(1500)
    close_reveals(D)
    D.click("#tippBar"); D.wait_for_timeout(500)
    check("Ticker gerade ausgefallen: noch keine Knöpfe", vis(D, "#tippSheet") and D.locator(".tres-opts").count() == 0, txt(D, "#tippNote"))
    D.clock.run_for(6 * MIN); D.wait_for_timeout(800)
    check("Nach 5 Minuten ohne Ticker: Knöpfe da", D.locator(".tres-opts").count() == 3, txt(D, "#tippNote"))
    print("Seitenfehler:", [e for e in errors if "Service Worker" not in e][:10])
    b.close()
print(f"\n{results.count(True)} von {len(results)} Prüfungen bestanden")
sys.exit(0 if results and all(results) else 1)
