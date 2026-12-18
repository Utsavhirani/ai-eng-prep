# Writer brief: Module 8 (RAG) pilot

You are writing part of Module 8 (Retrieval-augmented generation) for a static interview-prep site. Two candidates will prepare for AI Engineer interviews using **only** this content and will **not** fact-check it. Every statement must be correct. Precision over volume.

## Read first (all paths relative to `E:\Learning\AI-ENG-Interview-Prep\ai-eng-prep\`)

1. `CONTENT_GUIDE.md`: the rules. Follow every one, especially the levels, sizing and accuracy rules.
2. `data/syllabus.json`: module 8's topics, sub-topic ids and each topic's target level. Your learn refs may point at any sub-topic id in the syllabus, in any module, when it's genuinely relevant.
3. `data/learning/m08.json` and `data/interview/m08.json`: the existing sample content (topic 8.3). This is the quality and tone bar, and the format.
4. `README.md` section "Adding content": the item fields, MCQ and practical fields, and the Markdown that renders.

## Your output

Write ONE file: `data/_draft/<your file name>.json`, shaped exactly like this:

```json
{
  "topics": {
    "8.1": { "intro": "…", "subtopics": { "8.1.1": "markdown…", "8.1.2": "…" } }
  },
  "items": [ { "id": "q-08-101", "topic": "8.1", "level": "L1", "type": "question", "prompt": "…", "answer": "…", "checklist": ["…"], "followups": [], "learn": ["8.1.1"] } ]
}
```

- Write the file with a Python script (triple-quoted strings, `json.dump(..., ensure_ascii=False, indent=2)`) so escaping is never wrong. Keep the script in your scratch area, not in the site folder.
- A Learning section for **every** sub-topic of your topics. An `intro` for each topic.
- Item ids: topic 8.N uses the hundred block N01–N99 (8.1 → q-08-101…, 8.2 → q-08-201…). Practical tasks use `p-08-…` in the same block.
- Follow-ups may point only at ids in your own file, or at these existing items: q-08-001, q-08-002, q-08-006, q-08-031, q-08-032, q-08-033, q-08-047, q-08-048. No loops.
- Each topic gets items at every level from L1 up to its target level, and none above it.

## Sizing

Decide the number of items per topic yourself, following "How much to write" in the guide: enough that a candidate who clears them all won't be surprised by a reasonable question on the topic at this role's level, with no two items testing the same point. Use a mix of types: MCQs mainly at L1, questions at every level, scenarios at L3 (and sometimes L2). Include follow-up chains where an interviewer would naturally dig deeper.

## Before you finish

1. Load your JSON with Python and check: every sub-topic of your topics has text; ids are unique and in your blocks; every follow-up id exists; every learn ref exists in `data/syllabus.json`; MCQs have 4 options, `correct` in range and a `why` for each; every non-MCQ item has an answer and a checklist; levels never exceed the topic's target.
2. Re-read every answer once more as a sceptical senior engineer. Fix or remove anything that is imprecise, out of date, unverifiable, version-specific, or a price. Check every checklist point actually appears in its answer, and every number and every code or SQL sample.
3. Reply with: the file path; per topic, the number of items by level and type; total Learning words; and any claim you were unsure about and removed or softened. Keep the reply short.
