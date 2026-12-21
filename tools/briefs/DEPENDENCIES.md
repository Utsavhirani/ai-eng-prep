# Cross-module dependencies

Interview answers in a written module sometimes link to Learning sections in modules not written yet. When writing those modules, make sure these sections cover the listed facts, so every answer stays answerable from its links.

## Consistency with Module 5 (LLM fundamentals)

Module 5's Learning states these in passing; the later modules should explain them fully and must not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 4.2.2, 4.2.4 (RNN, BERT vs GPT) | RNNs pass information one step at a time; BERT uses bidirectional attention with no causal mask, GPT-style decoders use a causal mask | 5.2.1 Learning, q-05-202 |

## Consistency with Module 1 (Python)

Module 1's answers link only to Module 1 Learning, which states these facts in passing. The later modules should explain them fully and must not contradict them.

| Section | Must explain | Used by |
|---|---|---|

## Consistency with Module 7 (Embeddings)

Module 7's Learning summarises these in passing; the later module should explain them fully and must not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 4.3.3, 4.3.4 (word2vec, BERT) | Word2vec gives one static vector per word type; BERT gives contextual token vectors trained by masked-token prediction | 7.1.1 Learning |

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

## Consistency with Module 16 (Deployment and inference)

Module 16's Learning states these in passing; Module 15 must explain them fully and not contradict them.

| Section | Must explain | Used by |
|---|---|---|
| 15.3.3 (QLoRA) | QLoRA trains LoRA adapters on a frozen base model loaded in 4-bit NF4 (4-bit NormalFloat) with bitsandbytes, with no calibration data; this is for fine-tuning and experiments, while production serving usually uses AWQ, GPTQ or FP8 checkpoints | 16.4 Learning |
