/* 퀴즈 카드 — 오늘의 5문제(복습 3 + 새 2) · 배우기 카드 → 적용 문제 → 자기 평가 · 개념별 진도 → 내 말로 설명하기 · 뒤집는 카드.
   QuizSession(el, cards, store)   — srs.js 먼저 불러야 한다
     cards: [{id, src, deck?, tags[], topic, q, options[], answer, why[], cite?, learn?: {title, lines[], ex}}]
     store: {get(id) → {ok, miss, last, box, lastMiss, hist?} | undefined, put(id, rec), days() → [날짜 번호],
             explainGet(개념) → {text, at} | null, explainPut(개념, text) → Promise<'ok'|'later'|'refused'>}
   CSS는 이 파일이 넣는다(.qz 아래만). 색 토큰은 index.html body 배경과 맞춘다. */
(function () {
  var CSS = `
.qz{--bg:#f6f5f1;--s:#fff;--b:#e3e0d8;--bd:#cfcbc0;--t:#1d1c1a;--m:#65625a;--hot:#bf3f0b;--hots:#fff4ec;
--a:#3555d6;--ad:#2440ad;--as:#e9edfd;--on-a:#fff;
--ok:#12795a;--okd:#0b5a42;--oks:#e1f3ea;--no:#c0352a;--nod:#8f2318;--nos:#fcebe8;
--r:16px;--sh:0 -10px 30px rgba(20,18,12,.12);
color:var(--t);font:17px/1.55 -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;
word-break:keep-all;overflow-wrap:anywhere;max-width:560px;margin:0 auto;-webkit-tap-highlight-color:transparent}
@media (prefers-color-scheme:dark){.qz{--bg:#16171a;--s:#202227;--b:#33363d;--bd:#0c0d0f;--t:#eceae4;--m:#a6a39b;--hot:#ff9a5c;--hots:#3a2216;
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
.qz .chips.src .chip.zero{display:none}
.qz .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.qz .count{display:flex;align-items:center;gap:14px;margin:12px 0 10px}
.qz .range{flex:1;min-width:0;accent-color:var(--a);height:32px}
.qz .nout{min-width:64px;text-align:right;font-variant-numeric:tabular-nums}
.qz .chip-btn{min-height:44px;padding:8px 4px;border-radius:14px;border:2px solid var(--b);border-bottom-width:4px;background:var(--s,transparent);color:var(--t);font:inherit;font-weight:700;cursor:pointer}
.qz .chip-btn:active{border-bottom-width:2px;transform:translateY(2px)}
.qz .seg .chip span{justify-content:center;padding:8px 4px}
.qz .seg3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.qz .seg3 .chip span{flex-direction:column;justify-content:center;gap:4px;text-align:center;padding:10px 6px;font-size:.88rem;line-height:1.3;height:100%}
.qz .hd{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:12px}
.qz .link,.qz .fire{white-space:nowrap}
.qz .link{border:0;background:none;color:var(--a);font-weight:700;font-size:.9rem;padding:10px 0;min-height:44px}
.qz .tags{display:flex;gap:6px}.qz .tag.again{color:var(--no);background:var(--nos)}
.qz .cite a{color:var(--a);font-weight:700;font-size:.9rem;padding:14px 0} /* 누름 자리 44px — 인라인이라 줄 배치는 그대로 */
.qz .foot .btn+.btn{margin-top:10px}
.qz .keys{display:none;color:var(--m);font-size:.8rem;margin:4px 0 0}
@media (hover:hover) and (pointer:fine){.qz .keys{display:block}}
/* 덱 글의 줄바꿈·들여쓰기(코드)를 살린다 */
.qz .q,.qz .opt,.qz .learn,.qz .face,.qz .sheet p,.qz .sheet li,.qz ul.miss li{white-space:pre-wrap}
.qz .top h1{font-size:1.4rem}
.qz .tiles.four{margin-top:0}
.qz .tp2{row-gap:2px;margin-bottom:14px}
.qz .tp2 small{grid-column:1/-1;color:var(--m);font-weight:600;font-size:.8rem}
.qz .boxes{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;align-items:end;min-height:130px;padding:0 2px}
.qz .boxes div{display:flex;flex-direction:column;align-items:center;gap:4px}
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
.qz .opt.dim{opacity:.6}.qz .opt.dim .k{color:var(--t)}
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
.qz .tp{display:grid;grid-template-columns:minmax(64px,auto) minmax(72px,1fr) auto;align-items:center;gap:12px;margin:0 0 10px;font-weight:700;font-size:.95rem}
.qz .tp .bar{height:12px}.qz .tp .bar i{background:var(--ok);min-width:0}
.qz .tp em{font-style:normal;color:var(--m);font-variant-numeric:tabular-nums;font-size:.88rem}
.qz ul.miss{list-style:none;margin:0;padding:0}
.qz ul.miss li{padding:12px 0;border-top:2px solid var(--b);font-size:.95rem;line-height:1.5}
.qz ul.miss li span{display:block;font-size:.8rem;color:var(--m);font-weight:700;margin-top:2px}
.qz .end .foot{display:grid;gap:10px}

.qz .stage{animation:qz-in .28s cubic-bezier(.16,1,.3,1)}
@keyframes qz-in{from{opacity:0;transform:translateX(14px)}}
/* 홈: 오늘 목표 · 연속 일수 (말해보카식) */
.qz .fire{display:inline-flex;align-items:center;gap:4px;font-weight:800;font-size:.95rem;padding:6px 12px;border-radius:99px;background:var(--s);border:2px solid var(--b)}
.qz .fire.lit{color:var(--hot);border-color:#ffc9a8;background:var(--hots)}
@media (prefers-color-scheme:dark){.qz .fire.lit{border-color:#7a3d1c}}
.qz .goal{display:grid;grid-template-columns:auto 1fr;gap:18px;align-items:center;margin:18px 0 12px;padding:18px;border-radius:22px;background:var(--s);border:2px solid var(--b);border-bottom-width:5px}
.qz .ring{width:84px;height:84px;position:relative}
.qz .ring svg{width:84px;height:84px;transform:rotate(-90deg)}
.qz .ring circle{fill:none;stroke-width:10;stroke-linecap:round}
.qz .ring .bg{stroke:var(--b)}.qz .ring .fg{stroke:var(--ok);transition:stroke-dashoffset .6s cubic-bezier(.16,1,.3,1)}
.qz .ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:1.25rem;font-weight:800;font-variant-numeric:tabular-nums}
.qz .goal h2{font-size:1.15rem;font-weight:800;margin:0 0 2px}
.qz .goal p{margin:0;color:var(--m);font-size:.9rem}.qz .goal .btn{margin-top:12px}
.qz .goal .btn{min-height:50px}
.qz .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
/* 개념별 진도: 서로 다른 날 혼자 맞힌 횟수 n/3 */
.qz .cp{display:grid;grid-template-columns:1fr auto auto;gap:12px;align-items:center;padding:12px 0;border-top:2px solid var(--b)}
.qz .cp>span{font-weight:700;font-size:.95rem;line-height:1.35}
.qz .seg-bar{display:flex;gap:4px}.qz .seg-bar i{width:22px;height:10px;border-radius:99px;background:var(--b)}
.qz .seg-bar i.on{background:var(--ok)}.qz .cp.open .seg-bar i{background:#f2b705}
.qz .cp em{font-style:normal;color:var(--m);font-size:.85rem;font-weight:800;font-variant-numeric:tabular-nums;min-width:40px;text-align:right}
.qz .mini{min-height:40px;padding:6px 12px;border-radius:12px;border:2px solid var(--ad);border-bottom-width:4px;background:var(--a);color:var(--on-a);font-weight:800;font-size:.85rem}
.qz .mini.done{background:var(--oks);border-color:var(--ok);color:var(--ok)}
.qz details.more>summary,.qz details.custom>summary{cursor:pointer;font-weight:800;color:var(--a);padding:12px 0;min-height:44px;list-style:none}
.qz details.more>summary::-webkit-details-marker,.qz details.custom>summary::-webkit-details-marker{display:none}
.qz details.custom{margin-top:18px;border-top:2px solid var(--b)}
/* 바로 피드백·콤보 */
.qz .opt.r.pop{animation:qz-pop .32s}
@keyframes qz-pop{40%{transform:scale(1.035)}}
.qz .combo{display:inline-flex;align-items:center;gap:4px;margin-left:auto;font-size:.9rem;font-weight:800;color:var(--hot);animation:qz-pop .4s}
/* 끝 화면 축하 */
.qz .party{text-align:center;padding:8px 0 4px}
.qz .party .big{font-size:3.2rem;line-height:1;display:block;animation:qz-bounce .7s cubic-bezier(.16,1,.3,1)}
@keyframes qz-bounce{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.15)}100%{transform:none}}
.qz .newopen{margin:14px 0 0;padding:16px;border-radius:18px;background:#fff8db;border:2px solid #f2b705}
@media (prefers-color-scheme:dark){.qz .newopen{background:#33290a;border-color:#8a6a00}}
.qz .newopen h3{margin:0 0 6px;color:var(--t);font-size:1rem}
.qz .newopen p{margin:0 0 12px;font-size:.92rem}
/* 내 말로 설명하기 */
.qz textarea{width:100%;min-height:200px;padding:14px;border-radius:var(--r);border:2px solid var(--b);background:var(--s);color:var(--t);font:inherit;line-height:1.6;resize:vertical}
.qz textarea::placeholder{color:var(--m);opacity:1}
.qz textarea:focus{outline:3px solid var(--a);outline-offset:1px}
.qz .prev{margin:12px 0 0;color:var(--m);font-size:.9rem}.qz .prev p{white-space:pre-wrap;margin:6px 0 0}
.qz .prev summary{cursor:pointer;padding:11px 0;margin:-11px 0} /* 누름 자리 44px, 자리는 그대로 */
/* 뒤집는 카드 (퀴즐렛식) */
.qz .flip{perspective:1200px;height:min(62vh,440px);margin:6px 0 16px;cursor:pointer;touch-action:pan-y}
.qz .flip .in{position:relative;width:100%;height:100%;transition:transform .45s cubic-bezier(.16,1,.3,1);transform-style:preserve-3d}
.qz .flip.on .in{transform:rotateY(180deg)}
.qz .face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:22px;background:var(--s);border:2px solid var(--b);border-bottom-width:6px;padding:22px 20px;overflow:auto;display:flex;flex-direction:column}
/* 가운데 맞춤은 auto 여백으로 — justify-content:center는 넘칠 때 윗줄을 스크롤로도 못 보게 자른다 */
.qz .face.front{align-items:center;text-align:center}
.qz .face.front h2{font-size:1.6rem;font-weight:800;line-height:1.3;margin-top:auto}
.qz .face.front small{margin:16px 0 auto;color:var(--m);font-weight:700}
.qz .face.back{transform:rotateY(180deg)}
.qz .face.back .learn{border:0;padding:0;background:none}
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
      topics: '주제', decks: '출처', srcHint: '고른 주제 안에서 더 좁히기', count: '문제 수', allN: '전체', start: '시작', stats: '통계', lang: 'English',
      empty: '고른 범위에 문항이 없다. 주제·출처를 하나 더 고르세요.', noCards: '아직 문항이 없다. 덱을 넣고 문항을 모으면 여기 나온다.', caught: '오늘 몫 끝. 다음 카드는 {d}. 더 하려면 ‘전체’.', startAll: '전체로 시작',
      tomorrow: '내일', inDays: '{n}일 뒤', close: '그만하고 처음으로', progress: '진행', tryQ: '문제 풀기', relearn: '배우기 카드 다시 보기',
      options: '보기', right: '맞음', wrong: '틀림', answerIs: '정답: ', pick: '내가 고른 것', pickRight: '내가 고른 것 = 정답', answer: '정답',
      more: '다른 보기 해설 {n}개', know: '알았음', unsure: '헷갈림', next: '다음', result: '결과 보기', source: '원문 보기', again: '한 번 더',
      explain: '해설', doneN: '{n}문항 끝', knew: '알았음', shaky: '헷갈림·몰랐음', byTopic: '주제별', review: '다시 볼 문항', home: '처음으로',
      nextDue: '다음 볼 날', other: '기타',
      statsT: '통계', rate: '정답률', seenN: '본 카드', streak: '연속 일수', dueN: '오늘 볼 카드', days: '{n}일', weak: '주제별 — 약한 순',
      topicLine: '본 카드 {s}/{n} · 오늘 볼 카드 {d}', boxes: '상자별 카드 수', boxHint: '상자가 높을수록 오래 기억한 카드 — 간격 {g}일',
      noData: '아직 기록이 없다. 한 세션 풀면 여기 채워진다.', back: '돌아가기',
      keys: '단축키: 1–5 또는 A–E 고르기 · Enter 다음 · 2 헷갈림 · Esc 처음으로',
      goalT: '오늘 목표', goalSub: '복습 {r} · 새 개념 {f}', goalDone: '오늘 목표 달성! 더 풀어도 된다', goalGo: '오늘의 {n}문제', goalMore: '{n}문제 더',
      goalNone: '오늘 볼 카드가 없다. 다음 카드는 {d}.', fire: '{n}일', flipB: '카드 넘기기', custom: '직접 고르기',
      cpT: '개념별 진도', cpHint: '서로 다른 날 혼자 {g}번 맞히면 내 말로 설명할 차례', cpMore: '모두 보기 ({n})',
      explainB: '설명하기', explained: '설명함', combo: '{n} 연속',
      party: '오늘 목표 달성!', partyStreak: '{n}일 연속 공부 중', openT: '이제 내 말로 설명할 차례', openP: '{c} — 서로 다른 날 혼자 {g}번 맞혔다.',
      explainNow: '지금 설명하기', later: '나중에',
      exT: '내 말로 설명하기', exP: '노트를 보지 말고 써 보세요. 어디에 쓰는지 한 가지도 같이.', exPh: '이 개념은 …', save: '저장',
      exPrev: '전에 쓴 설명 ({d})', exSaved: '저장했다', exSavedP: '피드백은 노트 쪽에서 받는다 — 맥에서 기록을 가져가면(bin/pull-progress.mjs) 노트 도구가 이 설명을 읽는다.',
      exSaving: '저장하는 중…', exLocal: '이 기기에만 저장했다',
      exLater: '서버에는 아직 저장하지 못했다. 글은 이 기기에 남아 있다. 온라인이 되거나 앱을 다시 열면 또 보낸다.',
      exRefused: '서버가 받지 않아 서버에는 저장하지 못했다. 글은 이 기기에 남아 있다.',
      flipT: '카드 넘기기', tapFlip: '눌러서 뒤집기', prevC: '이전', nextC: '다음', flipKeys: '← → 넘기기 · Space 뒤집기 · Esc 처음으로', flipNone: '배우기 카드가 있는 덱이 없다.'
    },
    en: {
      today: 'Today', summary: '{n} {n:card|cards} · {d} due today', scope: 'Scope', due: 'Due today', all: 'All', missed: 'Missed & unsure',
      topics: 'Topics', decks: 'Decks', srcHint: 'narrow within the chosen topics', count: 'Cards', allN: 'All', start: 'Start', stats: 'Stats', lang: '한국어',
      empty: 'Nothing in this selection. Pick another topic or deck.', noCards: 'No cards yet. Add a deck and collect it to see cards here.', caught: 'Done for today. Next card is due {d}. For more, use “All”.', startAll: 'Start with all cards',
      tomorrow: 'tomorrow', inDays: 'in {n} days', close: 'Stop and go home', progress: 'Progress', tryQ: 'Try the question', relearn: 'Show the learn card again',
      options: 'Options', right: 'Correct', wrong: 'Not quite', answerIs: 'Answer: ', pick: 'Your pick', pickRight: 'Your pick = answer', answer: 'Answer',
      more: '{n} more {n:explanation|explanations}', know: 'Knew it', unsure: 'Unsure', next: 'Next', result: 'See results', source: 'Open source', again: 'Once more',
      explain: 'Explanation', doneN: 'Done: {n} {n:card|cards}', knew: 'Knew it', shaky: 'Unsure or missed', byTopic: 'By topic', review: 'Review these', home: 'Home',
      nextDue: 'Next review', other: 'Other',
      statsT: 'Stats', rate: 'Accuracy', seenN: 'Cards seen', streak: 'Day streak', dueN: 'Due today', days: '{n}d', weak: 'Topics — weakest first',
      topicLine: 'seen {s}/{n} · {d} due today', boxes: 'Cards per box', boxHint: 'Higher box = remembered longer — gaps {g} days',
      noData: 'No records yet. Finish one session to fill this in.', back: 'Back',
      keys: 'Keys: 1–5 or A–E to pick · Enter next · 2 unsure · Esc home',
      goalT: 'Daily goal', goalSub: '{r} review · {f} new', goalDone: 'Goal reached! Keep going if you like', goalGo: "Today's {n}", goalMore: '{n} more',
      goalNone: 'Nothing due today. Next card is due {d}.', fire: '{n}d', flipB: 'Flashcards', custom: 'Choose cards',
      cpT: 'Concepts', cpHint: 'Answer alone on {g} different days, then explain it in your own words', cpMore: 'Show all ({n})',
      explainB: 'Explain', explained: 'Explained', combo: '{n} in a row',
      party: 'Daily goal reached!', partyStreak: '{n}-day streak', openT: 'Time to explain it in your own words', openP: '{c} — answered alone on {g} different days.',
      explainNow: 'Explain now', later: 'Later',
      exT: 'Explain in your own words', exP: 'Write without looking at the note. Add one place you would use it.', exPh: 'This idea …', save: 'Save',
      exPrev: 'Your earlier explanation ({d})', exSaved: 'Saved', exSavedP: 'Feedback happens on the notes side — pull it to your Mac (bin/pull-progress.mjs) and your notes tool reads it.',
      exSaving: 'Saving…', exLocal: 'Saved on this device only',
      exLater: 'Not saved on the server yet. Your text is kept on this device and will be sent again when you are online or reopen the app.',
      exRefused: 'The server did not accept it, so it is not saved there. Your text is kept on this device.',
      flipT: 'Flashcards', tapFlip: 'Tap to flip', prevC: 'Back', nextC: 'Next', flipKeys: '← → move · Space flip · Esc home', flipNone: 'No deck has learn cards.'
    }
  };
  var LANG = (function () {
    var q = /[?&]lang=(ko|en)/.exec(location.search);
    try { return q ? q[1] : localStorage.getItem('quiz-lang') || (/^ko/i.test(navigator.language) ? 'ko' : 'en'); } catch (e) { return q ? q[1] : 'en'; }
  })();
  window.QZ_LANG = function () { return LANG; };
  // {n} = 값 · {n:card|cards} = 값이 1이면 앞, 아니면 뒤
  function t(k, v) { return STR[LANG][k].replace(/\{(\w+)(?::(\w+)\|(\w+))?\}/g, function (_, x, one, many) { return one ? (v[x] === 1 ? one : many) : v[x]; }); }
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
  function counts(list, f, last) {
    var m = {};
    list.forEach(function (c) { m[f(c)] = (m[f(c)] || 0) + 1; });
    // 많은 순, '기타'는 뒤, 따로 뺀 주제(last, 예: 내 작업)는 맨 뒤
    function rank(k) { return last && last[k] ? 2 : k === '기타' ? 1 : 0; }
    return Object.keys(m).sort(function (a, b) { return rank(a) - rank(b) || m[b] - m[a] || (a < b ? -1 : 1); })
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
    // extra 카드(collect.py 설정 topics.extra — 작업 보고서 문항)는 직접 고를 때만 나온다
    var main = cards.filter(function (c) { return !c.extra; });
    var extraT = {};
    cards.forEach(function (c) { if (c.extra) extraT[topicOf(c)] = 1; });
    function missed(c) { var r = rec(c); return r && r.lastMiss; }
    function due(c) { return S.isDue(rec(c), Date.now()); }
    function screen() { root.innerHTML = ''; onKey = null; window.scrollTo(0, 0); var s = el('div', { 'class': 'stage' }); root.appendChild(s); return s; }
    var picked = { scope: 'due', n: 10 }; // 시작 화면 고른 값 (세션 동안 유지)

    // 개념 = 덱(wiki-<개념>.json이면 <개념>). 진도는 그 덱 카드들의 hist를 합쳐 센다(srs.js concept).
    function conceptOf(c) { return name(c.src); }
    function concepts() {
      var m = {}, keys = [];
      main.forEach(function (c) { var k = conceptOf(c); if (!m[k]) { m[k] = { k: k, label: deckOf(c), cards: [] }; keys.push(k); } m[k].cards.push(c); });
      return keys.map(function (k) {
        var o = m[k];
        o.prog = S.concept(o.cards.map(rec));
        o.expl = store.explainGet ? store.explainGet(k) : null;
        o.seen = o.cards.some(function (c) { return rec(c); });
        return o;
      });
    }
    function segBar(n, g) {
      var b = el('div', { 'class': 'seg-bar', 'aria-hidden': 'true' });
      for (var x = 0; x < g; x++) b.appendChild(el('i', { 'class': x < n ? 'on' : '' }));
      return b;
    }
    function conceptRow(o, back) {
      var g = o.prog.goal, n = Math.min(o.prog.n, g), right;
      if (o.prog.open || o.expl) {
        right = el('button', { type: 'button', 'class': 'mini' + (o.expl ? ' done' : ''), text: o.expl ? '✓ ' + T('explained') : T('explainB') });
        right.onclick = function () { explain(o, back); };
      } else right = el('em', { text: n + ' / ' + g });
      return el('div', { 'class': 'cp' + (o.prog.open ? ' open' : '') }, [el('span', { text: o.label }), segBar(n, g), right]);
    }

    function start() {
      var box = screen(), now = Date.now();
      var st = S.stats(cards, store.get, topicOf, store.days ? store.days() : [], now);
      var langBtn = el('button', { type: 'button', 'class': 'link', text: T('lang'), lang: LANG === 'ko' ? 'en' : 'ko' });
      langBtn.onclick = function () { LANG = LANG === 'ko' ? 'en' : 'ko'; try { localStorage.setItem('quiz-lang', LANG); } catch (e) {} document.documentElement.lang = LANG; start(); };
      box.appendChild(el('div', { 'class': 'hd' }, [el('h1', { text: T('today') }), el('div', { style: 'display:flex;align-items:center;gap:12px' }, [
        el('span', { 'class': 'fire' + (st.studiedToday ? ' lit' : ''), title: T('streak') }, ['🔥 ', t('fire', { n: st.streak })]), langBtn])]));

      // 오늘 목표: 5문제(복습 3 + 새 2). 다 했으면 같은 규칙으로 5문제 더.
      var GOAL = S.DAILY.review + S.DAILY.fresh, done = S.doneToday(cards, store.get, now);
      var set = S.daily(main, store.get, topicOf, now, shuffle(main));
      var nRev = set.filter(function (c) { return rec(c) && rec(c).last; }).length;
      var R = 36, C = 2 * Math.PI * R, frac = Math.min(done / GOAL, 1);
      var ring = el('div', { 'class': 'ring', role: 'img', 'aria-label': T('goalT') + ' ' + Math.min(done, GOAL) + ' / ' + GOAL });
      ring.innerHTML = '<svg viewBox="0 0 84 84"><circle class="bg" cx="42" cy="42" r="' + R + '"/><circle class="fg" cx="42" cy="42" r="' + R +
        '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - frac)).toFixed(1) + '"/></svg>';
      ring.appendChild(el('b', { text: (done >= GOAL ? '✓' : done + '/' + GOAL) }));
      var daily = el('button', { 'class': 'btn ' + (done >= GOAL ? 'okb' : 'pri'), type: 'button',
        text: t(done >= GOAL ? 'goalMore' : 'goalGo', { n: set.length }) });
      daily.onclick = function () { if (set.length) run(set); };
      var next = Math.min.apply(null, main.map(function (c) { return S.dueDay(rec(c)); }));
      box.appendChild(el('div', { 'class': 'goal' }, [ring, el('div', {}, [
        el('h2', { text: done >= GOAL ? T('goalDone') : T('goalT') }),
        el('p', { text: set.length ? t('goalSub', { r: nRev, f: set.length - nRev }) : (isFinite(next) ? t('goalNone', { d: whenDay(next) }) : T(cards.length ? 'empty' : 'noCards')) }),
        set.length ? daily : null])])); // 풀 문제가 없으면 단추도 없다

      var fl = el('button', { 'class': 'btn', type: 'button', text: '🃏 ' + T('flipB') });
      fl.onclick = function () { flip(start); };
      var stb = el('button', { 'class': 'btn', type: 'button', text: '📊 ' + T('stats') });
      stb.onclick = function () { stats(start); };
      box.appendChild(el('div', { 'class': 'two' }, [fl, stb]));

      // 개념별 진도: 설명할 차례인 것 → 진도 높은 것 → 본 것 순. 6개 넘으면 접는다.
      var cs = concepts().filter(function (o) { return o.seen || o.expl; }).sort(function (a, b) {
        return ((b.prog.open && !b.expl) - (a.prog.open && !a.expl)) || b.prog.n - a.prog.n || (a.label < b.label ? -1 : 1);
      });
      if (cs.length) {
        box.appendChild(el('h3', { text: T('cpT') }));
        box.appendChild(el('p', { 'class': 'muted', style: 'margin:-4px 0 6px', text: t('cpHint', { g: S.STREAK_GOAL }) }));
        cs.slice(0, 6).forEach(function (o) { box.appendChild(conceptRow(o, start)); });
        if (cs.length > 6) box.appendChild(el('details', { 'class': 'more' }, [el('summary', { text: t('cpMore', { n: cs.length }) })].concat(cs.slice(6).map(function (o) { return conceptRow(o, start); }))));
      }

      // 직접 고르기 (예전 시작 화면): 범위·주제·출처·문제 수
      var cust = el('details', { 'class': 'custom' }, [el('summary', { text: '⚙️ ' + T('custom') })]);
      box.appendChild(cust);
      var nDue = cards.filter(due).length;
      cust.appendChild(el('p', { 'class': 'muted', text: t('summary', { n: cards.length, d: nDue }) }));

      function group(title, key, items, label, type) {
        var into = cust;
        if (key === 'qz-src') { // 출처는 많다(덱 30여 개) — 접어 두고, 고른 주제 안의 것만 보인다
          into = el('details', { 'class': 'more srcs' }, [el('summary', { text: title + ' · ' + T('srcHint') })]);
          cust.appendChild(into);
        }
        into.appendChild(el('h3', { text: title, id: key + '-h', 'class': key === 'qz-src' ? 'sr' : '' }));
        var g = el('div', { 'class': 'chips' + (type === 'radio' ? ' seg3' : '') + (key === 'qz-src' ? ' src' : ''), role: type === 'radio' ? 'radiogroup' : 'group', 'aria-labelledby': key + '-h' });
        items.forEach(function (it) {
          var inp = el('input', { type: type || 'checkbox', name: key, value: it[0] });
          inp.checked = type === 'radio' ? it[0] === picked.scope : key !== 'qz-topic' || !extraT[it[0]];
          g.appendChild(el('label', { 'class': 'chip', title: label(it[0]) }, [inp, el('span', {}, [label(it[0]), el('b', { text: String(it[1]) })])]));
        });
        into.appendChild(g);
      }
      group(T('scope'), 'qz-scope', [['due', nDue], ['all', cards.length], ['missed', cards.filter(missed).length]], T, 'radio');
      group(T('topics'), 'qz-topic', counts(cards, topicOf, extraT), topicLabel);
      group(T('decks'), 'qz-src', counts(cards, function (c) { return c.src; }), function (s) { var c = cards.filter(function (x) { return x.src === s; })[0]; return deckOf(c); });

      cust.appendChild(el('h3', { text: T('count'), id: 'qz-n-h' }));
      // ponytail: 숫자 조절은 기본 range 하나 + 빠른 칩. 고른 범위 수가 최댓값이다.
      var range = el('input', { type: 'range', min: '1', step: '1', 'aria-labelledby': 'qz-n-h', 'class': 'range' });
      var nOut = el('output', { 'class': 'nout' });
      var quick = el('div', { 'class': 'chips seg' });
      cust.appendChild(el('div', { 'class': 'count' }, [range, nOut]));
      cust.appendChild(quick);
      [5, 10, 20, 0].forEach(function (k) {
        var bt = el('button', { type: 'button', 'class': 'chip-btn', text: k ? String(k) : T('allN') });
        bt.onclick = function () { range.value = String(k ? Math.min(k, +range.max) : range.max); sync(); };
        quick.appendChild(bt);
      });

      var msg = el('p', { 'class': 'msg', 'aria-live': 'polite' }), caught = false;
      var go = el('button', { 'class': 'btn pri', type: 'button', text: T('start') });
      cust.appendChild(el('div', { 'class': 'foot', style: 'margin-top:20px' }, [msg, go]));

      function vals(n) { return [].map.call(cust.querySelectorAll('input[name=' + n + ']:checked'), function (i) { return i.value; }); }
      function scoped(c) { var s = vals('qz-scope')[0]; return s === 'all' || (s === 'due' ? due(c) : missed(c)); }
      function poolNow() {
        var s = vals('qz-src'), tp = vals('qz-topic');
        return cards.filter(function (c) { return s.indexOf(c.src) >= 0 && tp.indexOf(topicOf(c)) >= 0 && scoped(c); });
      }
      function update() {
        picked.scope = vals('qz-scope')[0];
        // 출처 칩 숫자 = 고른 주제·범위 안에서의 수. 0이면 흐리게.
        var tp = vals('qz-topic');
        [].forEach.call(cust.querySelectorAll('input[name=qz-src]'), function (inp) {
          var k = cards.filter(function (c) { return c.src === inp.value && tp.indexOf(topicOf(c)) >= 0 && scoped(c); }).length;
          inp.nextSibling.lastChild.textContent = String(k);
          inp.parentNode.classList.toggle('zero', !k);
        });
        var n = poolNow().length;
        caught = !n && picked.scope === 'due' && !nDue && isFinite(next);
        range.max = String(Math.max(n, 1));
        range.value = String(Math.min(picked.n, n) || 1);
        range.disabled = !n;
        go.disabled = !n && !caught;
        go.textContent = caught ? T('startAll') : T('start');
        sync();
        // 다 본 것은 좋은 일 — 오류색이 아니라 맞음색으로
        msg.className = 'msg' + (caught ? ' good' : '');
        msg.textContent = caught ? t('caught', { d: whenDay(next) }) : n ? '' : T(cards.length ? 'empty' : 'noCards');
      }
      function sync() { if (!range.disabled) picked.n = +range.value; nOut.textContent = range.disabled ? '0' : range.value + ' / ' + range.max; }
      cust.addEventListener('change', function (e) { if (e.target !== range) update(); });
      range.addEventListener('input', sync);
      update();

      go.onclick = function () {
        if (caught) { cust.querySelector('input[name=qz-scope][value=all]').checked = true; update(); }
        var pool = poolNow();
        if (pool.length) run(S.order(shuffle(pool), store.get, topicOf, Date.now()).slice(0, +range.value));
      };
      onKey = function (e) { if (e.key === 'Enter' && document.activeElement === document.body) daily.click(); };
      daily.focus({ preventScroll: true });
    }

    function run(list) {
      var i = 0, tally = { know: 0, unsure: 0, miss: 0 }, wrong = [], byTopic = {}, done = {};
      var learned = {}, combo = 0, best = 0;
      var GOAL = S.DAILY.review + S.DAILY.fresh, doneBefore = S.doneToday(cards, store.get, Date.now());
      // 세션 전 개념 진도 — 끝 화면에서 '이번에 3회가 된 개념'을 찾는다
      var before = {};
      concepts().forEach(function (o) { before[o.k] = o.prog.open; });
      function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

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
        learned[c.id] = 1; // 배우기 카드를 보고 바로 푸는 문제 = 연습 (개념 진도에 안 셈)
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
          if (!ok) { b.classList.add('w'); if (!done[c.id]) combo = 0; buzz([30, 40, 30]); }
          else { b.classList.add('pop'); if (!done[c.id]) { combo++; best = Math.max(best, combo); } buzz(15); }
          sheet(c, k, ok);
        }

        function sheet(c, k, ok) {
          var inner = el('div');
          inner.appendChild(el('h2', { id: 'qz-res' }, [el('span', { svg: ok ? 'ok' : 'x' }), ok ? T('right') : T('wrong'),
            ok && combo >= 2 ? el('span', { 'class': 'combo', text: '🔥 ' + t('combo', { n: combo }) }) : null]));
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
          // 해설을 펼치거나 화면을 돌리면 시트가 커진다 — 가려진 보기를 끝까지 올려 볼 수 있게 여백을 맞춘다
          new ResizeObserver(function () { box.style.paddingBottom = s.offsetHeight + 16 + 'px'; }).observe(s);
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
          store.put(c.id, S.grade(rec(c), gr, Date.now(), !!learned[c.id]));
          tally[gr]++;
          var tp = byTopic[topicOf(c)] = byTopic[topicOf(c)] || { n: 0, ok: 0 };
          tp.n++; if (gr === 'know') tp.ok++; else wrong.push(c);
          if (gr === 'miss') list.push(c); // ponytail: 몰랐음은 세션 끝에 한 번 더. 그 이상 반복은 내일 상자 1에서
        }
        ++i < list.length ? show() : end();
      }

      function end() {
        var box = screen(), n = tally.know + tally.unsure + tally.miss, now = Date.now();
        box.classList.add('end');
        // 오늘 목표를 이번 세션에서 넘겼으면 축하
        if (doneBefore < GOAL && S.doneToday(cards, store.get, now) >= GOAL) {
          var st0 = S.stats(cards, store.get, topicOf, store.days ? store.days() : [], now);
          box.appendChild(el('div', { 'class': 'party', role: 'status' }, [el('span', { 'class': 'big', 'aria-hidden': 'true', text: '🎉' }),
            el('h1', { text: T('party') }), el('p', { 'class': 'muted', text: '🔥 ' + t('partyStreak', { n: st0.streak }) })]));
          buzz([20, 60, 20, 60, 40]);
        } else box.appendChild(el('h1', { text: t('doneN', { n: n }) }));
        // 이번 세션에서 3회가 된 개념: 지금 설명하기 / 나중에 (12/15 합의 — 미뤄도 오늘 복습은 끝)
        concepts().filter(function (o) { return o.prog.open && !before[o.k] && !o.expl; }).forEach(function (o) {
          var now1 = el('button', { 'class': 'btn pri', type: 'button', text: T('explainNow') });
          now1.onclick = function () { explain(o, start); };
          var later = el('button', { 'class': 'btn', type: 'button', text: T('later') });
          later.onclick = function () { later.parentNode.parentNode.remove(); };
          box.appendChild(el('div', { 'class': 'newopen' }, [el('h3', { text: '✨ ' + T('openT') }),
            el('p', { text: t('openP', { c: o.label, g: o.prog.goal }) }), el('div', { 'class': 'row' }, [later, now1])]));
        });
        box.appendChild(el('p', { 'class': 'score' }, [String(tally.know), el('small', { text: ' / ' + n })]));
        box.appendChild(el('div', { 'class': 'tiles' }, [
          el('div', { 'class': 'tile ok' }, [el('b', { text: String(tally.know) }), el('span', { text: T('knew') })]),
          el('div', { 'class': 'tile no' }, [el('b', { text: String(tally.unsure + tally.miss) }), el('span', { text: T('shaky') })])]));
        var touched = {};
        list.forEach(function (c) { touched[conceptOf(c)] = 1; });
        var tc = concepts().filter(function (o) { return touched[o.k]; });
        if (tc.length) {
          box.appendChild(el('h3', { text: T('cpT') }));
          tc.forEach(function (o) { box.appendChild(conceptRow(o, start)); });
        }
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

    // 내 말로 설명하기: 노트를 안 보고 쓴다. 채점은 여기서 하지 않는다 — 노트 쪽 도구(bin/pull-progress.mjs)가 읽는다.
    function explain(o, back) {
      var box = screen(), prev = store.explainGet ? store.explainGet(o.k) : null;
      var bk = el('button', { 'class': 'x', type: 'button', 'aria-label': T('back'), svg: 'x' });
      bk.onclick = back;
      box.appendChild(el('div', { 'class': 'top' }, [bk, el('h1', { text: T('exT') })]));
      box.appendChild(el('span', { 'class': 'tag', text: o.label }));
      box.appendChild(el('p', { 'class': 'muted', style: 'margin:0 0 14px', text: T('exP') }));
      var ta = el('textarea', { 'aria-label': T('exT'), placeholder: T('exPh'), maxlength: '4000' });
      box.appendChild(ta);
      if (prev) box.appendChild(el('details', { 'class': 'prev' }, [el('summary', { text: t('exPrev', { d: prev.at ? S.ymd(prev.at) : '–' }) }), el('p', { text: prev.text })]));
      var sv = el('button', { 'class': 'btn pri', type: 'button', text: T('save') });
      sv.disabled = true;
      ta.addEventListener('input', function () { sv.disabled = !ta.value.trim(); });
      sv.onclick = function () {
        sv.disabled = ta.readOnly = true; sv.textContent = T('exSaving');
        store.explainPut(o.k, ta.value.trim()).then(function (r) { if (sv.isConnected) saved(r); }); // 기다리다 나갔으면 끌고 오지 않는다
      };
      function saved(r) {
        var after = screen();
        after.classList.add('end');
        after.appendChild(el('div', { 'class': 'party', role: 'status' }, [el('span', { 'class': 'big', 'aria-hidden': 'true', text: '✍️' }),
          el('h1', { text: T(r === 'ok' ? 'exSaved' : 'exLocal') }), el('p', { 'class': 'muted', text: o.label })]));
        after.appendChild(el('p', { 'class': 'muted', text: T({ ok: 'exSavedP', later: 'exLater', refused: 'exRefused' }[r]) }));
        var home = el('button', { 'class': 'btn pri', type: 'button', text: T('home') });
        home.onclick = start;
        after.appendChild(el('div', { 'class': 'foot' }, [home]));
        home.focus({ preventScroll: true });
      }
      box.appendChild(el('div', { 'class': 'foot', style: 'margin-top:16px' }, [sv]));
      onKey = function (e) { if (e.key === 'Escape') back(); };
      ta.focus();
    }

    // 뒤집는 카드(퀴즐렛식): 배우기 카드 앞면 = 제목, 뒷면 = 3줄 + 예시. 기록은 바꾸지 않는다.
    function flip(back) {
      var seenT = {}, deck = [];
      S.order(shuffle(main), store.get, topicOf, Date.now()).forEach(function (c) {
        if (c.learn && !seenT[c.learn.title]) { seenT[c.learn.title] = 1; deck.push(c); }
      });
      var k = 0, box = screen();
      var bk = el('button', { 'class': 'x', type: 'button', 'aria-label': T('back'), svg: 'x' });
      bk.onclick = back;
      var bar = el('div', { 'class': 'bar', role: 'progressbar', 'aria-label': T('progress') }, [el('i')]);
      var cnt = el('span', { 'class': 'cnt' });
      box.appendChild(el('div', { 'class': 'top' }, deck.length ? [bk, bar, cnt] : [bk]));
      if (!deck.length) { box.appendChild(el('p', { 'class': 'muted', text: T('flipNone') })); return; }
      var tag = el('span', { 'class': 'tag' });
      var card = el('div', { 'class': 'flip', role: 'button', tabindex: '0', 'aria-label': T('tapFlip') });
      var prevB = el('button', { 'class': 'btn', type: 'button', text: '← ' + T('prevC') });
      var nextB = el('button', { 'class': 'btn pri', type: 'button', text: T('nextC') + ' →' });
      box.appendChild(tag); box.appendChild(card);
      box.appendChild(el('div', { 'class': 'row' }, [prevB, nextB]));
      box.appendChild(el('p', { 'class': 'keys', text: T('flipKeys') }));
      function draw() {
        var c = deck[k];
        tag.textContent = topicLabel(topicOf(c)) + ' · ' + deckOf(c);
        card.classList.remove('on');
        card.innerHTML = '';
        card.appendChild(el('div', { 'class': 'in' }, [
          el('div', { 'class': 'face front' }, [el('h2', { text: c.learn.title }), el('small', { text: T('tapFlip') })]),
          el('div', { 'class': 'face back' }, [learnCard(c.learn)])]));
        bar.firstChild.style.width = Math.max(4, Math.round((k + 1) / deck.length * 100)) + '%';
        cnt.textContent = (k + 1) + ' / ' + deck.length;
        prevB.disabled = k === 0; nextB.disabled = k === deck.length - 1;
      }
      function go(d) { var n = k + d; if (n >= 0 && n < deck.length) { k = n; draw(); } }
      card.onclick = function () { card.classList.toggle('on'); };
      prevB.onclick = function () { go(-1); };
      nextB.onclick = function () { go(1); };
      var x0 = null;
      card.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      card.addEventListener('touchend', function (e) {
        if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 50) { e.preventDefault(); go(dx < 0 ? 1 : -1); }
      });
      onKey = function (e) {
        if (e.key === 'Escape') back();
        else if (e.key === 'ArrowRight') go(1);
        else if (e.key === 'ArrowLeft') go(-1);
        else if (e.key === ' ' || e.key === 'Enter') { if (document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); card.click(); } }
      };
      draw();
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
