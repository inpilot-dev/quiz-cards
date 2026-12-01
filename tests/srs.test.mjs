// node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
await import('../public/srs.js');
const S = globalThis.QZ_SRS;
const D = (s) => new Date(s + 'T12:00:00').getTime(); // 그 기기 시간대 정오

test('grade: 알았음은 상자 올림, 헷갈림은 하나 내림(최소 1), 몰랐음은 1', () => {
  const r = S.grade(undefined, 'know', D('2026-12-01'));
  assert.deepEqual([r.ok, r.miss, r.box, r.lastMiss], [1, 0, 1, false]);
  assert.equal(S.grade({ ok: 3, miss: 0, box: 5 }, 'know', 0).box, 5);
  assert.equal(S.grade({ ok: 3, miss: 0, box: 4 }, 'unsure', 0).box, 3);
  assert.equal(S.grade({ ok: 0, miss: 1, box: 1 }, 'unsure', 0).box, 1);
  const m = S.grade({ ok: 3, miss: 0, box: 4 }, 'miss', 0);
  assert.deepEqual([m.ok, m.miss, m.box, m.lastMiss], [3, 1, 1, true]);
  // 서버 검사(api/progress.js)를 통과하는 꼴
  assert.ok(['ok', 'miss', 'box'].every((f) => Number.isInteger(m[f])) && typeof m.last === 'string');
});

test('isDue: 새 카드는 오늘, 상자 n이면 GAP[n]일 뒤', () => {
  assert.ok(S.isDue(undefined, D('2026-12-01')));
  const r = { box: 3, last: new Date(D('2026-12-01')).toISOString() }; // GAP[3] = 4
  assert.ok(!S.isDue(r, D('2026-12-04')));
  assert.ok(S.isDue(r, D('2026-12-05')));
  assert.ok(S.isDue({ box: 0, last: r.last }, D('2026-12-01')));
});

test('interleave: 같은 주제가 이어지지 않게, 줄 안 순서는 유지', () => {
  const L = ['a1', 'a2', 'a3', 'b1', 'b2', 'c1'].map((id) => ({ id, t: id[0] }));
  const out = S.interleave(L, (c) => c.t).map((c) => c.id);
  assert.equal(out.length, 6);
  for (let i = 1; i < out.length; i++) assert.notEqual(out[i][0], out[i - 1][0], out.join());
  assert.deepEqual(out.filter((x) => x[0] === 'a'), ['a1', 'a2', 'a3']);
});

test('order: 많이 밀린 카드 먼저', () => {
  const now = D('2026-12-10');
  const rec = { x: { box: 1, last: new Date(D('2026-12-01')).toISOString() }, y: { box: 1, last: new Date(D('2026-12-08')).toISOString() } };
  const out = S.order([{ id: 'y' }, { id: 'x' }], (id) => rec[id], () => 't', now);
  assert.deepEqual(out.map((c) => c.id), ['x', 'y']);
});

test('stats: 정답률·주제별·연속 일수', () => {
  const cards = [{ id: 'a', t: 'web' }, { id: 'b', t: 'web' }, { id: 'c', t: 'db' }];
  const rec = { a: { ok: 3, miss: 1, box: 2, last: new Date(D('2026-12-10')).toISOString() }, c: { ok: 0, miss: 2, box: 1, last: new Date(D('2026-12-09')).toISOString() } };
  const s = S.stats(cards, (id) => rec[id], (c) => c.t, [S.day(D('2026-12-08'))], D('2026-12-10'));
  assert.equal(s.rate, 3 / 6);
  assert.equal(s.streak, 3); // 12/8(기기 기록) · 12/9 · 12/10
  assert.deepEqual([s.byTopic.web.seen, s.byTopic.db.miss, s.byTopic.web.due], [1, 2, 1]);
  assert.equal(S.stats(cards, (id) => rec[id], (c) => c.t, [], D('2026-12-12')).streak, 0);
});
