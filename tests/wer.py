# „Wer bist du?“ für Tippspiel und Rad (1.15.0, Wunsch 07.12.2026):
# - In der Gruppe fragt jedes Handy einmal, wem es gehört: beim ersten Tippspiel (nicht beim Drehen).
# - Tippspiel: eigener Name oben mit „Du“, Leiste „Dein Tipp fehlt noch“, Einladen-Knopf ab 2 Stunden vor dem Anpfiff.
# - Jede Ziehung merkt sich still, wer gedreht hat (nirgends angezeigt; Statistik „Am Rad“ auf Daniels Wunsch entfernt).
# - Auflösung und Tabelle zeigen weiter die Tipps der anderen.
# - Ohne Gruppe: „Das bin ich“ im Kader, Auflösung zeigt „Du lagst richtig“.
# Start: im Projektordner "python3 -m http.server 8080", dann "python3 tests/wer.py" (W=360 für schmale Handys).
import json, os, sys, tempfile, time
from datetime import datetime, timezone
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE + "/fakefb")
from fakeserver import FakeFirestore
from playwright.sync_api import sync_playwright

FAKE, KEY, URL = HERE + "/fakefb", "fca-bier-roulette:v1", "http://localhost:8080/"
W = int(os.environ.get("W", "390"))
srv = FakeFirestore()
results, errors = [], []
now = int(time.time() * 1000)
MIN = 60000

def check(name, ok, info=""):
    results.append(bool(ok))
    print(("ok   " if ok else "FEHLER ") + name + (f"  ({info})" if info else ""), flush=True)
def iso(ms): return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

# Heutiges Heimspiel in 40 Minuten (nach 5:20 Uhr läge es schon im nächsten „Abend“, dann ohne Einladen-Prüfung)
KO = now + 40 * MIN
late = datetime.now().hour == 5 and datetime.now().minute >= 15
MATCH = {"matchID": 88001, "matchDateTimeUTC": iso(KO), "matchDateTime": "", "leagueShortcut": "bl1",
         "team1": {"teamId": 95, "teamName": "FC Augsburg", "shortName": "Augsburg"},
         "team2": {"teamId": 134, "teamName": "SV Werder Bremen", "shortName": "Bremen"},
         "matchIsFinished": False, "matchResults": [], "goals": []}
def live_match(route):
    url = route.request.url
    body = [MATCH] if url.endswith("/bl1") else MATCH if url.endswith("/88001") else []
    route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(body))
def live_none(route):
    route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="[]")
def route_fake(route):
    name = route.request.url.split("/")[-1].split("?")[0]
    route.fulfill(status=200, content_type="application/javascript", body=open(f"{FAKE}/{name}").read())
def phone(b, name, live=live_match):
    ctx = b.new_context(viewport={"width": W, "height": 800 if W < 380 else 844}, is_mobile=True, has_touch=True,
                        reduced_motion="reduce", service_workers="block")
    ctx.expose_binding("__fb", srv.handler)   # bewusst ohne SKIP_WHO: hier wird die Frage geprüft
    ctx.route("**/vendor/firebase/*.js", route_fake)
    ctx.route("https://api.openligadb.de/**", live)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    return ctx, pg
def vis(pg, s): return pg.locator(s).is_visible()
def txt(pg, s): return (pg.text_content(s) or "").strip()
def who_pick(pg, name):
    pg.locator("#zugBody .tipp-person", has_text=name).first.click(); pg.wait_for_timeout(600)
def close_sheet(pg):
    for _ in range(3):
        if vis(pg, "#sheet"): pg.click("#sheetNext"); pg.wait_for_timeout(400)
def server_picks(code):
    for path, d in srv.docs.items():
        if path.startswith(f"groups/{code}/comps/") and path.count("/") == 3:
            r = json.loads(d["s"]).get("round")
            return r["picks"] if r else []
    return []
def stub_share(pg): pg.evaluate("Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.__shared = d.text; } })")

