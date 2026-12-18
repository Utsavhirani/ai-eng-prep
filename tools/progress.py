"""Progress, resume and usage log for content runs (one module at a time).

Live state lives in progress/ (git-ignored):
  progress/state.json        source of truth for the current module run (main session only writes it)
  progress/RUN.md            human-readable view of state.json, regenerated on every command
  progress/agents/<id>.md    one small log per subagent; only that subagent appends to it
  progress/archive/mMM-*.json  full record of each finished module (kept)
  progress/METRICS.md        time and token report for every finished module (kept, regenerated)
  progress/HISTORY.md        one line per finished module (kept)
  progress/sessions.jsonl    every headless session the loop ran, including limit hits (kept)

When a module finishes, `finish` archives the run and deletes RUN.md, state.json and agents/,
so the next module starts from the same clean structure.

Commands (run from the repository root):
  show                                   print RUN.md and every unfinished agent's last NEXT line
  state                                  one line: "none", "active <module>" or "blocked <module> <reason>"
  start <module>                         begin a run (refuses if one is already active)
  phase <name> start|done                phases: plan write merge review deps check publish report
  log "<text>"                           add a line to the main log
  next "<text>"                          set the NEXT STEP the next session must do (log it before doing it)
  block "<reason>" / unblock             stop the unattended loop for a human decision
  agent-new <id> --role R --phase P --task T --output F    register (or relaunch) a subagent
  agent-log <id> "<text>"                (subagent) log a finished step
  agent-next <id> "<text>"               (subagent) log the step it is about to do
  agent-done <id> --tokens N --tools N --ms N [--failed]   (main) record a subagent's reported usage
  clean-drafts                           delete data/_draft/
  finish [--commit SHA]                  archive the run, update METRICS.md and HISTORY.md, reset
  session-record <json> --started ISO --ended ISO          (loop) record one `claude -p` session
  wait-record <minutes>                  (loop) record time spent waiting for a usage limit
  metrics                                regenerate METRICS.md from the archives
"""
import argparse
import json
import re
import shutil
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
P = ROOT / "progress"
STATE, RUN, AGENTS, ARCHIVE = P / "state.json", P / "RUN.md", P / "agents", P / "archive"
PHASES = ["plan", "write", "merge", "review", "deps", "check", "publish", "report"]


def now():
    return datetime.now().astimezone().isoformat(timespec="seconds")


def parse(ts):
    return datetime.fromisoformat(ts) if ts else None


def mins(a, b):
    a, b = parse(a), parse(b)
    return (b - a).total_seconds() / 60 if a and b else 0


def fmt_min(m):
    m = round(m)
    return f"{m // 60}h {m % 60:02d}m" if m >= 60 else f"{m}m"


def fmt_tok(n):
    return f"{n / 1e6:.2f}M" if n >= 1e6 else f"{n / 1e3:.0f}k" if n >= 1e3 else str(int(n))


def load():
    return json.loads(STATE.read_text(encoding="utf-8")) if STATE.exists() else None


def save(s):
    P.mkdir(exist_ok=True)
    s["updated"] = now()
    tmp = STATE.with_suffix(".tmp")
    tmp.write_text(json.dumps(s, indent=1, ensure_ascii=False), encoding="utf-8")
    tmp.replace(STATE)
    render(s)


def need():
    s = load()
    if not s:
        sys.exit("No active run. Start one with: python tools/progress.py start <module>")
    return s


def addlog(s, text):
    s["log"].append([now(), text])


def last_next(agent_id):
    f = AGENTS / f"{agent_id}.md"
    if not f.exists():
        return ""
    lines = [l for l in f.read_text(encoding="utf-8").splitlines() if " NEXT: " in l]
    return lines[-1].split(" NEXT: ", 1)[1] if lines else ""


