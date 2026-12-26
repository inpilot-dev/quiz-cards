"""collect.py 시험 — python -m unittest (pytest로도 돈다)."""
import json, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import collect as C

OK = {"q": "캐시가 가득 찼을 때 LRU가 버리는 것은?", "options": ["가장 최근에 쓴 것", "가장 오래 안 쓴 것"], "answer": 1, "why": ["틀림", "맞음"]}


class Pii(unittest.TestCase):
    def test_phone_not_long_numbers(self):
        rx = dict(C.pii_rules())["전화"]
        for hit in ("+852 1234 5678", "010-1234-5678", "01012345678"):
            self.assertTrue(rx.search(hit), hit)
        for miss in ("0.1 + 0.2가 0.30000000000000004", "1234567890123456"):
            self.assertFalse(rx.search(miss), miss)

    OK_URLS = [
        "https://www.youtube.com/@name", "https://www.youtube.com/@my.name/videos", "https://medium.com/@name/post-1234567890",
        "https://mastodon.social/@name@example.social/110123456789012345",
        "https://unpkg.com/react@18.2.0/umd/react.js", "https://cdn.example.org/lib@1.2.3.min.js", "https://example.org/logo@2x.png",
        "https://www.google.com/maps/place/Seoul/@37.5665,126.9780,17z",
        "https://n.news.naver.com/article/001/0012345678", "n.news.naver.com/article/001/0012345678",
        "https://x.com/name/status/1234567890123456789", "https://example.org/p?id=1234567890&t=123456789",
        "https://example.org/a123-4567-8901-abcd", "https://doi.org/10.1145/3292500.3330701",
        "https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2", "원문 https://example.org/1234567890 3쪽"]
    BAD_SRC = [
        "someone@example.com", "mailto:someone@example.com", "https://example.org/?m=someone@example.com",
        "https://example.org/?m=someone%40example.com", "https://example.org/u/someone@163.com", "someone@example.com/inbox",
        "tel:010-1234-5678", "https://example.org/call/010-1234-5678.html", "https://example.org/?tel=01012345678",
        "https://example.org/?tel=%2B852-1234-5678", "https://example.org/1234567890 담당 010 1234 5678"]

    def test_source_urls(self):
        for t in self.OK_URLS:
            self.assertEqual(C.meta_leaks({"cite": t}), [], t)
        for t in self.BAD_SRC:
            self.assertEqual(len(C.meta_leaks({"cite": t})), 1, t)
        for t in ("연락처_010-1234-5678", "담당010-1234-5678", "번호+85212345678"):  # 글자에 붙어 있어도
            self.assertEqual(C.meta_leaks({"src": t}), ["파일 이름: 전화 패턴"], t)

    def test_plain_metadata_is_not_a_leak(self):
        # 칸을 이어 붙여 보면 숫자 태그 셋이 전화번호처럼 보인다 — 칸마다 따로 본다
        self.assertEqual(C.meta_leaks({"tags": ["010", "1234", "5678"], "topic": "웹 @멘션", "deck": "RFC 9110 (2026-12-26)", "src": "1734567890-notes"}), [])


class Leak(unittest.TestCase):
    def test_only_privacy_stops(self):
        C.CFG.update({"block_dirs": ["me"], "pii": {"UID": r"UID\d+"}})
        self.addCleanup(C.CFG.update, {"block_dirs": [], "pii": {}})
        t = Path(tempfile.mkdtemp())
        (t / "me").mkdir()
        (t / "me/a.json").write_text(json.dumps([OK]))
        (t / "b.json").write_text(json.dumps([{**OK, "q": "전화 010-1234-5678?"}, {**OK, "q": "UID77?"}, {**OK, "q": "Q1", "answer": 7}]))
        (t / "c.json").write_text("{")
        bad = C.collect([(t / n, "t") for n in ("me/a.json", "b.json", "c.json")])[1]
        why = [w for _, _, w in bad]
        self.assertEqual(why[:4], ["me/ 출처", "전화 패턴", "UID 패턴", "보기·정답이 맞지 않음: Q1"])
        self.assertTrue(why[4].startswith("읽기 실패: "))
        self.assertEqual([isinstance(w, C.Leak) for w in why], [True, True, True, False, False])


class Title(unittest.TestCase):
    def test_svg_title_is_not_deck_title(self):
        p = Path(tempfile.mkdtemp()) / "r.html"
        p.write_text('<head><title>보고서</title></head><svg><title>그림 설명</title></svg>'
                     '<script type="application/json" id="quiz">' + json.dumps({"items": [OK]}) + "</script>")
        self.assertEqual(C.read_html(p)[0], "보고서")


