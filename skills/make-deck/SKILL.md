---
name: make-deck
description: Turn a source (URL, file, notes) into a quiz-cards deck of learn-then-apply questions, and save it only when `quiz-cards check` passes. Use when the user says "make a deck from this", "quiz me on this article", "덱 만들어줘", "이 글로 퀴즈".
---

# make-deck

Example Claude Code skill. Copy this folder to `~/.claude/skills/make-deck/` (or `.claude/skills/` in your project)
and set `QUIZ_CARDS` to where you cloned quiz-cards.

## Steps

1. **Get the source text.**
   - URL → fetch the page and keep the main text and its heading anchors.
   - File → read it and keep line numbers for `src` (`file.md:42`).
2. **Write the deck** by following `$QUIZ_CARDS/prompts/make-deck.md` exactly. Write the JSON to
   `$QUIZ_CARDS/drafts/<short-slug>.json`.
3. **Check and save in one step:**

   ```bash
   "$QUIZ_CARDS/bin/quiz-cards" add "$QUIZ_CARDS/drafts/<short-slug>.json" --min 80
   ```

   - Exit 0 → saved to `decks/`. Go to step 4.
   - Exit 1 → read every `✗` and `!` line, fix those items in the draft, and run the command again.
     Stop after 3 rounds and show the user the remaining warnings instead of lowering `--min`.
4. **Rebuild the cards** with `python3 "$QUIZ_CARDS/collect.py"` and tell the user the score and item count.

## Rules

- Do not lower `--min` or edit the checker to make a deck pass.
- Do not call any paid API from this skill; you are the model.
- Keep personal data out of decks. The checker rejects emails and phone numbers, but names and private facts are on you.