def render(s):
    out = [f"# Content run: Module {s['module']} ({s['title']})", ""]
    out.append(f"**Status:** {'BLOCKED: ' + s['blocked'] if s.get('blocked') else 'active'}  ")
    out.append(f"**Started:** {s['started']}  **Last update:** {s['updated']}")
    out += ["", "## NEXT STEP", "", s.get("next") or "(not set)", "", "## Phases", ""]
    for name in PHASES:
        ph = s["phases"].get(name, {})
        if ph.get("end"):
            out.append(f"- [x] {name}: {ph['start']} → {ph['end']} ({fmt_min(mins(ph['start'], ph['end']))})")
        elif ph.get("start"):
            out.append(f"- [~] {name}: started {ph['start']}")
        else:
            out.append(f"- [ ] {name}")
    out += ["", "## Agents", ""]
    if s["agents"]:
        out.append("| id | role | phase | status | launches | output | tokens | next (from its file) |")
        out.append("|---|---|---|---|---|---|---|---|")
        for i, a in s["agents"].items():
            nxt = "" if a["status"] == "done" else last_next(i)
            out.append(f"| {i} | {a['role']} | {a['phase']} | {a['status']} | {a['launches']} | {a['output']} | "
                       f"{fmt_tok(a.get('tokens', 0))} | {nxt} |")
    else:
        out.append("(none yet)")
    if s["waits"] or s["sessions"]:
        out += ["", "## Sessions and waits", ""]
        out.append(f"{len(s['sessions'])} sessions, {sum(1 for x in s['sessions'] if x['outcome'] == 'limit')} hit the usage limit, "
                   f"{fmt_min(sum(w['minutes'] for w in s['waits']))} waiting for limits.")
    out += ["", "## Log", ""] + [f"- {t}  {x}" for t, x in s["log"]]
    RUN.write_text("\n".join(out) + "\n", encoding="utf-8")


# ---------- commands ----------

def cmd_show(a):
    s = load()
    if not s:
        print("No active run.")
        return
    render(s)
    print(RUN.read_text(encoding="utf-8"))
    pending = [i for i, x in s["agents"].items() if x["status"] != "done"]
    for i in pending:
        print(f"--- unfinished agent {i}: progress/agents/{i}.md, last NEXT: {last_next(i) or '(none)'}")


def cmd_state(a):
    s = load()
    if not s and (P / "STOP").exists():  # stop requested: honoured between modules, never mid-module
        print("blocked - stop requested by progress/STOP (delete that file to allow the next module)")
        return
    print("none" if not s else f"blocked {s['module']} {s['blocked']}" if s.get("blocked") else f"active {s['module']}")


def cmd_start(a):
    if load():
        sys.exit("A run is already active: resume it (python tools/progress.py show).")
    syl = json.loads((ROOT / "data" / "syllabus.json").read_text(encoding="utf-8"))
    title = next(m["title"] for m in syl["modules"] if m["id"] == str(int(a.module)))
    AGENTS.mkdir(parents=True, exist_ok=True)
    s = {"module": str(int(a.module)), "title": title, "started": now(), "updated": now(), "next": "",
         "blocked": "", "phases": {}, "agents": {}, "log": [], "sessions": [], "waits": []}
    addlog(s, f"run started for Module {s['module']}")
    save(s)
    print(f"Started run for Module {s['module']} ({title}).")


def cmd_phase(a):
    if a.name not in PHASES:
        sys.exit(f"Unknown phase {a.name}; use one of {PHASES}")
    s = need()
    ph = s["phases"].setdefault(a.name, {})
    if a.action == "start":
        ph.setdefault("start", now())  # keep the first start if a session resumes this phase
        ph.pop("end", None)
        ph["resumes"] = ph.get("resumes", -1) + 1
        addlog(s, f"phase {a.name} start" + (f" (resume {ph['resumes']})" if ph["resumes"] else ""))
    else:
        ph.setdefault("start", now())
        ph["end"] = now()
        addlog(s, f"phase {a.name} done")
    save(s)


def cmd_log(a):
    s = need()
    addlog(s, a.text)
    save(s)


def cmd_next(a):
    s = need()
    s["next"] = a.text
    addlog(s, f"NEXT: {a.text}")
    save(s)


def cmd_block(a):
    s = need()
    s["blocked"] = a.reason
    addlog(s, f"BLOCKED: {a.reason}")
    save(s)


