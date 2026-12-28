# Design (frozen)

Approved on 18 December 2026. Change it only on purpose, and update this file when you do.

Mockups of every screen: https://claude.ai/artifact/Ge9u13QkkxgF6X1mrXWzoK

The implementation is `css/app.css`. This file records the rules behind it.

## Look

A calm, light, documentation-style interface with one blue accent, plus a matching dark theme.

- **Font:** Inter for everything; JetBrains Mono for code, tables of data and the timer.
- **Shape:** 12 px radius on cards, 8 px on buttons and inputs, 16 px pill chips. Thin 1 px borders, almost no shadow.
- **No decoration:** no gradients, no emoji, no coloured left-border cards. Icons are thin stroke SVGs.

## Colour tokens

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--bg` | #f7f8fa | #0f1218 | Page background |
| `--surface` | #ffffff | #171b23 | Cards, top bar, sidebar |
| `--surface-2` | #f2f4f7 | #1f2430 | Quiet fills: meta boxes, link chips, hover |
| `--border` | #e4e7ec | #2a303c | Card and row borders |
| `--border-strong` | #d0d5dd | #3a4250 | Inputs, buttons, chips |
| `--text` | #101828 | #eef1f5 | Headings, main text |
| `--text-2` | #344054 | #c9d0da | Body text |
| `--muted` | #475467 | #9aa4b2 | Labels, meta text |
| `--accent` | #2554d9 | #86a8ff | Links, active tab, primary buttons |
| `--accent-soft` | #eef3ff | #1d2842 | Active chip and tab fill, callouts |
| L1 | #067647 on #ecfdf3 | #74d7a0 on #123020 | Level 1 badges |
| L2 | #2554d9 on #eef3ff | #9db8ff on #1d2842 | Level 2 badges |
| L3 | #b93815 on #fff4ed | #ffae88 on #3a2217 | Level 3 badges |
| ok / bad | green / red | green / red | MCQ correct and wrong picks |

Text colours were chosen to keep at least 4.5:1 contrast against their backgrounds.

## Layout

- **Top bar** (60 px, sticky): brand, Interview / Learning / Explain tabs, search, "Last visit" link, light/dark toggle.
- **Search suggestions:** typing in the top-bar search opens a dropdown under it, grouped into Modules (with matching question and topic counts) and Questions (with level, topic and module), plus "See all results". Arrow keys move, Enter opens, Esc closes. The search page lists Modules first.
- **Sidebar** (272 px, sticky, scrolls on its own): the 16 modules; the current module expands to its topics. In Interview each module shows topics at target, such as `2/8`.
- **Content:** up to 1000 px wide for Interview pages; Learning articles up to 760 px with an "On this page" list on the right.
- Home pages (Interview and Learning) have no sidebar and use a card grid.

## Breakpoints

| Width | Change |
|---|---|
| ≤ 1100 px | "On this page" list hidden |
| ≤ 920 px | Sidebar becomes a slide-in menu behind a menu button; "Last visit" hidden |
| ≤ 600 px | Brand and search box hidden (search icon instead); checklists and two-column areas become one column; filter chips scroll sideways; question-list meta moves under the text |
| ≤ 430 px | Top bar spacing, tab padding and tab text tighten so three tabs fit |
| ≤ 360 px | They tighten again, with smaller icon buttons, so it fits on 320 px phones |

## Rules for growing content

Nothing may overflow the screen however much content an item has.

- **Follow-ups:** show 3, then "Show N more follow-ups".
- **Topic question lists:** show 10 per level, then "Show N more".
- **Learn links and filter chips:** wrap onto new lines (chips scroll sideways on phones).
- **Checklists:** a grid that adds columns when there's room and drops to one column on phones.
- **Tables and code:** scroll sideways inside their own box.
- **Sidebar and "On this page":** scroll on their own.

## Screens

**Interview**
1. Home: "Continue where you left off", status filters, a card per module with a progress bar per topic.
2. Topic question list: items grouped by L1 / L2 / L3, each group with "Mark cleared"; type, "Unseen only" and "Hide follow-ups" filters.
3. Question and Scenario: level and type filters, "Follow-up of" bar when opened as a follow-up, answer hidden until "Show answer", then the short "Say this" answer with the full one collapsed under "If they dig deeper", checklist split into "Must say" and bonus, follow-ups, Learning links.
4. MCQ: pick, then reveal; correct in green, a wrong pick in red, a reason under every option.
5. Practical: round details, a countdown timer, the brief with sample tables, and the solution and checklist hidden until opened.

**Learning**
1. Home: "Continue reading", a card per module listing its topics.
2. Topic: one article per topic, one section per sub-topic, previous and next topic at the end. Learning never links to Interview.

**Explain** (added 28 December 2026)
1. Home: a card for the shared Basics pages and one per module that has explanations.
2. Page: one article per Learning sub-topic, with "Helps to know first" links, optional line figures drawn in the theme's colours, and self-check questions whose answers open on click. It ends with a link back to the same Learning section. The sidebar lists only pages that exist.
3. A Learning section that has an Explain page shows "New to this? Read the explanation" under its heading.

**Search:** matching questions, Learning sections, explanations and topics.
