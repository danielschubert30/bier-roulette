# Gäste aufräumen (Daniel, 07.12.2026): Wer als Gast eine Saison lang (365 Tage) nicht da war, verschwindet aus dem Kader.
# Die Statistik bleibt; wird er wieder eingetragen, bekommt er seine alte Kennung zurück. Von Hand löschen geht weiterhin.
# Seit 1.17.0: Stammspieler lassen sich wieder zum Gast machen (zweimal „Gast“ tippen).
# Start: im Projektordner "python3 -m http.server 8080", dann "python3 tests/gaeste.py" (W=360 für schmale Handys).
import json, os, sys, time
from datetime import date, timedelta
from playwright.sync_api import sync_playwright

URL, KEY = "http://localhost:8080/", "fca-bier-roulette:v1"
results, errors = [], []
def check(name, ok, info=""):
    results.append(bool(ok))
    print(("ok   " if ok else "FEHLER ") + name + (f"  ({info})" if info else ""), flush=True)
def vis(pg, s): return pg.locator(s).is_visible()
def txt(pg, s): return (pg.text_content(s) or "").strip()

now = int(time.time() * 1000)
day = lambda back: (date.today() - timedelta(days=back)).isoformat()
ms = lambda back: now - back * 864e5

P = [{"id": f"p{i+1}", "name": n, "color": c, "active": True, "guest": False}
     for i, (n, c) in enumerate(zip(["Betzmeister", "Cousin", "Demharter M.", "Emilio"], ["#c8102e", "#1f6fb2", "#c88a0c", "#7b3fa0"]))]
G = [
    {"id": "galt", "name": "Hansi", "color": "#3d5a80", "active": False, "guest": True, "addedAt": ms(500)},     # zuletzt vor 400 Tagen da
    {"id": "gneu", "name": "Maxi", "color": "#5e35b1", "active": False, "guest": True, "addedAt": ms(200)},     # vor 30 Tagen da
    {"id": "gohne", "name": "Paul", "color": "#00838f", "active": False, "guest": True},                        # alter Gast ohne Datum, nie da
    {"id": "grunde", "name": "Düdo", "color": "#827717", "active": False, "guest": True, "addedAt": ms(500)},  # steht im Topf der laufenden Runde
]
pot = lambda ids: [{k: p[k] for k in ("id", "name", "color", "active", "guest")} for p in P + G if p["id"] in ids]
old_round = {"id": "rold", "startedAt": ms(400), "pot": pot(["p1", "p2", "p3", "galt"]),
             "picks": [{"id": "galt", "at": ms(400) + 60000, "absent": False, "beers": 4, "debtId": None},
                       {"id": "p3", "at": ms(400) + 120000, "absent": False, "beers": 3, "debtId": None}],
             "final": {"a": "p1", "b": "p2", "first": "p1", "shots": [], "winner": "p1", "loser": "p2", "endedAt": ms(400) + 180000, "forfeit": False, "postponed": False, "beers": 2}}