def cmd_unblock(a):
    s = need()
    s["blocked"] = ""
    addlog(s, "unblocked")
    save(s)


def cmd_agent_new(a):
    s = need()
    AGENTS.mkdir(parents=True, exist_ok=True)
    f = AGENTS / f"{a.id}.md"
    ag = s["agents"].get(a.id)
    if ag:
        ag["launches"] += 1
        ag["status"] = "running"
        with f.open("a", encoding="utf-8") as fh:
            fh.write(f"- {now()}  RELAUNCH (launch {ag['launches']}): resume from the last NEXT line\n")
        addlog(s, f"agent {a.id} relaunched (launch {ag['launches']})")
    else:
        s["agents"][a.id] = {"role": a.role, "phase": a.phase, "task": a.task, "output": a.output,
                             "status": "running", "launches": 1, "created": now(),
                             "tokens": 0, "tool_uses": 0, "duration_ms": 0, "runs": []}
        f.write_text(
            f"# Agent {a.id} ({a.role}, phase {a.phase})\n\n"
            f"**Task:** {a.task}  \n**Output:** {a.output}  \n**Created:** {now()}\n\n"
            "## How to resume\n\nIf the log below has entries, a previous launch was cut off. Keep what is already in the "
            "output file, redo only the step on the last NEXT line, and carry on from there.\n\n## Log\n\n"
            f"- {now()}  START (launch 1)\n", encoding="utf-8")
        addlog(s, f"agent {a.id} launched ({a.role}, {a.phase}): {a.task}")
    save(s)


def agent_append(agent_id, line):
    f = AGENTS / f"{agent_id}.md"
    if not f.exists():
        sys.exit(f"No agent file {f}; the main session must run agent-new first.")
    with f.open("a", encoding="utf-8") as fh:
        fh.write(f"- {now()}  {line}\n")


def cmd_agent_log(a):
    agent_append(a.id, a.text)


def cmd_agent_next(a):
    agent_append(a.id, f"NEXT: {a.text}")


def cmd_agent_done(a):
    s = need()
    ag = s["agents"].get(a.id)
    if not ag:
        sys.exit(f"Unknown agent {a.id}")
    ag["runs"].append({"at": now(), "tokens": a.tokens, "tool_uses": a.tools, "duration_ms": a.ms, "failed": a.failed})
    ag["tokens"] += a.tokens
    ag["tool_uses"] += a.tools
    ag["duration_ms"] += a.ms
    ag["status"] = "failed" if a.failed else "done"
    if (AGENTS / f"{a.id}.md").exists():
        agent_append(a.id, f"{'FAILED' if a.failed else 'DONE'} ({a.tokens} tokens, {a.tools} tool uses, {a.ms / 60000:.1f} min)")
    addlog(s, f"agent {a.id} {ag['status']}: {a.tokens} tokens, {a.tools} tool uses, {a.ms / 60000:.1f} min")
    save(s)


def cmd_clean_drafts(a):
    d = ROOT / "data" / "_draft"
    if d.exists():
        shutil.rmtree(d)
    s = load()
    if s:
        addlog(s, "deleted data/_draft/")
        save(s)
    print("data/_draft/ deleted.")


def content_counts(module):
    mm = f"{int(module):02d}"
    items, words = 0, 0
    ip, lp = ROOT / "data" / "interview" / f"m{mm}.json", ROOT / "data" / "learning" / f"m{mm}.json"
    if ip.exists():
        items = len(json.loads(ip.read_text(encoding="utf-8"))["items"])
    if lp.exists():
        for t in json.loads(lp.read_text(encoding="utf-8"))["topics"].values():
            words += len(t.get("intro", "").split()) + sum(len(x.split()) for x in t.get("subtopics", {}).values())
    return items, words


