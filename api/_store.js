// 기록 저장소 공용 — Upstash Redis REST 해시 하나(key)에 칸별 JSON.
// Marketplace가 KV_REST_API_* 또는 UPSTASH_REDIS_REST_* 를 넣는다. 없으면 off(이 기기에만 기록), QUIZ_DEV_MEMORY=1(dev.mjs)이면 메모리.
// _로 시작하는 파일은 Vercel이 함수로 만들지 않는다.
export const env = () => ({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
  mem: process.env.QUIZ_DEV_MEMORY === '1',
});
const mems = new Map();
const memOf = (key) => mems.get(key) || mems.set(key, new Map()).get(key);

async function redis(cmd) {
  const { url, token } = env();
  const r = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || r.status);
  return j.result;
}
export async function getAll(key) {
  if (!env().url) return Object.fromEntries(memOf(key));
  const flat = (await redis(['HGETALL', key])) || [];
  const out = {};
  for (let i = 0; i < flat.length; i += 2) out[flat[i]] = JSON.parse(flat[i + 1]);
  return out;
}
export async function putMany(key, recs) {
  if (!env().url) { for (const [k, v] of Object.entries(recs)) memOf(key).set(k, v); return; }
  await redis(['HSET', key, ...Object.entries(recs).flatMap(([k, v]) => [k, JSON.stringify(v)])]);
}
export const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
export const off = () => !env().url && !env().mem;
export const NO_STORE = () => Response.json({}, { headers: { 'cache-control': 'no-store', 'x-quiz-store': 'off' } });
