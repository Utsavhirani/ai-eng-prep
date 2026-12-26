"""Merge spoken answers from data/_draft/say-*.json into the interview files.

Run from the site folder:  python tools/merge_say.py 8 [7 5 ...]
Each draft is {"q-08-101": {"say": "...", "must": [0, 2]}, ...}. Prints missing items and style problems.
"""
import json
import re
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
drafts = {}
for p in sorted((DATA / "_draft").glob("say-*.json")):
    drafts.update(json.loads(p.read_text(encoding="utf-8")))

for mod in sys.argv[1:]:
    path = DATA / "interview" / f"m{int(mod):02d}.json"
    raw = path.read_bytes().decode("utf-8")
    data = json.loads(raw)
    done, missing, notes = 0, [], []
    for n, it in enumerate(data["items"]):
        if it["type"] not in ("question", "scenario"):
            continue
        d = drafts.get(it["id"])
        if d:
            new = {}
            for k, v in it.items():
                if k in ("say", "must"):
                    continue
                if k == "answer":
                    new["say"], new["must"] = d["say"].strip(), sorted(d["must"])
                new[k] = v
            it = data["items"][n] = new
        if not it.get("say"):
            missing.append(it["id"])
            continue
        done += 1
        words = len(it["say"].split())
        if words > (125 if it["type"] == "scenario" else 85):
            notes.append(f"{it['id']}: {words} words")
        if re.search(r"\*\*|^\s*(?:[-*#]|\d+\.) |```|[→×≈≤≥]", it["say"], re.M):
            notes.append(f"{it['id']}: formatting or symbols")
    out = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    path.write_bytes((out.replace("\n", "\r\n") if "\r\n" in raw else out).encode("utf-8"))
    print(f"Module {mod}: {done} spoken answers, {len(missing)} missing {missing or ''}")
    for x in notes:
        print("  " + x)
