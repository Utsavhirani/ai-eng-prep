# Cross-module dependencies

Interview answers in a written module sometimes link to Learning sections in modules not written yet. When writing those modules, make sure these sections cover the listed facts, so every answer stays answerable from its links.

## Consistency with Module 5 (LLM fundamentals)

Module 5's Learning states these in passing; the later modules should explain them fully and must not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 4.2.2, 4.2.4 (RNN, BERT vs GPT) | RNNs pass information one step at a time; BERT uses bidirectional attention with no causal mask, GPT-style decoders use a causal mask | 5.2.1 Learning, q-05-202 |
| 16.3.3, 16.3.4, 16.5.2, 16.5.3 (serving, KV memory) | Continuous batching; PagedAttention avoiding KV fragmentation; chunked prefill; FP8 KV cache halves its size; KV bytes per token = 2 × layers × KV heads × head dim × bytes (Llama-3.1-8B BF16: 128 KiB; 70B: 320 KiB) | 5.3.3 Learning, q-05-311, q-05-312, q-05-313 |
## Consistency with Module 1 (Python)

Module 1's answers link only to Module 1 Learning, which states these facts in passing. The later modules should explain them fully and must not contradict them.

| Section | Must explain | Used by |
|---|---|---|

## Consistency with Module 7 (Embeddings)

Module 7's Learning summarises these in passing; the later module should explain them fully and must not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 4.3.3, 4.3.4 (word2vec, BERT) | Word2vec gives one static vector per word type; BERT gives contextual token vectors trained by masked-token prediction | 7.1.1 Learning |

## Needed by Module 10 (Agents and tool calling)

Module 10's own Learning states these briefly; these sections must explain them fully and not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 12.1.1 (prompt injection) | Indirect prompt injection arriving through tool results, retrieved documents and web pages; tool output is untrusted data, and injection is the route from content to tool calls; a model can be talked into calling any tool with any arguments, so authorisation lives in the tool layer | q-10-107, q-10-118, q-10-615, q-10-622, Module 13: q-13-543 |
| 12.1.4 (tool poisoning) | Instructions hidden in MCP/tool descriptions that the model reads; definitions changed after approval; defences: trusted servers, review descriptions, pin versions, least privilege, approval for outbound tools | q-10-705 |
| 12.1.5 (lethal trifecta) | Simon Willison (2025): private data + untrusted content + a way to send data out; remove one leg; an unrestricted URL-fetch or email tool counts as the outbound leg | q-10-615, q-10-705, q-10-706 |
| 12.3.3, 12.3.4, 12.3.5 (GDPR, DPDP, retention) | Erasure rights over personal data; retention rules that cover agent memory, checkpoints, logs and backups | q-10-409 |
| 12.3.6 (audit logging) | Append-only audit log of side-effecting actions with who or what approved them | q-10-622 |

## Needed by Module 6 (Prompting and structured outputs)

Module 6 answers also link to these sections; Module 6's own Learning states the basics, so these must explain them fully and not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 15.1.1 (when to fine-tune) | Fine-tuning moves a pattern into the weights so examples stop costing tokens on every call; costs are a larger labelled set, training runs, hosting, retraining when labels change | q-06-116 |

## Needed by Module 3 (ML fundamentals)

Module 3's answers link to these sections; Module 3's Learning states the classical version, so these must explain the fine-tuning case and not contradict it.

| Section | Must explain | Used by |
|---|---|---|
| 15.4.2 (overfitting in fine-tuning) | A LoRA fine-tune on a few hundred examples over many epochs can memorise them: training loss near zero while validation loss rises after a few epochs. Fixes: early stopping on validation loss (keep the best checkpoint), more varied data, fewer trainable parameters (smaller adapter rank), lower learning rate | q-03-109 |

## Needed by Module 13 (Backend for LLM apps)

Module 13's Learning states these briefly; these sections must explain them fully and not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 16.5.1 (weight memory) | Weight memory ≈ parameters × bytes per parameter; each server process loads its own copy of a model, so memory = workers × model size plus overhead; prefer few workers per pod and scale pods, or a separate model server | q-13-127 |

## Needed by Module 14 (System design, cost, cloud)

Module 14's answers also link to these sections; Module 14's Learning (14.6.2, 14.7.3) states the basics, so these must explain them fully and not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 9.3.1 (pipeline stages) | Classify → extract → validate → route as the document-pipeline stages | q-14-744 |
| 9.3.2 (semantic validation) | Arithmetic checks: line items plus tax equal the total within a tolerance; quantity × unit price equals the line amount | q-14-741 |
| 9.3.3 (confidence and routing) | A model's self-reported confidence is poorly calibrated; route on OCR confidence, verbatim presence of the value in the source text, agreement between two extractions, and validation failures | q-14-743 |
| 9.3.4 (human review) | Reviewers see the page image with the field highlighted; their corrections are kept as labels for evaluation and improvement | q-14-743, q-14-745 |
| 9.5.1 (field-level evaluation) | Field-level precision and recall on a labelled set | q-14-746 |
| 12.3.1 (HIPAA) | US patient data (PHI) needs a signed BAA with every vendor that handles it; major clouds offer BAAs covering specific listed services; the client's compliance team confirms, never call a system "HIPAA compliant" yourself | q-14-726 |
| 12.3.5 (data residency, retention) | Residency covers where data is processed, not only stored: global or cross-region deployment types and out-of-region fallbacks can move it; logs, traces, caches, indexes and backups must follow the same rule | q-14-608, q-14-611 |
| 12.3.6 (audit logging) | Audit log of who accessed which records (as well as side-effecting actions) | q-14-726 |
