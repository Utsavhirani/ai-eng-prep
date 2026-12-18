"""Show how complete each module's content is and which module to write next.

Run from the repository root:  python tools/status.py
The last line is always "NEXT: <module number> <title>" or "NEXT: none (all modules complete)".
"""
import json
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"

# Priority order for writing content (see CONTENT_RUNBOOK.md, "Priority order and estimates").
PRIORITY = ["8", "2", "1", "7", "5", "11", "6", "10", "13", "3", "14", "9", "12", "16", "4", "15"]

syllabus = json.loads((DATA / "syllabus.json").read_text(encoding="utf-8"))
manifest = json.loads((DATA / "manifest.json").read_text(encoding="utf-8"))
modules = {m["id"]: m for m in syllabus["modules"]}


def load(rel):
    p = DATA / rel
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def status(mid):
    m = modules[mid]
    files = manifest["modules"].get(mid, {})
    learning = load(files["learning"]) if files.get("learning") else None
    interview = load(files["interview"]) if files.get("interview") else None
    subs = [s["id"] for t in m["topics"] for s in t["subtopics"]]
    written = {sid for t in (learning or {}).get("topics", {}).values() for sid in t.get("subtopics", {})}
    items = (interview or {}).get("items", [])
    topics_with_items = {i["topic"] for i in items}
    complete = all(s in written for s in subs) and all(t["id"] in topics_with_items for t in m["topics"])
    return complete, len([s for s in subs if s in written]), len(subs), len(items), len(topics_with_items), len(m["topics"])


print(f"{'Prio':<5}{'Module':<38}{'Learning':<12}{'Topics w/ items':<17}{'Items':<7}Status")
nxt = None
for rank, mid in enumerate(PRIORITY):
    complete, w, s, n, ti, t = status(mid)
    state = "complete" if complete else ("partial" if w or n else "not started")
    if not complete and nxt is None:
        nxt = mid
    print(f"{rank:<5}{mid + ' ' + modules[mid]['title'][:34]:<38}{f'{w}/{s}':<12}{f'{ti}/{t}':<17}{n:<7}{state}")
print()
print(f"NEXT: {nxt} {modules[nxt]['title']}" if nxt else "NEXT: none (all modules complete)")
