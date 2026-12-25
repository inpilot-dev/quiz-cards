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

import * as E from '../api/explain.js';

test('기록 API: hist 칸은 날짜·k|u|m|p 40개까지', async () => {
  process.env.QUIZ_DEV_MEMORY = '1';
  const post = (b) => P.POST(new Request('http://x/', { method: 'POST', body: JSON.stringify(b) }));
  const rec = (hist) => ({ ok: 1, miss: 0, box: 1, lastMiss: false, last: '2026-12-20T01:00:00.000Z', hist });
  assert.equal((await post({ aaaaaa000001: rec([['2026-12-20', 'k'], ['2026-12-21', 'p']]) })).status, 200);
  assert.equal((await post({ aaaaaa000002: rec([['2026-12-20', 'x']]) })).status, 400);
  assert.equal((await post({ aaaaaa000003: rec([['20261220', 'k']]) })).status, 400);
  assert.equal((await post({ aaaaaa000004: rec(Array(41).fill(['2026-12-20', 'k'])) })).status, 400);
  assert.equal((await post({ aaaaaa000005: rec('k') })).status, 400);
});

test('설명 API: 저장소 없으면 off, 늦은 at이 이김, 형식 검사', async () => {
  delete process.env.QUIZ_DEV_MEMORY;
  { const r = await E.GET(); assert.equal(r.headers.get('x-quiz-store'), 'off'); }
  process.env.QUIZ_DEV_MEMORY = '1';
  const post = (b) => E.POST(new Request('http://x/', { method: 'POST', body: JSON.stringify(b) }));
  assert.deepEqual(await (await post({ concept: '병목', text: '제일 느린 한 곳', at: '2026-12-20T01:00:00Z' })).json(), { saved: 1 });
  assert.deepEqual(await (await post({ concept: '병목', text: '옛 설명', at: '2026-12-19T01:00:00Z' })).json(), { saved: 0 });
  assert.equal((await (await E.GET()).json())['병목'].text, '제일 느린 한 곳');
  for (const bad of [{ concept: '', text: 'x', at: '2026-12-20' }, { concept: '병목', text: ' ', at: '2026-12-20' },
    { concept: '병목', text: 'x'.repeat(4001), at: '2026-12-20' }, { concept: '병목', text: 'x', at: '어제' }, ['x']])
    assert.equal((await post(bad)).status, 400, JSON.stringify(bad).slice(0, 40));
  // 덱 이름 한도: 화면(srs.js)과 서버가 같은 값
  await import('../public/srs.js');
  assert.equal(globalThis.QZ_SRS.CONCEPT_MAX, 200);
  for (const [n, status] of [[199, 200], [200, 200], [201, 400]])
    assert.equal((await post({ concept: '가'.repeat(n), text: 'x', at: '2026-12-20T01:00:00Z' })).status, status, n + '자');
});
