// 로컬 확인용 서버: vercel dev(로그인 필요) 대신. middleware.js → api/progress.js·api/explain.js → public/ 순서로 같은 코드를 탄다.
//   QUIZ_PASSWORD=test PORT=4319 node dev.mjs   (비밀번호 없으면 공개, QUIZ_DEV_MEMORY=0 이면 기록 API 끔)
process.env.QUIZ_DEV_MEMORY ??= '1';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import middleware from './middleware.js';
import * as progress from './api/progress.js';
import * as explain from './api/explain.js';
const API = { '/api/progress': progress, '/api/explain': explain };

const PUB = join(import.meta.dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const request = new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
  let r = middleware(request);
  if (!r.headers.get('x-middleware-next')) return send(res, r);
  if (API[url.pathname]) {
    const fn = API[url.pathname][req.method];
    return send(res, fn ? await fn(request) : new Response(null, { status: 405 }));
  }
  const p = normalize(url.pathname === '/' ? '/index.html' : url.pathname);
  try { send(res, new Response(await readFile(join(PUB, p)), { headers: { 'content-type': TYPES[extname(p)] || 'application/octet-stream' } })); }
  catch { send(res, new Response('없음', { status: 404 })); }
}).listen(process.env.PORT || 4319, () => console.log(`http://localhost:${process.env.PORT || 4319}`));

async function send(res, r) {
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}
