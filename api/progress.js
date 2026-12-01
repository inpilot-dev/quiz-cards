// GET → {id: rec}, POST {id: rec, …} → 늦은 last가 이긴다.
// 저장소(선택): Upstash Redis REST (Marketplace가 KV_REST_API_* 또는 UPSTASH_REDIS_REST_* 를 넣는다).
// 없으면 200 {} + X-Quiz-Store: off (콘솔에 404가 안 찍히게) → 화면은 이 기기(localStorage)에만 기록한다. QUIZ_DEV_MEMORY=1(dev.mjs)이면 메모리.
const env = () => ({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
  mem: process.env.QUIZ_DEV_MEMORY === '1',
});
const KEY = 'quiz:progress';
const mem = new Map();

async function redis(cmd) {
  const { url: URL_, token: TOKEN } = env();
  const r = await fetch(URL_, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || r.status);
  return j.result;
}
async function getAll() {
  if (!env().url) return Object.fromEntries(mem);
  const flat = (await redis(['HGETALL', KEY])) || [];
  const out = {};
  for (let i = 0; i < flat.length; i += 2) out[flat[i]] = JSON.parse(flat[i + 1]);
  return out;
}
async function putMany(recs) {
  if (!env().url) { for (const [k, v] of Object.entries(recs)) mem.set(k, v); return; }
  await redis(['HSET', KEY, ...Object.entries(recs).flatMap(([k, v]) => [k, JSON.stringify(v)])]);
}

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const off = () => !env().url && !env().mem;
const NO_STORE = () => Response.json({}, { headers: { 'cache-control': 'no-store', 'x-quiz-store': 'off' } });

export async function GET() {
  if (off()) return NO_STORE();
  try { return json(await getAll()); } catch (e) { return json({ error: String(e.message || e) }, 500); }
}

export async function POST(request) {
  if (off()) return NO_STORE();
  let body;
  try { body = await request.json(); } catch { return json({ error: 'JSON 아님' }, 400); }
  const ok = body && typeof body === 'object' && !Array.isArray(body) && Object.keys(body).length <= 500 &&
    Object.entries(body).every(([k, v]) => /^[0-9a-f]{12}$/.test(k) && v && typeof v === 'object' &&
      ['ok', 'miss', 'box'].every((f) => Number.isInteger(v[f])) && typeof v.last === 'string');
  if (!ok) return json({ error: '형식이 틀림' }, 400);
  try {
    const cur = await getAll();
    const win = Object.fromEntries(Object.entries(body).filter(([k, v]) => !cur[k] || v.last > (cur[k].last || '')));
    if (Object.keys(win).length) await putMany(win);
    return json({ saved: Object.keys(win).length });
  } catch (e) { return json({ error: String(e.message || e) }, 500); }
}