P = [{"id": f"p{i+1}", "name": n, "color": c, "active": True, "guest": False}
     for i, (n, c) in enumerate(zip(["Betzmeister", "Cousin", "Demharter M.", "Emilio", "Schaufi", "Schubi", "Flo"],
                                    ["#c8102e", "#1f6fb2", "#c88a0c", "#7b3fa0", "#0f8a6b", "#d4572a", "#3d5a80"]))]   # 7, damit nach 4 Drehs noch kein Finale ansteht

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])
    ctxA, A = phone(b, "A")
    A.goto(URL); A.wait_for_timeout(400)
    day = A.evaluate("""(() => { const d = new Date(); if (d.getHours() < 6) d.setDate(d.getDate() - 1);
        return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })()""")
    root = {"version": 2, "activeId": "c1", "settings": {"sound": False, "vibrate": False}, "admin": None,
            "competitions": [{"id": "c1", "name": "FCA-Spieltage", "createdAt": now - 864e5 * 30, "fca": True, "players": P,
                              "round": None, "rounds": [], "pending": [], "debts": [], "tipp": None, "tippArchive": [],
                              "presence": {"day": day, "ids": [x["id"] for x in P]}}]}
    A.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); A.reload(); A.wait_for_timeout(900)
    A.click('.tab[data-tab="squad"]'); A.wait_for_timeout(200)
    A.locator("#groupActions .btn", has_text="Gemeinsam starten").click()
    A.wait_for_url("**/?g=*", timeout=15000); A.wait_for_timeout(1500)
    code = A.url.split("?g=")[1]
    A.click("#groupSheetActions .sheet-undo"); A.wait_for_timeout(300)
    A.click('.tab[data-tab="game"]'); A.wait_for_timeout(500)

    # 1) Erstes Tippspiel: Frage „Wer bist du?“, danach eigener Name oben mit „Du“
    A.click("#tippBar"); A.wait_for_timeout(400)
    check("Erstes Tippspiel fragt „Wer bist du?“", vis(A, "#zugSheet") and txt(A, "#zugTitle") == "Wer bist du?" and txt(A, "#zugLabel") == "Tippspiel", txt(A, "#zugLabel"))
    check("Frage bietet „nur zuschauen“ an", A.locator("#zugBody .tipp-who", has_text="nur zuschauen").count() == 1)
    who_pick(A, "Betzmeister")
    first = A.locator("#tippBody .tipp-person").first.inner_text().replace("\n", " ") if vis(A, "#tippSheet") else ""
    check("Danach Tippspiel mit eigenem Namen oben („Du“)", "BETZMEISTER" in first.upper() and "Du" in first, first)
    A.click("#tippActions .sheet-next"); A.wait_for_timeout(400)
    check("Leiste: „Dein Tipp fehlt noch“", txt(A, "#tippSub") == "Dein Tipp fehlt noch" and "is-due" in (A.get_attribute("#tippBar", "class") or ""), txt(A, "#tippSub"))
    if late:
        print("Einladen-Knopf nicht geprüft (Testlauf kurz vor 6 Uhr, Anpfiff läge im nächsten Abend)")
    else:
        check("Einladen-Knopf neben der Leiste (Anpfiff in 40 Minuten, Tipps fehlen)", vis(A, "#tippInvite"))
        A.screenshot(path=os.path.join(tempfile.gettempdir(), "wer-leiste.png"))
        stub_share(A); A.click("#tippInvite"); A.wait_for_timeout(300)
        shared = A.evaluate("window.__shared") or ""
        check("Einladen: WhatsApp-Text mit Anpfiff, wer fehlt und Link", "Bitte bis zum Anpfiff tippen" in shared and "Fehlt noch: Betzmeister" in shared and f"?g={code}" in shared, shared.replace("\n", " | ")[:160])
    A.click("#tippBar"); A.wait_for_timeout(300)
    check("Zweites Öffnen fragt nicht mehr", not vis(A, "#zugSheet") and vis(A, "#tippSheet"))
    A.locator("#tippBody .tipp-person", has_text="Betzmeister").first.click(); A.wait_for_timeout(200)
    for i, a in enumerate(("FCA", "Ja", "Nein")):
        A.locator("#tippBody .tq").nth(i).locator(".tq-opt", has_text=a).first.click(); A.wait_for_timeout(60)
    A.click("#tippActions .sheet-next"); A.wait_for_timeout(300); A.click("#tippActions .sheet-next"); A.wait_for_timeout(400)
    check("Nach dem eigenen Tipp: Leiste zählt wieder", txt(A, "#tippSub") != "Dein Tipp fehlt noch", txt(A, "#tippSub"))

    # 2) B: Frage nur beim Tippspiel, nicht beim Drehen. Die Ziehung merkt sich still, wer gedreht hat (nirgends angezeigt).
    ctxB, B = phone(b, "B")
    B.goto(f"{URL}?g={code}"); B.wait_for_selector("#loading", state="hidden", timeout=10000); B.wait_for_timeout(900)
    B.click("#cta"); B.wait_for_timeout(400)
    check("„Saufen?“ fragt nicht nach dem Namen, es wird gleich gedreht", not vis(B, "#zugSheet"))
    B.wait_for_selector("#sheet:not([hidden])", timeout=15000); B.wait_for_timeout(500)
    check("Dreh von einem Handy ohne Namen: ohne Angabe gespeichert", "by" not in server_picks(code)[-1], json.dumps(server_picks(code)[-1]))
    close_sheet(B); A.wait_for_timeout(1500); close_sheet(A)
    B.click("#tippBar"); B.wait_for_timeout(400)
    check("B: erstes Tippspiel fragt", vis(B, "#zugSheet") and txt(B, "#zugLabel") == "Tippspiel")
    who_pick(B, "Cousin")
    if vis(B, "#tippSheet"): B.click("#tippActions .sheet-next"); B.wait_for_timeout(300)
    B.click("#cta"); B.wait_for_selector("#sheet:not([hidden])", timeout=15000); B.wait_for_timeout(400)
    check("Danach: Ziehung von B mit „gedreht von Cousin“ gespeichert", server_picks(code)[-1].get("by") == "p2", json.dumps(server_picks(code)[-1]))
    check("Ergebnisfenster zeigt nicht, wer gedreht hat", "Cousin" not in txt(B, "#sheetMeta") + txt(B, "#sheetQuip") or txt(B, "#sheetName") == "Cousin")
    close_sheet(B); A.wait_for_timeout(1500); close_sheet(A)
    A.click("#cta"); A.wait_for_selector("#sheet:not([hidden])", timeout=15000); A.wait_for_timeout(400)
    check("A: Ziehung mit „gedreht von Betzmeister“ gespeichert", server_picks(code)[-1].get("by") == "p1", json.dumps(server_picks(code)[-1]))
    close_sheet(A); B.wait_for_timeout(1500); close_sheet(B)

    # 3) Handy ohne Besitzer: beim Tippspiel „Niemand, nur zuschauen“ wählen, danach keine Frage mehr
    ctxC, C = phone(b, "C")
    C.goto(f"{URL}?g={code}"); C.wait_for_selector("#loading", state="hidden", timeout=10000); C.wait_for_timeout(900)
    C.click("#tippBar"); C.wait_for_timeout(400)
    tags = C.locator("#zugBody .tipp-person", has_text="Betzmeister").inner_text().replace("\n", " ")
    check("„Wer bist du?“: Betzmeister und Cousin haben ein anderes Handy", "anderes Handy" in tags and "anderes Handy" in C.locator("#zugBody .tipp-person", has_text="Cousin").inner_text(), tags)
    C.locator("#zugBody .tipp-who", has_text="nur zuschauen").click(); C.wait_for_timeout(600)
    first = C.locator("#tippBody .tipp-person").first.inner_text() if vis(C, "#tippSheet") else ""
    check("Nur zuschauen: Tippspiel ohne „Du“", vis(C, "#tippSheet") and "Du" not in first, first.replace("\n", " "))
    cousin = C.locator("#tippBody .tipp-person", has_text="Cousin")
    demi = C.locator("#tippBody .tipp-person", has_text="Demharter")
    check("Cousin (eigenes Handy, noch kein Tipp): „fehlt noch“ statt „Tippen“, Demharter (ohne Handy): „Tippen“",
          "fehlt noch" in cousin.inner_text() and "is-other" in (cousin.get_attribute("class") or "") and "Tippen" in demi.inner_text(), cousin.inner_text().replace("\n", " ") + " | " + demi.inner_text().replace("\n", " "))
    C.click("#tippActions .sheet-next"); C.wait_for_timeout(300)
    C.click("#tippBar"); C.wait_for_timeout(300)
    check("Herumgereicht: keine zweite Frage", not vis(C, "#zugSheet"))
    C.click("#tippActions .sheet-next"); C.wait_for_timeout(300)

    # 4) Statistik ohne „Am Rad“ (auf Daniels Wunsch wieder entfernt, 07.12.2026)
    A.click('.tab[data-tab="stats"]'); A.wait_for_timeout(400)
    check("Statistik zeigt nicht, wer gedreht hat", "Am Rad" not in A.locator("#view-stats").inner_text() and A.locator("#spinners").count() == 0)
    A.click('.tab[data-tab="squad"]'); A.wait_for_timeout(300)
    check("Kader: „Das bin ich“ nennt Tippspiel", "Betzmeister" in txt(A, "#meInfo") and "Tippspiel" in txt(A, "#meInfo"), txt(A, "#meInfo")[:90])
    A.click('.tab[data-tab="game"]'); A.wait_for_timeout(300)
    check("Kein waagrechtes Überlaufen (Leiste mit Einladen-Knopf)", not A.evaluate("document.documentElement.scrollWidth > window.innerWidth"))

    # 5) Ohne Gruppe: „Das bin ich“ im Kader, Auflösung „Du lagst richtig“
    ctxD, D = phone(b, "D", live=live_none)
    D.goto(URL); D.wait_for_timeout(300)
    D.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); D.reload(); D.wait_for_timeout(900)
    D.click('.tab[data-tab="squad"]'); D.wait_for_timeout(200)
    D.click("#meBtn"); D.wait_for_timeout(300)
    check("Kader: „Das bin ich“ öffnet die Auswahl", vis(D, "#zugSheet") and txt(D, "#zugLabel") == "Dieses Handy", txt(D, "#zugLabel"))
    who_pick(D, "Emilio")
    D.click('.tab[data-tab="game"]'); D.wait_for_timeout(300)
    D.click("#tippBar"); D.wait_for_timeout(300)
    check("Ohne Gruppe keine Frage, eigener Name oben", not vis(D, "#zugSheet") and "EMILIO" in D.locator("#tippBody .tipp-person").first.inner_text().upper())
    D.locator("#tippBody .tipp-person").first.click(); D.wait_for_timeout(200)
    for i, a in enumerate(("FCA", "Ja", "Nein")):
        D.locator("#tippBody .tq").nth(i).locator(".tq-opt", has_text=a).first.click(); D.wait_for_timeout(60)
    D.click("#tippActions .sheet-next"); D.wait_for_timeout(300)
    # Zwei andere tippen auch (Handy wird weitergegeben): Cousin daneben, Schaufi richtig
    for name, first_answer in (("Cousin", "Gegner"), ("Schaufi", "FCA")):
        D.locator("#tippBody .tipp-person", has_text=name).first.click(); D.wait_for_timeout(200)
        for i, a in enumerate((first_answer, "Ja", "Nein")):
            D.locator("#tippBody .tq").nth(i).locator(".tq-opt", has_text=a).first.click(); D.wait_for_timeout(60)
        D.click("#tippActions .sheet-next"); D.wait_for_timeout(300)
    D.click("#tippActions .sheet-undo"); D.wait_for_timeout(150); D.click("#tippActions .sheet-undo"); D.wait_for_timeout(400)   # Tipps zu
    D.locator(".tres").first.locator(".tres-opts .mini-btn", has_text="FCA").click(); D.wait_for_timeout(500)
    check("Auflösung: „Du lagst richtig.“", vis(D, "#revealSheet") and txt(D, "#revealBody .rv-me") == "Du lagst richtig.", txt(D, "#revealBody .rv-me"))
    right = D.locator("#revealBody .rv-group.is-right").inner_text().upper() if D.locator("#revealBody .rv-group.is-right").count() else ""
    wrong = D.locator("#revealBody .rv-group.is-wrong").inner_text().upper() if D.locator("#revealBody .rv-group.is-wrong").count() else ""
    check("Auflösung zeigt weiter die Tipps der anderen (wer richtig, wer daneben)", "EMILIO" in right and "SCHAUFI" in right and "COUSIN" in wrong, f"richtig: {right[:60]} | daneben: {wrong[:60]}")
    D.screenshot(path=os.path.join(tempfile.gettempdir(), "wer-aufloesung.png"))
    D.click("#revealActions .sheet-next"); D.wait_for_timeout(400)
    if not vis(D, "#tippSheet"): D.click("#tippBar"); D.wait_for_timeout(300)   # das Tippspiel-Fenster ist meist noch offen
    table = D.locator("#tippBody .tipp-table").inner_text().upper() if D.locator("#tippBody .tipp-table").count() else ""
    check("Nach dem Anpfiff: Tabelle mit allen Tipps wie bisher", all(n in table for n in ("EMILIO", "COUSIN", "SCHAUFI")), table.replace("\n", " ")[:120])
    check("Keine Seitenfehler", not errors, "; ".join(errors[:3]))
    b.close()
print(f"\n{results.count(True)} von {len(results)} Prüfungen bestanden")
sys.exit(0 if results and all(results) else 1)
