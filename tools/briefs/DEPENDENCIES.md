# Cross-module dependencies

Interview answers in a written module sometimes link to Learning sections in modules not written yet. When writing those modules, make sure these sections cover the listed facts, so every answer stays answerable from its links.

## Needed by Module 8 (RAG)

| Section | Must explain | Used by |
|---|---|---|
| 7.5.1, 7.5.2 (scale, quantization) | Bytes per vector (dims × 4 for float32); HNSW graph memory ≈ 2 × M × 4 bytes per vector at layer 0 (M = 16 → 128 bytes); int8 = 1 byte/dim, binary = 1 bit/dim; rescoring quantized candidates with full vectors; Matryoshka/fewer dimensions | q-08-523, q-08-714 |
| 7.3.3, 7.3.4 (HNSW, PQ) | M, efConstruction, efSearch trade-offs; recall vs latency; product quantization | q-08-714, q-08-313 |
| 7.4.5, 7.4.6 (pgvector, filtering) | pgvector HNSW returns about `hnsw.ef_search` candidates (default 40) before `WHERE` filters, so selective filters return fewer than k; fixes: exact scan with a B-tree, partial indexes or partitioning, iterative index scans in recent versions (check the installed version) | q-08-313, q-08-323, q-08-515 |
| 7.4.7 (choosing a vector DB) | When to move off a single Postgres node; sharding and replication | q-08-714 |
| 14.1.2, 14.2.2 (estimation, cost) | Back-of-envelope method; embedding throughput and tokens-per-minute arithmetic; cost per query as a token formula | q-08-523 |
| 6.2.3, 6.2.4, 13.6.2, 13.6.3, 14.4.2 (rate limits, retries, circuit breakers, fallback) | RPM vs TPM limits; retry only transient errors (429, 5xx, timeouts) with backoff, jitter and `Retry-After`; never retry 4xx other than 429; circuit breaker; fallback provider | q-08-716, p-08-701, Module 1: p-01-260, q-01-314, q-01-316 |
| 11.1.1, 11.2.3, 11.2.4, 11.5.2, 11.5.4 (evals) | Error analysis on real traces; judge biases (length, position, self-preference) and calibration against human labels; online evaluation and user feedback; an offline score that rises while users are unhappy (metric rewards caution, eval set unrepresentative) | q-08-814, q-08-420 |

## Consistency with Module 1 (Python)

Module 1's answers link only to Module 1 Learning, which states these facts in passing. The later modules should explain them fully and must not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 13.1.1 (routing and Pydantic models) | FastAPI uses Pydantic models for request and response bodies and generates the OpenAPI docs from them | q-01-250 |
| 13.1.2 (`async def` vs `def`) | A plain `def` endpoint runs in FastAPI's thread pool; a blocking call inside an `async def` endpoint stalls every request on that event loop | q-01-306, q-01-317 |
| 6.3.1–6.3.5 (structured outputs) | Provider structured-output options driven by a JSON schema; `model_validate_json` raising `ValidationError`; validate-and-retry with the error message, capped | q-01-253, q-01-166 |
| 7.2.2, 7.3.1 (normalisation, flat search) | Normalised embeddings make inner product equal cosine; brute-force search gives way to an ANN index at scale | p-01-420 |
