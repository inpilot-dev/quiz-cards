/* 간격 반복(Leitner) — 순수 함수. 브라우저: window.QZ_SRS, node 시험: globalThis.QZ_SRS.
   기록 rec = {ok, miss, box, lastMiss, last}  ← 서버 형식 그대로(새 칸 없음). 다음 볼 날 = last + GAP[box]일.
   box 0 = 새 카드(오늘 볼 카드에 든다). */
(function (g) {
  var GAP = [0, 1, 2, 4, 8, 16]; // 상자별 간격(일). ponytail: 고정 간격, 카드별 난이도(SM-2)는 기록이 쌓이면
  var MAX = GAP.length - 1;

  // 그 기기 시간대의 날짜 번호(1970-01-01 = 0)
  function day(t) { var d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }

  // grade: 'know'(맞혔고 알았음) · 'unsure'(맞혔지만 헷갈림) · 'miss'(틀림·몰랐음)
  function grade(rec, gr, now) {
    var r = rec || { ok: 0, miss: 0, box: 0 }, b = r.box || 0;
    var box = gr === 'know' ? Math.min(b + 1, MAX) : gr === 'unsure' ? Math.max(1, b - 1) : 1;
    var know = gr === 'know';
    return { ok: (r.ok || 0) + (know ? 1 : 0), miss: (r.miss || 0) + (know ? 0 : 1), box: box, lastMiss: !know, last: new Date(now).toISOString() };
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
    });
    var today = day(now), streak = 0, d = set[today] ? today : today - 1;
    while (set[d]) { streak++; d--; }
    return { total: cards.length, seen: seen, ok: ok, miss: miss, rate: ok + miss ? ok / (ok + miss) : null, byTopic: byTopic, streak: streak, studiedToday: !!set[today] };
  }

  g.QZ_SRS = { GAP: GAP, day: day, grade: grade, dueDay: dueDay, isDue: isDue, interleave: interleave, order: order, stats: stats };
})(typeof window !== 'undefined' ? window : globalThis);
