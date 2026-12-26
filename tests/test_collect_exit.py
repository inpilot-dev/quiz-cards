"""모으기 명령의 종료 코드 — `collect.py && vercel --prod`가 개인정보 앞에서 멈추는지 본다."""
import json, subprocess, sys, tempfile, unittest
from pathlib import Path

COLLECT = Path(__file__).resolve().parent.parent / "collect.py"
OK = {"q": "캐시가 가득 찼을 때 LRU가 버리는 것은?", "options": ["가장 최근에 쓴 것", "가장 오래 안 쓴 것"], "answer": 1, "why": ["틀림", "맞음"]}


class ExitCode(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.t = Path(d.name)

    def run_collect(self, items, folder="decks", name="d.json"):
        """임시 덱·설정으로 실제 명령을 돌린다 → (종료 코드, 모인 질문들, stderr). 저장소의 public/은 안 쓴다."""
        deck = self.t / folder / name
        deck.parent.mkdir()
        deck.write_text(json.dumps(items))
        out = self.t / "cards.json"
        cfg = self.t / "config.json"
        cfg.write_text(json.dumps({"sources": [{"glob": str(deck)}], "block_dirs": ["private"], "out": str(out)}))
        r = subprocess.run([sys.executable, "-X", "utf8", str(COLLECT), "--config", str(cfg)], capture_output=True, encoding="utf-8")
        self.assertTrue(out.exists(), r.stderr)
        return r.returncode, [c["q"] for c in json.loads(out.read_text())], r.stderr

    def test_pii_stops_with_2(self):
        code, qs, err = self.run_collect([OK, {**OK, "q": "문의는 someone@example.com 으로?"}])
        self.assertEqual((code, qs), (2, [OK["q"]]), err)  # 새는 문항만 빠지고, 명령은 실패로 끝난다
        self.assertIn("이메일 패턴", err)

    def test_blocked_folder_stops_with_2(self):
        code, qs, err = self.run_collect([OK], folder="private")
        self.assertEqual((code, qs), (2, []), err)
        self.assertIn("private/ 출처", err)

    def test_broken_item_does_not_stop(self):
        code, qs, err = self.run_collect([OK, {**OK, "q": "정답 번호가 보기 밖?", "answer": 7}])
        self.assertEqual((code, qs), (0, [OK["q"]]), err)  # 형식 문제는 빼고 이유만 찍는다
        self.assertIn("보기·정답이 맞지 않음", err)

    def test_broken_item_ending_like_a_privacy_reason(self):
        # 이유 글이 " 패턴"·" 출처"로 끝나도 형식 오류는 형식 오류다
        for q in ("싱글턴 패턴", "인용문의 출처"):
            with self.subTest(q):
                self.setUp()
                code, qs, err = self.run_collect([OK, {**OK, "q": q, "answer": 7}])
                self.assertEqual((code, qs), (0, [OK["q"]]), err)
                self.assertIn(f"[보기·정답이 맞지 않음: {q}]", err)

    def test_non_object_items_are_skipped(self):
        junk = ["그냥 글", 3, None, True, ["목록"]]
        code, qs, err = self.run_collect([*junk, OK])
        self.assertEqual((code, qs), (0, [OK["q"]]), err)
        self.assertEqual(err.count("항목이 객체가 아님"), len(junk), err)
        self.assertIn("1번째 항목", err)

    def test_broken_item_with_pii_stops_and_hides_it(self):
        mail, tel = "someone@example.com", "010-1234-5678"
        cases = {
            "질문": {**OK, "q": f"문의는 {mail} 으로?", "answer": 7},
            "질문이 40자에서 잘림": {**OK, "q": "가" * 30 + f" {mail}", "answer": 7},
            "보기": {**OK, "options": [tel, "없음"], "answer": 7},
            "정답 칸 (예외 글에 값이 담긴다)": {**OK, "answer": mail},
            "o 형식의 정답": {"q": "질문?", "o": [{"t": "가"}, {"t": "나"}], "a": mail},
            "learn": {**OK, "learn": {"title": "제목", "ex": mail}},
            "모르는 칸": {"question": mail},
            "키": {mail: "값"},
            "tags": {**OK, "answer": 7, "tags": [mail]},
            "src": {**OK, "answer": 7, "src": f"https://example.org/?m={mail}"},
            "객체가 아닌 글": f"담당 {mail}",
            "객체가 아닌 목록": [[tel]],
        }
        for name, it in cases.items():
            with self.subTest(name):
                self.setUp()
                code, qs, err = self.run_collect([OK, it])
                self.assertEqual((code, qs), (2, [OK["q"]]), err)
                self.assertRegex(err, r"(이메일|전화) 패턴, 형식도 깨짐\].* · 2번째 항목")
                for part in ("someone", "example.com", "1234"):
                    self.assertNotIn(part, err)

    def test_broken_item_in_blocked_folder_stops(self):
        code, qs, err = self.run_collect([{**OK, "answer": 7}], folder="private")
        self.assertEqual((code, qs), (2, []), err)

    def test_broken_item_with_plain_url_does_not_stop(self):
        # 깨진 항목의 src도 멀쩡한 항목과 같은 좁은 URL 규칙으로 본다
        code, qs, err = self.run_collect([OK, {**OK, "q": "깨진 문항?", "answer": 7, "src": "https://n.news.naver.com/article/001/0012345678"}])
        self.assertEqual((code, qs), (0, [OK["q"]]), err)

    def test_items_that_is_not_a_list(self):
        code, qs, err = self.run_collect({"items": {"question": "someone@example.com"}})
        self.assertEqual((code, qs), (2, []), err)
        self.assertNotIn("someone", err)

    # ---------- 문항 글 밖의 칸: 출력 파일에 실리는 글은 모두 본다 ----------
    MAIL = "someone@example.com"
    OTHER = {**OK, "q": "새지 않는 다른 문항?"}

    def assert_item_stops(self, where, **kw):
        """문항 하나의 칸이 새면 그 문항만 빠지고 exit 2."""
        code, qs, err = self.run_collect([{**OK, **kw}, self.OTHER])
        self.assertEqual((code, qs), (2, [self.OTHER["q"]]), err)
        self.assertIn(f"[{where}: ", err)

    def assert_deck_stops(self, where, name="d.json", **kw):
        """덱의 칸이 새면 그 칸을 물려받는 문항이 모두 빠지고 exit 2."""
        code, qs, err = self.run_collect({**kw, "items": [OK, self.OTHER]}, name=name)
        self.assertEqual((code, qs), (2, []), err)
        self.assertIn(f"[{where}: ", err)

    def test_item_tags_stop(self):
        self.assert_item_stops("tags", tags=["캐시", self.MAIL])

    def test_item_topic_stops(self):
        self.assert_item_stops("topic", topic=f"문의 {self.MAIL}")

    def test_item_src_stops(self):
        self.assert_item_stops("src", src="상담 메모 010-1234-5678")

    def test_item_src_url_with_email_stops(self):
        self.assert_item_stops("src", src="https://example.org/doc?user=someone%40example.com")

    def test_deck_title_stops_whole_deck(self):
        self.assert_deck_stops("덱 title", title=f"{self.MAIL} 의 덱")

    def test_deck_topic_stops_whole_deck(self):
        self.assert_deck_stops("topic", topic=self.MAIL)

    def test_deck_tags_stop_whole_deck(self):
        self.assert_deck_stops("tags", tags=[self.MAIL])

    def test_deck_source_stops_whole_deck(self):
        self.assert_deck_stops("src", source=f"mailto:{self.MAIL}")

    def test_file_name_stops_whole_deck(self):
        self.assert_deck_stops("파일 이름", name="010-1234-5678.json")  # 카드의 src = 파일 이름

    def test_overridden_deck_topic_is_not_a_leak(self):
        # 덱 topic을 문항이 모두 덮어쓰면 출력에 안 실린다 → 막지 않는다
        code, qs, err = self.run_collect({"topic": self.MAIL, "items": [{**OK, "topic": "캐시"}]})
        self.assertEqual((code, qs), (0, [OK["q"]]), err)

    def test_handle_and_long_number_urls_do_not_stop(self):
        urls = ["https://www.youtube.com/@name", "https://n.news.naver.com/article/001/0012345678"]
        items = [{**OK, "q": f"출처가 URL인 문항 {n}?", "src": u} for n, u in enumerate(urls)]
        code, qs, err = self.run_collect({"title": "HTTP 9110 정리", "topic": "웹 2026", "tags": ["2026-12-26"], "items": items})
        self.assertEqual((code, len(qs)), (0, len(urls)), err)


if __name__ == "__main__":
    unittest.main()
