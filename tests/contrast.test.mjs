// 색 토큰의 글자 대비 — quiz.js의 라이트·다크 토큰을 읽어 실제로 겹치는 짝이 WCAG AA(4.5:1)를 넘는지 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = await readFile(new URL('../public/quiz.js', import.meta.url), 'utf8');
const tokens = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+):(#[0-9a-f]{3,6})\b/g)].map((m) => [m[1], m[2].length === 4 ? m[2].replace(/\w/g, '$&$&') : m[2]]));
const light = tokens(/\.qz\{--bg[^}]*\}/.exec(css)[0]);
const dark = { ...light, ...tokens(/dark\)\{\.qz\{--bg[^}]*\}/.exec(css)[0]) };
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// [글자, 바탕]
const PAIRS = [['t', 'bg'], ['t', 's'], ['m', 'bg'], ['m', 's'], ['m', 'b'], ['m', 'oks'], ['m', 'nos'], ['a', 'bg'], ['a', 'as'], ['on-a', 'a'], ['s', 'ok'], ['s', 'no'],
  ['ok', 'oks'], ['no', 'nos'], ['no', 'bg'], ['hot', 'hots'], ['hot', 'oks']];
for (const [name, T] of [['라이트', light], ['다크', dark]])
  test(`글자 대비 4.5:1 — ${name}`, () => {
    for (const [f, b] of PAIRS) assert.ok(ratio(T[f], T[b]) >= 4.5, `--${f} ${T[f]} / --${b} ${T[b]} = ${ratio(T[f], T[b]).toFixed(2)}`);
  });
