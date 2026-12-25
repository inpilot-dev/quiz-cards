// 내 말로 설명하기 — 개념(덱 이름)별 내 설명. GET → {개념: {text, at}}, POST {concept, text} → 늦은 at이 이긴다.
// 채점·피드백은 여기서 하지 않는다. 맥의 bin/pull-progress.mjs가 가져가 노트 도구에서 본다.
import { getAll, putMany, json, off, NO_STORE } from './_store.js';
const KEY = 'quiz:explain';

export async function GET() {
  if (off()) return NO_STORE();
  try { return json(await getAll(KEY)); } catch (e) { return json({ error: String(e.message || e) }, 500); }
}

export async function POST(request) {
  if (off()) return NO_STORE();
  let b;
  try { b = await request.json(); } catch { return json({ error: 'JSON 아님' }, 400); }
  const ok = b && typeof b.concept === 'string' && b.concept.trim() && b.concept.length <= 200 && // public/srs.js CONCEPT_MAX와 같은 값
    typeof b.text === 'string' && b.text.trim() && b.text.length <= 4000 && typeof b.at === 'string' && !Number.isNaN(Date.parse(b.at));
  if (!ok) return json({ error: '형식이 틀림' }, 400);
  try {
    const cur = (await getAll(KEY))[b.concept];
    if (cur && cur.at >= b.at) return json({ saved: 0 });
    await putMany(KEY, { [b.concept]: { text: b.text, at: b.at } });
    return json({ saved: 1 });
  } catch (e) { return json({ error: String(e.message || e) }, 500); }
}
