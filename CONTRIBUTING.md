# Contributing

Thanks for helping. The most valuable contributions are **better questions and better checks**, not more UI.

## Ground rules

- No runtime dependencies. The app is plain JS; the tools are Python stdlib; tests use `unittest` and `node --test`.
- No LLM API calls in this repo. Deck generation lives in `prompts/` and `skills/` and is checked by `quiz-cards check`.
- Progress records keep their shape `{ok, miss, box, lastMiss, last}` and 12-hex card ids — existing users' history must keep working.
- Never commit personal decks or `quiz.config.local.json`.

## Setup

```bash
npm test          # Python + Node tests
node dev.mjs      # http://localhost:4319
```

## Kinds of changes

**A new example deck** (`examples/*.json`)
1. Write it from public sources and cite them in `src`.
2. `bin/quiz-cards check examples/your-deck.json --min 95` must pass.
3. `python3 collect.py examples` to rebuild `public/examples.json`, and commit both.

**A new checker rule** (`collect.py`)
1. Add it to `PENALTY` and to `item_issues` / `check_items`.
2. Add a row to the rule table in `docs/deck-format.md`.
3. Add a case to `tests/test_collect.py::Check.test_each_rule`, plus a false-positive case if the rule is a regex.

**UI text**: every string lives in the `STR` table at the top of `public/quiz.js`, in both `ko` and `en`.

**Service worker**: bump `VERSION` in `public/sw.js` whenever you change a file it caches.

## Pull requests

Keep them small, describe what a learner will notice, and include a screenshot at 390 px for UI changes.
