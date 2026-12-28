# AI Engineer Prep

A static site for preparing for AI Engineer interviews in pairs. It has two sections:

- **Interview:** questions, scenarios, MCQs and practical tasks, each with a model answer, a checklist of points the answer should cover, follow-up questions and links to the topics behind it.
- **Explain:** longer, from-scratch explanations of Learning sections, for readers new to a topic (being added module by module).
- **Learning:** the full syllabus written out topic by topic, for understanding what you're talking about.

No build step and no backend. Content lives in JSON files; each visitor's progress is saved in their own browser.

## Run it locally

Browsers won't load the JSON files from a page opened by double-clicking, so serve the folder:

```
python -m http.server 8000
```

Then open http://localhost:8000.

## Put it on GitHub Pages

1. Create a GitHub repository and push this folder's contents to it (the folder holding `index.html` is the repository root).
2. In the repository, open **Settings → Pages**, set **Source** to "Deploy from a branch", pick `main` and `/ (root)`, and save.
3. After a minute the site is live at `https://<your-username>.github.io/<repository-name>/`.

Every push to `main` updates the site. The empty `.nojekyll` file stops GitHub from processing the files.

**The repository must be public for a free GitHub Pages site,** and anyone with the link can read the site.

## What the site remembers

Each visitor's browser keeps, in `localStorage`:

- the last Interview and Learning pages they were on (the "Continue" cards),
- which levels they've marked cleared on each topic,
- which items they've seen, their checklist ticks and their MCQ picks,
- light or dark mode (by default it follows the device).

Nothing is sent anywhere. Progress stays on that browser and device: it doesn't follow you to another device, and you can't see your partner's.

## How to practise

1. Pick a topic in **Interview**. Start at L1.
2. One person asks the question. The other answers out loud.
3. The asker opens the answer and ticks each checklist point the answer covered.
4. Go through the follow-ups the same way. Read the linked **Learning** sections for anything that was weak.
5. When your partner judges the level cleared, press **Mark L1 cleared** and move to L2. Stop at the topic's target level.

## Files

```
index.html                 the page
css/app.css                all styling (light and dark themes)
js/app.js                  screens, routing and actions
js/data.js                 loads the content files
js/store.js                the visitor's saved progress
js/md.js                   Markdown renderer for content text
data/syllabus.json         modules → topics → sub-topics, with ids and target levels
data/manifest.json         which content files exist for each module
data/learning/mNN.json     Learning text for module NN
data/explain/mNN.json      Explain pages for module NN (ids also listed under "explained" in the manifest)
data/explain/basics.json   Shared Basics pages used by many explanations
data/interview/mNN.json    Interview items for module NN
tools/validate.py          checks content files for mistakes
DESIGN.md                  the frozen visual design
```

## Adding content

Always run the validator before pushing:

```
python tools/validate.py
```

It lists every problem (bad ids, broken follow-up or topic links, missing fields, MCQ answers out of range, Learning text that links to Interview) and exits with an error if there are any.

### Ids

- **Modules, topics and sub-topics** come from `data/syllabus.json`: module `8`, topic `8.3`, sub-topic `8.3.3`. Don't renumber them once content uses them.
- **Interview items:** `q-MM-NNN` for questions, scenarios and MCQs, `p-MM-NNN` for practical tasks. `MM` is the two-digit module number and must match the file the item is in. Example: `q-08-031` lives in `data/interview/m08.json`.

### A new module file

Add it to `data/manifest.json`:

```json
{ "version": 1, "modules": {
  "8": { "learning": "learning/m08.json", "interview": "interview/m08.json" }
} }
```

### Learning file

Keyed by topic id, then sub-topic id. Text is Markdown. Sub-topics without text show "Not written yet."

```json
{
  "module": "8",
  "topics": {
    "8.3": {
      "intro": "One or two paragraphs that open the topic.",
      "subtopics": {
        "8.3.1": "Markdown text for this sub-topic…",
        "8.3.3": "…"
      }
    }
  }
}
```

Learning text must not link to the Interview section.

### Interview file

```json
{ "module": "8", "items": [ … ] }
```

Every item has:

| Field | Meaning |
|---|---|
| `id` | `q-08-031` or `p-02-007` |
| `topic` | Topic id, such as `"8.3"` |
| `level` | `"L1"` (screening), `"L2"` (core) or `"L3"` (deep) |
| `type` | `"question"`, `"scenario"`, `"mcq"` or `"practical"` |
| `prompt` | What the interviewer says. One line of Markdown. |
| `context` | Optional. Extra facts the interviewer gives if asked. |
| `answer` | The model answer, in Markdown. For an MCQ, the explanation. For a practical, the reference solution. |
| `say` | Questions and scenarios: the short spoken answer, shown first as "Say this". `answer` then appears under "If they dig deeper". |
| `must` | Positions (from 0) of the 2–4 checklist points `say` covers, shown as "Must say". |
| `checklist` | The points a good answer covers. Shown as tick boxes. |
| `followups` | Ids of other items asked next. Each follow-up is a full item of its own, with its own answer, checklist and follow-ups. |
| `learn` | Sub-topic or topic ids the answer depends on, such as `["8.3.3", "11.3.1"]`. |

MCQs also have:

```json
"options": [
  { "text": "Dense vector search", "why": "Why this option is right or wrong." },
  { "text": "BM25 keyword search", "why": "…" }
],
"correct": 1
```

`correct` is the index of the right option, counting from 0.

Practical tasks also have:

```json
"time_limit_min": 15,
"meta": { "Round": "SQL screen", "Time limit": "15 minutes", "Allowed": "Shared editor, no AI tools" },
"brief": "The task as the interviewer gives it, with tables and sample data in Markdown."
```

Only add practical tasks for round types that really happen in these interviews: Python and DSA coding, SQL, and timed RAG or API builds.

### Markdown you can use

`## Heading`, `### Sub-heading`, paragraphs, `- lists`, `1. numbered lists`, `**bold**`, `*italic*`, `` `code` ``, fenced code blocks with a language (```` ```sql ````), tables, `[links](https://…)`, and callout boxes:

```
::: Numbers worth knowing
RRF uses k = 60 by convention.
:::
```

In tables, write a literal `|` as `\|`.
