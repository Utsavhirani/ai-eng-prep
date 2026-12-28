# Content guide

The rules every Learning section and Interview item follows. The readers prepare with this content alone and do not fact-check it, so **accuracy beats coverage**: leave something out rather than state it loosely.

## Who it's for

Candidates for **AI Engineer roles at about ₹50k/month (≈ ₹6–7 LPA) in Ahmedabad**: mostly IT-services and product firms building RAG assistants, agents, document AI and LLM backends for overseas clients. The bar is a **0–3 year engineer who can ship, measure and defend a production LLM feature**, not a researcher. Interviews run: MCQ/aptitude screen → Python/SQL/DSA coding → 1–2 technical rounds on projects and scenarios → a CTO/manager round. Hard questions arrive as production incidents ("faithfulness dropped 15%", "p99 doubled").

## Levels

| Level | What it tests | Typical round | Full answer (`answer`) length |
|---|---|---|---|
| **L1 · Screening** | Definitions, what a thing is and does, basic trade-offs | MCQ test, first technical round | 30–60 seconds spoken (60–130 words) |
| **L2 · Core** | Why, when, compare, choose, explain how it works | Main technical round | 60–120 seconds (120–250 words) |
| **L3 · Deep** | Production incidents, debugging, design under constraints, numbers | Senior/CTO round, follow-up chains | 2–4 minutes, structured (200–450 words) |

A topic's **target level** (in `data/syllabus.json`) is how deep this role needs. Write items up to the target, never beyond it.

## How much to write

There is no fixed count. Size each topic by **how often it is asked and how many distinct things an interviewer can probe**, at this role's level:

- Cover every sub-topic at least once, at its natural level.
- Add items until a candidate who clears all of them could not be surprised by a reasonable question on the topic. Stop there.
- Don't pad: no two items may test the same point in different words.
- Core, heavily-asked topics get many items; thin or rarely-asked ones get few.

## Learning sections

- One section per sub-topic. Explain it so someone new to it understands it **and** can talk about it in an interview: what it is, why it exists, how it works, trade-offs and when to use it, common mistakes, numbers worth knowing.
- Length follows need: 150–700 words. A small idea gets a short section.
- Concrete over abstract: a worked example, a small table, a short code or config snippet where it helps.
- Self-contained: a reader should not need another source to follow it.
- **Never link to or mention Interview items.** Learning is a reference; it doesn't know the questions exist.
- Each topic also has a 1–3 sentence `intro` saying what the topic covers and why it matters.

## Explain pages

Learning is the compact reference. An Explain page (`data/explain/mNN.json`) is where a reader goes when a Learning section doesn't make sense to them yet.

- **Reader:** an intelligent adult with common sense and no background in the field. Assume no domain knowledge, but never write as if for a child.
- **Depth:** explain what is needed to understand the Learning section, as deeply as that needs, and nothing more. No bloat.
- **No fixed structure or length.** Understand the topic first, then choose what suits it: a worked example, a comparison, a figure, or just a few plain paragraphs. Use an analogy only if it really helps. Self-check questions are optional.
- **Explain every term and symbol before relying on it.** An idea that many pages need goes on a Basics page (`data/explain/basics.json`), linked where it is used.
- **Cover what's hard:** after the page, the reader should be able to follow the whole matching Learning section, including its formulas and numbers.
- **Simplify, never distort.** Numbers from an experiment must come from really running it. Say when an example is invented.
- Like Learning, never link to Interview. Every page gets an independent review before publishing.

## Interview items

Every item must be answerable from its linked Learning sections plus general engineering sense. If an answer depends on something no Learning section explains, add it to Learning.

