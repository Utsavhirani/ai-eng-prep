# Reviewer brief: Module 8 (RAG)

Two candidates will prepare for AI Engineer interviews using **only** this content, without fact-checking it. You are the last check before they rely on it. Be sceptical: assume there are mistakes and find them.

## Read first (paths relative to `E:\Learning\AI-ENG-Interview-Prep\ai-eng-prep\`)

1. `CONTENT_GUIDE.md`: the standard the content must meet.
2. Your draft file (named in your task). It holds Learning text (`topics`) and Interview items (`items`) for your topics. **This is the only file you edit.**
3. `data/learning/m08.json` and `data/interview/m08.json`: the whole merged module, read-only, so you can check consistency and duplicates across topics.
4. `data/syllabus.json`: topic and sub-topic ids and target levels.

## Check every item and every Learning section for

1. **Technical accuracy.** Wrong, imprecise, outdated or overstated claims; numbers and arithmetic (recompute them); code and SQL (run what you can in a scratch folder; at minimum check by careful reading); library names and behaviour (keep only what you are sure of; APIs change); anything that would mislead a candidate if said in an interview.
2. **Answer quality for this role.** Would a strong 0–3 year AI Engineer give this answer, and would an Ahmedabad interviewer accept it? Is anything important missing? Is anything padded or off-level (too deep for L1, too shallow for L3)?
3. **Checklists.** Each point is distinct, checkable, and actually present in the answer. 3–8 points.
4. **MCQs.** Exactly one defensible correct option; distractors plausible but clearly wrong; each `why` accurate.
5. **Coverage.** Each answer must be answerable from its `learn` sections plus general engineering sense. If a Learning section is missing a fact an answer relies on, add it to the Learning text (if it is in your topics) or report it.
6. **Duplicates and contradictions** with other topics in the merged module. Report them; fix only within your file.
7. **Follow-ups.** They make sense as the next question; no loops.
8. **Guide rules.** No prices, no invented statistics or attributions, heuristics labelled as starting points, Learning never mentions Interview items.

## How to fix

Edit your draft JSON with a Python script (load, change, `json.dump(..., ensure_ascii=False, indent=2)`). Keep ids unchanged. You may rewrite, add or remove items and text where needed; if you remove an item, also remove it from every `followups` list in your file. After editing, re-check: JSON loads, ids unique, follow-ups exist, learn refs exist in the syllabus, MCQ fields valid.

## Reply

Short report: number of changes by kind (accuracy fixes, answer improvements, checklist fixes, Learning additions, removals), the 5–10 most important fixes in one line each, and anything you could not resolve or that needs a change outside your file.
