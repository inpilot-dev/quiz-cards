// bin/pull-progress.mjs build(): 덱 → 개념, 진도·설명 합치기
import test from 'node:test';
import assert from 'node:assert/strict';
const { build, conceptOf } = await import('../bin/pull-progress.mjs');

test('conceptOf: 날짜 접두어·wiki- 를 뗀다', () => {
  assert.equal(conceptOf('wiki-병목'), '병목');
  assert.equal(conceptOf('2026-12-17-wiki-도구맞추기'), '도구맞추기'); assert.equal(conceptOf('2026-12-01-보고서'), '보고서');
});

test('build: 개념별 날짜·n·open·설명, 안 본 개념은 뺀다', () => {
  const cards = [{ id: 'a1', src: 'wiki-병목' }, { id: 'a2', src: 'wiki-병목' }, { id: 'b1', src: 'wiki-멱등성' }, { id: 'c1', src: '2026-12-01-보고서', deck: '보고서' }];
  const progress = {
    a1: { hist: [['2026-12-15', 'p'], ['2026-12-16', 'k']] },
    a2: { hist: [['2026-12-19', 'k'], ['2026-12-26', 'k']] },
    c1: { hist: [['2026-12-16', 'k']] },
  };
  const explain = { '병목': { text: '제일 느린 곳', at: '2026-12-26T01:00:00Z' }, '멱등성': { text: '두 번 해도 같다', at: '2026-12-20T01:00:00Z' } };
  const r = build(cards, progress, explain, Date.parse('2026-12-27T00:00:00Z'));
  assert.equal(r.goal, 3);
  assert.deepEqual(r.concepts['병목'], { deck: 'wiki-병목', label: '병목', wiki: true, days: ['2026-12-16', '2026-12-19', '2026-12-26'], n: 3, open: true, cards: 2, seen: 2, explain: explain['병목'] });
  assert.equal(r.concepts['멱등성'].n, 0); // 기록 없어도 설명이 있으면 남긴다
  assert.equal(r.concepts['보고서'].wiki, false);
  assert.deepEqual(Object.keys(r.concepts).sort(), ['멱등성', '병목', '보고서']);
});
