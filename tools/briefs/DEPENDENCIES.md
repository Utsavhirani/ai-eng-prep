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
| 6.2.3, 6.2.4, 13.6.2, 13.6.3, 14.4.2 (rate limits, retries, circuit breakers, fallback) | RPM vs TPM limits; retry only transient errors (429, 5xx, timeouts) with backoff, jitter and `Retry-After`; never retry 4xx other than 429; circuit breaker; fallback provider | q-08-716, p-08-701 |
| 11.1.1, 11.2.3, 11.2.4, 11.5.2, 11.5.4 (evals) | Error analysis on real traces; judge biases (length, position, self-preference) and calibration against human labels; online evaluation and user feedback; an offline score that rises while users are unhappy (metric rewards caution, eval set unrepresentative) | q-08-814, q-08-420 |

## Consistency with Module 2 (DSA and SQL)

Module 2's answers link only to Module 2 Learning, which states these Python facts in passing. Module 1 should explain them fully and must not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 1.1.x (types, mutability) | Python ints never overflow (arbitrary precision); `/` always returns a float, `//` is floor division; dicts keep insertion order (guaranteed since 3.7); dict keys must be hashable (tuple, not list); `[[0] * c] * r` makes every row the same list; strings are immutable, so `+=` in a loop can be quadratic; adding keys to a dict while iterating over it raises `RuntimeError` | q-02-234, p-02-242, q-02-140 |
| 1.1.x / 1.2.x (functions, recursion, decorators) | Default recursion limit is 1000 (`RecursionError`), no tail-call optimisation, `sys.setrecursionlimit` and its crash risk; `functools.lru_cache` memoises, needs hashable arguments, and its wrapper adds call depth (memoised recursion can fail well before n = 1000 on some versions) | q-02-109, q-02-145, q-02-146 |
