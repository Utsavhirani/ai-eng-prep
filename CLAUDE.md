# AI Engineer Prep

Static interview-prep site (plain HTML/CSS/JS, content in JSON) published with GitHub Pages at https://utsavhirani.github.io/ai-eng-prep/.

## "Generate Content Modules"

When the user says **"Generate Content Modules"** (any capitalisation, with or without extra words), that is the full instruction. Don't ask what to do:

1. Run `python tools/status.py`. Its last line, `NEXT: <n> <title>`, names the module to write, following the priority order in `CONTENT_RUNBOOK.md`.
2. Tell the user in one line which module you're starting and why it's next.
3. Follow `CONTENT_RUNBOOK.md` for that one module, start to finish: plan, write, merge, independent review, dependencies, browser check, commit, push, live check, report.
4. One module per session. When it's done, report and stop; the user starts a fresh session for the next one.

If the user names a module ("write Module 7"), do that module instead, by the same runbook. If `status.py` says `NEXT: none`, tell the user every module is complete.

## Rules

- The content standard is `CONTENT_GUIDE.md`. The readers rely on the content without checking it: accuracy over volume, and never publish without the independent review step.
- The visual design is frozen (`DESIGN.md`); don't change the look unless asked.
- Before any commit: `python tools/validate.py` must pass.
