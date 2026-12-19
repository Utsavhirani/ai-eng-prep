# Cross-module dependencies

Interview answers in a written module sometimes link to Learning sections in modules not written yet. When writing those modules, make sure these sections cover the listed facts, so every answer stays answerable from its links.

## Needed by Module 8 (RAG)

| Section | Must explain | Used by |
|---|---|---|
| 14.1.2, 14.2.2 (estimation, cost) | Back-of-envelope method; embedding throughput and tokens-per-minute arithmetic (tokens ÷ TPM = minutes); cost per query as a token formula | q-08-523, Module 7: q-07-513 |
| 6.2.3, 6.2.4, 13.6.2, 13.6.3, 14.4.2 (rate limits, retries, circuit breakers, fallback) | RPM vs TPM limits; retry only transient errors (429, 5xx, timeouts) with backoff, jitter and `Retry-After`; never retry 4xx other than 429; circuit breaker; fallback provider | q-08-716, p-08-701, Module 1: p-01-260, q-01-314, q-01-316, Module 7: q-07-513 |
| 11.1.1, 11.2.3, 11.2.4, 11.5.2, 11.5.4 (evals) | Error analysis on real traces; judge biases (length, position, self-preference) and calibration against human labels; online evaluation and user feedback; an offline score that rises while users are unhappy (metric rewards caution, eval set unrepresentative) | q-08-814, q-08-420 |

## Needed by Module 5 (LLM fundamentals)

| Section | Must explain | Used by |
|---|---|---|
| 11.3.2 (RAG metrics) | Faithfulness as the share of an answer's claims supported by the source, scored claim by claim | q-05-611, q-05-617 |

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
| 13.1.1 (routing and Pydantic models) | FastAPI uses Pydantic models for request and response bodies and generates the OpenAPI docs from them | q-01-250 |
| 13.1.2 (`async def` vs `def`) | A plain `def` endpoint runs in FastAPI's thread pool; a blocking call inside an `async def` endpoint stalls every request on that event loop | q-01-306, q-01-317 |
| 6.3.1–6.3.5 (structured outputs) | Provider structured-output options driven by a JSON schema; `model_validate_json` raising `ValidationError`; validate-and-retry with the error message, capped | q-01-253, q-01-166 |

## Consistency with Module 7 (Embeddings)

Module 7's Learning summarises these in passing; the later module should explain them fully and must not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 4.3.3, 4.3.4 (word2vec, BERT) | Word2vec gives one static vector per word type; BERT gives contextual token vectors trained by masked-token prediction | 7.1.1 Learning |
| 11.3.1 (retrieval metrics) | recall@k, MRR and nDCG definitions consistent with 7.1.3's short versions | q-07-113 (via 7.1.3) |
