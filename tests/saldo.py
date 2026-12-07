# Bier-Saldo seit 1.13.1: geholt − Schnitt × Anzahl Holen + verpasst (das Spielergebnis bleibt). Anwesenheit je Abend wird gemerkt
# (presenceLog); für ältere Abende zählen alle Stammspieler der Runde außer denen, die an dem Abend als fehlend gezogen wurden.
# Start: im Projektordner "python3 -m http.server 8080", dann "python3 tests/saldo.py".
import json, os, re, sys
from playwright.sync_api import sync_playwright

URL, KEY = "http://localhost:8080/", "fca-bier-roulette:v1"
results = []
def check(name, ok, info=""):
    results.append(bool(ok))
    print(("ok   " if ok else "FEHLER ") + name + (f"  ({info})" if info else ""), flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(**({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}), args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": int(os.environ.get("W", "390")), "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, reduced_motion="reduce", service_workers="block")
    ctx.route("https://api.openligadb.de/**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="[]"))
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e) + " @ " + (e.stack or "")[:600]))
    pg.goto(URL); pg.wait_for_timeout(300)
    t = pg.evaluate("""(() => { const at = (back) => { const d = new Date(); if (d.getHours() < 6) d.setDate(d.getDate() - 1); d.setDate(d.getDate() - back); d.setHours(20, 0, 0, 0); return d.getTime(); };
        const key = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
        const n = new Date(); if (n.getHours() < 6) n.setDate(n.getDate() - 1);
        return { d1: at(7), d2: at(3), k2: key(at(3)), today: key(n.getTime()) }; })()""")
    P = [{"id": i, "name": n, "color": c, "active": True, "guest": False} for i, n, c in [("pa", "Anton", "#c8102e"), ("pb", "Berta", "#1f6fb2"), ("pc", "Carl", "#c88a0c"), ("pd", "Dora", "#7b3fa0"), ("pe", "Emil", "#0f8a6b"), ("pf", "Fritz", "#d4572a")]]
    G = {"id": "gg", "name": "Gustl", "color": "#5b8c2a", "active": False, "guest": True}
    pot = P + [G]
    d1, d2 = t["d1"], t["d2"]
    picks = [
        {"id": "pd", "at": d1 + 60000, "absent": True, "beers": None, "debtId": "dd1"},     # Dora fehlt an Abend 1
        {"id": "pa", "at": d1 + 120000, "absent": False, "beers": 3, "debtId": None},
        {"id": "pb", "at": d1 + 180000, "absent": False, "beers": 3, "debtId": None},
        {"id": "pc", "at": d2 + 60000, "absent": False, "beers": 5, "debtId": None},
        {"id": "gg", "at": d2 + 120000, "absent": False, "beers": 5, "debtId": None},
    ]
    debts = [{"id": "dd1", "playerId": "pd", "at": d1 + 60000, "roundId": "r1", "reason": "pick", "name": "Dora", "color": "#7b3fa0", "settledAt": d2 + 180000, "beers": 6}]
    root = {"version": 2, "activeId": "c1", "settings": {"sound": False, "vibrate": False}, "admin": None,
            "competitions": [{"id": "c1", "name": "FCA-Spieltage", "createdAt": d1 - 864e5, "fca": False, "players": pot,
                              "round": {"id": "r1", "startedAt": d1, "pot": pot, "picks": picks, "final": None},
                              "rounds": [], "pending": [], "debts": debts, "tipp": None, "tippArchive": [],
                              "presence": {"day": t["today"], "ids": ["pa", "pb", "pc"]},
                              "presenceLog": {t["k2"]: ["pa", "pb", "pc", "pd", "gg"]}}]}
    pg.evaluate(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(root))})"); pg.reload(); pg.wait_for_timeout(800)
    saved = json.loads(pg.evaluate(f"localStorage.getItem('{KEY}')"))["competitions"][0]
    check("Anwesenheit von heute wird gemerkt", saved.get("presenceLog", {}).get(t["today"]) == ["pa", "pb", "pc"], json.dumps(saved.get("presenceLog")))
    pg.click('.tab[data-tab="stats"]'); pg.wait_for_timeout(400)
    rows = {}
    for r in pg.locator("#saldo .s-row").all():
        cells = [c.strip() for c in r.inner_text().split("\n") if c.strip()]
        rows[" ".join(cells[:-3])] = cells[-3:]
    print(rows)
    # Abend 1 (ohne Liste): Anton und Berta holen je 5 (Dora fehlt: volle Runde 6). Abend 2 (Liste ohne Emil und Fritz):
    # Carl, Gustl und Dora (Schuld) holen je 5 (volle Runde 7). Schnitt 6,6. Verpasst: Dora 2, Emil 3, Fritz 3.
    # Saldo = geholt − 6,6 × Anzahl + verpasst.
    exp = {"Anton": ["5", "6,6", "−1,6"], "Berta": ["5", "6,6", "−1,6"], "Carl": ["5", "6,6", "−1,6"], "Dora": ["5", "6,6", "+0,4"], "Gustl": ["5", "6,6", "−1,6"],
           "Emil": ["0", "0,0", "+3,0"], "Fritz": ["0", "0,0", "+3,0"]}
    ok = all(any(k.upper() in n.upper() for n in rows) for k in exp)
    for k, v in exp.items():
        got = next((rows[n] for n in rows if k.upper() in n.upper()), None)
        check(f"{k}: geholt {v[0]}, Soll {v[1]}, Saldo {v[2]}", got == v, str(got))
    head = pg.locator("#saldo .s-head").inner_text().replace("\n", " ")
    check("Spalten Geholt / Soll / Saldo", "GEHOLT" in head.upper() and "SOLL" in head.upper(), head)
    names = " | ".join(rows.keys())
    check("Verpasste Biere stehen am Namen", "2 verpasst" in names and "3 verpasst" in names, names)
    champ = next((rows[n] for n in rows if "ANTON" in n.upper()), None)
    pg.locator("#saldo").scroll_into_view_if_needed(); pg.locator("#saldo").screenshot(path=os.path.join(__import__("tempfile").gettempdir(), "saldo.png"))
    print("Seitenfehler:", errors[:5])
    b.close()
print(f"\n{results.count(True)} von {len(results)} Prüfungen bestanden")
sys.exit(0 if results and all(results) else 1)
