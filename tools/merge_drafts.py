"""Merge draft files for one module into its Learning and Interview files.

Usage (from the site folder):  python tools/merge_drafts.py 8

Reads every data/_draft/mMM-*.json, each shaped as
  {"topics": {topicId: {"intro": str, "subtopics": {subId: str}}}, "items": [...]}
and writes data/learning/mMM.json and data/interview/mMM.json, replacing any
topics and items the drafts contain and keeping everything else.
"""
import json
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"


def main(mod):
    mm = f"{int(mod):02d}"
    drafts = sorted((DATA / "_draft").glob(f"m{mm}-*.json"))
    if not drafts:
        sys.exit(f"No drafts found for module {mod}")

    lpath, ipath = DATA / "learning" / f"m{mm}.json", DATA / "interview" / f"m{mm}.json"
    learning = json.loads(lpath.read_text(encoding="utf-8")) if lpath.exists() else {"module": str(int(mod)), "topics": {}}
    interview = json.loads(ipath.read_text(encoding="utf-8")) if ipath.exists() else {"module": str(int(mod)), "items": []}
    items = {it["id"]: it for it in interview["items"]}

    for d in drafts:
        part = json.loads(d.read_text(encoding="utf-8"))
        for tid, t in part.get("topics", {}).items():
            learning["topics"][tid] = t
        dropped = {i for i, it in items.items() if it["topic"] in part.get("topics", {})}
        for it in part.get("items", []):
            items[it["id"]] = it
            dropped.discard(it["id"])
        for i in dropped:  # items of a replaced topic that the draft no longer includes
            del items[i]
        print(f"{d.name}: {len(part.get('topics', {}))} topics, {len(part.get('items', []))} items")

    def order(it):
        # Topic, then level (L1 < L2 < L3), then id: the order items appear in the app.
        return ([int(x) for x in it["topic"].split(".")], it["level"], it["id"])

    learning["topics"] = dict(sorted(learning["topics"].items(), key=lambda kv: [int(x) for x in kv[0].split(".")]))
    interview["items"] = sorted(items.values(), key=order)
    lpath.write_text(json.dumps(learning, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    ipath.write_text(json.dumps(interview, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {lpath.name} ({len(learning['topics'])} topics) and {ipath.name} ({len(interview['items'])} items)")

    # Register the module in the manifest so the site loads it.
    mpath = DATA / "manifest.json"
    manifest = json.loads(mpath.read_text(encoding="utf-8"))
    key = str(int(mod))
    entry = {"learning": f"learning/m{mm}.json", "interview": f"interview/m{mm}.json"}
    if manifest["modules"].get(key) != entry:
        manifest["modules"][key] = entry
        manifest["modules"] = dict(sorted(manifest["modules"].items(), key=lambda kv: int(kv[0])))
        mpath.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Added module {key} to manifest.json")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "8")