def cmd_finish(a):
    s = need()
    s["finished"] = now()
    s["commit"] = a.commit or ""
    s["items"], s["words"] = content_counts(s["module"])
    addlog(s, f"run finished (commit {s['commit'] or 'n/a'})")
    ARCHIVE.mkdir(parents=True, exist_ok=True)
    name = f"m{int(s['module']):02d}-{s['finished'][:10]}.json"
    (ARCHIVE / name).write_text(json.dumps(s, indent=1, ensure_ascii=False), encoding="utf-8")
    with (P / "HISTORY.md").open("a", encoding="utf-8") as fh:
        fh.write(f"- {s['finished'][:16]}  Module {s['module']} {s['title']}: {s['items']} items, {s['words']} Learning words, "
                 f"commit {s['commit'] or 'n/a'}, {fmt_min(mins(s['started'], s['finished']))} wall time\n")
    for f in (STATE, RUN):
        f.unlink(missing_ok=True)
    shutil.rmtree(AGENTS, ignore_errors=True)
    shutil.rmtree(P / "scratch", ignore_errors=True)
    write_metrics()
    print(f"Module {s['module']} archived to progress/archive/{name}; RUN.md, state.json and agents/ reset. See progress/METRICS.md.")


PROJECTS = Path.home() / ".claude" / "projects" / re.sub(r"[^A-Za-z0-9]", "-", str(ROOT))


def read_jsonl(f):
    for line in f.open(encoding="utf-8", errors="replace"):
        try:
            yield json.loads(line)
        except ValueError:
            pass


def transcript_usage(f):
    """Tokens, tool calls, denied calls and cut-off status from one Claude Code transcript file."""
    msgs, uses, denied, tools, interrupted, prompt = {}, {}, [], 0, False, ""
    for d in read_jsonl(f):
        m = d.get("message") or {}
        if not isinstance(m, dict):
            continue
        if d.get("type") == "assistant" and m.get("id") and m.get("usage"):
            msgs[m["id"]] = m["usage"]  # one message is written once per content block: count it once
        c = m.get("content")
        if isinstance(c, str):
            prompt = prompt or (c if d.get("type") == "user" else "")
            continue
        for b in c or []:
            if not isinstance(b, dict):
                continue
            t = b.get("type")
            if t == "text" and d.get("type") == "user":
                prompt = prompt or b.get("text", "")
                interrupted |= "[Request interrupted" in b.get("text", "")
            elif t == "tool_use":
                tools += 1
                inp = b.get("input") or {}
                uses[b.get("id")] = f"{b.get('name')}: {str(inp.get('command', inp))[:160]}"
            elif t == "tool_result" and b.get("is_error"):
                txt = b.get("content")
                txt = txt if isinstance(txt, str) else json.dumps(txt)
                if "has been denied" in txt or "requires approval" in txt:
                    denied.append(uses.get(b.get("tool_use_id"), "?"))
    tok = {"input": sum(u.get("input_tokens", 0) for u in msgs.values()),
           "output": sum(u.get("output_tokens", 0) for u in msgs.values()),
           "cache_read": sum(u.get("cache_read_input_tokens", 0) for u in msgs.values()),
           "cache_write": sum(u.get("cache_creation_input_tokens", 0) for u in msgs.values())}
    m = re.search(r"progress/agents/([\w.-]+)\.md", prompt)
    return {"agent": m.group(1) if m else "", "file": f.stem, "tokens": tok, "tool_calls": tools,
            "denied": denied, "interrupted": interrupted}


def find_transcript(session_id, started):
    if not PROJECTS.exists():
        return None
    if session_id and (PROJECTS / f"{session_id}.jsonl").exists():
        return PROJECTS / f"{session_id}.jsonl"
    t0 = parse(started).timestamp() - 5  # no session id (killed or stalled): the transcript created after the start
    cands = [f for f in PROJECTS.glob("*.jsonl") if f.stat().st_ctime >= t0]
    return min(cands, key=lambda f: f.stat().st_ctime) if cands else None


def classify(r):
    if r is None:
        return "error", ""
    if r.get("subtype") == "stalled":
        return "stalled", str(r.get("result", ""))
    text = str(r.get("result", "")) + " " + str(r.get("api_error_status") or "")
    if r.get("is_error") or r.get("subtype") != "success":
        if re.search(r"usage limit|rate limit|hit your limit|limit reached|429|resets", text, re.I):
            return "limit", text.strip()[:200]
        return "error", text.strip()[:200]
    return "ok", ""


