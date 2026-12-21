# Quiz Cards

**Read a three-line card, then use it in a situation.** A small, offline-friendly study app plus an open deck
format and a quality checker that rejects "memorise this sentence" questions.

**[Live demo](https://quiz-cards-demo-iota.vercel.app)** · [한국어](#한국어) · [Deck format](docs/deck-format.md) · [Checker rules](docs/deck-format.md#checker-rules) · [Make a deck with an LLM](prompts/make-deck.md)

| Learn card | Apply it | Explanations for every option | Stats |
|---|---|---|---|
| ![learn card](docs/screenshots/phone-light-2learn.png) | ![question](docs/screenshots/phone-light-3question.png) | ![explanation sheet, dark](docs/screenshots/phone-dark-4sheet.png) | ![stats](docs/screenshots/phone-light-6stats.png) |

## Why

Most flashcards test whether you can repeat a sentence. Quiz Cards tests whether you can **use** an idea:

1. A **learn card** gives the idea in exactly three lines and one example.
2. A **question** puts it in a new situation. Options are real misconceptions, shuffled on screen.
3. **Every option has a why**, so a wrong pick teaches you which misconception you hold.
4. You grade yourself — *Knew it · Unsure · Didn't know* — and a Leitner schedule decides when you see the card again.
5. **Today's 5** (3 reviews + 2 new) with a progress ring and a day streak. Correct answers build a combo.
6. **Concept progress**: answer a deck's questions alone on **3 different days in a row** (a miss resets it; the try right after a learn card is practice and does not count). Then the app asks you to **explain it in your own words**. It stores the text; feedback happens wherever your notes live (see [Pull progress](#pull-progress-to-your-notes)).
7. **Flashcards**: flip through learn cards (tap, swipe, ←/→). No grading.

The deck format and the checker are the core of the project. The app is a thin, dependency-free page.

## 3-minute start

Needs Node 20.11+ and Python 3.9+. No packages to install.

```bash
git clone https://github.com/inpilot-dev/quiz-cards && cd quiz-cards
node dev.mjs                         # http://localhost:4319 — two example decks
bin/quiz-cards check examples/*.json # quality score per deck
```

Add your own decks:

```bash
mkdir decks && cp examples/http-idempotency.json decks/mine.json   # edit it
python3 collect.py                   # decks/ + examples/ → public/cards.json (+ quality summary)
```

Read decks from anywhere (notes folders, HTML reports) with `quiz.config.local.json` (git-ignored):

```json
{ "sources": [{ "glob": "~/notes/**/*.json", "tag": "notes" }],
  "block_dirs": ["private"], "pii": { "employee id": "\\bE\\d{6}\\b" } }
```

Optional `topics` keeps a fixed topic list across decks from many places:

```json
"topics": { "order": ["AI", "Dev", "Other"],
            "alias": { "LLM": "AI", "backend": "Dev" },
            "deck":  { "Company structure": "Dev" },
            "extra": { "name": "My work", "tags": ["reports"] } }
```

`deck` (deck title or file name) wins over `alias`. A topic outside `order` becomes `Other` with a warning. Cards from an `extra.tags` source that land in `Other` move to the `extra.name` topic and are marked `extra`: they stay out of the daily set and concept progress, and show up only when you pick that topic.

## Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Finpilot-dev%2Fquiz-cards)

- With no `public/cards.json` the site shows the example decks (`public/examples.json`).
- To publish your own decks, run `python3 collect.py` locally and deploy with `vercel --prod` (the generated `cards.json` is uploaded, not committed).
- `QUIZ_PASSWORD` (optional): Basic Auth on every path. Set it whenever your decks are personal.
- Upstash Redis (optional, free tier): add it from the Vercel Marketplace to sync progress across devices. Without it, progress stays in the browser (`localStorage`).
- Works offline after the first visit (service worker) and installs as an app (PWA).

## Deck format (v1)

One JSON file per deck. Full spec: [docs/deck-format.md](docs/deck-format.md) · JSON Schema: [schema/deck.v1.schema.json](schema/deck.v1.schema.json).

```json
{ "format": "quiz-cards/deck@1", "title": "HTTP idempotency", "topic": "Web APIs",
  "source": "https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2",
  "items": [{
    "learn": { "title": "…", "lines": ["…", "…", "…"], "ex": "…" },
    "q": "Your app times out on PUT /profile. Can it retry automatically?",
    "options": ["…", "…", "…", "…"], "answer": 0, "why": ["…", "…", "…", "…"],
    "src": "https://…#section-9.2.2" }] }
```

## Checker

```bash
bin/quiz-cards check deck.json [--min 80] [--json]   # score 0–100 per item and deck, with reasons
bin/quiz-cards add draft.json --min 80               # copies to decks/ only if it passes
```

Errors (score 0): broken format, empty why, personal data. Warnings (points off): option referenced by letter,
"all of the above", correct option given away by length, definition-recall question, missing or non-3-line learn card,
answer copied into the learn card, thin why, missing `src`, and at deck level answer-position bias and
"longest option is the answer" bias.

Example run on a real personal set of 13 questions (6 decks, names hidden):

| deck | items | score | rules hit |
|---|---|---|---|
| deck 1 (older HTML page) | 8 | 79 | learn-missing ×8 · src-missing ×8 · length-giveaway ×1 |
| decks 2–6 | 1 each | 90 | length-giveaway ×5 — the right answer was 1.5× longer than the others |

Average 83.1. The two example decks score 100; the checker caught their first drafts with every answer in position A.

## Make decks with an LLM

[`prompts/make-deck.md`](prompts/make-deck.md) turns a URL or file into a deck: pick ideas that change decisions, write
3-line learn cards, new situations, misconception options of similar length, a why per option, and `src`.
[`skills/make-deck/`](skills/make-deck/SKILL.md) wraps it as a Claude Code skill that must pass `quiz-cards add --min 80`
before anything is saved. This repo never calls an LLM API itself.

## Pull progress to your notes

`bin/pull-progress.mjs` writes one JSON file per run: for every concept, the days you answered alone, the count toward 3, and your explanation.

```bash
node bin/pull-progress.mjs --url https://your-deploy --out ~/notes/quiz-progress.json   # QUIZ_PASSWORD from env
npm run pull                                                                            # or set "pull" in quiz.config.local.json
```

```json
{"pulled": "2026-12-26T09:00:00.000Z", "goal": 3, "concepts": {
  "idempotency": {"deck": "wiki-idempotency", "days": ["2026-12-16", "2026-12-19", "2026-12-26"], "n": 3, "open": true,
                  "cards": 2, "seen": 2, "explain": {"text": "…", "at": "2026-12-26T08:58:00Z"}}}}
```

`"pull": {"url": …, "out": …, "keychain": {"service": …, "account": …}}` in `quiz.config.local.json` reads the password from the macOS keychain.

## Keyboard

`1`–`5` or `A`–`E` pick · `Enter` next / Knew it · `2` Unsure · `Esc` home. Flashcards: `←` `→` move · `Space` flip.

## Project layout

| path | what |
|---|---|
| `collect.py` | collect decks → `public/cards.json`, checker, `add` (Python stdlib only) |
| `public/` | the app: `index.html` (progress adapter), `quiz.js` (screens, ko/en strings), `srs.js` (Leitner schedule, stats), `sw.js` |
| `api/progress.js`, `api/explain.js` | optional sync of progress and explanations (Upstash Redis REST, shared code in `api/_store.js`) |
| `bin/pull-progress.mjs` | pull per-concept progress + explanations into a JSON file |
| `middleware.js` | optional password |
| `tests/` | `npm test` — Python `unittest` + `node --test` |

## License

[MIT](LICENSE). Contributions welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

---

## 한국어

**세 줄짜리 배우기 카드를 읽고, 바로 상황에 적용하는 문제를 푼다.** 오프라인에서도 되는 작은 공부 앱 + 공개 덱 형식 + "문장 외우기" 문항을 걸러 내는 검사기.

- **배우기 → 적용**: 배우기 카드(3줄 + 예시 하나) 다음에 새 상황 문제. 보기는 실제로 많이 하는 오해이고 화면에서 섞인다.
- **보기마다 해설**: 틀리면 내가 가진 오해가 무엇인지 안다.
- **간격 반복**: 알았음·헷갈림·몰랐음으로 스스로 평가하면 Leitner 상자가 다음 볼 날(1·2·4·8·16일)을 정한다. 시작 화면 기본은 "오늘 볼 카드". 주제는 섞어서 낸다. 몰랐음은 세션 끝에 한 번 더.
- **오늘의 5문제**: 복습 3 + 새 개념 2, 목표 링·연속 일수(🔥). 연속으로 맞히면 콤보.
- **개념별 진도**: 같은 덱을 **서로 다른 날 혼자 연속 3번** 맞히면(틀리면 0, 배우기 카드 직후 문제는 연습이라 안 셈) **내 말로 설명하기**가 열린다. 설명은 저장만 하고, 피드백은 노트 쪽에서 받는다 — `npm run pull`이 개념별 날짜·횟수·설명을 JSON 한 파일로 가져온다.
- **카드 넘기기**: 배우기 카드를 앞뒤로 뒤집으며 훑는다(탭·스와이프·←/→). 기록은 안 바뀐다.
- **통계**: 정답률·본 카드·연속 일수·주제별 약한 순·상자별 카드 수.
- **PWA·오프라인·한/영 화면**, 키보드 단축키.

### 3분 시작

```bash
git clone https://github.com/inpilot-dev/quiz-cards && cd quiz-cards
node dev.mjs                          # http://localhost:4319 — 예시 덱 2개
bin/quiz-cards check examples/*.json  # 덱 질 점수
```

내 덱은 `decks/*.json`에 두거나, 다른 폴더를 읽게 `quiz.config.local.json`(gitignore)에 glob을 적고 `python3 collect.py`. 주제를 정해 둔 목록으로 맞추려면 같은 파일에 `topics`(order·alias·deck·extra)를 적는다 — 목록 밖 주제는 '기타'가 되고, `extra.tags` 출처에서 '기타'로 떨어진 문항은 `extra.name` 주제로 빠져 오늘의 문제에 안 나온다.

### 배포

- 위의 Vercel 버튼 → 예시 덱 데모. 내 덱은 맥에서 `python3 collect.py && vercel --prod`.
- `QUIZ_PASSWORD`(선택): 개인 덱이면 꼭 넣는다. 없으면 공개.
- Upstash Redis(선택): 넣으면 기기 사이 기록 동기화, 없으면 브라우저에만 저장.

### 덱 만들기·검사

- 형식: [docs/deck-format.md](docs/deck-format.md)
- LLM 프롬프트: [prompts/make-deck.md](prompts/make-deck.md), Claude Code 스킬 예: [skills/make-deck](skills/make-deck/SKILL.md)
- `bin/quiz-cards check <덱>` — 형식 오류 + 질 규칙 점수. `bin/quiz-cards add <초안> --min 80` — 통과해야 `decks/`에 저장.
