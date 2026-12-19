# Alle Tests auf einmal, lokal und in den automatischen Tests auf GitHub (.github/workflows/tests.yml).
# Start im Projektordner: "python3 tests/alle.py" (startet den Webserver auf Port 8080 selbst, falls er nicht läuft).
# Nur einzelne Tests: "python3 tests/alle.py gaeste saldo". Ein Browser-Test, der scheitert, läuft einmal neu
# (die Tests arbeiten mit festen Wartezeiten); scheitert er zweimal, gilt er als gescheitert.
import os, socket, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = ["pruefung", "tippspiel", "abgleich", "rad", "statistik", "zug"]
BROWSER = ["zwei_handys", "tipps", "paten", "joker", "veraltet", "nurtippen", "nachtrag", "gastrunde", "saldo", "gaeste", "sicherung", "neue_fassung", "zug", "wer", "verlauf", "vorab"]

def port_open(port):
    with socket.socket() as s:
        s.settimeout(0.5)
        return s.connect_ex(("localhost", port)) == 0

def run(cmd, timeout):
    t0 = time.time()
    try:
        p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=timeout)
        return p.returncode == 0, (p.stdout or "") + (p.stderr or ""), time.time() - t0
    except subprocess.TimeoutExpired as e:
        out = (e.stdout or b"").decode() if isinstance(e.stdout, bytes) else (e.stdout or "")
        return False, out + f"\nAbgebrochen nach {timeout} s", time.time() - t0

def main():
    only = set(sys.argv[1:])
    server = None
    if not port_open(8080):
        server = subprocess.Popen([sys.executable, "-m", "http.server", "8080"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            if port_open(8080): break
            time.sleep(0.1)
    failed, flaky = [], []
    try:
        jobs = [(n, ["node", f"tests/{n}.mjs"], 300, False) for n in NODE] + [(n, [sys.executable, f"tests/{n}.py"], 900, True) for n in BROWSER]
        for name, cmd, timeout, retry in jobs:
            if only and name not in only: continue
            ok, out, secs = run(cmd, timeout)
            if not ok and retry:
                print(f"…    {name}: gescheitert, zweiter Versuch", flush=True)
                ok, out2, secs2 = run(cmd, timeout)
                if ok:
                    flaky.append(name)
                    first = [l for l in out.splitlines() if l.startswith("FEHLER") or "Error" in l][:6]
                    print("\n".join("      erster Versuch: " + l for l in first), flush=True)
                    out = out2
                else: out = out + "\n----- zweiter Versuch -----\n" + out2
                secs += secs2
            summary = next((l for l in reversed(out.strip().splitlines()) if "bestanden" in l or "FEHLER" in l), "")
            print(f"{'ok  ' if ok else 'FEHLER'} {name} ({secs:.0f} s) {summary.strip()}", flush=True)
            if not ok:
                failed.append(name)
                print("\n".join("      " + l for l in out.strip().splitlines()[-40:]), flush=True)
    finally:
        if server: server.terminate()
    if flaky: print("Erst im zweiten Versuch bestanden:", ", ".join(flaky))
    print("Alle Tests bestanden" if not failed else f"Gescheitert: {', '.join(failed)}")
    sys.exit(1 if failed else 0)

main()
