// GET → {id: rec}, POST {id: rec, …} → 늦은 last가 이긴다. 저장소는 _store.js.
import { getAll, putMany, json, off, NO_STORE } from './_store.js';
const KEY = 'quiz:progress';

// hist(선택) = [[YYYY-MM-DD, k|u|m|p], …] 40개까지 — 개념 진도(srs.js concept)가 읽는다
const histOk = (h) => h === undefined || (Array.isArray(h) && h.length <= 40 &&
  h.every((x) => Array.isArray(x) && x.length === 2 && /^\d{4}-\d{2}-\d{2}$/.test(x[0]) && /^[kump]$/.test(x[1])));

export async function GET() {
  if (off()) return NO_STORE();
  try { return json(await getAll(KEY)); } catch (e) { return json({ error: String(e.message || e) }, 500); }
}

export async function POST(request) {
  if (off()) return NO_STORE();
  let body;
  try { body = await request.json(); } catch { return json({ error: 'JSON 아님' }, 400); }
  const ok = body && typeof body === 'object' && !Array.isArray(body) && Object.keys(body).length <= 500 &&
    Object.entries(body).every(([k, v]) => /^[0-9a-f]{12}$/.test(k) && v && typeof v === 'object' &&
      ['ok', 'miss', 'box'].every((f) => Number.isInteger(v[f])) && typeof v.last === 'string' && histOk(v.hist));
  if (!ok) return json({ error: '형식이 틀림' }, 400);
  try {
    const cur = await getAll(KEY);
    const win = Object.fromEntries(Object.entries(body).filter(([k, v]) => !cur[k] || v.last > (cur[k].last || '')));
    if (Object.keys(win).length) await putMany(KEY, win);
    return json({ saved: Object.keys(win).length });
  } catch (e) { return json({ error: String(e.message || e) }, 500); }
}
