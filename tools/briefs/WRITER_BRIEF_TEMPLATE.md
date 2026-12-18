# Writer brief: Module {N} ({MODULE TITLE})

<!-- The orchestrating session copies this file to data/_draft/BRIEF.md and fills every {PLACEHOLDER}. -->

You are writing part of Module {N} ({MODULE TITLE}) for a static interview-prep site. Two candidates will prepare for AI Engineer interviews using **only** this content and will **not** fact-check it. Every statement must be correct. Precision over volume.

## Read first (all paths relative to the repository root `{REPO}`)

1. `CONTENT_GUIDE.md`: the rules. Follow every one, especially levels, sizing and accuracy.
2. `data/syllabus.json`: module {N}'s topics, sub-topic ids and each topic's target level. Learn refs may point at any sub-topic id in any module when genuinely relevant.
3. `data/learning/m08.json` and `data/interview/m08.json`: a finished, reviewed module. This is the quality, tone and format bar.
4. `README.md`, section "Adding content": item fields, MCQ and practical fields, and the Markdown that renders.
5. `tools/briefs/DEPENDENCIES.md`: facts that earlier modules' answers expect **this** module's Learning to explain. Cover every row that names one of your sub-topics.
{EXISTING CONTENT LINE — e.g. "6. `data/learning/mMM.json` / `data/interview/mMM.json`: existing content for this module. Your file replaces your topics: keep every existing item id for your topics (improve the text if needed) and keep what is good in the Learning text." Delete this line if the module has no content yet.}

## Your output

Write ONE file: `data/_draft/m{MM}-{SUFFIX}.json`, shaped exactly like this:

```json
{
  "topics": {
    "{N}.1": { "intro": "…", "subtopics": { "{N}.1.1": "markdown…" } }
  },
  "items": [ { "id": "q-{MM}-101", "topic": "{N}.1", "level": "L1", "type": "question", "prompt": "…", "answer": "…", "checklist": ["…"], "followups": [], "learn": ["{N}.1.1"] } ]
}
```

- Write the file with a Python script (triple-quoted strings, `json.dump(..., ensure_ascii=False, indent=2)`) so escaping is never wrong. Keep the script in the session's scratch folder, not in the repository.
- A Learning section for **every** sub-topic of your topics, and an `intro` for each topic.
- Item ids: topic {N}.K uses the hundred block K01–K99 (`q-{MM}-K01…`). Practical tasks use `p-{MM}-…` in the same block.
- Follow-ups may point only at ids in your own file or at these existing ids: {EXISTING IDS OR "none"}. No loops.
- Each topic gets items at every level from L1 up to its target level, and none above it.

## Sizing

Decide the number of items per topic yourself, following "How much to write" in the guide: enough that a candidate who clears them all won't be surprised by a reasonable question on the topic at this role's level, with no two items testing the same point. Mix types: MCQs mainly at L1, questions at every level, scenarios at L3 (sometimes L2). Build follow-up chains where an interviewer would naturally dig deeper.

## Before you finish

1. Load your JSON with Python and check: every sub-topic of your topics has text; ids are unique and in your blocks; every follow-up id exists; every learn ref exists in `data/syllabus.json`; MCQs have 4 options, `correct` in range and a `why` for each; every non-MCQ item has an answer and a 3–8 point checklist; levels never exceed the topic's target.
2. Run every code and SQL sample you can (scratch folder; fake any model or network call). Recompute every number.
3. Re-read every answer as a sceptical senior engineer. Fix or remove anything imprecise, out of date, unverifiable, version-specific, or a price. Check every checklist point appears in its answer.
4. Reply briefly with: the file path; per topic, items by level and type; total Learning words; claims you removed or softened; and any fact your answers rely on that belongs in another module's Learning (section id + fact).
