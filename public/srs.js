/* 간격 반복(Leitner) — 순수 함수. 브라우저: window.QZ_SRS, node 시험: globalThis.QZ_SRS.
   기록 rec = {ok, miss, box, lastMiss, last, hist?}. 다음 볼 날 = last + GAP[box]일.
   hist = [[YYYY-MM-DD, g], …] 최근 HIST개 — g: k 혼자 맞힘 · u 헷갈림(힌트) · m 틀림 · p 배운 직후 연습.
   개념 진도(concept)가 hist를 읽는다: 서로 다른 날 혼자 연속 정답 STREAK_GOAL회 → '내 말로 설명하기'.
   box 0 = 새 카드(오늘 볼 카드에 든다). */
(function (g) {
  var GAP = [0, 1, 2, 4, 8, 16]; // 상자별 간격(일). ponytail: 고정 간격, 카드별 난이도(SM-2)는 기록이 쌓이면
  var MAX = GAP.length - 1;
  var HIST = 40, STREAK_GOAL = 3;
  var CONCEPT_MAX = 200; // 개념(덱) 이름 글자 수 — 설명을 서버에 둘 수 있는 한도. api/explain.js와 같은 값

  // 그 기기 시간대의 날짜 번호(1970-01-01 = 0)
  function day(t) { var d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }

  // 그 기기 시간대의 날짜 글자 YYYY-MM-DD
  function ymd(t) { var d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  // grade: 'know'(맞혔고 알았음) · 'unsure'(맞혔지만 헷갈림) · 'miss'(틀림·몰랐음)
  // practice: 배우기 카드를 보고 바로 푼 문제 — 상자는 똑같이 움직이지만 개념 진도에는 세지 않는다(12/15 합의)
  function grade(rec, gr, now, practice) {
    var r = rec || { ok: 0, miss: 0, box: 0 }, b = r.box || 0;
    var box = gr === 'know' ? Math.min(b + 1, MAX) : gr === 'unsure' ? Math.max(1, b - 1) : 1;
    var know = gr === 'know';
    var g = practice && gr !== 'miss' ? 'p' : gr === 'know' ? 'k' : gr === 'unsure' ? 'u' : 'm';
    var hist = (Array.isArray(r.hist) ? r.hist : []).concat([[ymd(now), g]]).slice(-HIST);
    return { ok: (r.ok || 0) + (know ? 1 : 0), miss: (r.miss || 0) + (know ? 0 : 1), box: box, lastMiss: !know, last: new Date(now).toISOString(), hist: hist };
  }

  // 저장소에서 읽은 기록 한 줄을 화면이 쓸 수 있는 꼴로. 기록이 아니면 null, 칸 하나만 깨졌으면 그 칸만 고친다.
  function clean(r) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
    function n(v) { v = Number(v); return Number.isInteger(v) && v > 0 ? v : 0; }
    var o = Object.assign({}, r, { ok: n(r.ok), miss: n(r.miss), box: Math.min(n(r.box), MAX), last: typeof r.last === 'string' && !isNaN(Date.parse(r.last)) ? r.last : '' });
    if ('hist' in o) o.hist = (Array.isArray(r.hist) ? r.hist : []).filter(function (h) {
      return Array.isArray(h) && /^\d{4}-\d{2}-\d{2}$/.test(h[0]) && !isNaN(Date.parse(h[0])) && /^[kump]$/.test(h[1]);
    }).slice(-HIST);
    return o;
  }

  // 개념 진도: 그 개념 카드들의 hist를 날짜순으로 합쳐 센다.
  //   그날 틀린 게 하나라도 있으면 0으로 · 혼자 맞힌 게 있으면 그날 +1 · 헷갈림·연습만 있으면 그대로
  function concept(recs) {
    var byDay = {};
    (recs || []).forEach(function (r) {
      ((r && r.hist) || []).forEach(function (h) { (byDay[h[0]] = byDay[h[0]] || {})[h[1]] = 1; });
    });
    var days = [];
    Object.keys(byDay).sort().forEach(function (d) {
      if (byDay[d].m) days = [];
      else if (byDay[d].k) days.push(d);
    });
    return { days: days, n: days.length, open: days.length >= STREAK_GOAL, goal: STREAK_GOAL };
  }
  function dueDay(rec) { return !rec || !rec.last || !rec.box ? -Infinity : day(rec.last) + GAP[Math.min(rec.box, MAX)]; }
  function isDue(rec, now) { return dueDay(rec) <= day(now); }

  // 주제 섞기: 주제별 줄을 번갈아 뽑는다(각 줄 안 순서는 유지). 큰 주제부터.
  function interleave(list, topicOf) {
    var groups = {}, keys = [];
    list.forEach(function (c) { var k = topicOf(c); if (!groups[k]) { groups[k] = []; keys.push(k); } groups[k].push(c); });
    keys.sort(function (a, b) { return groups[b].length - groups[a].length; });
    var out = [], prev = null;
    while (out.length < list.length) {
      // 남은 게 가장 많은 주제부터, 바로 앞과 같은 주제는 다른 게 남아 있으면 건너뛴다
      var ks = keys.filter(function (k) { return groups[k].length; }).sort(function (a, b) { return groups[b].length - groups[a].length; });
      var k = ks.length > 1 && ks[0] === prev ? ks[1] : ks[0];
      out.push(groups[k].shift()); prev = k;
    }
    return out;
  }

  // 볼 순서: 밀린 날 많은 것 → 낮은 상자 → (같으면 들어온 순서 = 호출 쪽이 섞음), 그다음 주제 섞기
  function order(pool, get, topicOf, now) {
    var today = day(now);
    var sorted = pool.map(function (c, i) { var r = get(c.id); return { c: c, i: i, late: today - dueDay(r), box: (r && r.box) || 0 }; })
      .sort(function (a, b) { return (b.late === a.late ? 0 : b.late > a.late ? 1 : -1) || a.box - b.box || a.i - b.i; })
      .map(function (x) { return x.c; });
    return interleave(sorted, topicOf);
  }

  // 오늘의 문제(12/15 합의): 복습 3 + 새 개념 2 = 5. 한쪽이 모자라면 다른 쪽으로 채운다. 밀린 개수는 늘리지 않는다.
  var DAILY = { review: 3, fresh: 2 };
  function daily(cards, get, topicOf, now, shuffled) {
    var pool = shuffled || cards, n = DAILY.review + DAILY.fresh;
    var rev = order(pool.filter(function (c) { var r = get(c.id); return r && r.last && isDue(r, now); }), get, topicOf, now);
    var fresh = pool.filter(function (c) { var r = get(c.id); return !r || !r.last; });
    var a = rev.slice(0, DAILY.review), b = fresh.slice(0, DAILY.fresh);
    a = a.concat(rev.slice(a.length, a.length + n - a.length - b.length));
    b = b.concat(fresh.slice(b.length, b.length + n - a.length - b.length));
    return interleave(a.concat(b), topicOf);
  }
  // 오늘 기록이 생긴 카드 수 (같은 카드 두 번은 1)
  function doneToday(cards, get, now) {
    var today = ymd(now);
    return cards.filter(function (c) { var r = get(c.id); return r && r.last && ymd(r.last) === today; }).length;
  }

  // 통계: 기록 묶음 → 정답률·주제별·연속 일수. days = 공부한 날 번호 목록(기기에 따로 쌓은 것) — 기록의 last 날짜와 합친다.
  function stats(cards, get, topicOf, days, now) {
    var ok = 0, miss = 0, seen = 0, byTopic = {}, set = {};
    (days || []).forEach(function (d) { set[d] = 1; });
    cards.forEach(function (c) {
      var r = get(c.id), t = byTopic[topicOf(c)] = byTopic[topicOf(c)] || { n: 0, seen: 0, ok: 0, miss: 0, due: 0 };
      t.n++;
      if (isDue(r, now)) t.due++;
      if (!r) return;
      seen++; t.seen++; ok += r.ok || 0; miss += r.miss || 0; t.ok += r.ok || 0; t.miss += r.miss || 0;
      if (r.last) set[day(r.last)] = 1;
      (r.hist || []).forEach(function (h) { set[day(h[0] + 'T12:00:00')] = 1; }); // last만 보면 덮인 날이 빠진다
    });
    var today = day(now), streak = 0, d = set[today] ? today : today - 1;
    while (set[d]) { streak++; d--; }
    return { total: cards.length, seen: seen, ok: ok, miss: miss, rate: ok + miss ? ok / (ok + miss) : null, byTopic: byTopic, streak: streak, studiedToday: !!set[today] };
  }

  g.QZ_SRS = { GAP: GAP, STREAK_GOAL: STREAK_GOAL, CONCEPT_MAX: CONCEPT_MAX, day: day, ymd: ymd, grade: grade, clean: clean, concept: concept, DAILY: DAILY, daily: daily, doneToday: doneToday, dueDay: dueDay, isDue: isDue, interleave: interleave, order: order, stats: stats };
})(typeof window !== 'undefined' ? window : globalThis);