class Collect(unittest.TestCase):
    def setUp(self):
        C.CFG.update({"block_dirs": ["me"], "pii": {}})
        self.t = Path(tempfile.mkdtemp())

    def w(self, name, data):
        p = self.t / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(data if isinstance(data, str) else json.dumps(data))
        return p

    def test_formats_and_rejections(self):
        t = self.t
        self.w("me/wiki-a.json", [OK])
        learn = {**OK, "q": "배우고 푸는 문제?", "learn": {"title": "제목", "lines": ["하나", "둘", "셋"], "ex": "내 예"}}
        leak = {**OK, "q": "learn에 새는 문제?", "learn": {"title": "t", "lines": ["l"], "ex": "me@example.com"}}
        self.w("wiki-b.json", {"tags": ["claude"], "topic": "AI", "items": [
            OK, {"q": "연락처는?", "options": ["someone@example.com", "없음"], "answer": 0},
            {"q": "번호는?", "options": ["+852 1234 5678", "없음"], "answer": 0}, learn, leak, {**OK, "q": "주제 개별?", "topic": "개발"}]})
        self.w("new.html", '<title>새</title><svg><title>그림 설명</title></svg><script type="application/json" id="quiz">' + json.dumps({"items": [OK]}) + "</script>")
        self.w("old.html", '<title>옛</title><section id="quiz" data-topic="AI 도구"><div class="q card" data-a="1"><p><b>1.</b> 질문 하나?</p>'
               '<ol type="A"><li>가</li><li>나</li></ol><div class="opts"><button>A. 가</button></div>'
               '<details><summary>해설</summary><ul><li><b>A</b> — 틀리다.</li><li><b>B ✓</b> — 맞다.</li></ul></details></div></section>')
        self.w("old3.html", '<div class="q card" data-a="b"><p>글자 정답 옛 문항?</p><ol><li>가</li><li>나</li></ol></div>')
        self.w("old2.html", '<div class="q card" data-a="0"><p>주제 없는 옛 문항?</p><ol><li>가</li><li>나</li></ol></div>')
        cards, bad = C.collect([(t / "me/wiki-a.json", "wiki"), (t / "wiki-b.json", "wiki"), (t / "new.html", "r"), (t / "old.html", "r"), (t / "old2.html", "r"), (t / "old3.html", "r")])
        self.assertEqual(sorted(r for _, _, r in bad), ["me/ 출처", "이메일 패턴", "이메일 패턴", "전화 패턴"])
        self.assertEqual(len(cards), 6)  # new.html의 OK는 wiki-b와 같은 질문 → 한 장
        self.assertEqual(next(c for c in cards if c["src"] == "old3")["answer"], 1)  # data-a="b" → 1
        old = next(c for c in cards if c["src"] == "old")
        self.assertEqual((old["q"], old["options"], old["answer"], old["why"]), ("질문 하나?", ["가", "나"], 1, ["틀리다.", "맞다."]))
        by = {c["q"]: c for c in cards if c["src"] == "wiki-b"}
        self.assertEqual(by[OK["q"]]["tags"], ["claude", "wiki"])
        self.assertEqual(by["배우고 푸는 문제?"]["learn"], {"title": "제목", "lines": ["하나", "둘", "셋"], "ex": "내 예"})
        self.assertEqual((by["배우고 푸는 문제?"]["topic"], by["주제 개별?"]["topic"], old["topic"]), ("AI", "개발", "AI 도구"))
        self.assertEqual(next(c for c in cards if c["src"] == "old2")["topic"], "기타")

    def test_extra_pii_from_config(self):
        C.CFG["pii"] = {"사번": r"\bE\d{6}\b"}
        p = self.w("d.json", [{**OK, "q": "E123456 담당자는?"}])
        self.assertEqual([r for _, _, r in C.collect([(p, "d")])[1]], ["사번 패턴"])

    def test_card_id_stable(self):
        # 기록 키 = 출처 + 질문 해시. 바뀌면 기존 기록이 끊긴다.
        self.assertEqual(C.card_id("x", "a  b"), C.card_id("x", "a b"))
        self.assertNotEqual(C.card_id("x", "a b"), C.card_id("y", "a b"))
        self.assertEqual(C.card_id("http-idempotency", "Same request twice?"), "e9a031ff754e")  # 고정값

    def test_report_design_form(self):
        rd = C.make("rd", [], {"q": "이해용 형식?", "o": [{"t": "가", "why": "x"}, {"t": "나", "why": "맞다"}], "a": "나"})
        self.assertEqual((rd["answer"], rd["why"]), (1, ["x", "맞다"]))

    def test_config_globs(self):
        self.w("a/x.json", [OK]); self.w("a/b/y.json", [{**OK, "q": "다른 질문?"}])
        C.CFG["sources"] = [{"glob": str(self.t / "a/**/*.json"), "tag": "t"}, {"glob": str(self.t / "a/x.json")}]
        self.assertEqual([(p.name, tag) for p, tag in C.sources()], [("y.json", "t"), ("x.json", "t")])

    def test_deck_defaults_and_cite(self):
        p = self.w("d.json", {"title": "덱", "topic": "웹", "source": "https://x.test/a", "items": [OK, {**OK, "q": "다른?", "src": "n.md:3", "topic": "DB"}]})
        cards, bad = C.collect([(p, "d")])
        self.assertEqual(bad, [])
        self.assertEqual([(c["topic"], c["cite"], c["deck"]) for c in cards], [("웹", "https://x.test/a", "덱"), ("DB", "n.md:3", "덱")])

    def test_spec_example_parses(self):
        md = (Path(C.HERE) / "docs/deck-format.md").read_text()
        deck = json.loads(md.split("```json", 1)[1].split("```", 1)[0])
        cards, bad = C.collect([(self.w("spec.json", deck), "s")])
        self.assertEqual((len(cards), bad), (1, []))
        self.assertEqual(C.check_items(deck["items"])["score"], 100)  # 규격 예시는 만점이어야 한다


