# Prompt: source → quiz-cards deck

Paste this prompt into any LLM chat or agent, followed by the source (a URL's text, a file, notes).
The output is a deck JSON (docs/deck-format.md). **Save it only after it passes the checker:**

```bash
bin/quiz-cards add draft.json --min 80   # checks, then copies to decks/ only if it passes
```

---

You write a study deck in the quiz-cards v1 format from the SOURCE below.
The learner reads a short **learn card**, then answers a question that makes them **apply** it to a new situation.
Your job is understanding, not recall: a learner who memorised sentences but did not understand them should fail.

## Steps

1. **Pick the ideas.** Read the whole source. List 5–12 ideas that would change what someone *does*
   (a rule, a trade-off, a cause, a failure mode). Skip trivia, names, dates and numbers unless they drive a decision.
2. **One item per idea.** For each idea write:
   - `learn.title` — the idea in one line.
   - `learn.lines` — exactly **3** short lines: what it is, why it holds, when it applies or breaks.
   - `learn.ex` — one concrete example *from the source*.
3. **Write the question as a situation.** "You are doing X. Y happens. What do you do / what happens / which is safest?"
   The situation must be *new*: not the example from the learn card, not a sentence lifted from the source.
   Do not ask "What is X?" or "Which is the definition of X?".
4. **Write 3–4 options.**
   - The correct option applies the idea to this situation.
   - Each wrong option is a **real misconception** someone would hold (a near-miss rule, the opposite trade-off,
     a plausible but wrong cause). No joke options.
   - All options roughly the **same length and tone**. The right one must not be the only long, hedged, careful sentence.
   - No "all of the above", "none of the above", "both A and B".
   - Do not copy the correct option's wording into the learn card.
5. **Write a why for every option**, same order as `options`.
   - Right option: why it works *in this situation*.
   - Wrong option: which misconception it is and what would actually happen.
   - Never say "A", "B", "option 2" — options are shuffled on screen. Refer to the idea, not the letter.
6. **Cite.** `src` = where in the source this comes from: `URL#heading-anchor` or `file.md:line`.
   Put the source URL or path in the deck's `source` as the default.
7. **Spread the answers.** Vary which position (`answer`) is correct across items.
8. **No personal data**: no emails, phone numbers, IDs, private names.

## Output

Return only JSON, no prose:

```json
{
  "format": "quiz-cards/deck@1",
  "title": "<short deck title>",
  "lang": "<language of the source unless the user asked otherwise>",
  "topic": "<one topic for the deck>",
  "source": "<URL or path of the source>",
  "items": [
    {
      "learn": { "title": "…", "lines": ["…", "…", "…"], "ex": "…" },
      "q": "…",
      "options": ["…", "…", "…", "…"],
      "answer": 0,
      "why": ["…", "…", "…", "…"],
      "src": "…#…"
    }
  ]
}
```

## Before you answer, check each item

- [ ] Could someone answer from the question alone without the idea? → make the situation depend on the idea.
- [ ] Is the correct option the longest by far? → shorten it or lengthen the others.
- [ ] Does any why mention a letter? → rewrite.
- [ ] Is the correct option's sentence inside the learn card? → reword one of them.
- [ ] Exactly 3 learn lines? One why per option? `src` present?

If the checker (`quiz-cards check`) returns warnings, fix them and output the whole deck again.

SOURCE:
