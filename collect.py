#!/usr/bin/env python3
"""문항 모으기 → public/cards.json (토큰 0, stdlib만).

읽는 곳 = 설정 파일의 sources (glob 목록)
  quiz.config.local.json 이 있으면 그것(.gitignore — 내 덱 경로), 없으면 quiz.config.json(예시 덱).
  {"sources": [{"glob": "~/notes/**/*.html", "tag": "notes"}, …],
   "block_dirs": ["private"],          # 이 이름의 폴더 아래 파일은 뺀다
   "pii": {"사번": "\\bE\\d{6}\\b"},    # 이메일·전화 말고 더 막을 패턴
   "out": "public/cards.json"}
  파일 종류
    *.json  덱 (docs/deck-format.md)
    *.html  1) <script type="application/json" id="quiz"> 2) 없으면 옛 <div class="q card" data-a="N|a~e">

JSON 형식 (quiz 칸·wiki 파일 공통)
  {"title": "…", "tags": ["…"], "items": [
     {"q": "질문", "options": ["A","B","C","D"], "answer": 0,
      "why": ["A 해설", …], "tags": ["…"],
      "topic": "개발",                       # 없으면 파일의 topic, 그것도 없으면 "기타"
      "learn": {"title": "…", "lines": ["…","…","…"], "ex": "내 작업 예시"}}]}  # 없어도 된다
  리스트만 있어도 된다 (= items).

검사: 출처 경로에 block_dirs 칸이 있거나, 출력에 실리는 글에 이메일·전화(+pii)가 있으면
그 문항을 빼고 이유를 찍고 exit 2 (`collect.py && vercel --prod`가 멈춘다).
문항 글뿐 아니라 tags·topic·src·덱 title·파일 이름도 본다. 덱의 칸은 문항이 물려받으므로 덱의 문항이 모두 빠진다.
형식이 깨진 문항(읽기 실패·보기와 정답 불일치·객체가 아닌 항목)은 빼고 이유만 찍는다 — exit 0.
깨진 문항 안에 개인정보도 있으면 exit 2 — 이때는 그 값이 찍히지 않게 질문 대신 몇 번째 항목인지 찍는다.

  python3 collect.py            # 모으기
  python -m unittest            # 시험 (tests/)
"""
import argparse, glob, hashlib, json, os, re, sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

HERE = Path(__file__).resolve().parent
# 전화: 앞뒤가 숫자·소수점이면 안 잡는다 — 0.30000000000000004 같은 긴 숫자가 걸렸다(12/19)
BASE_PII = {"이메일": r"[\w.+-]+@[\w-]+\.[\w.-]+", "전화": r"(?<![\d.])\+?\d{2,3}[\s-]?\d{3,4}[\s-]?\d{4}(?![\d.])"}
# URL과 파일 이름에서는 좁게 본다 — /@핸들, 버전(react@18.2.0/…), 그림 배율(@2x.png), 글 번호는 개인정보가 아니다.
# 전화는 +로 시작하거나, 두 군데를 띄웠거나, 010으로 시작하는 11자리일 때만.
URL_PII = {"이메일": r"(?<!/@)(?<![\w.+-])[\w.+-]+@(?!v?\d+\.\d|\d+x\.)[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}",
           "전화": r"(?<![A-Za-z0-9.])(?:\+\d{2,3}[\s-]?\d{3,4}[\s-]?\d{4}|\d{2,3}[\s-]\d{3,4}[\s-]\d{4}|010\d{8})(?![A-Za-z0-9]|\.\d)"}
# https://… 또는 host.tld/… (메일 주소의 뒷부분은 URL로 치지 않는다)
URL = re.compile(r"(?<![\w@.+-])(?:https?://|(?:[\w-]+\.)+[A-Za-z]{2,}/)\S*")
CFG = {"sources": [], "block_dirs": [], "pii": {}, "out": "public/cards.json", "topics": None}
EXAMPLES = {"sources": [{"glob": "examples/*.json", "tag": "example"}], "block_dirs": [], "pii": {}, "out": "public/examples.json", "topics": None}


def load_config(path=None):
    """설정 → CFG. path가 없으면 로컬 설정, 그것도 없으면 공개 기본 설정."""
    if path is None:
        local = HERE / "quiz.config.local.json"
        path = local if local.exists() else HERE / "quiz.config.json"
    CFG.update({"sources": [], "block_dirs": [], "pii": {}, "out": "public/cards.json", "topics": None})
    CFG.update(json.loads(Path(path).read_text()))
    return CFG


def pii_rules(url=False):
    return [(k, re.compile(v)) for k, v in {**BASE_PII, **(URL_PII if url else {}), **CFG["pii"]}.items()]


def meta_leaks(card):
    """문항 글 밖에서 출력에 실리는 칸(tags·topic·src·덱 title·파일 이름)의 개인정보 이유들.
    칸마다 따로 본다 — 이어 붙이면 숫자 태그들이 전화번호처럼 보인다."""
    out = []
    for where, vals in [("tags", card.get("tags", [])), ("topic", [card.get("topic")]), ("src", [card.get("cite")]),
                        ("덱 title", [card.get("deck")]), ("파일 이름", [card.get("src")])]:
        plain, urls = [], []
        for v in (str(v) for v in vals if v):
            if where == "파일 이름":
                urls.append(v)
            else:
                urls += [unquote(u) for u in URL.findall(v)]  # someone%40example.com
                plain.append(URL.sub(" | ", v))
        hits = [name for texts, rules in ((plain, pii_rules()), (urls, pii_rules(url=True)))
                for name, rx in rules if any(rx.search(t) for t in texts)]
        out += [f"{where}: {name} 패턴" for name in dict.fromkeys(hits)]
    return out


class Leak(str):
    """개인정보 때문에 뺀 이유. 형식 오류 이유는 그냥 str — 배포를 멈출지는 글이 아니라 이 종류로 가린다."""


def blocked(path):
    """block_dirs 폴더 아래 파일이면 그 이유, 아니면 None."""
    hit = set(Path(path).parts) & set(CFG["block_dirs"])
    return Leak(f"{'/'.join(sorted(hit))}/ 출처") if hit else None


def check(card, path):
    """개인정보 때문에 빼야 할 이유(Leak)를 돌려준다. 없으면 None."""
    if blocked(path):
        return blocked(path)
    lr = card.get("learn") or {}
    text = " ".join([card["q"], *card["options"], *card["why"], lr.get("title", ""), *lr.get("lines", []), lr.get("ex", "")])
    for name, rx in pii_rules():
        if rx.search(text):
            return Leak(f"{name} 패턴")
    return next(map(Leak, meta_leaks(card)), None)


def texts(v):
    """JSON 값 안의 글과 숫자를 모두 꺼낸다 (객체의 키도)."""
    if isinstance(v, dict):
        v = [*v, *v.values()]
    if isinstance(v, list):
        for x in v:
            yield from texts(x)
    elif v is not None and not isinstance(v, bool):
        yield str(v)


def raw_leaks(raw, deck):
    """make()가 읽지 못한 항목의 개인정보 이유들. 어느 칸이 깨졌는지 모르니 모르는 칸까지 다 본다.
    deck = 덱에서 물려받는 칸 {tags, deck, src} (meta_leaks의 card 모양)."""
    meta = {"tags": "tags", "topic": "topic", "src": "cite"}  # 항목의 칸 → meta_leaks의 칸
    it = raw if isinstance(raw, dict) else {}
    body = list(texts({k: v for k, v in it.items() if k not in meta} if it else raw))
    out = [f"{name} 패턴" for name, rx in pii_rules() if any(rx.search(t) for t in body)]
    for k, to in meta.items():
        for t in texts(it.get(k)):
            out += meta_leaks({to: [t] if to == "tags" else t})
    return list(dict.fromkeys(out + meta_leaks(deck)))


def answer_of(v):
    """옛 문항의 data-a: 숫자(0부터) 또는 보기 글자 a~e(12/2 문서들이 글자로 적었다)."""
    v = v.strip()
    return int(v) if v.isdigit() else "abcde".index(v.lower())


def card_id(src, q):
    # 출처 + 질문 해시: 같은 문항이 다시 모여도 기록이 이어진다
    return hashlib.sha1(f"{src}\n{' '.join(q.split())}".encode()).hexdigest()[:12]


def make(src, tags, it):
    if not isinstance(it, dict):
        raise ValueError(f"항목이 객체가 아님 ({type(it).__name__})")
    if "o" in it:  # report-design 이해용 형식: o:[{t, why}], a = 정답 보기 글
        it = {**it, "options": [o["t"] for o in it["o"]], "why": [o.get("why", "") for o in it["o"]],
              "answer": [o["t"] for o in it["o"]].index(it["a"])}
    opts = [str(o) for o in it["options"]]
    why = [str(w) for w in it.get("why", [])] + [""] * len(opts)
    a = int(it["answer"])
    if not 0 <= a < len(opts) or len(opts) < 2:
        raise ValueError(f"보기·정답이 맞지 않음: {it['q'][:40]}")
    c = {"id": card_id(src, it["q"]), "src": src, "tags": sorted(set(tags) | set(it.get("tags", []))),
         "topic": str(it.get("topic") or "기타"), "q": it["q"], "options": opts, "answer": a, "why": why[: len(opts)]}
    if it.get("src"):
        c["cite"] = str(it["src"])  # 원문 위치. (카드의 src = 덱 이름 — 기록 id에 들어가서 못 바꾼다)
    lr = it.get("learn")
    if lr:
        if not (lr.get("title") and isinstance(lr.get("lines"), list) and lr["lines"]):
            raise ValueError(f"learn에 title·lines가 없음: {it['q'][:40]}")
        c["learn"] = {"title": str(lr["title"]), "lines": [str(x) for x in lr["lines"]], "ex": str(lr.get("ex", ""))}
    return c


class Legacy(HTMLParser):
    """옛 이해용 문서: div.q.card[data-a] 안의 p(질문)·ol li(보기)·details li(해설)."""

    def __init__(self):
        super().__init__()
        self.items, self.title, self.json, self.topic = [], "", None, None
        self.cur = None   # 지금 문항
        self.depth = 0    # 문항 div 안 div 깊이
        self.buf = None   # 모으는 글
        self.where = None  # q | opt | why
        self.in_title = self.in_json = False
        self.in_svg = 0

    def handle_starttag(self, tag, a):
        a = dict(a)
        if tag == "title" and not self.title and not self.in_svg:  # 문서 제목 하나만 — SVG 안 <title>은 그림 설명이다(12/19)
            self.in_title = True
        if tag == "svg":
            self.in_svg += 1
        if a.get("id") == "quiz" and a.get("data-topic"):  # <section id="quiz" data-topic="…"> = 파일 topic
            self.topic = a["data-topic"]
        if tag == "script" and a.get("id") == "quiz" and a.get("type") == "application/json":
            self.in_json, self.json = True, ""
        if self.cur is None:
            if tag == "div" and {"q", "card"} <= set((a.get("class") or "").split()) and "data-a" in a:
                self.cur, self.depth = {"q": "", "options": [], "why": [], "answer": answer_of(a["data-a"]), "_sec": None}, 1
            return
        if tag == "div":
            self.depth += 1
        if tag in ("ol", "details"):
            self.cur["_sec"] = tag
        elif tag == "p" and not self.cur["q"] and self.cur["_sec"] is None:
            self.buf, self.where = [], "q"
        elif tag == "li" and self.cur["_sec"] in ("ol", "details"):
            self.buf, self.where = [], "opt" if self.cur["_sec"] == "ol" else "why"

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag == "svg" and self.in_svg:
            self.in_svg -= 1
        if tag == "script":
            self.in_json = False
        if self.cur is None:
            return
        if self.buf is not None and ((self.where == "q" and tag == "p") or (self.where != "q" and tag == "li")):
            t = " ".join("".join(self.buf).split())
            if self.where == "q":
                self.cur["q"] = re.sub(r"^\d+\.\s*", "", t)
            elif self.where == "opt":
                self.cur["options"].append(t)
            else:
                self.cur["why"].append(re.sub(r"^[A-Z]\s*✓?\s*[—-]\s*", "", t))
            self.buf = None
        if tag in ("ol", "details"):
            self.cur["_sec"] = "done" if tag == "details" else None
        if tag == "div":
            self.depth -= 1
            if self.depth == 0:
                self.cur.pop("_sec")
                self.items.append(self.cur)
                self.cur = None

    def handle_data(self, d):
        if self.in_title:
            self.title += d
        if self.in_json:
            self.json += d
        if self.buf is not None:
            self.buf.append(d)


def read_html(path):
    p = Legacy()
    p.feed(path.read_text(errors="replace"))
    if p.json is not None:
        d = json.loads(p.json)
        return p.title.strip(), d
    return p.title.strip(), {"items": p.items, "topic": p.topic}


def load(path, root_tag):
    """파일 하나 → (src, tags, items, meta). 덱의 topic·source는 항목 기본값으로 내린다."""
    if path.suffix == ".json":
        title, d = "", json.loads(path.read_text())
    else:
        title, d = read_html(path)
    if isinstance(d, list):
        d = {"items": d}
    dflt = {"topic": d.get("topic"), "src": d.get("source")}
    items = d.get("items", [])
    if not isinstance(items, list):  # 객체를 그대로 돌면 키만 보고 안의 글(개인정보)을 놓친다
        items = [items]
    items = [{**{k: v for k, v in dflt.items() if v}, **it} if isinstance(it, dict) else it for it in items]
    return path.stem, [root_tag, *d.get("tags", [])], items, {"title": d.get("title") or title}


def sources():
    """설정 glob 순서대로, glob 안은 이름순. 같은 파일은 한 번."""
    seen = set()
    for s in CFG["sources"]:
        g = os.path.expanduser(s["glob"])
        for p in sorted(glob.glob(g if os.path.isabs(g) else str(HERE / g), recursive=True)):
            if p not in seen and Path(p).is_file():
                seen.add(p)
                yield Path(p), s.get("tag", "deck")


def topic_of(c, root_tag, deck, warn):
    """설정 topics로 주제를 맞춘다. 없으면 문항 글의 topic 그대로.
    순서: deck 규칙(덱 제목·파일 이름) → alias → 목록에 있나. 목록 밖이면 '기타'.
    extra.tags 출처(예: 작업 보고서)에서 '기타'로 떨어진 문항 → extra.name 주제 + extra 표시(오늘의 문제에서 빠짐)."""
    T = CFG.get("topics")
    if not T:
        return c["topic"], False
    order, alias, ex = T.get("order", []), T.get("alias", {}), T.get("extra") or {}
    t = next((v for k, v in T.get("deck", {}).items() if k in (deck, c["src"])), None)
    if t is None:
        t = alias.get(c["topic"], c["topic"])
        if t not in order:
            if c["topic"] != "기타" and root_tag not in ex.get("tags", []):
                warn.add(f"주제 목록에 없음: {c['topic']} → 기타 ({c['src']})")
            t = "기타"
    if t == "기타" and root_tag in ex.get("tags", []) and ex.get("name"):
        return ex["name"], True
    return t, False


def collect(srcs, warn=None):
    warn = set() if warn is None else warn
    cards, bad, seen = [], [], set()
    for path, tag in srcs:
        try:
            src, tags, items, meta = load(path, tag)
        except Exception as e:  # 깨진 파일 하나가 전체를 막지 않게
            bad.append((path, "-", f"읽기 실패: {e}"))
            continue
        for n, it in enumerate(items, 1):
            try:
                c = make(src, tags, it)
                if meta["title"]:
                    c["deck"] = meta["title"]
                c["topic"], extra = topic_of(c, tag, meta["title"], warn)
                if extra:
                    c["extra"] = True  # 고를 때만 나온다 (오늘의 문제·개념 진도에서 빠짐)
            except Exception as e:
                leaks = raw_leaks(it, {"tags": tags, "deck": meta["title"], "src": src})
                why = blocked(path) or (Leak(f"{leaks[0]}, 형식도 깨짐") if leaks else str(e))
                # 개인정보가 있으면 질문도 예외 글도 찍지 않는다 — 둘 다 항목의 값을 그대로 담는다
                q = "" if isinstance(why, Leak) or not isinstance(it, dict) else str(it.get("q", ""))[:40]
                bad.append((path, q or f"{n}번째 항목", why))
                continue
            why = check(c, path)
            if why:
                bad.append((path, c["q"][:40], why))
            elif c["id"] not in seen and " ".join(c["q"].split()) not in seen:
                # ponytail: 같은 질문이 다른 문서에 또 실려도 한 장만 (먼저 읽은 출처가 이긴다)
                seen |= {c["id"], " ".join(c["q"].split())}
                cards.append(c)
    return cards, bad


# ---------- 검사기: quiz-cards check ----------
# 규칙 표는 docs/deck-format.md#checker-rules 와 같아야 한다.
PENALTY = {"why-letter": 15, "all-of-above": 15, "length-giveaway": 10, "recall-question": 10, "short-question": 5,
           "learn-missing": 15, "learn-lines": 5, "learn-copies-answer": 10, "why-thin": 5, "src-missing": 5,
           "answer-position": 10, "longest-is-answer": 10}
# 보기를 글자로 가리킴: "A는", "B ✓", "(C)", "보기 D", "option B", "A와 B" — API·HTTP 같은 단어는 안 걸리게 앞뒤가 영문자가 아니어야 한다
LETTER = re.compile(r"(?:보기|선택지|option|choice|answer)\s*\(?[A-E]\b|\([A-E]\)|(?<![A-Za-z0-9])[A-E](?:\s*✓|\s*번|[는은이가와과도를을의만](?![가-힣])|\s*(?:와|과|and|or)\s*[A-E](?![A-Za-z]))", re.I)
ABOVE = re.compile(r"all of the above|none of the above|모두 (?:맞|옳|정답|틀)|위의 (?:모두|것 모두|보기 모두)|둘 다 (?:맞|옳)|both [a-e] and [a-e]", re.I)
RECALL = re.compile(r"^(?:what (?:is|are|does)\b.{0,40}\??$|define\b)|(?:이?란|이라는 (?:말|용어)은?)\s*(?:무엇|뭐)|뜻(?:은|이)|정의(?:는|가)\s*(?:무엇|뭐)?\s*\??$", re.I)


def item_issues(it, deck_src=None):
    """항목 하나 → (errors, warns). make()가 성공한 표준형(options/answer/why)을 받는다."""
    err, warn = [], []
    opts, why, a = it["options"], it["why"], it["answer"]
    if not 2 <= len(opts) <= 5:
        err.append(("format", f"보기 {len(opts)}개 (2~5)"))
    if len({" ".join(o.split()).lower() for o in opts}) < len(opts):
        err.append(("format", "같은 보기가 둘"))
    if any(not w.strip() for w in why):
        err.append(("why-missing", f"해설 없는 보기 {sum(not w.strip() for w in why)}개"))
    lr = it.get("learn") or {}
    text = " ".join([it["q"], *opts, *why, lr.get("title", ""), *lr.get("lines", []), lr.get("ex", "")])
    for name, rx in pii_rules():
        if rx.search(text):
            err.append(("pii", f"{name} 패턴"))
    for where, t in [("질문", it["q"]), *[("해설", w) for w in why]]:
        m = LETTER.search(t)
        if m:
            warn.append(("why-letter", f"{where}이 보기를 글자로 가리킴: “{m.group(0).strip()}” — 보기는 섞인다"))
            break
    if any(ABOVE.search(o) for o in opts):
        warn.append(("all-of-above", "‘모두 맞다/all of the above’ 보기 — 섞이면 뜻이 깨진다"))
    others = [len(o) for k, o in enumerate(opts) if k != a]
    if others and len(opts[a]) >= 1.5 * (sum(others) / len(others)) and len(opts[a]) - max(others) >= 10:
        warn.append(("length-giveaway", f"정답 보기만 길다 ({len(opts[a])}자 vs 나머지 평균 {sum(others) // len(others)}자)"))
    if RECALL.search(it["q"].strip()):
        warn.append(("recall-question", "정의를 묻는 질문 — 상황을 주고 판단을 물어라"))
    if len(it["q"].strip()) < 15:
        warn.append(("short-question", f"질문 {len(it['q'].strip())}자 — 상황이 없다"))
    if not lr:
        warn.append(("learn-missing", "배우기 카드 없음"))
    else:
        if len(lr.get("lines", [])) != 3:
            warn.append(("learn-lines", f"배우기 {len(lr.get('lines', []))}줄 (3줄 권장)"))
        body = " ".join([lr.get("title", ""), *lr.get("lines", []), lr.get("ex", "")]).lower()
        ans = " ".join(opts[a].split()).lower()
        if len(ans) >= 8 and ans in " ".join(body.split()):
            warn.append(("learn-copies-answer", "정답 문장이 배우기 카드에 그대로 있다 — 읽기 시험이 된다"))
    thin = [w for w in why if w.strip() and len(w.strip()) < 8]
    if thin:
        warn.append(("why-thin", f"너무 짧은 해설 {len(thin)}개 (“{thin[0].strip()}”)"))
    if not (it.get("src") or deck_src):
        warn.append(("src-missing", "src(원문 위치) 없음"))
    return err, warn


def check_items(items, deck_src=None, name="check", tags=(), title=""):
    """[{q,…}] → 결과 dict. 항목 점수 = 100 − 경고, 오류면 0. 덱 점수 = 평균 − 덱 경고.
    name(파일 이름)·tags·title은 덱의 칸 — 개인정보만 본다."""
    rows, answers, longest = [], [], 0
    for n, raw in enumerate(items, 1):
        try:
            c = make(name, tags, raw)
            err, warn = item_issues({**c, "src": raw.get("src")}, deck_src)
            err += [("pii", m) for m in meta_leaks({**c, "deck": title})]
        except Exception as e:
            leaks = raw_leaks(raw, {"tags": tags, "deck": title, "src": name})
            c, warn = None, []
            err = [("format", "형식이 깨짐"), *(("pii", m) for m in leaks)] if leaks else [("format", str(e))]
        score = 0 if err else max(0, 100 - sum(PENALTY[r] for r, _ in warn))
        q = "" if not isinstance(raw, dict) or (c is None and leaks) else str(raw.get("q", ""))[:60]  # 깨진 항목의 개인정보는 찍지 않는다
        rows.append({"n": n, "q": q, "score": score,
                     "errors": [f"{r}: {m}" for r, m in err], "warnings": [f"{r} −{PENALTY[r]}: {m}" for r, m in warn]})
        if c:
            answers.append((c["answer"], len(c["options"])))
            lens = [len(o) for o in c["options"]]
            longest += lens[c["answer"]] == max(lens) and lens.count(max(lens)) == 1
    deck = []
    if len(answers) >= 5:
        pos = {}
        for a, _ in answers:
            pos[a] = pos.get(a, 0) + 1
        top, cnt = max(pos.items(), key=lambda kv: kv[1])
        if cnt / len(answers) >= 0.6:
            deck.append(("answer-position", f"정답이 {cnt}/{len(answers)}번 {'ABCDE'[top]} 자리"))
        if longest / len(answers) > 0.5:
            deck.append(("longest-is-answer", f"정답이 가장 긴 보기인 문항 {longest}/{len(answers)}"))
    mean = sum(r["score"] for r in rows) / len(rows) if rows else 0
    score = max(0, round(mean - sum(PENALTY[r] for r, _ in deck)))
    return {"score": score, "items": rows, "deck_warnings": [f"{r} −{PENALTY[r]}: {m}" for r, m in deck],
            "errors": sum(bool(r["errors"]) for r in rows)}


def check_file(path):
    """덱 파일(json·html) 또는 모은 cards.json → [(덱 이름, 결과)]. cards.json은 src(덱)별로 나눈다."""
    path = Path(path)
    if path.suffix == ".json":
        d = json.loads(path.read_text())
        if isinstance(d, list) and d and isinstance(d[0], dict) and "id" in d[0] and "src" in d[0]:  # 모은 cards.json
            by = {}
            for c in d:
                by.setdefault(c["src"], []).append({**c, "src": c.get("cite")})
            return [(k, check_items(v, name=k, title=v[0].get("deck", ""))) for k, v in by.items()]
    name, tags, items, meta = load(path, "check")
    return [(meta["title"] or name, check_items(items, name=name, tags=tags, title=meta["title"]))]


def print_report(name, r):
    print(f"\n{name} — {r['score']}/100 · {len(r['items'])}문항 · 오류 {r['errors']}")
    for row in r["items"]:
        if row["errors"] or row["warnings"]:
            print(f"  #{row['n']:<3} {row['score']:>3}  {row['q']}")
            for m in row["errors"]:
                print(f"         ✗ {m}")
            for m in row["warnings"]:
                print(f"         ! {m}")
    for m in r["deck_warnings"]:
        print(f"  덱     ! {m}")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="quiz-cards", description="덱 모으기·검사")
    ap.add_argument("--config", help="설정 파일 (기본: quiz.config.local.json → quiz.config.json)")
    sub = ap.add_subparsers(dest="cmd")
    sub.add_parser("collect", help="설정의 sources → out (기본 명령)")
    sub.add_parser("examples", help="examples/*.json → public/examples.json (공개 데모, 저장소에 커밋)")
    ck = sub.add_parser("check", help="덱 검사: 형식 + 질 점수")
    ck.add_argument("decks", nargs="+")
    ck.add_argument("--min", type=int, default=0, help="덱 점수가 이보다 낮으면 exit 1")
    ck.add_argument("--json", action="store_true")
    ad = sub.add_parser("add", help="검사를 통과한 덱만 decks/ 에 저장")
    ad.add_argument("draft")
    ad.add_argument("--min", type=int, default=80)
    ad.add_argument("--to", default="decks")
    a = ap.parse_args(argv)
    load_config(a.config)
    if a.cmd == "examples":
        CFG.update(EXAMPLES)
    elif a.cmd == "add":
        (name, r), = check_file(a.draft)
        print_report(name, r)
        if r["errors"] or r["score"] < a.min:
            sys.exit(f"\n저장 안 함: {r['score']}점 (기준 {a.min}, 오류 {r['errors']}). 경고를 고치고 다시.")
        dst = HERE / a.to / Path(a.draft).name
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(Path(a.draft).read_text())
        return print(f"\n저장: {dst} ({r['score']}점)")
    if a.cmd == "check":
        res = [(n, r) for p in a.decks for n, r in check_file(p)]
        if a.json:
            print(json.dumps([{"deck": n, **r} for n, r in res], ensure_ascii=False, indent=1))
        else:
            for n, r in res:
                print_report(n, r)
        fail = [n for n, r in res if r["errors"] or r["score"] < a.min]
        if not a.json:
            print(f"\n{'통과' if not fail else '실패: ' + ', '.join(fail)} (기준 {a.min}점, 오류 0)")
        sys.exit(1 if fail else 0)
    out = HERE / CFG["out"]
    warn = set()
    cards, bad = collect(sources(), warn)
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(cards, ensure_ascii=False))
    print(f"{len(cards)}문항 → {out}")
    if CFG.get("topics"):
        from collections import Counter
        n = Counter(c["topic"] for c in cards)
        print("주제: " + " · ".join(f"{t} {n[t]}" for t in [*CFG["topics"].get("order", []), (CFG["topics"].get("extra") or {}).get("name")] if t and n[t]))
    for w in sorted(warn):
        print(f"  {w}", file=sys.stderr)
    if cards:
        res = check_file(out)
        print(f"질 점수 {min(r['score'] for _, r in res)}~{max(r['score'] for _, r in res)} (덱 {len(res)}개) — 자세히: quiz-cards check {CFG['out']}")
    for path, q, why in bad:
        print(f"  뺌 [{why}] {path} · {q}", file=sys.stderr)
    # 멈추는 건 개인정보 이유(block_dirs 출처·pii 패턴)뿐이다. 형식이 깨진 문항은 빼고 계속 간다(12/19).
    if any(isinstance(why, Leak) for _, _, why in bad):
        sys.exit(2)


if __name__ == "__main__":
    main()
