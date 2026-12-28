# Content runbook

How a fresh session writes, reviews and publishes the content for one module. Follow it step by step. The person asking will **not** fact-check the content and will rely on it in real interviews, so never skip the review step and never publish anything that fails validation.

Typical request: **"Generate Content Modules"**, which means: run `python tools/status.py` and write the module on its `NEXT:` line. The user may also name a module ("Write the content for Module 7").

## Progress log and resume (every session, every step)

A run can be cut off at any moment (usage limit, closed terminal, PC shut down). `tools/progress.py` keeps a log in `progress/` (git-ignored) so the next session continues instead of starting over, and records the time and tokens of every phase and agent so waste is visible.

- **First thing in every session:** `python tools/progress.py show`. If it shows an active run, you are **resuming**: don't run `status.py` to pick a module and don't `start` again. Read the NEXT STEP, the phase checklist, the log and each unfinished agent's file, check what already exists on disk (`data/_draft/`, merged module files, commits), and continue from there. Never redo a finished phase.
- If it shows **BLOCKED**, stop and tell the user the reason.
- **New run:** after choosing the module, `python tools/progress.py start <module>`.
- **Before each step**, `python tools/progress.py next "<what you are about to do>"`. **After it**, `python tools/progress.py log "<what was done, key numbers>"`. Steps are small: one per command or decision (plan written, brief filled, writers launched, merge result, validation result, each reviewer's result, each fix, commit sha, …).
- **Phases:** `python tools/progress.py phase <name> start` and `... phase <name> done`, using `plan`, `write`, `merge`, `review`, `deps`, `check`, `publish`, `report`.
- **Subagents:** register each one before launching it: `python tools/progress.py agent-new <id> --role writer|reviewer --phase write|review --task "<topics>" --output <draft file>` (ids `writer-1`, `reviewer-1`, …). Add this to every subagent prompt:
  > Your progress file is `progress/agents/<id>.md`. Read it first: if its log has entries, a previous launch was cut off, so keep what is already in your output file and carry on from its last NEXT line. Before each step run `python tools/progress.py agent-next <id> "<step>"`, and after it `python tools/progress.py agent-log <id> "<what was done>"`. Steps are one sub-topic's Learning text, one batch of items, one fix. Save your output file after every finished topic so a restart keeps it.
  >
  > Shell rules (anything else is refused in unattended runs and wastes a turn): one command per call, and it starts with `python`, `git` or `gh`. No `cd`, `&&`, `;`, pipes, heredocs (`python - <<EOF`), `python -c` with multi-line code, environment-variable prefixes, `$TEMP`, `mkdir`, `mv` or PowerShell cmdlets. Read files with Read, list them with Glob, search with Grep. To run code, Write it to `progress/scratch/<id>/<name>.py` (your own folder; never create folders outside the repository) and run `python progress/scratch/<id>/<name>.py`. Output is already UTF-8.
- **When a subagent finishes,** record the usage it reported (`total_tokens`, `tool_uses`, `duration_ms`): `python tools/progress.py agent-done <id> --tokens N --tools N --ms N` (add `--failed` if it failed). To restart a cut-off or failed agent, run `agent-new` with the same id (it counts as a relaunch) and give it the same prompt.
- **Shell rules apply to the main session too:** one `python`/`git`/`gh` command per call; scratch scripts go in `progress/scratch/main/`. A stall watchdog stops any session whose progress files haven't changed for 25 minutes, so never wait silently: if agents seem lost, log it and relaunch them.
- **Unattended runs** (`tools/run_modules.py`, the prompt says so): nobody reads or answers anything. Never ask questions or wait for confirmation. Where this runbook says "tell the user", write it to the log instead. If something really needs a human decision, `python tools/progress.py block "<reason>"` and end the session.

## 0. Before starting

- Work in this repository's root (the folder holding `index.html`).
- `git pull` and `git status`: the working tree must be clean, **except** when resuming: then `data/_draft/` and this module's uncommitted files (`data/learning/mMM.json`, `data/interview/mMM.json`, `data/manifest.json`, `tools/briefs/DEPENDENCIES.md`) are expected. Anything else uncommitted: stop and ask (unattended: `block`).
- `python tools/validate.py` must pass before you start.
- One module per session. A module costs about 0.4–0.8M subagent tokens (see the table at the end); don't start a second module in the same session.

## 1. Read and plan

Read, in this order:

1. `CONTENT_GUIDE.md`: the standard. Everything below enforces it.
2. `data/syllabus.json`: the module's topics, sub-topics and target levels.
3. `tools/briefs/DEPENDENCIES.md`: facts other modules' answers expect this module's Learning to explain.
4. `data/manifest.json`, and the module's existing files if it already has content (keep every existing item id).
5. The "Module notes" row for this module (below), and the matching section of the research guide if it exists on this machine: `..\00 - AI Engineer Interview Guide (Ahmedabad).md` (one folder above the repository; **local only, never copy its text into the repository**). It lists the hard questions and scenarios reported or expected for this role.

Then plan, and tell the user the plan in a few lines before launching agents (also write it to the log with `progress.py log`, so a resumed session can reuse it: writer groups, id blocks, practicals, topic notes in short):

- **Split the topics into writer groups** of about 5–12 sub-topics each (usually 2 topics, 1 for a large topic, 3 for small ones). Use at most 5 writers.
- **Id blocks:** topic N.K uses ids K01–K99 (`q-MM-K01`, `p-MM-K01`).
- **Practicals:** only where the "Module notes" row allows them, and in the real round's format.
- **Topic notes** for each writer: what interviewers ask on those topics for this role, must-have questions and incidents, and anything to keep light because another module covers it.

## 2. Write (parallel subagents)

1. Create `data/_draft/`.
2. Copy `tools/briefs/WRITER_BRIEF_TEMPLATE.md` to `data/_draft/BRIEF.md` and fill every `{PLACEHOLDER}`: module number and title, two-digit `MM`, repository path, the existing-content line (or delete it), and the existing ids follow-ups may use.
3. Register each writer with `progress.py agent-new`, then launch one `general-purpose` subagent per writer group **in a single message**, so they run in parallel. Each prompt names: the brief to read (`data/_draft/BRIEF.md`), its topics, its output file `data/_draft/mMM-tA-tB.json`, its id blocks, its topic notes, and the progress-file paragraph from "Progress log and resume".
4. Wait for every writer and record each one's usage with `agent-done`. Don't write content yourself while they work.

## 3. Merge and validate

```
python tools/merge_drafts.py <module number>
python tools/validate.py
```

The merge also adds the module to `data/manifest.json`. Fix any validation error in the draft that caused it (ask that writer via SendMessage, or fix it with a small script), then merge again.

## 4. Review (parallel subagents, independent of the writers)

1. Copy `tools/briefs/REVIEW_BRIEF_TEMPLATE.md` to `data/_draft/REVIEW_BRIEF.md` and fill the placeholders.
2. Register each reviewer with `progress.py agent-new`, then launch one fresh `general-purpose` reviewer per draft file, in a single message. Each edits only its own draft. Don't pass on the writers' notes: reviewers must judge the content cold. Ask the reviewer of any draft with a practical to extract and **run** the reference solution. Include the progress-file paragraph in each prompt; a reviewer resuming must not re-review topics its log marks done.
3. When all reviewers finish (record each one's usage with `agent-done`):
   - Resolve the cross-topic duplicates they report: keep the item in its most natural topic and rewrite or remove the other (update `followups` lists).
   - `python tools/merge_drafts.py <module>` and `python tools/validate.py` again.
   - Read 3–4 of the most important answers yourself (the module's must-have questions) as a final spot check. Recompute their numbers.

## 5. Dependencies

Edit `tools/briefs/DEPENDENCIES.md`:

- Remove rows this module now covers, after checking that its Learning text really explains those facts.
- Add rows for facts this module's answers rely on that belong to modules not written yet (writers and reviewers report these).
- List the items that link **only** to unwritten modules (the script below prints them) and mention them to the user.

```
python -c "import json;d=json.load(open('data/interview/mMM.json',encoding='utf-8'))['items'];print([i['id'] for i in d if not any(r.split('.')[0]=='N' for r in i['learn'])])"
```

## 6. Check in a browser

```
python tools/check_render.py N
```

It serves the site locally, loads every topic's Interview and Learning page plus one item of each type in headless Edge, checks each shows a heading and no error box, and stops its server. Every page must pass; fix the cause and rerun if not.

## 7. Clean up, commit, push, verify

1. `python tools/progress.py clean-drafts` (deletes `data/_draft/`; the merged module files are now the only copy).
2. `python tools/validate.py` one last time.
3. Commit only the module's files, the manifest and `tools/briefs/DEPENDENCIES.md`:
   ```
   git add data/learning/mMM.json data/interview/mMM.json data/manifest.json tools/briefs/DEPENDENCIES.md
   git commit -m "Add Module N (<title>) content"
   git push
   ```
   End the commit message with the co-author line the session's instructions give.
4. `python tools/check_render.py N --live`: waits for the Pages build, then checks the same pages on the live site. Log the commit sha and the result.

## 8. Report to the user

Write the report to the log (`progress.py log`), finish the `report` phase, then run `python tools/progress.py finish --commit <sha>`. That archives the run, adds the module's time and token breakdown to `progress/METRICS.md` and a line to `progress/HISTORY.md`, and resets `progress/` for the next module. Then end the session: one module per session.

Keep the report short:

- Items per topic by level, totals by type, Learning words.
- How it was checked, and the most important reviewer fixes.
- Items that link only to unwritten modules, and anything unverified (for example, code that couldn't run against a real model).
- Tokens used (sum of the subagents' reported usage; `progress/RUN.md` lists them per agent), and any agent relaunches.
- The live link to the module.

## Explain pages for a module

Standard: "Explain pages" in `CONTENT_GUIDE.md`. Modules 3, 4, 5, 7 and 8 are done and are the model to follow. The order suggested is 11, 16, 15, then other modules only where readers get stuck.

1. Split the sub-topics among up to 5 writers (4 to 7 pages each). Name one writer for each new Basics page before they start, so nobody writes the same one twice. Check `data/explain/basics.json` for the ones that exist.
2. Writers put drafts in `data/_draft/explain/`, in the format described at the top of `tools/merge_explain.py`. Numbers and figures from an experiment come from a script they really ran.
3. Figures are inline SVG using the CSS colour variables. Captions must not name black or white, because the theme swaps them. Look at every figure at 290 px in dark mode and at desktop width.
4. `python tools/merge_explain.py <module>`, then `python tools/validate.py`.
5. Fresh reviewers, who didn't write the pages, check every claim and number against the Learning section and fix the drafts. Merge and validate again.
6. `python tools/check_render.py <module>`, clean the drafts, commit, push, and check with `--live`.

---

## Module notes

What to emphasise and whether practicals are allowed. "Guide §" is the matching section of the local research guide.

| Module | Guide § | Practicals allowed | Emphasise |
|---|---|---|---|
| 1 Python | 2 | Yes: short timed coding tasks (15–30 min), plus Python MCQs | Mutability, copies, decorators, generators, context managers, asyncio (gather + semaphore, blocking calls in async), GIL; Crest/Bacancy-style MCQs on lambdas, generators, iterators |
| 2 DSA and SQL | 2 | Yes: many. DSA at services-company level (strings, arrays, hashing, two pointers, sliding window, stacks, easy DP, BFS/DFS) and SQL (joins, GROUP BY, window functions, Nth-highest, de-duplication, latest per group) | Classic screening problems (prime, HCF/LCM, palindrome, anagram, Fibonacci). Existing sample content for 2.3 must be kept (ids q-02-001, p-02-007, q-02-008, p-02-009, q-02-010) |
| 3 ML fundamentals | 8 | At most 2 small NumPy implementations (e.g. gradient descent for linear regression) | Bias-variance, leakage, metrics (precision/recall/F1, ROC-AUC vs PR-AUC), imbalanced data (class weights), which algorithms need feature scaling, MLE vs MAP |
| 4 Deep learning and NLP | 8 | No | Backprop, vanishing gradients, dropout, BatchNorm vs LayerNorm, LSTM vs transformer, BERT vs GPT, how CLIP works, TF-IDF and word2vec |
| 5 LLM fundamentals | 12 | No | Tokenization (Indic token cost), attention cost, prefill vs decode, KV-cache arithmetic, sampling and non-determinism at temperature 0, hallucination causes, reasoning models' cost |
| 6 Prompting and structured outputs | 4 | Yes: one live-coding task (robust LLM JSON parsing with validation and capped repair retries) | Prompt versioning, RPM vs TPM limits, retries that skip 4xx, JSON mode vs function calling vs constrained decoding, Pydantic validation, schema design |
| 7 Embeddings and vector search | 7 | No | Contrastive training, bi- vs cross-encoder, cosine/dot/L2 and normalisation, anisotropy, HNSW/IVF/PQ parameters, memory sizing and quantization, filtering with ANN (pgvector `ef_search`), changing embedding models. Many Module 8 answers depend on this module: see DEPENDENCIES.md |
| 9 Document AI | 4 | Yes: one timed build (document extractor with Pydantic output and validation) | OCR options, layout and tables, classify → extract → validate → route, semantic checks (line items sum to total), date locale, field-level evaluation, PII redaction |
| 10 Agents and tool calling | 5 | Yes: one timed build (tool-calling agent with confirmation and step limits) | Workflow vs agent, ReAct vs plan-and-execute, LangGraph state/checkpoints/interrupts, loops and budgets, idempotent side effects, MCP and tool poisoning, the lethal trifecta, n8n, agent evaluation |
| 11 Evaluation and observability | 6 | No | Error analysis first, golden sets, sample size and confidence intervals, LLM-as-judge biases and calibration, RAG and agent metrics, CI gates, tracing |
| 12 Guardrails, security, compliance | 6 | No | Direct and indirect prompt injection, exfiltration through rendering, PII detection, HIPAA/PCI/GDPR/DPDP for US and Indian clients, audit logs |
| 13 Backend for LLM apps | 10 | Yes: one timed FastAPI build, plus short utility tasks (retry with backoff, token bucket, SSE endpoint) | `async def` vs `def`, blocking the event loop, streaming and disconnects, connection pools and long transactions, Redis, auth vs authz, idempotency keys, timeouts |
| 14 System design, cost, cloud | 9 | No | Clarify-estimate-design-measure, back-of-envelope arithmetic, cost per successful task, caching (prompt and semantic) pitfalls, gateways and fallbacks, Azure OpenAI and Bedrock basics, API vs self-hosting |
| 15 Fine-tuning | 11 | No | When not to fine-tune, LoRA/QLoRA and GPU memory arithmetic, catastrophic forgetting, DPO vs RLHF at concept level, distillation break-even, evaluating a fine-tune |
| 16 Deployment and inference | 13 | No (Docker/Kubernetes MCQs instead) | Dockerfiles and image size, CI eval gates, vLLM (continuous batching, PagedAttention), quantization trade-offs, GPU sizing (weights + KV cache), autoscaling on queue depth, probes |

## Priority order and estimates

`tools/status.py` holds this order in its `PRIORITY` list and prints which module is next; if you change the order here, change it there too. Order is by impact on getting through this role's interviews, with ties broken by how many existing answers depend on the module. Estimates are scaled from the Module 8 pilot, which used about 1M subagent tokens (0.53M writing, 0.44M review) for 131 items and 17,000 Learning words, 1.6× its pre-pilot estimate. Reading time is one careful read at 150 words a minute.

| Order | Module | Why now | Est. items | Est. tokens | Reading |
|---|---|---|---|---|---|
| ✓ | 8 RAG | Done (pilot) | 131 | 1.0M used | ~4.5 h |
| 1 | 2 DSA and SQL | Coding screen in almost every funnel; most practicals | ~70 | 0.65M | ~4 h |
| 2 | 1 Python | In 100% of postings; MCQ and coding screens | ~60 | 0.5M | ~3 h |
| 3 | 7 Embeddings and vector search | 73% of postings; many RAG answers depend on it | ~75 | 0.5M | ~3 h |
| 4 | 5 LLM fundamentals | Foundation for everything; hallucination question | ~90 | 0.6M | ~3.5 h |
| 5 | 11 Evaluation and observability | "Measure AI quality with data"; RAG answers depend on it | ~95 | 0.6M | ~4 h |
| 6 | 6 Prompting and structured outputs | Rate limits, retries, JSON output; RAG and agents depend on it | ~60 | 0.35M | ~2.5 h |
| 7 | 10 Agents and tool calling | 65% of postings | ~115 | 0.8M | ~5 h |
| 8 | 13 Backend for LLM apps | FastAPI in 58% of postings; practical builds | ~115 | 0.8M | ~5 h |
| 9 | 3 ML fundamentals | 42% of postings, half the junior ones; MCQ screens | ~70 | 0.5M | ~3 h |
| 10 | 14 System design, cost, cloud | CTO-round design questions; Azure at Simform | ~110 | 0.75M | ~5 h |
| 11 | 9 Document AI | Common client work (invoices, contracts, KYC) | ~80 | 0.55M | ~3.5 h |
| 12 | 12 Guardrails, security, compliance | US healthcare and fintech clients | ~50 | 0.35M | ~2.5 h |
| 13 | 16 Deployment and inference | Docker in 77% of postings, mostly MCQ level | ~80 | 0.6M | ~3.5 h |
| 14 | 4 Deep learning and NLP | Screening basics; deep only at research firms | ~45 | 0.35M | ~2 h |
| 15 | 15 Fine-tuning | Concepts and memory arithmetic; not required for junior posts | ~75 | 0.6M | ~3 h |
| | **Remaining total** | | **~1,190** | **~8.6M** | **~53 h** |

Item counts are expectations, not targets: writers size each topic by need.
