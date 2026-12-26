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
