// middleware(비밀번호 선택) · api/progress(저장소 없으면 200 {} + x-quiz-store: off, 형식 검사)
import test from 'node:test';
import assert from 'node:assert/strict';
import middleware from '../middleware.js';
import * as P from '../api/progress.js';

const req = (h = {}) => new Request('http://x/', { headers: h });
const basic = (pw) => ({ authorization: 'Basic ' + btoa('u:' + pw) });

test('비밀번호 없으면 공개, 있으면 Basic Auth', () => {
  delete process.env.QUIZ_PASSWORD;
  assert.equal(middleware(req()).headers.get('x-middleware-next'), '1');
  process.env.QUIZ_PASSWORD = 's3cret';
  assert.equal(middleware(req()).status, 401);
  assert.equal(middleware(req(basic('nope'))).status, 401);
  assert.equal(middleware(req(basic('s3cret'))).headers.get('x-middleware-next'), '1');
  delete process.env.QUIZ_PASSWORD;
});

test('기록 API: 저장소 없으면 200 {} + x-quiz-store: off, 메모리면 늦은 last가 이김, 키 형식 유지', async () => {
  for (const k of ['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL', 'QUIZ_DEV_MEMORY']) delete process.env[k];
  { const r = await P.GET(); assert.equal(r.status, 200); assert.equal(r.headers.get('x-quiz-store'), 'off'); assert.deepEqual(await r.json(), {}); }
  process.env.QUIZ_DEV_MEMORY = '1';
  const post = (b) => P.POST(new Request('http://x/', { method: 'POST', body: JSON.stringify(b) }));
  const rec = (last, box) => ({ ok: 1, miss: 0, box, lastMiss: false, last });
  assert.equal((await post({ abcdef012345: rec('2026-12-02', 2) })).status, 200);
  await post({ abcdef012345: rec('2026-12-01', 1) }); // 옛 기록은 안 덮는다
  assert.equal((await (await P.GET()).json()).abcdef012345.box, 2);
  assert.equal((await post({ 'not-a-card-id': rec('x', 1) })).status, 400);
  assert.equal((await post({ abcdef012345: { ok: 1 } })).status, 400);
});
