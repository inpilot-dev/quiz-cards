#!/usr/bin/env node
// 퀴즈 기록을 맥으로 가져온다 — 개념별 '서로 다른 날 혼자 맞힌 날'과 내 설명을 JSON 한 파일로.
// 노트 도구(예: brain /승격)가 이 파일을 읽는다. 쓰기만 하고 서버 기록은 바꾸지 않는다.
//
//   node bin/pull-progress.mjs                      # quiz.config.local.json의 "pull" 설정
//   node bin/pull-progress.mjs --url http://localhost:4319 --out /tmp/progress.json
//
// 설정 (quiz.config.local.json, git에 안 올라감):
//   "pull": {"url": "https://내-배포", "out": "~/notes/quiz-progress.json",
//            "keychain": {"service": "quiz-cards", "account": "quiz"}}   ← 비밀번호. 없으면 env QUIZ_PASSWORD
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
await import(join(HERE, 'public/srs.js'));
const S = globalThis.QZ_SRS;

// quiz.js name()과 같다: 날짜 접두어·wiki- 를 뗀 덱 이름 = 개념
export const conceptOf = (src) => src.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/^wiki-/, '');

export function build(cards, progress, explain, now = Date.now()) {
  const by = {};
  for (const c of cards) {
    const k = conceptOf(c.src);
    (by[k] ||= { deck: c.src, label: c.deck || k, wiki: c.src.startsWith('wiki-'), ids: [] }).ids.push(c.id);
  }
  const concepts = {};
  for (const [k, o] of Object.entries(by)) {
    const recs = o.ids.map((id) => progress[id]).filter(Boolean);
    const ex = explain[k] || null;
    if (!recs.length && !ex) continue;
    const p = S.concept(recs);
    concepts[k] = { deck: o.deck, label: o.label, wiki: o.wiki, days: p.days, n: p.n, open: p.open,
      cards: o.ids.length, seen: recs.length, explain: ex };
  }
  return { pulled: new Date(now).toISOString(), goal: S.STREAK_GOAL, concepts };
}

const tilde = (p) => (p.startsWith('~/') ? join(homedir(), p.slice(2)) : p);

function config(argv) {
  let cfg = {};
  try { cfg = JSON.parse(readFileSync(join(HERE, 'quiz.config.local.json'), 'utf8')).pull || {}; } catch {}
  const arg = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : undefined; };
  const url = (arg('--url') || cfg.url || '').replace(/\/$/, '');
  const out = arg('--out') || cfg.out;
  if (!url || !out) throw new Error('url·out이 없다 — quiz.config.local.json "pull" 또는 --url --out');
  let pw = process.env.QUIZ_PASSWORD || '';
  if (!pw && cfg.keychain) {
    pw = execFileSync('security', ['find-generic-password', '-s', cfg.keychain.service, '-a', cfg.keychain.account, '-w'], { encoding: 'utf8' }).trim();
  }
  return { url, out: tilde(out), pw };
}

async function get(url, pw) {
  const r = await fetch(url, { headers: pw ? { authorization: 'Basic ' + btoa('quiz:' + pw) } : {} });
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  if (r.headers.get('x-quiz-store') === 'off') return {};
  return r.json();
}

async function main(argv) {
  const { url, out, pw } = config(argv);
  const [cards, progress, explain] = await Promise.all([get(url + '/cards.json', pw), get(url + '/api/progress', pw), get(url + '/api/explain', pw)]);
  const res = { source: url, ...build(cards, progress, explain) };
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out + '.tmp', JSON.stringify(res, null, 1) + '\n');
  renameSync(out + '.tmp', out);
  const cs = Object.values(res.concepts);
  console.log(`${out} — 개념 ${cs.length}개 · ${res.goal}회 채운 것 ${cs.filter((c) => c.open).length} · 설명 ${cs.filter((c) => c.explain).length}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => { console.error('pull-progress:', e.message); process.exit(1); });
}
