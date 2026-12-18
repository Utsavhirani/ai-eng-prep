# Content runbook

How a fresh session writes, reviews and publishes the content for one module. Follow it step by step. The person asking will **not** fact-check the content and will rely on it in real interviews, so never skip the review step and never publish anything that fails validation.

Typical request: **"Generate Content Modules"**, which means: run `python tools/status.py` and write the module on its `NEXT:` line. The user may also name a module ("Write the content for Module 7").

## 0. Before starting

- Work in this repository's root (the folder holding `index.html`).
- `git pull` and `git status`: the working tree must be clean. If it isn't, stop and ask.
- `python tools/validate.py` must pass before you start.
- One module per session. A module costs about 0.4–0.8M subagent tokens (see the table at the end); don't start a second module in the same session.

## 1. Read and plan

Read, in this order:

1. `CONTENT_GUIDE.md`: the standard. Everything below enforces it.
2. `data/syllabus.json`: the module's topics, sub-topics and target levels.
3. `tools/briefs/DEPENDENCIES.md`: facts other modules' answers expect this module's Learning to explain.
4. `data/manifest.json`, and the module's existing files if it already has content (keep every existing item id).
5. The "Module notes" row for this module (below), and the matching section of the research guide if it exists on this machine: `..\00 - AI Engineer Interview Guide (Ahmedabad).md` (one folder above the repository; **local only, never copy its text into the repository**). It lists the hard questions and scenarios reported or expected for this role.

Then plan, and tell the user the plan in a few lines before launching agents:

- **Split the topics into writer groups** of about 5–12 sub-topics each (usually 2 topics, 1 for a large topic, 3 for small ones). Use at most 5 writers.
- **Id blocks:** topic N.K uses ids K01–K99 (`q-MM-K01`, `p-MM-K01`).
- **Practicals:** only where the "Module notes" row allows them, and in the real round's format.
- **Topic notes** for each writer: what interviewers ask on those topics for this role, must-have questions and incidents, and anything to keep light because another module covers it.

## 2. Write (parallel subagents)

1. Create `data/_draft/`.
2. Copy `tools/briefs/WRITER_BRIEF_TEMPLATE.md` to `data/_draft/BRIEF.md` and fill every `{PLACEHOLDER}`: module number and title, two-digit `MM`, repository path, the existing-content line (or delete it), and the existing ids follow-ups may use.
3. Launch one `general-purpose` subagent per writer group **in a single message**, so they run in parallel. Each prompt names: the brief to read (`data/_draft/BRIEF.md`), its topics, its output file `data/_draft/mMM-tA-tB.json`, its id blocks, and its topic notes.
4. Wait for every writer. Don't write content yourself while they work.

## 3. Merge and validate

```
python tools/merge_drafts.py <module number>
python tools/validate.py
```

The merge also adds the module to `data/manifest.json`. Fix any validation error in the draft that caused it (ask that writer via SendMessage, or fix it with a small script), then merge again.

## 4. Review (parallel subagents, independent of the writers)

1. Copy `tools/briefs/REVIEW_BRIEF_TEMPLATE.md` to `data/_draft/REVIEW_BRIEF.md` and fill the placeholders.
2. Launch one fresh `general-purpose` reviewer per draft file, in a single message. Each edits only its own draft. Don't pass on the writers' notes: reviewers must judge the content cold. Ask the reviewer of any draft with a practical to extract and **run** the reference solution.
3. When all reviewers finish:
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
python -m http.server 8765        (run in the background)
```

Load at least the module's topic list, one question, one MCQ, one practical (if any) and one Learning topic with headless Edge, and check each renders a heading and no error box:

```
"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --virtual-time-budget=8000 --dump-dom "http://localhost:8765/#/interview/N.1"
```

Then stop the server by its process id.

## 7. Clean up, commit, push, verify

1. Delete `data/_draft/` (the merged module files are now the only copy).
2. `python tools/validate.py` one last time.
3. Commit only the module's files, the manifest and `tools/briefs/DEPENDENCIES.md`:
   ```
   git add data/learning/mMM.json data/interview/mMM.json data/manifest.json tools/briefs/DEPENDENCIES.md
   git commit -m "Add Module N (<title>) content"
   git push
   ```
   End the commit message with the co-author line the session's instructions give.
4. Wait for the Pages build (`gh api repos/Utsavhirani/ai-eng-prep/pages/builds/latest --jq .status` until `built`), then load `https://utsavhirani.github.io/ai-eng-prep/#/interview/N.1` with headless Edge and confirm it renders.

## 8. Report to the user

Keep it short:

- Items per topic by level, totals by type, Learning words.
- How it was checked, and the most important reviewer fixes.
- Items that link only to unwritten modules, and anything unverified (for example, code that couldn't run against a real model).
- Tokens used (sum of the subagents' reported usage).
- The live link to the module.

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
