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

    def run_collect(self, items, folder="decks"):
        """임시 덱·설정으로 실제 명령을 돌린다 → (종료 코드, 모인 질문들, stderr). 저장소의 public/은 안 쓴다."""
        deck = self.t / folder / "d.json"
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


if __name__ == "__main__":
    unittest.main()
