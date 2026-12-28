"""Check the content files before publishing.

Run from the site folder:  python tools/validate.py
Exits with status 1 and lists every problem if anything is wrong.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "data"
LEVELS = {"L1", "L2", "L3"}
TYPES = {"question", "scenario", "mcq", "practical"}
ID_RE = re.compile(r"^(q|p)-(\d{2})-(\d{3})$")
errors = []


def err(where, msg):
    errors.append(f"{where}: {msg}")


def load(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        err(path.relative_to(ROOT.parent), "file not found")
    except json.JSONDecodeError as e:
        err(path.relative_to(ROOT.parent), f"invalid JSON: {e}")
    return None


def need_text(where, obj, key):
    if not isinstance(obj.get(key), str) or not obj[key].strip():
        err(where, f"'{key}' must be non-empty text")


syllabus = load(ROOT / "syllabus.json") or {"modules": []}
manifest = load(ROOT / "manifest.json") or {"modules": {}}

modules, topics, subs = {}, {}, {}
for m in syllabus["modules"]:
    modules[m["id"]] = m
    for t in m["topics"]:
        if t["id"] in topics:
            err("syllabus.json", f"duplicate topic id {t['id']}")
        if t.get("target") not in LEVELS:
            err("syllabus.json", f"topic {t['id']} has bad target {t.get('target')!r}")
        topics[t["id"]] = t
        for s in t["subtopics"]:
            if s["id"] in subs:
                err("syllabus.json", f"duplicate sub-topic id {s['id']}")
            subs[s["id"]] = s

items = {}
item_files = {}
explain_pages = {}  # sub-topic or Basics id -> (file, page)
basics = {}
if manifest.get("basics"):
    basics = (load(ROOT / manifest["basics"]) or {}).get("pages") or {}
    for bid, page in basics.items():
        need_text(f"data/{manifest['basics']} {bid}", page, "title")
        explain_pages[bid] = (f"data/{manifest['basics']}", page)
for mod_id, files in manifest.get("modules", {}).items():
    if mod_id not in modules:
        err("manifest.json", f"module {mod_id} is not in the syllabus")
        continue

    # ---- Learning ----
    if files.get("learning"):
        where = f"data/{files['learning']}"
        data = load(ROOT / files["learning"])
        if data is not None:
            if str(data.get("module")) != mod_id:
                err(where, f"'module' should be \"{mod_id}\"")
            for tid, t in (data.get("topics") or {}).items():
                if tid not in topics:
                    err(where, f"unknown topic {tid}")
                    continue
                if tid.split(".")[0] != mod_id:
                    err(where, f"topic {tid} belongs to module {tid.split('.')[0]}")
                for sid, body in (t.get("subtopics") or {}).items():
                    if sid not in subs or not sid.startswith(tid + "."):
                        err(where, f"{sid} is not a sub-topic of {tid}")
                    if not isinstance(body, str) or not body.strip():
                        err(where, f"{sid} is empty")
                    elif "#/q/" in body or "#/interview" in body:
                        err(where, f"{sid} links to the Interview section; Learning must not")
                if "#/q/" in (t.get("intro") or ""):
                    err(where, f"{tid} intro links to the Interview section; Learning must not")

    # ---- Explain ----
    if files.get("explain") or files.get("explained"):
        where = f"data/{files.get('explain')}"
        data = load(ROOT / str(files.get("explain"))) or {}
        if str(data.get("module")) != mod_id:
            err(where, f"'module' should be \"{mod_id}\"")
        if list(data.get("pages") or {}) != files.get("explained"):
            err(where, "its page ids must match 'explained' in manifest.json, in the same order")
        for sid, page in (data.get("pages") or {}).items():
            if sid not in subs or sid.split(".")[0] != mod_id:
                err(where, f"{sid} is not a sub-topic of module {mod_id}")
            explain_pages[sid] = (where, page)

    # ---- Interview ----
    if files.get("interview"):
        where = f"data/{files['interview']}"
        data = load(ROOT / files["interview"])
        if data is None:
            continue
        if str(data.get("module")) != mod_id:
            err(where, f"'module' should be \"{mod_id}\"")
        for n, it in enumerate(data.get("items") or []):
            iid = it.get("id", f"#{n}")
            w = f"{where} {iid}"
            m = ID_RE.match(str(it.get("id", "")))
            if not m:
                err(w, "id must look like q-08-031 (questions, scenarios, MCQs) or p-02-007 (practicals)")
            elif int(m.group(2)) != int(mod_id):
                err(w, f"id says module {int(m.group(2))} but the file is module {mod_id}")
            if iid in items:
                err(w, f"duplicate id (also in {item_files[iid]})")
            items[iid] = it
            item_files[iid] = where

            if it.get("topic") not in topics:
                err(w, f"unknown topic {it.get('topic')!r}")
            elif it["topic"].split(".")[0] != mod_id:
                err(w, f"topic {it['topic']} is not in module {mod_id}")
            if it.get("level") not in LEVELS:
                err(w, f"level must be one of {sorted(LEVELS)}")
            t = it.get("type")
            if t not in TYPES:
                err(w, f"type must be one of {sorted(TYPES)}")
            need_text(w, it, "prompt")
            if t == "practical" and m and m.group(1) != "p":
                err(w, "practical ids start with p-")
            if t != "practical" and m and m.group(1) != "q":
                err(w, "non-practical ids start with q-")

            if t == "mcq":
                opts = it.get("options")
                if not isinstance(opts, list) or len(opts) < 2:
                    err(w, "MCQ needs at least 2 options")
                else:
                    for k, o in enumerate(opts):
                        if not isinstance(o, dict) or not str(o.get("text", "")).strip():
                            err(w, f"option {k} needs 'text'")
                    c = it.get("correct")
                    if not isinstance(c, int) or not 0 <= c < len(opts):
                        err(w, f"'correct' must be an option index 0–{len(opts) - 1}")
            else:
                need_text(w, it, "answer")
                if not it.get("checklist"):
                    err(w, "needs a checklist")
            if t == "practical":
                need_text(w, it, "brief")
                tl = it.get("time_limit_min")
                if tl is not None and (not isinstance(tl, (int, float)) or tl <= 0):
                    err(w, "time_limit_min must be a positive number")
                if not isinstance(it.get("meta", {}), dict):
                    err(w, "meta must be an object of label: value")

            # Spoken answers: 'say' and 'must' come together, on questions and scenarios only.
            if "say" in it or "must" in it:
                if t not in ("question", "scenario"):
                    err(w, "'say' and 'must' are only for questions and scenarios")
                need_text(w, it, "say")
                must, n_checks = it.get("must"), len(it.get("checklist") or [])
                if not isinstance(must, list) or not 2 <= len(must) <= 4 or len(set(map(str, must))) != len(must):
                    err(w, "'must' needs 2 to 4 different checklist positions")
                elif not all(type(i) is int and 0 <= i < n_checks for i in must):
                    err(w, f"'must' positions must be between 0 and {n_checks - 1}")

            for c in it.get("checklist") or []:
                if not isinstance(c, str) or not c.strip():
                    err(w, "checklist entries must be non-empty text")
            for ref in it.get("learn") or []:
                if ref not in subs and ref not in topics:
                    err(w, f"learn ref {ref} is not a topic or sub-topic id")

# Explain pages: links and figures must resolve, and they never link to Interview.
for pid, (where, page) in explain_pages.items():
    w = f"{where} {pid}"
    need_text(w, page, "body")
    body = page.get("body") or ""
    if "#/q/" in body or "#/interview" in body:
        err(w, "links to the Interview section; Explain must not")
    for ref in page.get("first") or []:
        if ref not in explain_pages:
            err(w, f"'first' names {ref}, which has no Explain page")
    for ref in re.findall(r"\(#/explain/([^)\s]+)\)", body):
        ok = ref[7:] in basics if ref.startswith("basics/") else ref in explain_pages and ref not in basics
        if not ok:
            err(w, f"links to {ref}, which has no Explain page")
    for ref in re.findall(r"\(#/learn/([^)\s]+)\)", body):
        parts = ref.split("/")
        if parts[0] not in topics or (len(parts) > 1 and parts[1] not in subs):
            err(w, f"links to unknown Learning section {ref}")
    used, have = set(re.findall(r"^\[\[figure:([\w-]+)\]\]$", body, re.M)), set(page.get("figures") or {})
    if used != have:
        err(w, f"figures used and figures defined differ: {sorted(used ^ have)}")
    if len(re.findall(r"^\?\?\?", body, re.M)) % 2:
        err(w, "a ??? block is not closed")

# Follow-ups must exist, must not point at themselves, and must not loop.
for iid, it in items.items():
    w = f"{item_files[iid]} {iid}"
    fus = it.get("followups") or []
    if len(fus) != len(set(fus)):
        err(w, "a follow-up is listed twice")
    for f in fus:
        if f == iid:
            err(w, "lists itself as a follow-up")
        elif f not in items:
            err(w, f"follow-up {f} does not exist (or its module is missing from manifest.json)")


def loops(start):
    stack, seen = [(start, [start])], set()
    while stack:
        node, path = stack.pop()
        for f in items.get(node, {}).get("followups") or []:
            if f == start:
                return path + [f]
            if f not in seen and f in items:
                seen.add(f)
                stack.append((f, path + [f]))
    return None


reported = set()
for iid in items:
    cyc = loops(iid)
    if cyc and frozenset(cyc) not in reported:
        reported.add(frozenset(cyc))
        err(item_files[iid], "follow-ups loop: " + " → ".join(cyc))

if errors:
    print(f"{len(errors)} problem(s):")
    for e in errors:
        print("  - " + e)
    sys.exit(1)

counts = {}
for it in items.values():
    counts[it["type"]] = counts.get(it["type"], 0) + 1
print(f"OK: {len(modules)} modules, {len(topics)} topics, {len(subs)} sub-topics, "
      f"{len(explain_pages)} explain pages, {len(items)} interview items ({', '.join(f'{v} {k}' for k, v in sorted(counts.items()))}).")
