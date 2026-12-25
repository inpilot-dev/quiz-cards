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

test('clean: 멀쩡한 기록은 그대로, 깨진 칸만 고치고, 기록이 아니면 null', () => {
  const good = S.grade(S.grade(undefined, 'know', D('2026-12-01')), 'miss', D('2026-12-02'));
  assert.deepEqual(S.clean(good), good);
  for (const x of [null, undefined, 'done', 3, []]) assert.equal(S.clean(x), null);
  assert.deepEqual(S.clean({ ok: '3', miss: null, box: 99, lastMiss: true, last: 'not a date', hist: 'kkk' }), { ok: 3, miss: 0, box: 5, lastMiss: true, last: '', hist: [] });
  assert.deepEqual(S.clean({ hist: [null, ['x', 'k'], ['2026-13-45', 'k'], ['2026-12-01', 'z'], ['2026-12-01', 'k']] }).hist, [['2026-12-01', 'k']]);
  assert.ok(S.isDue(S.clean({ ok: 1, box: 2, last: 5 }), D('2026-12-01'))); // 날짜를 모르면 오늘 볼 카드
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

test('grade: hist에 날짜·결과를 남기고, 배운 직후 연습은 p', () => {
  let r = S.grade(undefined, 'know', D('2026-12-15'), true);
  assert.deepEqual(r.hist, [['2026-12-15', 'p']]);
  r = S.grade(r, 'know', D('2026-12-16'));
  r = S.grade(r, 'unsure', D('2026-12-17'));
  r = S.grade(r, 'miss', D('2026-12-18'), true); // 틀림은 연습이어도 틀림
  assert.deepEqual(r.hist.map((h) => h[1]), ['p', 'k', 'u', 'm']);
  let x;
  for (let i = 0; i < 50; i++) x = S.grade(x, 'know', D('2026-12-01') + i * 864e5);
  assert.equal(x.hist.length, 40);
});

test('concept: 서로 다른 날 혼자 연속 3회 (12/15 합의 예시)', () => {
  // 12/15 배움(연습) → 16·19·26 혼자 맞힘 = 3회, 열림
  const a = { hist: [['2026-12-15', 'p'], ['2026-12-16', 'k'], ['2026-12-19', 'k']] };
  const b = { hist: [['2026-12-26', 'k']] }; // 같은 개념의 다른 카드
  const c = S.concept([a, b]);
  assert.deepEqual(c.days, ['2026-12-16', '2026-12-19', '2026-12-26']);
  assert.ok(c.open);
  // 같은 날 두 번 맞혀도 1회
  assert.equal(S.concept([{ hist: [['2026-12-16', 'k'], ['2026-12-16', 'k']] }]).n, 1);
  // 헷갈림(힌트)은 횟수 유지, 틀리면 0
  assert.equal(S.concept([{ hist: [['2026-12-16', 'k'], ['2026-12-17', 'u'], ['2026-12-18', 'k']] }]).n, 2);
  assert.equal(S.concept([{ hist: [['2026-12-16', 'k'], ['2026-12-17', 'k'], ['2026-12-18', 'm']] }]).n, 0);
  // 그날 하나라도 틀리면 그날은 0으로 (다른 카드를 맞혔어도)
  assert.equal(S.concept([{ hist: [['2026-12-16', 'k'], ['2026-12-17', 'k']] }, { hist: [['2026-12-17', 'm']] }]).n, 0);
  // hist 없는 옛 기록은 0
  assert.deepEqual(S.concept([{ ok: 3, box: 2 }, undefined]), { days: [], n: 0, open: false, goal: 3 });
});

test('daily: 복습 3 + 새 2, 모자라면 다른 쪽으로 채움', () => {
  const now = D('2026-12-20'), old = new Date(D('2026-12-10')).toISOString();
  const mk = (p, n) => Array.from({ length: n }, (_, i) => ({ id: p + i, t: 't' + (i % 2) }));
  const rev = mk('r', 6), fresh = mk('f', 6), rec = {};
  rev.forEach((c) => (rec[c.id] = { box: 1, last: old }));
  const ids = (L) => L.map((c) => c.id[0]).sort().join('');
  assert.equal(ids(S.daily([...rev, ...fresh], (id) => rec[id], (c) => c.t, now)), 'ffrrr');
  assert.equal(ids(S.daily([...rev, ...fresh.slice(0, 1)], (id) => rec[id], (c) => c.t, now)), 'frrrr');
  assert.equal(ids(S.daily([...rev.slice(0, 1), ...fresh], (id) => rec[id], (c) => c.t, now)), 'ffffr');
  assert.equal(S.daily([], () => undefined, (c) => c.t, now).length, 0);
  // 오늘 이미 본 카드(다음 볼 날이 미래)는 안 나온다
  rec.r0 = { box: 3, last: new Date(now).toISOString() };
  assert.ok(!S.daily([rev[0]], (id) => rec[id], (c) => c.t, now).length);
  assert.equal(S.doneToday([...rev, ...fresh], (id) => rec[id], now), 1);
});

test('stats: 연속 일수는 hist의 날도 센다 (last가 덮여도)', () => {
  const now = D('2026-12-19');
  const rec = { a: { ok: 3, miss: 0, box: 2, last: new Date(now).toISOString(), hist: [['2026-12-17', 'k'], ['2026-12-18', 'k'], ['2026-12-19', 'k']] } };
  assert.equal(S.stats([{ id: 'a' }], (id) => rec[id], () => 't', [], now).streak, 3);
});
