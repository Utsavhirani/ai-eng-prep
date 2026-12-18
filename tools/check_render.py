"""Render a module's pages in headless Edge and check each shows a heading and no error.

Usage (from the repository root):
  python tools/check_render.py <module>          local copy (starts and stops its own server)
  python tools/check_render.py <module> --live   the published GitHub Pages site (waits for the Pages build)

Checks every topic's Interview and Learning page, plus one item of each type the module has.
Exit code 0 when every page passes, 1 otherwise.
"""
import json
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EDGE = [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe", r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"]
LIVE = "https://utsavhirani.github.io/ai-eng-prep/"
REPO = "Utsavhirani/ai-eng-prep"
BAD = ["Could not load", "That page doesn't exist", "No questions written for this topic yet", ">Error<"]


def edge():
    for e in EDGE:
        if Path(e).exists():
            return e
    sys.exit("Microsoft Edge not found.")


def dump(base, hash_):
    r = subprocess.run([edge(), "--headless=new", "--disable-gpu", "--virtual-time-budget=8000", "--dump-dom", base + hash_],
                       capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=90)
    return r.stdout


def pages(module):
    syl = json.loads((ROOT / "data" / "syllabus.json").read_text(encoding="utf-8"))
    mod = next(m for m in syl["modules"] if m["id"] == str(int(module)))
    hashes = []
    for t in mod["topics"]:
        hashes += [f"#/interview/{t['id']}", f"#/learn/{t['id']}"]
    items = json.loads((ROOT / "data" / "interview" / f"m{int(module):02d}.json").read_text(encoding="utf-8"))["items"]
    seen = set()
    for it in items:
        if it["type"] not in seen:
            seen.add(it["type"])
            hashes.append(f"#/q/{it['id']}")
    return hashes


def wait_for_pages_build():
    for _ in range(40):
        r = subprocess.run(["gh", "api", f"repos/{REPO}/pages/builds/latest", "--jq", ".status"], capture_output=True, text=True)
        status = r.stdout.strip()
        if status == "built":
            return
        print(f"Pages build: {status or r.stderr.strip()}; waiting 30 s")
        time.sleep(30)
    sys.exit("Pages build did not finish in 20 minutes.")


def check(base, hashes):
    failed = []
    for h in hashes:
        dom = dump(base, h)
        bad = [b for b in BAD if b in dom]
        ok = "<h1" in dom and not bad
        print(f"{'PASS' if ok else 'FAIL'}  {h}" + (f"  ({', '.join(bad) or 'no heading'})" if not ok else ""))
        if not ok:
            failed.append(h)
    return failed


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    module, live = sys.argv[1], "--live" in sys.argv
    hashes = pages(module)
    if live:
        wait_for_pages_build()
        failed = check(LIVE, hashes)
        if failed:  # the CDN can serve the old copy for a minute or two
            print("Retrying failed pages in 90 s (CDN cache)")
            time.sleep(90)
            failed = check(LIVE, failed)
    else:
        server = subprocess.Popen([sys.executable, "-m", "http.server", "8765"], cwd=ROOT,
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            time.sleep(1.5)
            failed = check("http://localhost:8765/", hashes)
        finally:
            server.terminate()
    print(f"\n{len(hashes) - len(failed)}/{len(hashes)} pages passed.")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