GOOD = {"q": "느린 망에서 회원 가입 요청이 재시도돼 같은 계정 생성 POST가 두 번 왔다. 어떻게 한 번만 만드나?",
        "options": ["요청마다 멱등 키를 받아 두 번째는 저장된 결과를 돌려준다", "두 번째 요청은 500 에러로 막는다", "버튼을 1초간 비활성화하면 서버는 그대로 둬도 된다"],
        "answer": 0, "why": ["같은 키면 같은 결과 — 재시도도 안전하다.", "클라이언트는 첫 요청이 성공했는지 모른 채 실패를 받는다.", "느린 네트워크의 재시도는 버튼과 상관없이 또 온다."],
        "learn": {"title": "멱등 키", "lines": ["같은 요청이 두 번 와도 결과가 한 번과 같으면 멱등이다.", "POST는 멱등이 아니다.", "키를 저장해 두면 재시도를 알아볼 수 있다."], "ex": "Idempotency-Key 헤더"},
        "src": "https://example.org/idem"}


class Check(unittest.TestCase):
    def setUp(self):
        C.CFG.update({"block_dirs": [], "pii": {}})

    def rules(self, **kw):
        r = C.check_items([{**GOOD, **kw}])
        return r["score"], [m.split(" ")[0].rstrip(":") for m in r["items"][0]["errors"] + r["items"][0]["warnings"]]

    def test_good_item_full_score(self):
        self.assertEqual(self.rules(), (100, []))

    def test_each_rule(self):
        cases = {
            "why-letter": {"why": ["A는 맞다 — 같은 키면 같은 결과다.", *GOOD["why"][1:]]},
            "all-of-above": {"options": [*GOOD["options"][:2], "위의 모두 맞다 — 셋을 함께 쓰면 가장 안전하다"]},
            "length-giveaway": {"options": ["요청마다 멱등 키를 받아 저장하고 두 번째 요청에는 저장된 첫 결과를 그대로 돌려준다", "500으로 막는다", "버튼을 막는다"]},
            "recall-question": {"q": "멱등성이란 무엇인가? 정확히 고르시오"},
            "short-question": {"q": "멱등 키는?"},
            "learn-missing": {"learn": None},
            "learn-lines": {"learn": {**GOOD["learn"], "lines": ["한 줄"]}},
            "learn-copies-answer": {"learn": {**GOOD["learn"], "ex": "요청마다 멱등 키를 받아 두 번째는 저장된 결과를 돌려준다"}},
            "why-thin": {"why": ["맞음", *GOOD["why"][1:]]},
            "src-missing": {"src": None},
            "why-missing": {"why": ["", *GOOD["why"][1:]]},
            "pii": {"q": GOOD["q"] + " 문의 a@b.co"},
            "format": {"answer": 7},
        }
        for rule, kw in cases.items():
            score, hits = self.rules(**kw)
            self.assertEqual(hits, [rule], (rule, hits))
            self.assertEqual(score, 0 if rule in ("why-missing", "pii", "format") else 100 - C.PENALTY[rule], rule)

    def test_pii_outside_item_text(self):
        for kw in ({"tags": ["a@b.co"]}, {"topic": "a@b.co"}, {"src": "https://x.test/?m=a@b.co"}):
            self.assertEqual(self.rules(**kw), (0, ["pii"]), kw)

    def test_check_file_sees_deck_fields(self):
        t = Path(tempfile.mkdtemp())
        for n, kw in enumerate([{"title": "a@b.co"}, {"tags": ["a@b.co"]}, {"topic": "a@b.co"}, {"source": "a@b.co"}, {}]):
            p = t / f"d{n}.json"
            p.write_text(json.dumps({**kw, "items": [{k: v for k, v in GOOD.items() if k != "src" or "source" not in kw}]}))
            (_, r), = C.check_file(p)
            self.assertEqual(r["errors"], 1 if kw else 0, kw)

    def test_broken_items_in_check(self):
        # 객체가 아닌 항목이 있어도 끝까지 보고, 깨진 항목의 개인정보는 pii로 잡되 값은 찍지 않는다
        r = C.check_items([GOOD, "글", None, {**GOOD, "q": "a@b.co", "answer": "a@b.co"}])
        self.assertEqual([[m.split(":")[0] for m in row["errors"]] for row in r["items"]], [[], ["format"], ["format"], ["format", "pii"]])
        self.assertNotIn("a@b.co", json.dumps(r))

    def test_letter_false_positives(self):
        for w in ["API 키를 HTTP 헤더에 넣는다.", "A/B 테스트로 고른다.", "C언어에서 온 버릇이다.", "Plan과 DB를 나눈다."]:
            self.assertEqual(self.rules(why=[w, *GOOD["why"][1:]])[1], [], w)

    def test_deck_rules(self):
        items = [{**GOOD, "q": GOOD["q"] + str(n)} for n in range(5)]
        r = C.check_items(items)
        self.assertEqual([m.split(" ")[0] for m in r["deck_warnings"]], ["answer-position", "longest-is-answer"])
        self.assertEqual(r["score"], 80)