- **prompt:** exactly what an interviewer would say. One or two sentences. Incidents are phrased as incidents.
- **context** (optional): facts the interviewer gives if asked (corpus size, stack, constraints).
- **say** (questions and scenarios): the short spoken answer, shown first. See "Spoken answers" below.
- **must:** the 2–4 checklist positions (counted from 0) that `say` covers. The rest are bonus.
- **answer:** the full answer, shown under "If they dig deeper", **written as a strong candidate would say it**, first person where natural. Structured with bold step labels or short lists for L3. No filler, no "great question".
- **checklist:** 3–8 points, each a distinct, checkable thing a good answer contains. Every checklist point must appear in the answer. Phrase as short noun phrases.
- **followups:** ids of items an interviewer would naturally ask next. Follow-ups are full items with their own answer and checklist. Chains are good; loops are not allowed.
- **learn:** the sub-topic ids the answer relies on (1–5).
- **MCQ:** 4 options, exactly one clearly correct, plausible distractors, a one-line `why` for every option, and an `answer` explaining the correct choice.
- **Scenario:** an incident or design request with a twist. The answer: clarify → find the broken stage → fix → prove it with a measurement.
- **Practical:** only for rounds that really happen (Python/DSA coding, SQL, timed RAG/API builds). Match the real round: brief, time limit, allowed tools, sample input and expected output, reference solution, checklist rubric.

## Spoken answers

An interview is a conversation. `say` is what the candidate says out loud first; `answer` holds the detail for follow-ups.

- **Length:** questions 40–80 words, scenarios 80–120. A simple definition can be shorter.
- **Sound like a person talking:** contractions, short sentences, everyday words, first person where natural. Read it aloud; if you'd stumble or run out of breath, rewrite it.
- **Answer first,** then the main reason, then at most one example or caveat. Leave the rest for the follow-up.
- **Plain paragraphs only:** no headings, bullets, bold, code blocks, formulas or symbols such as → and ×. A short name in `code` is fine if people say it aloud.
- **Numbers** only when they carry the point, in a form people say ("about nine gigabytes").
- **Scenarios** follow: what I suspect → how I'd check it → what I'd do → how I'd know it worked. Ask a clarifying question only if it changes the answer.
- **Simplify, never distort.** `say` must be true on its own and agree with `answer`. Keep the "usually" and "it depends" that make it true, and add no new technical claims.

Example, "Why LayerNorm instead of BatchNorm?":

> Mainly because BatchNorm depends on the rest of the batch, and that's awkward for text. Sentences have different lengths, so you'd be averaging over padding, and when you're generating you may only have one sequence. LayerNorm normalises each token on its own, so none of that matters, and it behaves the same in training and inference.

## Accuracy rules

1. **Only state what you are sure is true.** If unsure, leave it out or state it as a judgement ("I'd start with…").
2. **Numbers:** use only well-established ones (RRF k = 60; BM25 k1 ≈ 1.2–2.0, b = 0.75; 768-dim float32 vector = 3,072 bytes). Label heuristics as starting points, not facts ("a common starting point is 512 tokens with 10–20% overlap"). Do arithmetic exactly; show it when it matters.
3. **No invented statistics, benchmarks, studies, quotes or company examples.** Don't attribute claims to papers unless certain of the attribution.
4. **No prices.** Model and cloud prices change; explain cost with formulas and token counts instead.
5. **Library APIs change.** Teach concepts; name only stable, well-known classes and functions, and avoid version-specific signatures. Never invent a parameter or method.
6. **Say when it depends**, and on what.
7. Every SQL and code sample must be correct and runnable as written for the stated dialect or language.

## Style

- Plain English, short sentences, active voice. Explain jargon the first time it appears in a section.
- Markdown allowed: `##`/`###` headings (Learning only), lists, **bold**, `code`, fenced code with a language, tables, `::: Title … :::` callouts.
- British/Indian spelling is fine; be consistent within a file.

## Ids

- Items: `q-MM-NNN` (question, scenario, MCQ) and `p-MM-NNN` (practical). `MM` = module. Give each topic its own hundred: topic 8.1 → 101–199, 8.2 → 201–299, and so on.
- Learning refs use syllabus ids: `8.3.3`.
