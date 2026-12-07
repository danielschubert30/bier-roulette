# Zugfahrt mit zwei Handys: starten, „Wer bist du?“, Biere gleichzeitig zählen, Quiz, Wer würde eher, Verspätungs-Tipp, Mäxchen, beenden.
# Start: im Projektordner "python3 -m http.server 8080", dann "python3 tests/zug.py" (W=360 für schmale Handys).
import json, time, sys, os, tempfile
from datetime import datetime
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
    ok = bool(ok); results.append(ok)
    print(("ok   " if ok else "FEHLER ") + name + (f"  ({info})" if info else ""), flush=True)

def route_fake(route):
    name = route.request.url.split("/")[-1].split("?")[0]
    route.fulfill(status=200, content_type="application/javascript", body=open(f"{FAKE}/{name}").read())
# Alle Meldungen mitschreiben (sie lösen sich gegenseitig ab)
TOASTS = """addEventListener('DOMContentLoaded', () => { window.__toasts = [];
  const t = document.getElementById('toast');
  new MutationObserver(() => { if (!t.hidden && t.textContent) window.__toasts.push(t.textContent); }).observe(t, {attributes: true, childList: true, characterData: true, subtree: true}); });"""

def phone(b, name):
    w = int(os.environ.get("W", "390"))
    ctx = b.new_context(viewport={"width": w, "height": 800 if w <= 360 else 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                        reduced_motion="reduce", service_workers="block")
    ctx.expose_binding("__fb", srv.handler)
    ctx.add_init_script(SKIP_WHO)   # „Wer bist du?“ nicht fragen (prüft tests/wer.py)
    ctx.route("**/vendor/firebase/*.js", route_fake)
    ctx.route("https://api.openligadb.de/**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="[]"))
    ctx.add_init_script(TOASTS)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    pg.on("console", lambda m: errors.append(f"{name} console: {m.text}") if m.type == "error" and "ERR_" not in m.text and "Failed to load resource" not in m.text and "vibrate" not in m.text else None)
    return ctx, pg

def vis(pg, s): return pg.locator(s).is_visible()
def txt(pg, s): return (pg.text_content(s) or "").replace("\xa0", " ").strip()
def toasts(pg): return pg.evaluate("window.__toasts || []")
def clear_toasts(pg): pg.evaluate("window.__toasts = []")
def chips(pg):   # Biere je Person auf der Vorrats-Karte
    return pg.evaluate("""Object.fromEntries([...document.querySelectorAll('.z-counts .chip')].map(c =>
        [[...c.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(), +c.querySelector('.chip-no').textContent]))""")
def left(pg): return int(pg.locator(".z-big strong").inner_text())
def bilanz(pg):  # Name → [Bier, Quiz, Tipp, Mäxchen]
    out = {}
    for r in pg.locator(".z-table .z-row:not(.z-row-head)").all():
        cells = [c.inner_text().strip() for c in r.locator(":scope > span").all()]
        out[cells[0]] = [int(x) for x in cells[1:]]
    return out
def sheet_btn(pg, text): pg.locator("#zugActions button", has_text=text).click(); pg.wait_for_timeout(250)

P = [{"id": f"p{i+1}", "name": n, "color": c, "active": True, "guest": False}
     for i, (n, c) in enumerate(zip(["Betzmeister", "Cousin", "Demharter M.", "Emilio", "Schaufi", "Schubi"],
                                    ["#c8102e", "#1f6fb2", "#c88a0c", "#7b3fa0", "#0f8a6b", "#d4572a"]))]

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])
    ctxA, A = phone(b, "A")
    ctxB, B = phone(b, "B")
    A.goto(URL); A.wait_for_timeout(400)
    root = {"version": 2, "activeId": "c1", "settings": {"sound": False, "vibrate": False}, "admin": None,
            "competitions": [{"id": "c1", "name": "FCA-Spieltage", "createdAt": now - 864e5 * 30, "fca": True, "players": P,
                              "round": None, "rounds": [], "pending": [], "debts": [], "tipp": None, "tippArchive": []}]}
    A.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); A.reload(); A.wait_for_timeout(900)
    A.click('.tab[data-tab="squad"]'); A.wait_for_timeout(200)
    A.locator("#groupActions .btn", has_text="Gemeinsam starten").click()
    A.wait_for_url("**/?g=*", timeout=15000); A.wait_for_timeout(800)
    code = A.url.split("?g=")[1]
    A.click("#groupSheetActions .sheet-undo"); A.wait_for_timeout(300)
    B.goto(f"{URL}?g={code}"); B.wait_for_selector("#loading", state="hidden", timeout=10000); B.wait_for_timeout(900)
    if vis(B, "#connectSheet"): B.keyboard.press("Escape")
    def server(): return srv.comp(code)[0]
    def trip(): return server().get("trip")

    # 1) A startet die Fahrt: Ziel, 20 Bier, Mitfahrer Schubi, Cousin, Emilio
    A.click('.tab[data-tab="trip"]'); A.wait_for_timeout(300)
    check("Reiter „Zug“ ohne Fahrt: Knopf „Zugfahrt starten“", vis(A, ".z-start") and not vis(A, "#zugSheet"))
    A.click(".z-start"); A.wait_for_timeout(300)
    A.fill("#zugBody input[type=text]", "Bochum")
    A.locator(".z-step-btn", has_text="+20").click(); A.wait_for_timeout(100)
    for n in ["Betzmeister", "Demharter M.", "Schaufi"]:
        A.locator("#zugBody .presence-list label", has_text=n).locator(".switch").click(); A.wait_for_timeout(60)
    A.screenshot(path=f"{OUT}/z-1-start.png")
    sheet_btn(A, "Los geht")
    check("Nach dem Start fragt A: „Wer bist du?“", vis(A, "#zugSheet") and txt(A, "#zugTitle") == "Wer bist du?", txt(A, "#zugTitle"))
    A.locator("#zugBody .tipp-person", has_text="Schubi").click(); A.wait_for_timeout(300)
    t = trip()
    check("Fahrt liegt auf dem Server: Ziel, Vorrat, 3 Mitfahrer", t and t["name"] == "Bochum" and sum(s["n"] for s in t["supply"].values()) == 20
          and sorted(t["members"]) == ["p2", "p4", "p6"], json.dumps(t)[:200] if t else "keine")
    check("A: „Du bist Schubi“", "Schubi" in txt(A, ".z-me"), txt(A, ".z-me"))
    check("Merker nur auf dem Gerät, je Gruppe", A.evaluate(f"localStorage.getItem('fca-bier-roulette:me:{code}')") == "p6")
    B.wait_for_timeout(1500)
    check("B bekommt die Meldung „Zugfahrt gestartet“", any("Zugfahrt gestartet nach Bochum" in x for x in toasts(B)), str(toasts(B)))
    B.click('.tab[data-tab="trip"]'); B.wait_for_timeout(300)
    check("B fragt beim Öffnen des Reiters: „Wer bist du?“", vis(B, "#zugSheet") and txt(B, "#zugTitle") == "Wer bist du?")
    B.locator("#zugBody .tipp-person", has_text="Cousin").click(); B.wait_for_timeout(300)
    check("B: „Du bist Cousin“, jedes Handy hat seine eigene Ansicht", "Cousin" in txt(B, ".z-me") and "Schubi" in txt(A, ".z-me"))

    # 2) Biere zählen, auch gleichzeitig
    A.locator(".z-cta").click(); A.wait_for_timeout(150); A.locator(".z-cta").click(); A.wait_for_timeout(150)
    B.locator(".z-cta").click(); B.wait_for_timeout(1800); A.wait_for_timeout(600)
    check("A sieht 17 übrig, Schubi 2, Cousin 1", left(A) == 17 and chips(A).get("Schubi") == 2 and chips(A).get("Cousin") == 1, f"{left(A)} {chips(A)}")
    check("B sieht dasselbe", left(B) == 17 and chips(B).get("Schubi") == 2 and chips(B).get("Cousin") == 1, f"{left(B)} {chips(B)}")
    check("Knopf unten zeigt die eigenen Biere", "Schubi: 2 Biere" in txt(A, ".z-cta-sub") and "Cousin: 1 Bier" in txt(B, ".z-cta-sub"), txt(A, ".z-cta-sub") + " | " + txt(B, ".z-cta-sub"))
    A.locator(".z-cta").click(); B.locator(".z-cta").click()   # gleichzeitig
    A.wait_for_timeout(2500); B.wait_for_timeout(1500)
    check("Gleichzeitig getippt: beide Biere bleiben (15 übrig)", left(A) == 15 and left(B) == 15 and len(trip()["beers"]) == 5, f"A {left(A)} B {left(B)} Server {len(trip()['beers'])}")
    # Emilio hat kein Handy: A zählt für ihn
    A.locator(".z-links .link-btn", has_text="Für andere zählen").click(); A.wait_for_timeout(250)
    A.locator(".z-beer-row", has_text="Emilio").locator(".mini-btn", has_text="+1").click(); A.wait_for_timeout(200)
    sheet_btn(A, "Fertig"); B.wait_for_timeout(1500)
    check("Für andere zählen: Emilio 1 Bier, auch auf B", chips(B).get("Emilio") == 1 and left(B) == 14, str(chips(B)))
    A.locator(".z-links .link-btn", has_text="Mein letztes zurück").click(); A.wait_for_timeout(1500); B.wait_for_timeout(800)
    check("Mein letztes zurück: Schubi wieder 2, auf beiden", chips(A).get("Schubi") == 2 and chips(B).get("Schubi") == 2 and left(B) == 15, f"{chips(A)} {chips(B)}")

    # 3) FCA-Quiz: alle antworten auf dem eigenen Handy, Emilio über A, aufgelöst wenn alle durch sind
    A.locator(".z-tile", has_text="FCA-Quiz").click(); A.wait_for_timeout(250)
    sheet_btn(A, "Erste Frage")
    q = trip()["qs"][trip()["cur"]["quiz"]]
    check("Quizfrage steht im gemeinsamen Stand", q["kind"] == "quiz" and len(q["a"]) == 4 and not q.get("end"), q["q"])
    opts_a = A.locator("#zugBody .z-opt").all_inner_texts()
    B.wait_for_timeout(1500)
    check("B: Punkt am Reiter und Meldung „Neue Quizfrage“", vis(B, "#tripDot") and any("Neue Quizfrage" in x for x in toasts(B)), str(toasts(B)[-2:]))
    A.locator("#zugBody .z-opt", has_text=q["a"][0]).first.click(); A.wait_for_timeout(250)        # Schubi richtig
    A.locator("#zugBody .tipp-person", has_text="Emilio").click(); A.wait_for_timeout(200)
    check("Für Emilio antworten: „Antwort von Emilio“", "Emilio" in txt(A, ".z-asline"), txt(A, ".z-asline"))
    A.locator("#zugBody .z-opt", has_text=q["a"][1]).first.click(); A.wait_for_timeout(250)        # Emilio falsch
    check("Danach wieder Schubi (Handy geht zurück)", "Schubi" in txt(A, ".z-asline") and "2 von 3" in A.locator("#zugBody").inner_text())
    sheet_btn(A, "Fertig")
    B.locator(".z-tile", has_text="FCA-Quiz").click(); B.wait_for_timeout(250)
    opts_b = B.locator("#zugBody .z-opt").all_inner_texts()
    check("Gleiche Reihenfolge der Antworten auf A und B", opts_a == opts_b, f"{opts_a} | {opts_b}")
    clear_toasts(A)
    B.locator("#zugBody .z-opt", has_text=q["a"][2]).first.click(); B.wait_for_timeout(1800); A.wait_for_timeout(800)   # Cousin falsch, letzter
    body = B.locator("#zugBody").inner_text().replace("\n", " ")
    check("B: sofort aufgelöst, Schubi verteilt 3 Schlucke", "Auflösung" in txt(B, "#zugLabel") and "verteilt 3 Schlucke" in body and "Emilio" in body, body[:200])
    check("A: Meldung „Quiz aufgelöst“ mit richtiger Antwort", any("Quiz aufgelöst" in x and q["a"][0] in x for x in toasts(A)), str(toasts(A)))
    check("B: Punkt am Reiter wieder weg", not vis(B, "#tripDot"))
    sheet_btn(B, "Fertig")
    check("Bilanz: Schubi 1 richtige Antwort", bilanz(A).get("Schubi", [0, 0])[1] == 1 and bilanz(B).get("Cousin", [0, 0])[1] == 0, str(bilanz(A)))

    # 4) Wer würde eher: B startet, alle stimmen ab, Cousin bekommt 2 Stimmen
    B.locator(".z-tile", has_text="Wer würde").click(); B.wait_for_timeout(250)
    sheet_btn(B, "Erste Frage")
    B.locator("#zugBody .z-opt", has_text="Cousin").click(); B.wait_for_timeout(1500)
    A.click('.tab[data-tab="stats"]'); A.wait_for_timeout(300)
    check("A auf anderem Reiter: Punkt an „Zug“", vis(A, "#tripDot"))
    A.click('.tab[data-tab="trip"]'); A.wait_for_timeout(300)
    check("Kachel zeigt „du fehlst noch“", "du fehlst noch" in A.locator(".z-tile", has_text="Wer würde").inner_text())
    A.locator(".z-tile", has_text="Wer würde").click(); A.wait_for_timeout(250)
    A.locator("#zugBody .z-opt", has_text="Cousin").click(); A.wait_for_timeout(250)
    A.locator("#zugBody .tipp-person", has_text="Emilio").click(); A.wait_for_timeout(200)
    A.locator("#zugBody .z-opt", has_text="Schubi").click(); A.wait_for_timeout(1500)
    body = A.locator("#zugBody").inner_text().replace("\n", " ").replace("\xa0", " ")
    A.screenshot(path=f"{OUT}/z-2-wwe.png")
    check("Wer würde eher: Cousin trinkt 2 Schlucke", "Cousin trinkt 2 Schlucke" in body, body[:200])
    sheet_btn(A, "Fertig")
    B.wait_for_timeout(1000)
    check("B sieht das Ergebnis im offenen Fenster", "Cousin trinkt 2 Schlucke" in B.locator("#zugBody").inner_text().replace("\n", " ").replace("\xa0", " "))
    sheet_btn(B, "Fertig")

    # 4b) Aussetzen: Emilio (ohne Handy) setzt beim Quiz aus, Cousin (B) bei Wer würde eher
    A.locator(".z-tile", has_text="FCA-Quiz").click(); A.wait_for_timeout(250)
    check("Auflösungsseite hat „Ich setze aus“", A.locator("#zugBody .link-btn", has_text="Ich setze aus").count() == 1)
    sheet_btn(A, "Nächste Frage")
    q2 = trip()["qs"][trip()["cur"]["quiz"]]
    A.locator("#zugBody .tipp-person", has_text="Emilio").click(); A.wait_for_timeout(200)
    A.locator("#zugBody .link-btn", has_text="Emilio setzt aus").click(); A.wait_for_timeout(400)
    body = A.locator("#zugBody").inner_text().replace("\n", " ")
    check("Emilio setzt aus: in der Liste markiert, Zähler 0 von 2", "setzt aus" in A.locator("#zugBody .tipp-person.is-out").inner_text().lower() and "0 von 2" in body, body[:160])
    check("Auf dem Server: Emilio setzt beim Quiz aus", list(trip()["out"]["quiz"]) == ["p4"], str(trip().get("out")))
    A.locator("#zugBody .z-opt", has_text=q2["a"][0]).first.click(); A.wait_for_timeout(300)
    sheet_btn(A, "Fertig")
    B.wait_for_timeout(1200)
    B.locator(".z-tile", has_text="FCA-Quiz").click(); B.wait_for_timeout(250)
    B.locator("#zugBody .z-opt", has_text=q2["a"][1]).first.click(); B.wait_for_timeout(1500)
    check("Ohne Emilio aufgelöst, sobald Schubi und Cousin geantwortet haben", "Auflösung" in txt(B, "#zugLabel") and trip()["qs"][q2["id"]].get("end"), txt(B, "#zugLabel"))
    sheet_btn(B, "Fertig")
    B.locator(".z-tile", has_text="Wer würde").click(); B.wait_for_timeout(250)
    B.locator("#zugBody .link-btn", has_text="Ich setze aus").click(); B.wait_for_timeout(400)
    check("B setzt bei Wer würde eher aus: Hinweis mit „Wieder mitspielen“", vis(B, "#zugBody .z-out") and "Wieder mitspielen" in txt(B, "#zugBody .z-out"), txt(B, "#zugBody .z-out") if vis(B, "#zugBody .z-out") else "")
    sheet_btn(B, "Fertig")
    check("Kachel auf B: „du setzt aus“", "du setzt aus" in B.locator(".z-tile", has_text="Wer würde").inner_text())
    A.wait_for_timeout(1200); clear_toasts(B)
    A.locator(".z-tile", has_text="Wer würde").click(); A.wait_for_timeout(250)
    sheet_btn(A, "Nächste Frage")
    opts = [x.strip() for x in A.locator("#zugBody .z-opt").all_inner_texts()]
    check("Cousin steht nicht zur Wahl", opts == ["Emilio", "Schubi"] and "0 von 2" in A.locator("#zugBody").inner_text(), str(opts))
    B.wait_for_timeout(1500)
    check("B: kein Punkt und keine Meldung zur neuen Frage", not vis(B, "#tripDot") and not any("Wer würde eher" in x for x in toasts(B)), str(toasts(B)))
    A.locator("#zugBody .z-opt", has_text="Emilio").click(); A.wait_for_timeout(250)
    A.locator("#zugBody .tipp-person", has_text="Emilio").click(); A.wait_for_timeout(200)
    A.locator("#zugBody .z-opt", has_text="Schubi").click(); A.wait_for_timeout(1200)
    A.screenshot(path=f"{OUT}/z-2b-aussetzen.png")
    check("Ohne Cousin aufgelöst", "Auflösung" in txt(A, "#zugLabel"), txt(A, "#zugLabel"))
    sheet_btn(A, "Fertig")
    B.locator(".z-tile", has_text="Wer würde").click(); B.wait_for_timeout(250)
    B.screenshot(path=f"{OUT}/z-2c-aussetzen-b.png")
    B.locator("#zugBody .z-out .mini-btn", has_text="Wieder mitspielen").click(); B.wait_for_timeout(1500)
    check("B spielt wieder mit", trip()["out"]["wwe"] == {} and not vis(B, "#zugBody .z-out"), str(trip().get("out")))
    sheet_btn(B, "Fertig")

    # 5) Verspätungs-Tipp: A trägt Station ein, beide tippen verdeckt, B löst auf
    plan = datetime.fromtimestamp((now + 40 * MIN) / 1000).strftime("%H:%M")
    A.locator(".z-card-head .mini-btn", has_text="+ Station").click(); A.wait_for_timeout(200)
    A.fill("#zugBody input[type=text]", "Ulm Hbf")
    A.fill("#zugBody input[type=time]", plan)
    sheet_btn(A, "Eintragen")
    A.locator("#zugBody .z-quick-btn").nth(2).click(); A.wait_for_timeout(100)    # +10
    sheet_btn(A, "Tipp abgeben")
    sheet_btn(A, "Fertig")
    B.wait_for_timeout(1500)
    check("B: Station mit Hinweis „Tippen“", "Ulm Hbf" in txt(B, ".z-stops") and B.locator(".z-stop.is-due").count() == 1, txt(B, ".z-stops"))
    B.locator(".z-stop", has_text="Ulm Hbf").click(); B.wait_for_timeout(250)
    lst = B.locator("#zugBody .tipp-people").inner_text().replace("\n", " ")
    check("Fremde Tipps bleiben verdeckt", "getippt" in lst and "+10" not in lst, lst)
    B.locator("#zugBody .z-quick-btn").nth(4).click(); B.wait_for_timeout(100)    # +20
    sheet_btn(B, "Tipp abgeben")
    sheet_btn(B, "Fertig")
    stops = trip()["stops"]
    s1 = list(stops.values())[0]
    check("Beide Tipps auf dem Server", {k: v["m"] for k, v in s1["tips"].items()} == {"p6": 10, "p2": 20}, str(s1["tips"]))
    clear_toasts(A)
    B.locator(".z-stop", has_text="Ulm Hbf").click(); B.wait_for_timeout(250)
    B.locator("#zugBody .link-btn", has_text="Jetzt auflösen").click(); B.wait_for_timeout(150)
    B.locator("#zugBody .link-btn", has_text="auflösen?").click(); B.wait_for_timeout(1800); A.wait_for_timeout(600)
    body = B.locator("#zugBody").inner_text().replace("\n", " ").replace("\xa0", " ").lower()
    B.screenshot(path=f"{OUT}/z-3-station.png")
    check("Früh angekommen = pünktlich: Schubi am nächsten, Cousin trinkt", "pünktlich" in body and "am nächsten" in body and "schubi" in body.split("am weitesten")[0] and "cousin" in body.split("am weitesten")[1], body[:200])
    check("A: Meldung „Ulm Hbf: Pünktlich. Am nächsten: Schubi.“", any("Ulm Hbf" in x and "Schubi" in x for x in toasts(A)), str(toasts(A)))
    sheet_btn(B, "Fertig")
    check("Bilanz: Schubi 1 Tipp-Treffer", bilanz(A).get("Schubi", [0, 0, 0])[2] == 1, str(bilanz(A)))

    # 6) Mäxchen auf A (wird herumgereicht), Niederlage landet in der gemeinsamen Bilanz
    A.locator(".z-tile", has_text="Mäxchen").click(); A.wait_for_timeout(250)
    A.locator("#zugBody .tipp-person", has_text="Schubi").click(); A.locator("#zugBody .tipp-person", has_text="Emilio").click()
    sheet_btn(A, "Los")
    check("Mäxchen: Schubi fängt an", txt(A, "#zugTitle") == "Schubi ist dran", txt(A, "#zugTitle"))
    sheet_btn(A, "Würfeln")
    check("Würfel als Bild, nur ansagen was höher ist", A.locator("#zugBody .z-die").count() == 2 and A.locator(".z-ann-btn").count() == 21)
    A.locator(".z-ann-btn", has_text="Mäxchen").click(); A.wait_for_timeout(200)
    check("Handy an Emilio, Würfel verdeckt", txt(A, "#zugTitle") == "Handy an Emilio" and A.locator("#zugBody .z-die").count() == 0)
    sheet_btn(A, "Emilio hat das Handy")
    sheet_btn(A, "Aufdecken")
    verdict = txt(A, ".z-verdict")
    A.screenshot(path=f"{OUT}/z-4-maex.png")
    check("Aufgedeckt mit Verlierer", txt(A, "#zugTitle") in ("Gelogen!", "Echtes Mäxchen!") and "trinkt" in verdict, txt(A, "#zugTitle") + " | " + verdict)
    sheet_btn(A, "Nächste Runde")
    check("Verlierer fängt an", txt(A, "#zugTitle").startswith(("Schubi", "Emilio")) and verdict.split(" ")[0] in txt(A, "#zugTitle"))
    A.keyboard.press("Escape"); A.wait_for_timeout(200)
    B.wait_for_timeout(1500)
    mx = bilanz(B)
    check("B: Mäxchen-Niederlage in der Bilanz", sum(v[3] for v in mx.values()) == 1 and len(trip()["maex"]) == 1, str(mx))
    check("A: Kachel „Läuft auf diesem Handy“", "Läuft auf diesem Handy" in A.locator(".z-tile", has_text="Mäxchen").inner_text())

    # 7) Mitfahrer, Breite, beenden
    check("Kein waagrechtes Überlaufen (A, B)", not A.evaluate("document.documentElement.scrollWidth > window.innerWidth") and not B.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    sizes = A.evaluate("""[...document.querySelectorAll('#view-trip button')].filter(b => b.offsetParent).map(b => [b.textContent.trim().slice(0, 20), Math.round(b.getBoundingClientRect().height)]).filter(x => x[1] < 44)""")
    check("Knöpfe groß genug (mindestens 44 px hoch)", not sizes, str(sizes))
    A.evaluate("document.getElementById('view-trip').scrollTop = 0"); A.screenshot(path=f"{OUT}/z-5-zug.png")
    clear_toasts(A)
    B.locator(".z-foot .btn", has_text="Fahrt beenden").click(); B.wait_for_timeout(150)
    B.locator(".z-foot .btn", has_text="Wirklich beenden").click(); B.wait_for_timeout(1800); A.wait_for_timeout(600)
    check("Fahrt beendet: A bekommt Meldung, Bilanz bleibt stehen", any("beendet" in x for x in toasts(A)) and vis(A, ".z-start") and "letzte fahrt" in A.locator("#view-trip").inner_text().lower(), str(toasts(A)))
    check("Mäxchen auf A beendet", A.evaluate("localStorage.getItem('fca-bier-roulette:maex')") is None)
    check("Bilanz nach dem Ende: 5 Biere", sum(v[0] for v in bilanz(A).values()) == 5, str(bilanz(A)))
    print("Seitenfehler:", [e for e in errors if "Service Worker" not in e][:10])
    b.close()
ok = results.count(True)
print(f"\n{ok} von {len(results)} Prüfungen bestanden")
sys.exit(0 if ok == len(results) else 1)
