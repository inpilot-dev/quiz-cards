// 비밀번호(선택): QUIZ_PASSWORD가 있으면 모든 경로(index·cards.json·api)에 Basic Auth. 사용자 이름은 아무거나.
// 없으면 공개 — 예시 덱 데모용. 개인 덱을 올릴 배포에는 꼭 넣는다.
export default function middleware(request) {
  const pw = process.env.QUIZ_PASSWORD;
  const next = () => new Response(null, { headers: { 'x-middleware-next': '1' } }); // = @vercel/functions next()
  if (!pw) return next();
  const h = request.headers.get('authorization') || '';
  let given = null;
  if (h.startsWith('Basic ')) {
    try { given = atob(h.slice(6)).split(':').slice(1).join(':'); } catch {}
  }
  if (given === pw) return next();
  return new Response('Password required · 비밀번호가 필요합니다', {
    status: 401,
    headers: { 'www-authenticate': 'Basic realm="quiz", charset="UTF-8"', 'x-robots-tag': 'noindex', 'content-type': 'text/plain; charset=utf-8' },
  });
}