def session_summary(r, started, ended):
    outcome, why = classify(r)
    tok = {"input": 0, "output": 0, "cache_read": 0, "cache_write": 0}
    models = {}
    for model, u in ((r or {}).get("modelUsage") or {}).items():
        models[model] = {"input": u.get("inputTokens", 0), "output": u.get("outputTokens", 0),
                         "cache_read": u.get("cacheReadInputTokens", 0), "cache_write": u.get("cacheCreationInputTokens", 0)}
        for k in tok:
            tok[k] += models[model][k]
    main = find_transcript((r or {}).get("session_id", ""), started)
    details = []
    if main:
        if not models:  # killed or stalled session: no result JSON, so count the main transcript itself
            tok = transcript_usage(main)["tokens"]
        details = [transcript_usage(f) for f in sorted((main.parent / main.stem / "subagents").glob("*.jsonl"))]
    return {"started": started, "ended": ended, "minutes": round(mins(started, ended), 1), "outcome": outcome, "why": why,
            "agents_detail": details, "transcript": main.stem if main else "",
            "session_id": (r or {}).get("session_id", ""), "turns": (r or {}).get("num_turns", 0),
            "cost_usd": round((r or {}).get("total_cost_usd", 0) or 0, 4), "tokens": tok, "models": models,
            "subagents": ((r or {}).get("subagent_stats") or {}).get("spawned", 0),
            "permission_denials": [str(d.get("tool_name", "")) + " " + json.dumps(d.get("tool_input", ""))[:150]
                                   for d in ((r or {}).get("permission_denials") or [])]}


def cmd_session_record(a):
    raw = Path(a.file).read_text(encoding="utf-8-sig", errors="replace").strip()
    try:
        r = json.loads(raw[raw.index("{"):]) if "{" in raw else None
    except ValueError:
        r = None
    rec = session_summary(r, a.started, a.ended)
    s = load()
    target = "active run"
    if s:
        rec["module"] = s["module"]
        s["sessions"].append(rec)
        addlog(s, f"session ended: {rec['outcome']}, {rec['minutes']} min, {fmt_tok(sum(rec['tokens'].values()))} tokens")
        save(s)
    else:  # the session may have finished a module: attach it to that archive
        arcs = sorted(ARCHIVE.glob("*.json"), key=lambda f: f.stat().st_mtime) if ARCHIVE.exists() else []
        last = json.loads(arcs[-1].read_text(encoding="utf-8")) if arcs else None
        if last and parse(last["finished"]) >= parse(a.started):
            rec["module"] = last["module"]
            last["sessions"].append(rec)
            arcs[-1].write_text(json.dumps(last, indent=1, ensure_ascii=False), encoding="utf-8")
            target = f"archive {arcs[-1].name}"
            write_metrics()
        else:
            rec["module"] = ""
            target = "no module"
    with (P / "sessions.jsonl").open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(rec["outcome"], "|", target, "|", rec["why"])


def cmd_wait_record(a):
    s = load()
    if s:
        s["waits"].append({"at": now(), "minutes": a.minutes})
        addlog(s, f"waited {a.minutes:.0f} min for the usage limit")
        save(s)


# ---------- metrics report ----------

