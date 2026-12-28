"""Merge Explain drafts into data/explain/ and list the pages in data/manifest.json.

Run from the repository root:  python tools/merge_explain.py <module number>

Drafts live in data/_draft/explain/:
  3.1.4.md            an Explain page; the file name is the sub-topic id
  basics.vectors.md   a Basics page; the part after "basics." is its id
  3.1.4.gap.html      figure "gap" of page 3.1.4, placed in the text with [[figure:gap]] on its own line

A draft can start with header lines, then a blank line:
  title: ...          Basics pages only (required)
  first: id, id       pages that help to know first (sub-topic or Basics ids)

Pages without a draft are kept as they are.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA, DRAFT = ROOT / "data", ROOT / "data" / "_draft" / "explain"


def read(path, default=None):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def write(path, obj):
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def draft_page(path):
    text = path.read_text(encoding="utf-8").strip()
    page = {}
    while m := re.match(r"(title|first):[ \t]*(.+)\n+", text):
        page[m[1]] = m[2].strip() if m[1] == "title" else [x.strip() for x in m[2].split(",")]
        text = text[m.end():]
    page["body"] = text
    figures = {f.name[len(path.stem) + 1:-5]: f.read_text(encoding="utf-8").strip() for f in sorted(DRAFT.glob(path.stem + ".*.html"))}
    if figures:
        page["figures"] = figures
    return page


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    module = str(int(sys.argv[1]))
    syllabus, manifest = read(DATA / "syllabus.json"), read(DATA / "manifest.json")
    order = [s["id"] for m in syllabus["modules"] if m["id"] == module for t in m["topics"] for s in t["subtopics"]]
    target = f"explain/m{int(module):02d}.json"
    pages = read(DATA / target, {"pages": {}})["pages"]
    basics = read(DATA / "explain" / "basics.json", {"pages": {}})["pages"]
    for path in sorted(DRAFT.glob("*.md")):
        if path.stem.startswith("basics."):
            basics[path.stem[7:]] = draft_page(path)
        elif path.stem in order:
            pages[path.stem] = draft_page(path)
        else:
            sys.exit(f"{path.name}: not a sub-topic of module {module}")
    pages = {i: pages[i] for i in order if i in pages}
    write(DATA / target, {"module": module, "pages": pages})
    write(DATA / "explain" / "basics.json", {"pages": basics})
    manifest["basics"] = "explain/basics.json"
    manifest["modules"][module].update(explain=target, explained=list(pages))
    write(DATA / "manifest.json", manifest)
    print(f"{len(pages)}/{len(order)} explained, {len(basics)} Basics. Missing: {', '.join(i for i in order if i not in pages) or 'none'}")


if __name__ == "__main__":
    main()
