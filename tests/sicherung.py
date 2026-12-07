# Datensicherung (1.14.0, Durchsicht 07.12.2026): herunterladen, einspielen, automatische Kopie vor dem Löschen.
# Teil 1 ein Handy ohne Gruppe, Teil 2 zwei Handys: A setzt aus Versehen zurück, B holt den Stand mit seiner automatischen Kopie zurück.
# Start: im Projektordner "python3 -m http.server 8080", dann "python3 tests/sicherung.py" (W=360 für schmale Handys).
import json, os, sys, tempfile, time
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
                        reduced_motion="reduce", service_workers="block", accept_downloads=True)
    ctx.expose_binding("__fb", srv.handler)
    ctx.add_init_script(SKIP_WHO)   # „Wer bist du?“ nicht fragen (prüft tests/wer.py)
    ctx.route("**/vendor/firebase/*.js", route_fake)
    ctx.route("https://api.openligadb.de/**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="[]"))
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    return ctx, pg
def vis(pg, s): return pg.locator(s).is_visible()
def txt(pg, s): return (pg.text_content(s) or "").strip()
def squad(pg): pg.click('.tab[data-tab="squad"]'); pg.wait_for_timeout(250)
def confirm(pg): pg.click("#groupSheetActions .sheet-next"); pg.wait_for_timeout(500)
def reset(pg):
    pg.click("#resetBtn"); pg.wait_for_timeout(150); pg.click("#resetBtn"); pg.wait_for_timeout(500)

P = [{"id": f"p{i+1}", "name": n, "color": c, "active": True, "guest": False}
     for i, (n, c) in enumerate(zip(["Betzmeister", "Cousin", "Demharter M.", "Emilio"], ["#c8102e", "#1f6fb2", "#c88a0c", "#7b3fa0"]))]
pot = [{k: p[k] for k in ("id", "name", "color", "active", "guest")} for p in P]
def done(rid, back, w, l):
    t = now - back * 864e5
    return {"id": rid, "startedAt": t, "pot": pot, "picks": [{"id": x, "at": t + 60000 * (i + 1), "absent": False, "beers": 4, "debtId": None} for i, x in enumerate([q["id"] for q in P if q["id"] not in (w, l)])],
            "final": {"a": w, "b": l, "first": w, "shots": [{"by": w, "aim": "L", "dive": "R", "result": "goal", "at": t + 4e5}], "winner": w, "loser": l, "endedAt": t + 5e5, "forfeit": False, "postponed": False, "beers": 4}}
def comp(cid, name, rounds, fca):
    return {"id": cid, "name": name, "createdAt": now - 864e5 * 60 + len(cid), "fca": fca, "players": P, "round": None, "rounds": rounds,
            "pending": [], "debts": [], "tipp": None, "tippArchive": [], "presence": None}
ROOT = {"version": 2, "activeId": "c1", "settings": {"sound": False, "vibrate": False}, "admin": None,
        "competitions": [comp("c1", "FCA-Spieltage", [done("r1", 20, "p1", "p2"), done("r2", 10, "p3", "p1")], True), comp("c2", "Vatertagstour", [done("r3", 30, "p2", "p4")], False)]}

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])

    # ---------- Teil 1: ein Handy ohne Gruppe ----------
    ctxL, L = phone(b, "L")
    L.goto(URL); L.wait_for_timeout(300)
    L.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(ROOT))})"); L.reload(); L.wait_for_timeout(900)
    rounds = lambda pg, key=KEY, cid="c1": len(next(c for c in json.loads(pg.evaluate(f"localStorage.getItem('{key}')"))["competitions"] if c["id"] == cid)["rounds"])
    squad(L)
    check("Ohne Kopie: kein „Zurückholen“", not vis(L, "#snapshotBtn") and "Datei" in txt(L, "#backupInfo"), txt(L, "#backupInfo"))
    with L.expect_download() as dl:
        L.click("#backupBtn")
    path = dl.value.path()
    data = json.load(open(path))
    check("Herunterladen: Datei mit beiden Meisterschaften und allen Runden", data.get("typ") == "fca-bier-roulette-sicherung"
          and [len(c["rounds"]) for c in data["competitions"]] == [2, 1] and dl.value.suggested_filename.startswith("bier-roulette-sicherung-"),
          f'{dl.value.suggested_filename}, Runden {[len(c["rounds"]) for c in data["competitions"]]}')
    file = os.path.join(tempfile.mkdtemp(), "sicherung.json")
    open(file, "w").write(json.dumps(data))

    reset(L)
    check("Zurücksetzen: Runden weg, automatische Kopie da", rounds(L) == 0 and vis(L, "#snapshotBtn") and "vor dem Zurücksetzen" in txt(L, "#backupInfo"), txt(L, "#backupInfo")[-90:])
    L.click("#snapshotBtn"); L.wait_for_timeout(300)
    check("Zurückholen fragt nach und nennt den Stand", vis(L, "#groupSheet") and "FCA-Spieltage (2 Runden)" in txt(L, "#groupText"), txt(L, "#groupText")[:120])
    confirm(L)
    check("Zurückgeholt: Runden wieder da", rounds(L) == 2 and "eingespielt" in txt(L, "#toast"), txt(L, "#toast"))

    # PIN festlegen, dann zurücksetzen (mit PIN) und die Datei einspielen (mit PIN)
    L.click("#adminSet"); L.wait_for_timeout(200)
    L.fill("#pinInput", "1234"); L.fill("#pinInput2", "1234"); L.click("#pinOk"); L.wait_for_timeout(300)
    L.reload(); L.wait_for_timeout(800); squad(L)   # nach dem Neustart ist die PIN nicht mehr frei
    reset(L)
    pin1 = vis(L, "#pinSheet")
    if pin1: L.fill("#pinInput", "1234"); L.click("#pinOk"); L.wait_for_timeout(400)
    check("Zurücksetzen fragt nach der PIN", pin1 and rounds(L) == 0)
    L.reload(); L.wait_for_timeout(800); squad(L)
    L.set_input_files("#restoreInput", file); L.wait_for_timeout(400)
    check("Einspielen fragt nach (Datei erkannt)", vis(L, "#groupSheet") and "Vatertagstour (1 Runde)" in txt(L, "#groupText"), txt(L, "#groupText")[:120])
    confirm(L)
    pin2 = vis(L, "#pinSheet")
    check("Einspielen fragt nach der PIN", pin2 and rounds(L) == 0)
    if pin2: L.fill("#pinInput", "1234"); L.click("#pinOk"); L.wait_for_timeout(400)
    check("Datei eingespielt: Runden wieder da, andere Meisterschaft unverändert", rounds(L) == 2 and rounds(L, cid="c2") == 1)
    check("Vor dem Einspielen wurde der Stand kopiert", "vor dem Einspielen" in txt(L, "#backupInfo"), txt(L, "#backupInfo")[-60:])
    bad = os.path.join(tempfile.mkdtemp(), "falsch.json"); open(bad, "w").write('{"hallo": 1}')
    L.set_input_files("#restoreInput", bad); L.wait_for_timeout(400)
    check("Falsche Datei: Meldung, nichts passiert", not vis(L, "#groupSheet") and "keine Sicherung" in txt(L, "#toast") and rounds(L) == 2, txt(L, "#toast"))
    L.click('.tab[data-tab="stats"]'); L.wait_for_timeout(300)
    check("Statistik zeigt die eingespielten Runden", "BETZMEISTER" in L.locator("#honors").inner_text().upper())
    ctxL.close()

    # ---------- Teil 2: zwei Handys, A setzt zurück, B holt es zurück ----------
    ctxA, A = phone(b, "A")
    A.goto(URL); A.wait_for_timeout(300)
    A.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(ROOT))})"); A.reload(); A.wait_for_timeout(900)
    squad(A)
    A.locator("#groupActions .btn", has_text="Gemeinsam starten").click()
    A.wait_for_url("**/?g=*", timeout=15000); A.wait_for_timeout(800)
    code = A.url.split("?g=")[1]
    A.click("#groupSheetActions .sheet-undo"); A.wait_for_timeout(300)
    GK = f"fca-bier-roulette:g:{code}"
    server_rounds = lambda: sorted(x.split("/")[-1] for x in srv.docs if x.startswith(f"groups/{code}/comps/c1/rounds/"))
    ctxB, B = phone(b, "B")
    B.goto(f"{URL}?g={code}"); B.wait_for_selector("#loading", state="hidden", timeout=10000); B.wait_for_timeout(1200)
    check("B hat beide Runden", rounds(B, GK) == 2 and server_rounds() == ["r1", "r2"], str(server_rounds()))
    squad(A); reset(A); A.wait_for_timeout(1500)
    check("A setzt zurück: Server und B ohne Runden", server_rounds() == [] and rounds(B, GK) == 0, f"Server {server_rounds()}, B {rounds(B, GK)}")
    squad(B)
    check("B hat automatisch eine Kopie von vorher", vis(B, "#snapshotBtn") and "anderen Handy gelöscht" in txt(B, "#backupInfo"), txt(B, "#backupInfo")[-80:])
    B.click("#snapshotBtn"); B.wait_for_timeout(300)
    check("Rückfrage nennt die Gruppe", "für alle Handys der Gruppe" in txt(B, "#groupText"), txt(B, "#groupText")[:160])
    confirm(B); B.wait_for_timeout(2000)
    check("Zurückgeholt: Server hat die Runden wieder", server_rounds() == ["r1", "r2"], str(server_rounds()))
    A.wait_for_timeout(1000)
    check("A sieht die Runden wieder", rounds(A, GK) == 2, str(rounds(A, GK)))
    A.click('.tab[data-tab="stats"]'); A.wait_for_timeout(300)
    check("A: Champion wieder da", vis(A, "#champPill") and txt(A, "#champPillName") != "", txt(A, "#champPillName"))
    check("Kein waagrechtes Überlaufen", not B.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    check("Keine Seitenfehler", not errors, "; ".join(errors[:3]))
    b.close()
print(f"\n{results.count(True)} von {len(results)} Prüfungen bestanden")
sys.exit(0 if results and all(results) else 1)
