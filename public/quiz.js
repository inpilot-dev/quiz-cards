/* 퀴즈 카드 — 배우기 카드 → 적용 문제 → 자기 평가(알았음·헷갈림·몰랐음). 해설은 아래 시트.
   QuizSession(el, cards, store)   — srs.js 먼저 불러야 한다
     cards: [{id, src, deck?, tags[], topic, q, options[], answer, why[], cite?, learn?: {title, lines[], ex}}]
     store: {get(id) → {ok, miss, last, box, lastMiss} | undefined, put(id, rec), days() → [날짜 번호]}
   CSS는 이 파일이 넣는다(.qz 아래만). 색 토큰은 index.html body 배경과 맞춘다. */
(function () {
  var CSS = `
.qz{--bg:#f6f5f1;--s:#fff;--b:#e3e0d8;--bd:#cfcbc0;--t:#1d1c1a;--m:#67645c;
--a:#3555d6;--ad:#2440ad;--as:#e9edfd;--on-a:#fff;
--ok:#12795a;--okd:#0b5a42;--oks:#e1f3ea;--no:#c0352a;--nod:#8f2318;--nos:#fcebe8;
--r:16px;--sh:0 -10px 30px rgba(20,18,12,.12);
color:var(--t);font:17px/1.55 -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;
word-break:keep-all;overflow-wrap:anywhere;max-width:560px;margin:0 auto;-webkit-tap-highlight-color:transparent}
@media (prefers-color-scheme:dark){.qz{--bg:#16171a;--s:#202227;--b:#33363d;--bd:#0c0d0f;--t:#eceae4;--m:#a6a39b;
--a:#8aa4ff;--ad:#4f68c9;--as:#232c4a;--on-a:#0d1430;
--ok:#52c796;--okd:#22805a;--oks:#15302a;--no:#ff8b7e;--nod:#b8473b;--nos:#3b1f1c;--sh:0 -10px 30px rgba(0,0,0,.5)}}
.qz *{box-sizing:border-box}
.qz ::selection{background:var(--as)}
.qz h1,.qz h2,.qz h3{margin:0;letter-spacing:-.02em;text-wrap:balance}
.qz h1{font-size:1.75rem;font-weight:800;line-height:1.25}
.qz h3{font-size:.82rem;font-weight:700;color:var(--m);margin:28px 0 10px}
.qz .muted{color:var(--m);font-size:.92rem;margin:6px 0 0}
.qz svg{width:1em;height:1em;flex:none}

/* 버튼: 아래 테두리가 두꺼워 눌리는 느낌 */
.qz button{font:inherit;color:inherit;cursor:pointer;margin:0}
.qz .btn{display:block;width:100%;min-height:54px;padding:12px 18px;border-radius:var(--r);
border:2px solid var(--b);border-bottom-width:5px;background:var(--s);font-weight:800;font-size:1rem;
transition:transform .08s,border-bottom-width .08s}
.qz .btn:active:not(:disabled){transform:translateY(3px);border-bottom-width:2px}
.qz .btn.pri{background:var(--a);border-color:var(--ad);color:var(--on-a)}
.qz .btn.okb{background:var(--ok);border-color:var(--okd);color:var(--s)}
.qz .btn.nob{background:var(--no);border-color:var(--nod);color:var(--s)}
.qz .btn:disabled{opacity:.45;cursor:default}
.qz button:focus-visible,.qz summary:focus-visible,.qz .chip input:focus-visible+span{outline:3px solid var(--a);outline-offset:2px}
.qz .row{display:flex;gap:10px}.qz .row>*{flex:1}

/* 시작 화면 */
.qz .chips{display:flex;flex-wrap:wrap;gap:8px}
.qz .chip{position:relative;max-width:100%}
.qz .chip input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer}
.qz .chip span{display:flex;align-items:center;gap:8px;min-height:44px;padding:8px 14px;border-radius:14px;
border:2px solid var(--b);border-bottom-width:4px;background:var(--s);font-weight:700;font-size:.95rem}
.qz .chip b{white-space:nowrap;font-size:.78rem;font-weight:800;min-width:22px;padding:1px 7px;border-radius:99px;background:var(--b);color:var(--m);text-align:center;font-variant-numeric:tabular-nums}
.qz .chip input:checked+span{background:var(--as);border-color:var(--a);color:var(--t)}
.qz .chip input:checked+span b{background:var(--a);color:var(--on-a)}
.qz .chip input:not(:checked)+span{color:var(--m)}
.qz .seg{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.qz .chip.zero span{opacity:.45}
.qz .count{display:flex;align-items:center;gap:14px;margin:12px 0 10px}
.qz .range{flex:1;min-width:0;accent-color:var(--a);height:32px}
.qz .nout{min-width:64px;text-align:right;font-variant-numeric:tabular-nums}
.qz .chip-btn{min-height:44px;padding:8px 4px;border-radius:14px;border:2px solid var(--b);border-bottom-width:4px;background:var(--s,transparent);color:var(--t);font:inherit;font-weight:700;cursor:pointer}
.qz .chip-btn:active{border-bottom-width:2px;transform:translateY(2px)}
.qz .seg .chip span{justify-content:center;padding:8px 4px}
.qz .seg3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.qz .seg3 .chip span{flex-direction:column;justify-content:center;gap:4px;text-align:center;padding:10px 6px;font-size:.88rem;line-height:1.3;height:100%}
.qz .hd{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.qz .link{border:0;background:none;color:var(--a);font-weight:700;font-size:.9rem;padding:10px 0;min-height:44px}
.qz .tags{display:flex;gap:6px}.qz .tag.again{color:var(--no);background:var(--nos)}
.qz .cite a{color:var(--a);font-weight:700;font-size:.9rem}
.qz .foot .btn+.btn{margin-top:10px}
.qz .keys{display:none;color:var(--m);font-size:.8rem;margin:4px 0 0}
@media (hover:hover) and (pointer:fine){.qz .keys{display:block}}
.qz .top h1{font-size:1.4rem}
.qz .tiles.four{margin-top:0}
.qz .tp2{grid-template-columns:minmax(64px,auto) 1fr auto;row-gap:2px;margin-bottom:14px}
.qz .tp2 small{grid-column:1/-1;color:var(--m);font-weight:600;font-size:.8rem}
.qz .boxes{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;align-items:end;height:130px;padding:0 2px}
.qz .boxes div{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;height:100%}
.qz .boxes i{display:block;width:100%;border-radius:8px 8px 3px 3px;background:var(--a)}
.qz .boxes em{font-style:normal;font-weight:800;font-size:.85rem;font-variant-numeric:tabular-nums}
.qz .boxes span{font-size:.78rem;color:var(--m);font-weight:700}
.qz .foot{margin-top:32px}
.qz .msg.good{color:var(--ok);font-weight:700}
.qz .msg{min-height:1.5em;color:var(--no);font-size:.9rem;margin:0 0 8px;text-align:center}

/* 세션 머리: 닫기 · 굵은 진행 막대 · 수 */
.qz .top{display:flex;align-items:center;gap:12px;margin:0 0 22px}
.qz .x{width:44px;height:44px;display:grid;place-items:center;border:0;background:none;color:var(--m);font-size:1.4rem;border-radius:12px;margin-left:-10px}
.qz .bar{flex:1;height:16px;border-radius:99px;background:var(--b);overflow:hidden}
.qz .bar i{display:block;height:100%;background:var(--a);border-radius:99px;min-width:16px;
box-shadow:inset 0 4px 0 rgba(255,255,255,.28)}
.qz .cnt{font-weight:800;color:var(--m);font-size:.9rem;font-variant-numeric:tabular-nums;white-space:nowrap}

/* 배우기 카드 */
.qz .tag{display:inline-block;font-size:.8rem;font-weight:800;color:var(--a);background:var(--as);padding:3px 10px;border-radius:99px;margin:0 0 12px}
.qz .learn{background:var(--s);border:2px solid var(--b);border-bottom-width:5px;border-radius:20px;padding:22px 20px}
.qz .learn h2{font-size:1.4rem;font-weight:800;line-height:1.3;margin:0 0 16px}
.qz .learn ol{list-style:none;margin:0;padding:0;counter-reset:l}
.qz .learn li{counter-increment:l;display:grid;grid-template-columns:28px 1fr;gap:10px;margin:0 0 14px;line-height:1.6}
.qz .learn li::before{content:counter(l);display:grid;place-items:center;width:28px;height:28px;border-radius:9px;background:var(--as);color:var(--a);font-weight:800;font-size:.85rem}
.qz .ex{margin:18px 0 0;padding:14px 16px;border-radius:14px;background:var(--bg);font-size:.94rem;line-height:1.6;color:var(--m)}
.qz details.re{margin:0 0 18px}
.qz details.re summary{list-style:none;display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:800;font-size:.9rem;color:var(--a);padding:8px 0;min-height:44px}
.qz details.re summary::-webkit-details-marker{display:none}
.qz details.re summary svg{transition:transform .2s}.qz details.re[open] summary svg{transform:rotate(90deg)}
.qz details.re .learn{margin-top:6px}

/* 문제 */
.qz .q{font-size:1.3rem;font-weight:800;line-height:1.4;margin:0 0 20px;letter-spacing:-.02em}
.qz .opt{display:flex;align-items:flex-start;gap:12px;width:100%;text-align:left;margin:0 0 12px;padding:14px 14px;
border-radius:var(--r);border:2px solid var(--b);border-bottom-width:5px;background:var(--s);font-weight:600;font-size:1rem;line-height:1.5;
transition:transform .08s,border-bottom-width .08s,background .15s,border-color .15s}
.qz .opt .k{flex:none;width:30px;height:30px;display:grid;place-items:center;border-radius:9px;border:2px solid var(--b);font-weight:800;font-size:.85rem;color:var(--m)}
.qz .opt:active:not([aria-disabled]){transform:translateY(3px);border-bottom-width:2px}
.qz .opt[aria-disabled]{cursor:default}
.qz .opt.r{background:var(--oks);border-color:var(--ok);color:var(--t)}.qz .opt.r .k{background:var(--ok);border-color:var(--ok);color:var(--s)}
.qz .opt.w{background:var(--nos);border-color:var(--no);color:var(--t);animation:qz-no .35s}.qz .opt.w .k{background:var(--no);border-color:var(--no);color:var(--s)}
.qz .opt.dim{opacity:.6}
@keyframes qz-no{20%,60%{transform:translateX(-5px)}40%,80%{transform:translateX(5px)}}
@media (hover:hover){.qz .opt:not([aria-disabled]):hover,.qz .chip:hover span{border-color:var(--a)}}

/* 해설 시트: 아래에서 올라온다 */
.qz .sheet{position:fixed;left:0;right:0;bottom:0;z-index:5;transform:translateY(105%);transition:transform .34s cubic-bezier(.16,1,.3,1);
padding:20px 16px calc(18px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;box-shadow:var(--sh);max-height:72vh;overflow:auto}
.qz .sheet.up{transform:none}
.qz .sheet>div{max-width:560px;margin:0 auto}
.qz .sheet.ok{background:var(--oks)}.qz .sheet.no{background:var(--nos)}
.qz .sheet h2{display:flex;align-items:center;gap:10px;font-size:1.35rem;font-weight:800;margin:0 0 10px}
.qz .sheet.ok h2{color:var(--ok)}.qz .sheet.no h2{color:var(--no)}
.qz .sheet h2 svg{width:30px;height:30px;padding:5px;border-radius:99px;color:var(--s)}
.qz .sheet.ok h2 svg{background:var(--ok)}.qz .sheet.no h2 svg{background:var(--no)}
.qz .sheet p{margin:0 0 10px;font-size:.97rem;line-height:1.6}
.qz .sheet .ans{font-weight:800}
.qz .sheet .lb{font-size:.8rem;font-weight:800}.qz .sheet.ok .lb{color:var(--ok)}.qz .sheet.no .lb{color:var(--no)}
.qz .sheet details{margin:0 0 14px;font-size:.9rem;color:var(--m)}
.qz .sheet summary{cursor:pointer;font-weight:700;padding:6px 0;min-height:36px}
.qz .sheet ul{margin:6px 0 0;padding-left:18px}.qz .sheet li{margin:0 0 6px}
.qz .sheet .row{margin-top:6px}

/* 끝 화면 */
.qz .score{font-size:3.4rem;font-weight:800;letter-spacing:-.03em;line-height:1;margin:18px 0 4px;font-variant-numeric:tabular-nums}
.qz .score small{font-size:1.4rem;color:var(--m)}
.qz .tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:22px 0 0}
.qz .tile{border-radius:var(--r);border:2px solid var(--b);border-bottom-width:5px;padding:12px 14px;background:var(--s)}
.qz .tile b{display:block;font-size:1.7rem;font-weight:800;font-variant-numeric:tabular-nums;line-height:1.2}
.qz .tile span{font-size:.85rem;font-weight:700;color:var(--m)}
.qz .tile.ok b{color:var(--ok)}.qz .tile.no b{color:var(--no)}
.qz .tp{display:grid;grid-template-columns:minmax(64px,auto) 1fr auto;align-items:center;gap:12px;margin:0 0 10px;font-weight:700;font-size:.95rem}
.qz .tp .bar{height:12px}.qz .tp .bar i{background:var(--ok);min-width:0}
.qz .tp em{font-style:normal;color:var(--m);font-variant-numeric:tabular-nums;font-size:.88rem}
.qz ul.miss{list-style:none;margin:0;padding:0}
.qz ul.miss li{padding:12px 0;border-top:2px solid var(--b);font-size:.95rem;line-height:1.5}
.qz ul.miss li span{display:block;font-size:.8rem;color:var(--m);font-weight:700;margin-top:2px}
.qz .end .foot{display:grid;gap:10px}

.qz .stage{animation:qz-in .28s cubic-bezier(.16,1,.3,1)}
@keyframes qz-in{from{opacity:0;transform:translateX(14px)}}
@media (prefers-reduced-motion:reduce){.qz *{animation:none!important;transition:none!important}}`;

  var ICON = {
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>'
  };
  var KEYS = 'ABCDE';
  var S = window.QZ_SRS;

  // 화면 글 — 한·영 표 하나. 덱 내용은 덱 언어 그대로.
  var STR = {
    ko: {
      today: '오늘 퀴즈', summary: '전체 {n}문항 · 오늘 볼 카드 {d}개', scope: '범위', due: '오늘 볼 카드', all: '전체', missed: '몰랐음·헷갈림',
      topics: '주제', decks: '출처', count: '문제 수', allN: '전체', start: '시작', stats: '통계', lang: 'English',
      empty: '고른 범위에 문항이 없다. 주제·출처를 하나 더 고르세요.', caught: '오늘 몫 끝. 다음 카드는 {d}. 더 하려면 ‘전체’.', startAll: '전체로 시작',
      tomorrow: '내일', inDays: '{n}일 뒤', close: '그만하고 처음으로', progress: '진행', tryQ: '문제 풀기', relearn: '배우기 카드 다시 보기',
      options: '보기', right: '맞음', wrong: '틀림', answerIs: '정답: ', pick: '내가 고른 것', pickRight: '내가 고른 것 = 정답', answer: '정답',
      more: '다른 보기 해설 {n}개', know: '알았음', unsure: '헷갈림', next: '다음', result: '결과 보기', source: '원문 보기', again: '한 번 더',
      explain: '해설', doneN: '{n}문항 끝', knew: '알았음', shaky: '헷갈림·몰랐음', byTopic: '주제별', review: '다시 볼 문항', home: '처음으로',
      nextDue: '다음 볼 날', other: '기타',
      statsT: '통계', rate: '정답률', seenN: '본 카드', streak: '연속 일수', dueN: '오늘 볼 카드', days: '{n}일', weak: '주제별 — 약한 순',
      topicLine: '본 카드 {s}/{n} · 오늘 볼 카드 {d}', boxes: '상자별 카드 수', boxHint: '상자가 높을수록 오래 기억한 카드 — 간격 {g}일',
      noData: '아직 기록이 없다. 한 세션 풀면 여기 채워진다.', back: '돌아가기',
      keys: '단축키: 1–5 또는 A–E 고르기 · Enter 다음 · 2 헷갈림 · Esc 처음으로'
    },
    en: {
      today: 'Today', summary: '{n} cards · {d} due today', scope: 'Scope', due: 'Due today', all: 'All', missed: 'Missed & unsure',
      topics: 'Topics', decks: 'Decks', count: 'Cards', allN: 'All', start: 'Start', stats: 'Stats', lang: '한국어',
      empty: 'Nothing in this selection. Pick another topic or deck.', caught: 'Done for today. Next card is due {d}. For more, use “All”.', startAll: 'Start with all cards',
      tomorrow: 'tomorrow', inDays: 'in {n} days', close: 'Stop and go home', progress: 'Progress', tryQ: 'Try the question', relearn: 'Show the learn card again',
      options: 'Options', right: 'Correct', wrong: 'Not quite', answerIs: 'Answer: ', pick: 'Your pick', pickRight: 'Your pick = answer', answer: 'Answer',
      more: '{n} more explanations', know: 'Knew it', unsure: 'Unsure', next: 'Next', result: 'See results', source: 'Open source', again: 'Once more',
      explain: 'Explanation', doneN: 'Done: {n} cards', knew: 'Knew it', shaky: 'Unsure or missed', byTopic: 'By topic', review: 'Review these', home: 'Home',
      nextDue: 'Next review', other: 'Other',
      statsT: 'Stats', rate: 'Accuracy', seenN: 'Cards seen', streak: 'Day streak', dueN: 'Due today', days: '{n}d', weak: 'Topics — weakest first',
      topicLine: 'seen {s}/{n} · {d} due today', boxes: 'Cards per box', boxHint: 'Higher box = remembered longer — gaps {g} days',
      noData: 'No records yet. Finish one session to fill this in.', back: 'Back',
      keys: 'Keys: 1–5 or A–E to pick · Enter next · 2 unsure · Esc home'
    }
  };
  var LANG = (function () {
    var q = /[?&]lang=(ko|en)/.exec(location.search);
    try { return q ? q[1] : localStorage.getItem('quiz-lang') || (/^ko/i.test(navigator.language) ? 'ko' : 'en'); } catch (e) { return q ? q[1] : 'en'; }
  })();
  window.QZ_LANG = function () { return LANG; };
  function t(k, v) { return STR[LANG][k].replace(/\{(\w+)\}/g, function (_, x) { return v[x]; }); }
  function T(k) { return STR[LANG][k]; }

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'svg') e.innerHTML = ICON[attrs[k]]; // 상수 아이콘만
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  function name(src) { return src.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/^wiki-/, ''); }
  function deckOf(c) { return c.deck || name(c.src); }
  function topicOf(c) { return c.topic || '기타'; }
  function topicLabel(k) { return k === '기타' ? T('other') : k; }
  function counts(list, f) {
    var m = {};
    list.forEach(function (c) { m[f(c)] = (m[f(c)] || 0) + 1; });
    // 많은 순, '기타'는 맨 뒤
    return Object.keys(m).sort(function (a, b) { return (a === '기타') - (b === '기타') || m[b] - m[a] || (a < b ? -1 : 1); })
      .map(function (k) { return [k, m[k]]; });
  }
  function whenDay(d) { var n = d - S.day(Date.now()); return n <= 1 ? T('tomorrow') : t('inDays', { n: n }); }
  function learnCard(l) {
    return el('div', { 'class': 'learn' }, [
      el('h2', { text: l.title }),
      el('ol', {}, l.lines.map(function (s) { return el('li', {}, [el('span', { text: s })]); })),
      l.ex ? el('p', { 'class': 'ex', text: l.ex }) : null
    ]);
  }

  window.QuizSession = function (root, cards, store) {
    if (!document.getElementById('qz-css')) document.head.appendChild(el('style', { id: 'qz-css', text: CSS }));
    root.classList.add('qz');
    document.documentElement.lang = LANG;
    var onKey = null;
    document.addEventListener('keydown', function (e) { if (onKey && !e.metaKey && !e.ctrlKey && !e.altKey) onKey(e); });

    function rec(c) { return store.get(c.id); }
    function missed(c) { var r = rec(c); return r && r.lastMiss; }
    function due(c) { return S.isDue(rec(c), Date.now()); }
    function screen() { root.innerHTML = ''; onKey = null; window.scrollTo(0, 0); var s = el('div', { 'class': 'stage' }); root.appendChild(s); return s; }
    var picked = { scope: 'due', n: 10 }; // 시작 화면 고른 값 (세션 동안 유지)

    function start() {
      var box = screen();
      var nDue = cards.filter(due).length;
      var langBtn = el('button', { type: 'button', 'class': 'link', text: T('lang'), lang: LANG === 'ko' ? 'en' : 'ko' });
      langBtn.onclick = function () { LANG = LANG === 'ko' ? 'en' : 'ko'; try { localStorage.setItem('quiz-lang', LANG); } catch (e) {} document.documentElement.lang = LANG; start(); };
      box.appendChild(el('div', { 'class': 'hd' }, [el('h1', { text: T('today') }), langBtn]));
      box.appendChild(el('p', { 'class': 'muted', text: t('summary', { n: cards.length, d: nDue }) }));

      function group(title, key, items, label, type) {
        box.appendChild(el('h3', { text: title, id: key + '-h' }));
        var g = el('div', { 'class': 'chips' + (type === 'radio' ? ' seg3' : ''), role: type === 'radio' ? 'radiogroup' : 'group', 'aria-labelledby': key + '-h' });
        items.forEach(function (it) {
          var inp = el('input', { type: type || 'checkbox', name: key, value: it[0] });
          inp.checked = type === 'radio' ? it[0] === picked.scope : true;
          g.appendChild(el('label', { 'class': 'chip', title: label(it[0]) }, [inp, el('span', {}, [label(it[0]), el('b', { text: String(it[1]) })])]));
        });
        box.appendChild(g);
      }
      group(T('scope'), 'qz-scope', [['due', nDue], ['all', cards.length], ['missed', cards.filter(missed).length]], T, 'radio');
      group(T('topics'), 'qz-topic', counts(cards, topicOf), topicLabel);
      group(T('decks'), 'qz-src', counts(cards, function (c) { return c.src; }), function (s) { var c = cards.filter(function (x) { return x.src === s; })[0]; return deckOf(c); });

      box.appendChild(el('h3', { text: T('count'), id: 'qz-n-h' }));
      // ponytail: 숫자 조절은 기본 range 하나 + 빠른 칩. 고른 범위 수가 최댓값이다.
      var range = el('input', { type: 'range', min: '1', step: '1', 'aria-labelledby': 'qz-n-h', 'class': 'range' });
      var nOut = el('output', { 'class': 'nout' });
      var quick = el('div', { 'class': 'chips seg' });
      box.appendChild(el('div', { 'class': 'count' }, [range, nOut]));
      box.appendChild(quick);
      [5, 10, 20, 0].forEach(function (k) {
        var bt = el('button', { type: 'button', 'class': 'chip-btn', text: k ? String(k) : T('allN') });
        bt.onclick = function () { range.value = String(k ? Math.min(k, +range.max) : range.max); sync(); };
        quick.appendChild(bt);
      });

      var msg = el('p', { 'class': 'msg', 'aria-live': 'polite' }), caught = false;
      var go = el('button', { 'class': 'btn pri', type: 'button', text: T('start') });
      var st = el('button', { 'class': 'btn', type: 'button', text: T('stats') });
      st.onclick = function () { stats(start); };
      box.appendChild(el('div', { 'class': 'foot' }, [msg, go, st]));

      function vals(n) { return [].map.call(box.querySelectorAll('input[name=' + n + ']:checked'), function (i) { return i.value; }); }
      function scoped(c) { var s = vals('qz-scope')[0]; return s === 'all' || (s === 'due' ? due(c) : missed(c)); }
      function poolNow() {
        var s = vals('qz-src'), tp = vals('qz-topic');
        return cards.filter(function (c) { return s.indexOf(c.src) >= 0 && tp.indexOf(topicOf(c)) >= 0 && scoped(c); });
      }
      function update() {
        picked.scope = vals('qz-scope')[0];
        // 출처 칩 숫자 = 고른 주제·범위 안에서의 수. 0이면 흐리게.
        var tp = vals('qz-topic');
        [].forEach.call(box.querySelectorAll('input[name=qz-src]'), function (inp) {
          var k = cards.filter(function (c) { return c.src === inp.value && tp.indexOf(topicOf(c)) >= 0 && scoped(c); }).length;
          inp.nextSibling.lastChild.textContent = String(k);
          inp.parentNode.classList.toggle('zero', !k);
        });
        var n = poolNow().length;
        var next = Math.min.apply(null, cards.map(function (c) { return S.dueDay(rec(c)); }));
        caught = !n && picked.scope === 'due' && !nDue && isFinite(next);
        range.max = String(Math.max(n, 1));
        range.value = String(Math.min(picked.n, n) || 1);
        range.disabled = !n;
        go.disabled = !n && !caught;
        go.textContent = caught ? T('startAll') : T('start');
        sync();
        // 다 본 것은 좋은 일 — 오류색이 아니라 맞음색으로
        msg.className = 'msg' + (caught ? ' good' : '');
        msg.textContent = caught ? t('caught', { d: whenDay(next) }) : n ? '' : T('empty');
      }
      function sync() { if (!range.disabled) picked.n = +range.value; nOut.textContent = range.disabled ? '0' : range.value + ' / ' + range.max; }
      box.addEventListener('change', function (e) { if (e.target !== range) update(); });
      range.addEventListener('input', sync);
      update();

      go.onclick = function () {
        if (caught) { box.querySelector('input[name=qz-scope][value=all]').checked = true; update(); }
        var pool = poolNow();
        if (pool.length) run(S.order(shuffle(pool), store.get, topicOf, Date.now()).slice(0, +range.value));
      };
      onKey = function (e) { if (e.key === 'Enter' && document.activeElement === document.body) go.click(); };
    }

    function run(list) {
      var i = 0, tally = { know: 0, unsure: 0, miss: 0 }, wrong = [], byTopic = {}, done = {};

      function head(box, c) {
        var x = el('button', { 'class': 'x', type: 'button', 'aria-label': T('close'), svg: 'x' });
        x.onclick = start;
        box.appendChild(el('div', { 'class': 'top' }, [x,
          el('div', { 'class': 'bar', role: 'progressbar', 'aria-label': T('progress'), 'aria-valuenow': i, 'aria-valuemin': 0, 'aria-valuemax': list.length },
            [el('i', { style: 'width:' + Math.max(4, Math.round(i / list.length * 100)) + '%' })]),
          el('span', { 'class': 'cnt', text: (i + 1) + ' / ' + list.length })]));
        box.appendChild(el('div', { 'class': 'tags' }, [el('span', { 'class': 'tag', text: topicLabel(topicOf(c)) }), done[c.id] ? el('span', { 'class': 'tag again', text: T('again') }) : null]));
      }

      function show() {
        var c = list[i], r = rec(c);
        // 이미 맞힌 카드는 배우기 카드를 접어 둔다
        if (c.learn && !(r && !r.lastMiss) && !done[c.id]) learn(c); else ask(c, !!c.learn);
      }

      function learn(c) {
        var box = screen();
        head(box, c);
        box.appendChild(learnCard(c.learn));
        var go = el('button', { 'class': 'btn pri', type: 'button', text: T('tryQ') });
        go.onclick = function () { ask(c, false); };
        box.appendChild(el('div', { 'class': 'foot' }, [go]));
        onKey = function (e) { if (e.key === 'Escape') return start(); if ((e.key === 'Enter' || e.key === ' ') && !/BUTTON|SUMMARY|A/.test(document.activeElement.tagName)) { e.preventDefault(); go.click(); } };
        go.focus({ preventScroll: true });
      }

      function ask(c, folded) {
        var box = screen(), chosen = null;
        head(box, c);
        if (folded) box.appendChild(el('details', { 'class': 're' }, [el('summary', {}, [el('span', { svg: 'chev' }), T('relearn')]), learnCard(c.learn)]));
        box.appendChild(el('h2', { 'class': 'q', text: c.q, id: 'qz-q' }));
        var opts = el('div', { role: 'group', 'aria-labelledby': 'qz-q' });
        var order = shuffle(c.options.map(function (_, k) { return k; }));
        order.forEach(function (k, n) {
          var b = el('button', { 'class': 'opt', type: 'button', 'data-k': k, 'aria-keyshortcuts': String(n + 1) + ' ' + KEYS[n] },
            [el('span', { 'class': 'k', 'aria-hidden': 'true', text: KEYS[n] }), el('span', { text: c.options[k] })]);
          b.onclick = function () { pick(k, b); };
          opts.appendChild(b);
        });
        box.appendChild(opts);
        box.appendChild(el('p', { 'class': 'keys', text: T('keys') }));
        onKey = function (e) {
          if (e.key === 'Escape') return start();
          var n = /^[1-5]$/.test(e.key) ? +e.key - 1 : KEYS.indexOf(e.key.toUpperCase());
          if (chosen === null && e.key.length === 1 && n >= 0 && n < order.length) opts.children[n].click();
        };

        function pick(k, b) {
          if (chosen !== null) return;
          chosen = k;
          var ok = k === c.answer;
          [].forEach.call(opts.children, function (x) {
            x.setAttribute('aria-disabled', 'true');
            if (+x.dataset.k === c.answer) x.classList.add('r');
            else if (x !== b) x.classList.add('dim');
          });
          if (!ok) b.classList.add('w');
          sheet(c, k, ok);
        }

        function sheet(c, k, ok) {
          var inner = el('div');
          inner.appendChild(el('h2', { id: 'qz-res' }, [el('span', { svg: ok ? 'ok' : 'x' }), ok ? T('right') : T('wrong')]));
          if (!ok) inner.appendChild(el('p', { 'class': 'ans', text: T('answerIs') + c.options[c.answer] }));
          function why(label, j) { if (c.why[j]) inner.appendChild(el('p', {}, [el('b', { 'class': 'lb', text: label + ' · ' }), c.why[j]])); }
          why(ok ? T('pickRight') : T('pick'), k);
          if (!ok) why(T('answer'), c.answer);
          var rest = c.options.map(function (_, j) { return j; }).filter(function (j) { return j !== k && j !== c.answer && c.why[j]; });
          if (rest.length) inner.appendChild(el('details', {}, [el('summary', { text: t('more', { n: rest.length }) }),
            el('ul', {}, rest.map(function (j) { return el('li', { text: c.options[j] + ' — ' + c.why[j] }); }))]));
          if (/^https?:\/\//.test(c.cite || '')) inner.appendChild(el('p', { 'class': 'cite' }, [el('a', { href: c.cite, target: '_blank', rel: 'noopener', text: T('source') + ' ↗' })]));
          var last = i + 1 >= list.length && ok;
          var row;
          if (ok) {
            var know = el('button', { 'class': 'btn okb', type: 'button', text: T('know'), 'aria-keyshortcuts': 'Enter 1' });
            var unsure = el('button', { 'class': 'btn', type: 'button', text: T('unsure'), 'aria-keyshortcuts': '2' });
            know.onclick = function () { record(c, 'know'); };
            unsure.onclick = function () { record(c, 'unsure'); };
            row = [unsure, know];
          } else {
            var nx = el('button', { 'class': 'btn nob', type: 'button', text: last ? T('result') : T('next'), 'aria-keyshortcuts': 'Enter' });
            nx.onclick = function () { record(c, 'miss'); };
            row = [nx];
          }
          var primary = row[row.length - 1];
          inner.appendChild(el('div', { 'class': 'row' }, row));
          var s = el('div', { 'class': 'sheet ' + (ok ? 'ok' : 'no'), role: 'region', 'aria-labelledby': 'qz-res', 'aria-live': 'polite' }, [inner]);
          root.appendChild(s);
          box.style.paddingBottom = s.offsetHeight + 16 + 'px';
          requestAnimationFrame(function () { requestAnimationFrame(function () { s.classList.add('up'); }); });
          primary.focus({ preventScroll: true });
          onKey = function (e) {
            if (e.key === 'Escape') return start();
            if (e.key === 'Enter' && /BUTTON|SUMMARY|A/.test(document.activeElement.tagName)) return; // 포커스된 버튼은 브라우저가 누른다
            if (e.key === 'Enter' || (ok && e.key === '1')) primary.click();
            else if (ok && e.key === '2') row[0].click();
          };
        }
      }

      function record(c, gr) {
        // 같은 세션에서 두 번째 보는 카드(몰랐음 → 한 번 더)는 기록을 바꾸지 않는다: 상자는 첫 답으로 정한다
        if (!done[c.id]) {
          done[c.id] = 1;
          store.put(c.id, S.grade(rec(c), gr, Date.now()));
          tally[gr]++;
          var tp = byTopic[topicOf(c)] = byTopic[topicOf(c)] || { n: 0, ok: 0 };
          tp.n++; if (gr === 'know') tp.ok++; else wrong.push(c);
          if (gr === 'miss') list.push(c); // ponytail: 몰랐음은 세션 끝에 한 번 더. 그 이상 반복은 내일 상자 1에서
        }
        ++i < list.length ? show() : end();
      }

      function end() {
        var box = screen(), n = tally.know + tally.unsure + tally.miss;
        box.classList.add('end');
        box.appendChild(el('h1', { text: t('doneN', { n: n }) }));
        box.appendChild(el('p', { 'class': 'score' }, [String(tally.know), el('small', { text: ' / ' + n })]));
        box.appendChild(el('div', { 'class': 'tiles' }, [
          el('div', { 'class': 'tile ok' }, [el('b', { text: String(tally.know) }), el('span', { text: T('knew') })]),
          el('div', { 'class': 'tile no' }, [el('b', { text: String(tally.unsure + tally.miss) }), el('span', { text: T('shaky') })])]));
        box.appendChild(el('h3', { text: T('byTopic') }));
        Object.keys(byTopic).sort().forEach(function (k) {
          var tp = byTopic[k];
          box.appendChild(el('div', { 'class': 'tp' }, [el('span', { text: topicLabel(k) }),
            el('div', { 'class': 'bar', 'aria-hidden': 'true' }, [el('i', { style: 'width:' + Math.round(tp.ok / tp.n * 100) + '%' })]),
            el('em', { text: tp.ok + ' / ' + tp.n })]));
        });
        if (wrong.length) {
          box.appendChild(el('h3', { text: T('review') }));
          box.appendChild(el('ul', { 'class': 'miss' }, wrong.map(function (c) { return el('li', {}, [c.q, el('span', { text: topicLabel(topicOf(c)) + ' · ' + deckOf(c) + ' · ' + T('nextDue') + ' ' + whenDay(S.dueDay(rec(c))) })]); })));
        }
        var home = el('button', { 'class': 'btn pri', type: 'button', text: T('home') });
        home.onclick = start;
        var st = el('button', { 'class': 'btn', type: 'button', text: T('stats') });
        st.onclick = function () { stats(start); };
        box.appendChild(el('div', { 'class': 'foot' }, [home, st]));
        home.focus({ preventScroll: true });
      }
      show();
    }

    function stats(back) {
      var box = screen(), st = S.stats(cards, store.get, topicOf, store.days ? store.days() : [], Date.now());
      var bk = el('button', { 'class': 'x', type: 'button', 'aria-label': T('back'), svg: 'x' });
      bk.onclick = back;
      box.appendChild(el('div', { 'class': 'top' }, [bk, el('h1', { text: T('statsT') })]));
      function pct(r) { return r === null ? '–' : Math.round(r * 100) + '%'; }
      box.appendChild(el('div', { 'class': 'tiles four' }, [
        [pct(st.rate), T('rate')], [st.seen + ' / ' + st.total, T('seenN')], [t('days', { n: st.streak }), T('streak')],
        [String(cards.filter(due).length), T('dueN')]
      ].map(function (x) { return el('div', { 'class': 'tile' }, [el('b', { text: x[0] }), el('span', { text: x[1] })]); })));
      if (!st.seen) box.appendChild(el('p', { 'class': 'muted', text: T('noData') }));
      box.appendChild(el('h3', { text: T('weak') }));
      // 약한 순: 정답률 낮은 주제 먼저, 안 본 주제는 맨 뒤
      Object.keys(st.byTopic).map(function (k) { var x = st.byTopic[k]; return { k: k, x: x, r: x.ok + x.miss ? x.ok / (x.ok + x.miss) : null }; })
        .sort(function (a, b) { return (a.r === null) - (b.r === null) || a.r - b.r || b.x.n - a.x.n; })
        .forEach(function (o) {
          box.appendChild(el('div', { 'class': 'tp tp2' }, [
            el('span', { text: topicLabel(o.k) }),
            el('div', { 'class': 'bar', 'aria-hidden': 'true' }, [el('i', { style: 'width:' + Math.round((o.r || 0) * 100) + '%' })]),
            el('em', { text: pct(o.r) }),
            el('small', { text: t('topicLine', { r: pct(o.r), s: o.x.seen, n: o.x.n, d: o.x.due }) })]));
        });
      box.appendChild(el('h3', { text: T('boxes') }));
      var nb = S.GAP.map(function () { return 0; });
      cards.forEach(function (c) { var r = rec(c); nb[(r && r.box) || 0]++; });
      var mx = Math.max.apply(null, nb) || 1;
      box.appendChild(el('div', { 'class': 'boxes', role: 'img', 'aria-label': nb.map(function (v, k) { return k + ': ' + v; }).join(', ') },
        nb.map(function (v, k) { return el('div', {}, [el('em', { text: String(v) }), el('i', { style: 'height:' + Math.max(3, Math.round(v / mx * 80)) + 'px' }), el('span', { text: String(k) })]); })));
      box.appendChild(el('p', { 'class': 'muted', text: t('boxHint', { g: S.GAP.slice(1).join('·') }) }));
      onKey = function (e) { if (e.key === 'Escape') back(); };
      bk.focus({ preventScroll: true });
    }

    start();
  };
})();
