# Deck format v1

A **deck** is one JSON file. Each item is a short **learn card** followed by a
question that makes you **apply** what you just read to a situation. Recall of
definitions is not the goal; using the idea is.

JSON Schema: [`schema/deck.v1.schema.json`](../schema/deck.v1.schema.json).
Quality rules on top of the schema: `quiz-cards check` (see [checker rules](#checker-rules)).

## Example

```json
{
  "format": "quiz-cards/deck@1",
  "title": "HTTP idempotency",
  "lang": "en",
  "topic": "Web APIs",
  "tags": ["http"],
  "source": "https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2",
  "items": [
    {
      "learn": {
        "title": "Idempotent = repeating it changes nothing more",
        "lines": [
          "A request is idempotent if sending it twice leaves the server in the same state as sending it once.",
          "PUT and DELETE are idempotent by definition; POST is not.",
          "Idempotent requests are safe to retry after a timeout."
        ],
        "ex": "DELETE /cart/items/42 twice: the item is gone either way."
      },
      "q": "Your mobile app times out on PUT /profile with a new name. Can it retry automatically?",
      "options": [
        "Yes — a second identical PUT leaves the same profile",
        "No — the server may now store the new name twice",
        "Only if the first attempt returned 201 Created",
        "Only if the retry is sent as a POST instead"
      ],
      "answer": 0,
      "why": [
        "PUT sets the resource to the body you send. Doing it twice leaves the same profile.",
        "A replace cannot create a second copy; that risk belongs to POST, which appends.",
        "You never got the first response, so you cannot branch on its status.",
        "POST is the non-idempotent method; switching to it makes a retry less safe."
      ],
      "src": "https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2",
      "tags": ["retry"]
    }
  ]
}
```

## Fields

All text is plain text: no Markdown or HTML (backticks and `**` show up literally).
Line breaks and indentation are kept, so a short code snippet stays readable.


### Deck

| field | required | meaning |
|---|---|---|
| `format` | recommended | `"quiz-cards/deck@1"` |
| `title` | recommended | Deck name shown to people |
| `lang` | optional | Language of the content (`en`, `ko`, …) |
| `topic` | optional | Default `topic` for items |
| `tags` | optional | Added to every item's tags |
| `source` | optional | Default `src` for items (URL or file path) |
| `items` | **yes** | List of items. A bare list is also accepted as a deck. |

### Item

| field | required | meaning |
|---|---|---|
| `topic` | recommended | Group shown on the start and stats screens. Falls back to the deck `topic`, then `"기타"` (other). |
| `learn` | recommended | `{title, lines, ex}`. **3 lines** that teach just enough to answer. `ex` = one concrete example. |
| `q` | **yes** | A situation and a decision. "You are doing X and Y happens. What do you do?" — not "What is X?" |
| `options` | **yes**\* | 2–5 distinct answers. Shuffled on screen. |
| `answer` | **yes**\* | Index of the correct option (0-based). |
| `why` | **yes**\* | One explanation **per option**, same order. Say why *this* option is right or wrong. |
| `src` | recommended | Where in the original this comes from: `https://…#section` or `notes.md:42`. |
| `tags` | optional | Free labels. |

\* Alternative option form (used by report-design pages): `"o": [{"t": "option text", "why": "…"}]` plus
`"a": "text of the correct option"`. Use either `options/answer/why` or `o/a`, not both.

### Where decks can live

- `*.json` — a deck file as above.
- `*.html` — a page with `<script type="application/json" id="quiz">{ deck }</script>`.
- Legacy HTML with `<div class="q card" data-a="N">` blocks is still read.

## Writing rules

1. **Learn, then apply.** The learn card holds the idea. The question puts it in a new situation. If the answer
   sentence appears word for word in the learn card, the question tests reading, not understanding.
2. **Every option gets a why.** A wrong option's why names the misconception behind it.
3. **Never point at letters.** Options are shuffled, so "A is wrong because…" or "both B and C" break.
   No "all of the above" / "none of the above".
4. **Do not give it away by length.** The correct option should not be the one long, careful sentence among short ones.
5. **Cite the source.** `src` lets a learner check the original.
6. **No personal data.** Emails, phone numbers and IDs are rejected, in the item text and in `tags`, `topic`,
   `src`, the deck `title` and the file name. A hit in a deck-level field removes every item that inherits it;
   for the deck `title` and the file name that is the whole deck. `collect` then exits 2, so a chained deploy stops.
   A malformed item is only skipped (exit 0), unless it also holds personal data: then `collect` exits 2 and prints the item number, not its text.

## Checker rules

`quiz-cards check deck.json` prints a score (0–100) per item and per deck with reasons.

| rule | level | what it checks |
|---|---|---|
| `format` | error | Every item is an object, required fields, 2–5 distinct options, `answer` in range, one `why` per option |
| `pii` | error | Email, phone, plus patterns from `pii` in the config, in the item text, `tags`, `topic`, `src`, deck `title` and file name. Inside URLs in those extra fields, `/@handle`, `pkg@1.2.3` and plain long numbers are allowed |
| `why-missing` | error | An option has an empty why |
| `why-letter` | warn −15 | A why or the question refers to an option by letter ("A는", "option B", "B ✓") |
| `all-of-above` | warn −15 | "All/none of the above", "모두 맞다" |
| `length-giveaway` | warn −10 | The correct option is the longest by a wide margin (≥ 1.5× the others' average) |
| `recall-question` | warn −10 | Question asks for a definition ("What is …", "…란 무엇", "뜻은") |
| `short-question` | warn −5 | Question under 15 characters: probably no situation |
| `learn-missing` | warn −15 | No learn card |
| `learn-lines` | warn −5 | Learn card does not have exactly 3 lines |
| `learn-copies-answer` | warn −10 | The correct option text is copied into the learn card |
| `why-thin` | warn −5 | A why under 8 characters ("wrong", "맞음") |
| `src-missing` | warn −5 | No `src` on the item or deck |
| `answer-position` | deck warn −10 | With ≥ 5 items, one answer position holds ≥ 60% of answers |
| `longest-is-answer` | deck warn −10 | With ≥ 5 items, the correct option is the longest in > 50% of items |

Item score = 100 − warnings (errors → 0). Deck score = mean item score − deck warnings.
`--min N` exits 1 when the deck score is below N; any error exits 1.