class Examples(unittest.TestCase):
    def test_examples_score_and_build_is_fresh(self):
        C.CFG.update(C.EXAMPLES)
        for p, _ in C.sources():
            (name, r), = C.check_file(p)
            self.assertGreaterEqual(r["score"], 95, (name, r))
        cards, bad = C.collect(C.sources())
        self.assertEqual(bad, [])
        built = json.loads((Path(C.HERE) / "public/examples.json").read_text())
        self.assertEqual(built, json.loads(json.dumps(cards)), "python3 collect.py examples 로 다시 만들 것")


class Topics(unittest.TestCase):
    T = {"order": ["AI활용", "개발·커리어", "기타"], "alias": {"개발": "개발·커리어"},
         "deck": {"wiki-OCR": "AI활용", "회사 구조": "개발·커리어"}, "extra": {"name": "내 작업", "tags": ["보고서"]}}

    def setUp(self):
        C.CFG.update({"topics": self.T})

    def tearDown(self):
        C.CFG["topics"] = None

    def run_(self, src, topic, tag="wiki", deck=""):
        w = set()
        return (*C.topic_of({"src": src, "topic": topic}, tag, deck, w), w)

    def test_alias_deck_extra_and_unknown(self):
        self.assertEqual(self.run_("wiki-트랜잭션", "개발")[:2], ("개발·커리어", False))       # alias
        self.assertEqual(self.run_("wiki-OCR", "개발")[:2], ("AI활용", False))              # deck 규칙이 alias보다 먼저
        self.assertEqual(self.run_("r", "기타", "보고서", "회사 구조")[:2], ("개발·커리어", False))  # 덱 제목으로 살린 보고서
        self.assertEqual(self.run_("r", "기타", "보고서")[:2], ("내 작업", True))              # 작업 보고서 → 따로
        self.assertEqual(self.run_("r", "AI활용", "보고서")[:2], ("AI활용", False))            # 주제가 맞으면 보고서도 본편
        t, ex, w = self.run_("wiki-x", "이상한 주제")
        self.assertEqual((t, ex), ("기타", False)); self.assertTrue(w)                      # 목록 밖 → 기타 + 경고

    def test_no_config_keeps_topic(self):
        C.CFG["topics"] = None
        self.assertEqual(self.run_("wiki-x", "아무거나")[:2], ("아무거나", False))


if __name__ == "__main__":
    unittest.main()
