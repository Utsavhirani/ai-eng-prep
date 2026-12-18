"""Generate content modules unattended, one fresh Claude Code session at a time.

Usage (from the repository root, in a normal terminal you leave open):
  python tools/run_modules.py                 run until every module is done
  python tools/run_modules.py --modules 1     stop after one finished module
  python tools/run_modules.py --model sonnet  use another model for the sessions
  python tools/run_modules.py --stop-on-limit stop at the first usage limit (one usage window per run)

Each loop runs `claude -p "Generate Content Modules ..."` as a NEW session (clean context).
The session resumes from progress/state.json if a module is half done, so a usage limit,
a closed terminal or a shut-down PC loses at most the step that was in progress: just run
this script again. It waits out usage limits, records the time and tokens of every session
(progress/sessions.jsonl, progress/METRICS.md), and stops when:
  - every module is complete,
  - the usage limit is hit and --stop-on-limit was given,
  - a session marks the run BLOCKED (needs your decision: see progress/RUN.md),
  - 3 sessions in a row fail with errors, stall or make no progress,
A watchdog stops a session whose progress files (progress/state.json, progress/agents/, progress/scratch/,
data/_draft/) have not changed for --stall-minutes (default 25); the next session resumes from the log.
  - --modules N modules have been finished,
  - the file progress/STOP exists when a module has just finished (create it to stop after the current module).
Ctrl+C stops it at any time; run it again to continue.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
P = ROOT / "progress"

PROMPT = (
    "Generate Content Modules. You are running unattended from tools/run_modules.py: nobody will read or answer "
    "anything until the run ends, so never ask questions or wait for confirmation. Follow CONTENT_RUNBOOK.md, "
    "including its 'Progress log and resume' section: start with `python tools/progress.py show`, and if a run is "
    "active, resume it from its NEXT STEP instead of starting over. If something truly needs a human decision, run "
    "`python tools/progress.py block \"<reason>\"` and end the session."
)

# What the unattended sessions (and their subagents) may do without asking.
ALLOWED = [
    "Read", "Write", "Edit", "Glob", "Grep", "Agent", "SendMessage", "TodoWrite",
    "Bash(python:*)", "Bash(py:*)", "Bash(git:*)", "Bash(gh:*)",
    "Bash(ls:*)", "Bash(cat:*)", "Bash(head:*)", "Bash(tail:*)", "Bash(grep:*)", "Bash(wc:*)",
    "Bash(sed -n:*)", "Bash(diff:*)", "Bash(mkdir:*)", "Bash(cp:*)", "Bash(cd:*)", "Bash(echo:*)", "Bash(pwd)",
    "PowerShell(python:*)", "PowerShell(git:*)", "PowerShell(gh:*)",
]


def now():
    return datetime.now().astimezone().isoformat(timespec="seconds")


def py(*args):
    r = subprocess.run([sys.executable, str(ROOT / "tools" / args[0]), *args[1:]], cwd=ROOT,
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    return r.stdout.strip()


def say(msg):
    print(f"[{datetime.now():%Y-%m-%d %H:%M}] {msg}", flush=True)


def history_len():
    h = P / "HISTORY.md"
    return len(h.read_text(encoding="utf-8").splitlines()) if h.exists() else 0


def state_stamp():
    s = P / "state.json"
    return s.stat().st_mtime if s.exists() else None


def last_activity():
    """Newest change to the run's own files. Agents log every step, so silence here means the run is stuck."""
    paths = [P / "state.json", *P.glob("agents/*"), *P.glob("scratch/**/*"), *(ROOT / "data" / "_draft").glob("*")]
    return max((f.stat().st_mtime for f in paths if f.exists()), default=0.0)


def kill_tree(proc):
    if os.name == "nt":
        subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], capture_output=True)
    else:
        proc.kill()


