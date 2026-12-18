# Reviewer brief: Module {N} ({MODULE TITLE})

<!-- The orchestrating session copies this file to data/_draft/REVIEW_BRIEF.md and fills every {PLACEHOLDER}. -->

Two candidates will prepare for AI Engineer interviews using **only** this content, without fact-checking it. You are the last check before they rely on it. Be sceptical: assume there are mistakes and find them.

## Read first (paths relative to the repository root `{REPO}`)

1. `CONTENT_GUIDE.md`: the standard the content must meet.
2. Your draft file (named in your task): Learning text (`topics`) and Interview items (`items`) for your topics. **This is the only file you edit.**
3. `data/learning/m{MM}.json` and `data/interview/m{MM}.json`: the whole merged module, read-only, to check consistency and duplicates across topics. Also skim other modules' interview files for items that test the same point.
4. `data/syllabus.json`: ids and target levels.
5. `tools/briefs/DEPENDENCIES.md`: rows naming your sub-topics must be covered by your Learning text.

## Check every item and every Learning section for

1. **Technical accuracy.** Wrong, imprecise, outdated or overstated claims; numbers and arithmetic (recompute); code and SQL (run what you can in a scratch folder, faking model and network calls); library names and behaviour (keep only what you are sure of); anything that would mislead a candidate if said in an interview.
2. **Answer quality for this role.** Would a strong 0–3 year AI Engineer give this answer, and would an Ahmedabad interviewer accept it? Missing points? Padding? Off-level (too deep for L1, too shallow for L3)?
3. **Checklists.** 3–8 distinct, checkable points, each actually present in the answer.
4. **MCQs.** Exactly one defensible correct option; plausible but clearly wrong distractors; each `why` accurate.
5. **Coverage.** Each answer must be answerable from its `learn` sections plus general engineering sense. Add missing facts to your Learning text, or report them if they belong to another module.
6. **Duplicates and contradictions** with other topics and modules. Fix within your file (rewrite to a different point, or remove); report the rest.
7. **Follow-ups.** Natural next questions; no loops.
8. **Guide rules.** No prices, no invented statistics or attributions, heuristics labelled as starting points, Learning never mentions Interview items.

## How to fix

Edit your draft JSON with a Python script (load, change, `json.dump(..., ensure_ascii=False, indent=2)`). Keep ids unchanged. You may rewrite, add or remove items and text; if you remove an item, remove it from every `followups` list in your file. Then re-check: JSON loads, ids unique, follow-ups exist, learn refs exist, MCQ fields valid, checklists 3–8.

## Reply

Short report: changes by kind (accuracy fixes, answer improvements, checklist fixes, Learning additions, removals), the 5–10 most important fixes in one line each, and anything needing a change outside your file.