def write_metrics():
    arcs = sorted(ARCHIVE.glob("*.json")) if ARCHIVE.exists() else []
    runs = [json.loads(f.read_text(encoding="utf-8")) for f in arcs]
    out = ["# Content generation metrics", "",
           "Regenerated by `tools/progress.py` after every finished module. Definitions:", "",
           "- **Wall time**: run start to finish, including waits and time the PC was off.",
           "- **Session time**: time `claude -p` sessions were actually running (only sessions started by `tools/run_modules.py`).",
           "- **Agent tokens**: the `total_tokens` each subagent reported when it finished. Tokens of an agent cut off by a crash, shutdown or limit are not reported, so they show up only as relaunches.",
           "- **Session tokens**: what Claude Code reported for the whole headless session (`modelUsage`), split into fresh input, output, cache writes and cache reads. Cache reads are the cheapest kind.",
           "- **API-equivalent cost**: Claude Code's `total_cost_usd` estimate. On a subscription you don't pay it; use it to compare runs.",
           "- **Waste signals**: agent relaunches, failed agents, sessions that ended in errors, phases resumed after a cut-off, permission denials.", "",
           "## Summary", "",
           "| Module | Items | Learning words | Wall | Session time | Limit waits | Sessions | Agent tokens | Session tokens (in/out/cache-w/cache-r) | API-eq. cost | Agent tokens per item | Relaunches |",
           "|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for s in runs:
        at = sum(x["tokens"] for x in s["agents"].values())
        st = {k: sum(x["tokens"][k] for x in s["sessions"]) for k in ("input", "output", "cache_write", "cache_read")}
        rel = sum(x["launches"] - 1 for x in s["agents"].values())
        out.append(f"| {s['module']} {s['title'][:28]} | {s['items']} | {s['words']} | {fmt_min(mins(s['started'], s['finished']))} | "
                   f"{fmt_min(sum(x['minutes'] for x in s['sessions']))} | {fmt_min(sum(w['minutes'] for w in s['waits']))} | "
                   f"{len(s['sessions'])} | {fmt_tok(at)} | {'/'.join(fmt_tok(v) for v in st.values())} | "
                   f"${sum(x['cost_usd'] for x in s['sessions']):.2f} | {fmt_tok(at / s['items']) if s['items'] else '-'} | {rel} |")
    for s in runs:
        out += ["", f"## Module {s['module']}: {s['title']}", "",
                f"Started {s['started']}, finished {s['finished']}, commit {s.get('commit') or 'n/a'}.", "",
                "### Phases", "", "| Phase | Start | End | Duration | Resumes | Agents | Agent tokens |", "|---|---|---|---|---|---|---|"]
        for name in PHASES:
            ph = s["phases"].get(name)
            if not ph:
                continue
            ags = [x for x in s["agents"].values() if x["phase"] == name]
            out.append(f"| {name} | {ph.get('start', '')[11:16]} | {ph.get('end', '')[11:16]} | {fmt_min(mins(ph.get('start'), ph.get('end')))} | "
                       f"{ph.get('resumes', 0)} | {len(ags)} | {fmt_tok(sum(x['tokens'] for x in ags))} |")
        out += ["", "### Agents", "", "| Agent | Role | Task | Launches | Status | Tokens | Tool uses | Minutes |", "|---|---|---|---|---|---|---|---|"]
        for i, x in s["agents"].items():
            out.append(f"| {i} | {x['role']} | {x['task'][:60]} | {x['launches']} | {x['status']} | {fmt_tok(x['tokens'])} | "
                       f"{x['tool_uses']} | {x['duration_ms'] / 60000:.0f} |")
        if s["sessions"]:
            out += ["", "### Sessions", "", "| Start | Minutes | Outcome | Turns | Subagents | In / out / cache-w / cache-r | API-eq. cost | Note |",
                    "|---|---|---|---|---|---|---|---|"]
            for x in s["sessions"]:
                t = x["tokens"]
                out.append(f"| {x['started'][:16]} | {x['minutes']} | {x['outcome']} | {x['turns']} | {x['subagents']} | "
                           f"{fmt_tok(t['input'])} / {fmt_tok(t['output'])} / {fmt_tok(t['cache_write'])} / {fmt_tok(t['cache_read'])} | "
                           f"${x['cost_usd']:.2f} | {x['why'][:60].replace('|', '/')} |")
        details = [(x["started"][11:16], a) for x in s["sessions"] for a in x.get("agents_detail", [])]
        if details:
            out += ["", "### Subagent transcripts", "",
                    "Counted from Claude Code's own transcript of every subagent launch, including launches that were cut off "
                    "(their tokens are missing from the Agents table above).", "",
                    "| Session | Agent | In / out / cache-w / cache-r | Tool calls | Denied calls | Cut off |", "|---|---|---|---|---|---|"]
            for st, a in details:
                t = a["tokens"]
                out.append(f"| {st} | {a['agent'] or a['file'][:14]} | {fmt_tok(t['input'])} / {fmt_tok(t['output'])} / "
                           f"{fmt_tok(t['cache_write'])} / {fmt_tok(t['cache_read'])} | {a['tool_calls']} | {len(a['denied'])} | "
                           f"{'yes' if a['interrupted'] else ''} |")
        cut = [a for _, a in details if a["interrupted"]]
        denials = [d for x in s["sessions"] for d in x["permission_denials"]] + [f"{a['agent']}: {d}" for _, a in details for d in a["denied"]]
        waste = [f"{sum(x['launches'] - 1 for x in s['agents'].values())} agent relaunches",
                 f"{len(cut)} cut-off subagent launches ({fmt_tok(sum(a['tokens']['output'] for a in cut))} output tokens spent by them; their saved drafts are reused)",
                 f"{sum(1 for x in s['agents'].values() if x['status'] == 'failed')} failed agents",
                 f"{sum(1 for x in s['sessions'] if x['outcome'] == 'stalled')} sessions stopped by the stall watchdog",
                 f"{sum(1 for x in s['sessions'] if x['outcome'] == 'error')} sessions ended in an error",
                 f"{sum(ph.get('resumes', 0) for ph in s['phases'].values())} phase resumes",
                 f"{len(denials)} denied tool calls"]
        out += ["", "### Waste signals", "", "- " + "; ".join(waste) + "."]
        out += [f"- Denied: `{d}`" for d in denials[:20]]
    (P / "METRICS.md").write_text("\n".join(out) + "\n", encoding="utf-8")


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    sp.add_parser("show").set_defaults(f=cmd_show)
    sp.add_parser("state").set_defaults(f=cmd_state)
    x = sp.add_parser("start"); x.add_argument("module"); x.set_defaults(f=cmd_start)
    x = sp.add_parser("phase"); x.add_argument("name"); x.add_argument("action", choices=["start", "done"]); x.set_defaults(f=cmd_phase)
    x = sp.add_parser("log"); x.add_argument("text"); x.set_defaults(f=cmd_log)
    x = sp.add_parser("next"); x.add_argument("text"); x.set_defaults(f=cmd_next)
    x = sp.add_parser("block"); x.add_argument("reason"); x.set_defaults(f=cmd_block)
    sp.add_parser("unblock").set_defaults(f=cmd_unblock)
    x = sp.add_parser("agent-new"); x.add_argument("id")
    for k in ("--role", "--phase", "--task", "--output"):
        x.add_argument(k, default="")
    x.set_defaults(f=cmd_agent_new)
    x = sp.add_parser("agent-log"); x.add_argument("id"); x.add_argument("text"); x.set_defaults(f=cmd_agent_log)
    x = sp.add_parser("agent-next"); x.add_argument("id"); x.add_argument("text"); x.set_defaults(f=cmd_agent_next)
    x = sp.add_parser("agent-done"); x.add_argument("id")
    x.add_argument("--tokens", type=int, default=0); x.add_argument("--tools", type=int, default=0)
    x.add_argument("--ms", type=int, default=0); x.add_argument("--failed", action="store_true"); x.set_defaults(f=cmd_agent_done)
    sp.add_parser("clean-drafts").set_defaults(f=cmd_clean_drafts)
    x = sp.add_parser("finish"); x.add_argument("--commit", default=""); x.set_defaults(f=cmd_finish)
    x = sp.add_parser("session-record"); x.add_argument("file"); x.add_argument("--started", required=True)
    x.add_argument("--ended", required=True); x.set_defaults(f=cmd_session_record)
    x = sp.add_parser("wait-record"); x.add_argument("minutes", type=float); x.set_defaults(f=cmd_wait_record)
    sp.add_parser("metrics").set_defaults(f=write_metrics)
    a = ap.parse_args()
    a.f(a) if a.cmd != "metrics" else write_metrics()


if __name__ == "__main__":
    main()