def run_session(cmd, out_file, stall_min):
    """Run one session with a watchdog. Returns "stalled" if the run's files stopped changing, else None."""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "PYTHONUTF8": "1"}  # so agents never need env-var prefixes
    started_at = time.time()
    with out_file.open("wb") as fh:
        proc = subprocess.Popen(cmd, cwd=ROOT, stdin=subprocess.DEVNULL, stdout=fh, stderr=subprocess.STDOUT, env=env)
        try:
            while True:
                try:
                    proc.wait(timeout=30)
                    return None  # ended by itself
                except subprocess.TimeoutExpired:
                    pass
                if (time.time() - max(last_activity(), started_at)) / 60 > stall_min:
                    kill_tree(proc)
                    proc.wait()
                    break
        except BaseException:
            kill_tree(proc)
            raise
    out_file.write_text(json.dumps({"is_error": True, "subtype": "stalled",
                                    "result": f"watchdog: no change to progress files for {stall_min:.0f} min"}), encoding="utf-8")
    return "stalled"


def limit_wait_minutes(why, default):
    m = re.search(r"\|(\d{10})", why)  # some limit messages carry the reset time as a Unix timestamp
    if m:
        return max(5.0, (int(m.group(1)) - time.time()) / 60 + 2)
    return default


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--modules", type=int, default=0, help="stop after this many finished modules (0 = all)")
    ap.add_argument("--model", default="", help="model for the sessions (default: your Claude Code default)")
    ap.add_argument("--limit-wait", type=float, default=20, help="minutes to wait after a usage limit when no reset time is given")
    ap.add_argument("--stop-on-limit", action="store_true", help="stop (instead of waiting) when the usage limit is hit, so one run uses at most one usage window")
    ap.add_argument("--stall-minutes", type=float, default=25, help="stop and resume a session whose progress files have not changed for this long")
    a = ap.parse_args()

    claude = shutil.which("claude")
    if not claude:
        sys.exit("The `claude` command is not on PATH.")
    P.mkdir(exist_ok=True)
    finished, strikes = 0, 0

    while True:
        state = py("progress.py", "state")
        if "stop requested" in state:
            say("Stopped: progress/STOP exists, so no new module is started. Delete that file to continue next time.")
            return
        if state.startswith("blocked"):
            say(f"Stopped: run is BLOCKED and needs you. {state}. Read progress/RUN.md, fix it, then "
                "`python tools/progress.py unblock` and run this script again.")
            return
        if state == "none" and py("status.py").splitlines()[-1].startswith("NEXT: none"):
            say("All modules are complete.")
            return
        if a.modules and finished >= a.modules:
            say(f"Stopped after {finished} finished module(s), as asked.")
            return

        before_hist, before_state = history_len(), state_stamp()
        say(f"Starting a fresh session ({state}).")
        cmd = [claude, "-p", PROMPT, "--output-format", "json", "--permission-mode", "acceptEdits", "--allowedTools", *ALLOWED]
        if a.model:
            cmd += ["--model", a.model]
        started = now()
        raw = P / "last_session.json"
        if run_session(cmd, raw, a.stall_minutes):
            say(f"Watchdog: no progress for {a.stall_minutes:.0f} min, so the session was stopped. The next one resumes.")
        ended = now()
        rec = py("progress.py", "session-record", str(raw), "--started", started, "--ended", ended)
        outcome = rec.split(" ", 1)[0] if rec else "error"
        say(f"Session ended: {rec}")

        if outcome == "limit":
            if a.stop_on_limit:
                say("Usage limit reached: stopping, as asked (--stop-on-limit). Progress is saved; "
                    "run this script again after the limit resets to continue.")
                return
            wait = limit_wait_minutes(rec, a.limit_wait)
            say(f"Usage limit reached. Waiting {wait:.0f} min, then resuming.")
            time.sleep(wait * 60)
            py("progress.py", "wait-record", f"{wait:.1f}")
            continue

        if history_len() > before_hist:
            finished += 1
            strikes = 0
            say(f"Module finished ({finished} this run). Last line of progress/HISTORY.md:\n  "
                + (P / "HISTORY.md").read_text(encoding="utf-8").splitlines()[-1])
            continue

        progressed = outcome == "ok" and state_stamp() != before_state
        strikes = 0 if progressed else strikes + 1
        if strikes >= 3:
            say("Stopped: 3 sessions in a row failed or made no progress. See progress/RUN.md and progress/last_session.json.")
            return
        if not progressed:
            say(f"No progress this session ({outcome}); retrying in 2 min ({strikes}/3).")
            time.sleep(120)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        say("Interrupted. Progress is saved; run this script again to continue.")