cur_round = {"id": "rcur", "startedAt": ms(400), "pot": pot(["p1", "p2", "p3", "p4", "grunde"]), "picks": [], "final": None}
root = {"version": 2, "activeId": "c1", "settings": {"sound": False, "vibrate": False}, "admin": None,
        "competitions": [{"id": "c1", "name": "Vatertagstour", "createdAt": ms(600), "fca": False, "players": P + G,
                          "round": cur_round, "rounds": [old_round], "pending": [], "debts": [], "tipp": None, "tippArchive": [],
                          "presence": None, "presenceLog": {day(400): ["p1", "p2", "p3", "galt"], day(30): ["p1", "p2", "gneu"]}}]}

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": int(os.environ.get("W", "390")), "height": 844}, is_mobile=True, has_touch=True,
                        reduced_motion="reduce", service_workers="block")
    ctx.route("https://api.openligadb.de/**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="[]"))
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(300)
    pg.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); pg.reload(); pg.wait_for_timeout(900)
    toast = txt(pg, "#toast")
    saved = lambda: json.loads(pg.evaluate(f"localStorage.getItem('{KEY}')"))["competitions"][0]
    c = saved()
    ids = [x["id"] for x in c["players"]]
    check("Gast, der 400 Tage nicht da war, ist aus dem Kader", "galt" not in ids, str(ids))
    check("Meldung nennt ihn und sagt, dass die Statistik bleibt", "Hansi" in toast and "Statistik bleibt" in toast, toast)
    check("Gast von vor 30 Tagen bleibt", "gneu" in ids)
    check("Gast in der laufenden Runde bleibt", "grunde" in ids)
    paul = next((x for x in c["players"] if x["id"] == "gohne"), None)
    check("Älterer Gast ohne Datum bleibt und wird ab heute gezählt", paul is not None and abs(paul.get("addedAt", 0) - now) < 120000, json.dumps(paul))
    check("Stammspieler bleiben alle", all(x in ids for x in ("p1", "p2", "p3", "p4")))

    pg.click('.tab[data-tab="stats"]'); pg.click("#rangeAll"); pg.wait_for_timeout(300)
    check("Statistik (Gesamt) zeigt den entfernten Gast weiter", "HANSI" in pg.locator("#table").inner_text().upper())

    # Wieder eingetragen: alte Kennung und Farbe, Statistik läuft weiter
    pg.click('.tab[data-tab="squad"]'); pg.wait_for_timeout(200)
    pg.click("#roleGuest"); pg.fill("#nameInput", "hansi"); pg.click("#addBtn"); pg.wait_for_timeout(400)
    back = next((x for x in saved()["players"] if x["name"].lower() == "hansi"), None)
    check("Wieder eingetragen: alte Kennung und Farbe", back is not None and back["id"] == "galt" and back["color"] == "#3d5a80", json.dumps(back))
    row = pg.locator("#guestRoster li", has_text="hansi").first.inner_text().replace("\n", " ") if pg.locator("#guestRoster li", has_text="hansi").count() else ""
    check("Kader zeigt seine alte Statistik (1× dran)", "1× dran" in row, row)

    # Von Hand löschen geht weiterhin
    rm = pg.locator("#guestRoster li", has_text="Maxi").locator(".icon-btn")
    rm.click(); pg.wait_for_timeout(150); rm.click(); pg.wait_for_timeout(400)
    check("Von Hand löschen geht weiterhin", "gneu" not in [x["id"] for x in saved()["players"]])

    # Am selben Tag nicht noch einmal: neu eingetragener Hansi bleibt (wurde gerade eben hinzugefügt)
    pg.reload(); pg.wait_for_timeout(900)
    check("Neu eingetragener Gast bleibt nach dem Neustart", "galt" in [x["id"] for x in saved()["players"]])

    # Stammspieler wieder zum Gast machen (1.17.0, Wunsch 19.12.2026: Gäste aus Versehen aufgenommen)
    pg.click('.tab[data-tab="squad"]'); pg.wait_for_timeout(200)
    pg.locator("#guestRoster li", has_text="Paul").locator(".mini-btn", has_text="Aufnehmen").click(); pg.wait_for_timeout(400)
    paul = next(x for x in saved()["players"] if x["id"] == "gohne")
    check("Aufnehmen: Paul ist Stammspieler", not paul["guest"], json.dumps(paul))
    down = pg.locator("#roster li", has_text="Paul").locator(".player-down")
    down.click(); pg.wait_for_timeout(150)
    check("Erstes Tippen fragt nach („Gast?“)", txt(pg, "#roster li.has-down .player-down.is-armed") == "Gast?" and not next(x for x in saved()["players"] if x["id"] == "gohne")["guest"])
    pg.screenshot(path=os.path.join(os.environ.get("TMPDIR", "/tmp"), "gaeste-kader.png"))
    down.click(); pg.wait_for_timeout(400)
    paul = next(x for x in saved()["players"] if x["id"] == "gohne")
    check("Zweites Tippen: Paul ist wieder Gast, gleiche Kennung, ab heute gezählt", paul["guest"] and not paul["active"] and abs(paul.get("addedAt", 0) - time.time() * 1000) < 120000, json.dumps(paul))
    check("Paul steht bei den Gästen", pg.locator("#guestRoster li", has_text="Paul").count() == 1 and pg.locator("#roster li", has_text="Paul").count() == 0)
    em = pg.locator("#roster li", has_text="Emilio").locator(".player-down")
    em.click(); pg.wait_for_timeout(150); em.click(); pg.wait_for_timeout(400)
    c = saved()
    emi = next(x for x in c["players"] if x["id"] == "p4")
    check("Emilio (in der laufenden Runde, heute nicht eingetragen) wird Gast und verlässt die Runde ohne Schuld",
          emi["guest"] and "p4" not in [x["id"] for x in c["round"]["pot"]] and not c["debts"] and "ohne Bierschuld" in txt(pg, "#toast"), txt(pg, "#toast"))
    sizes = pg.evaluate("""[...document.querySelectorAll('#roster button')].filter(b => b.offsetParent).map(b => Math.round(b.getBoundingClientRect().height)).filter(h => h < 44)""")
    check("Knöpfe im Kader mindestens 44 px hoch", not sizes, str(sizes))
    check("Kein waagrechtes Überlaufen", not pg.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    check("Keine Seitenfehler", not errors, "; ".join(errors[:3]))
    b.close()
print(f"\n{results.count(True)} von {len(results)} Prüfungen bestanden")
sys.exit(0 if results and all(results) else 1)
