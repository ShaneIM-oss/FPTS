/* ===== 오답노트 ===== */
const NF = { ty: 'all', sort: 'recent', grad: false, star: false, kw: '', lim: 30, md: 'all' };
function noteList(g) { return Q.filter(q => { const r = rec(q); return r && r[4] > 0 && (g || r[3] < GRAD); }); }
function lastMode(q) { for (let i = P.mh.length - 1; i >= 0; i--) if (P.mh[i][1] === q.id) return P.mh[i][2]; return ''; }
function noteItems() {
  const kw = NF.kw.trim();
  const l = noteList(NF.grad).filter(q => { const r = rec(q);
    return (NF.ty === 'all' || qType(q) === NF.ty) && (!NF.star || r[9]) && (NF.md === 'all' || lastMode(q) === NF.md) && (!kw || (plain(q.q) + ' ' + tagOf(q) + ' ' + (q.x ? JSON.stringify(q.x.model || []) : '')).indexOf(kw) >= 0); });
  const K = { recent: (a, b) => rec(b)[5] - rec(a)[5], most: (a, b) => rec(b)[4] - rec(a)[4] || rec(b)[5] - rec(a)[5], year: (a, b) => a.y - b.y || String(a.r).localeCompare(String(b.r)) || a.n - b.n, due: (a, b) => (rec(a)[7] || 9e15) - (rec(b)[7] || 9e15) }[NF.sort];
  return l.sort(K);
}
function lastBHtml(q) {
  const bs = P.bs[q.id], an = P.ans[q.id]; if (!bs && !an) return '';
  let h = '<div class="exp" style="border-left-color:var(--part)"><b>B 필답형 기록</b>';
  if (bs && bs.length) h += '<div class="note">득점 이력: ' + bs.slice().reverse().map(x => fdate(x[0]) + ' ' + x[1] + '/' + x[2] + ({ num: '(수치)', kw: '(키워드)', self: '(자가)', mix: '(혼합)', ai: '(AI)' }[x[3]] || '')).join(' · ') + '</div>';
  if (an && an.u) {
    const us = q.x ? SG.unitsOf(q) : [];
    Object.keys(an.u).forEach(k => { const u = an.u[k], lb = (us.find(x => x.k === k) || {}).label || '';
      const parts = [];
      if (u.calc) parts.push('계산과정: ' + esc(u.calc));
      if (u.val || u.unit) parts.push('답: ' + esc(u.val) + ' ' + esc(u.unit));
      if (u.lines && u.lines.length) parts.push(u.lines.map((l, i) => (i + 1) + '. ' + esc(l)).join('<br>'));
      if (u.text) parts.push(esc(u.text).replace(/\n/g, '<br>'));
      if (parts.length || (u.img || []).length) h += '<div>' + (lb ? '<b>' + esc(lb) + '</b> ' : '') + parts.join('<br>') + figsHtml(u.img, '내 마지막 답안') + '</div>';
    });
  }
  return h + '</div>';
}
function noteCard(q) {
  const r = rec(q), sel = r[6] >= 0 ? r[6] : null, grad = r[3] >= GRAD, dd = r[7] <= dueEnd();
  const due = grad ? '졸업' : (dd ? '오늘 복습' : '복습 ' + fdate(r[7]));
  return '<details class="ncard" data-id="' + q.id + '"><summary><span class="tag ' + TYCLS[qType(q)] + '">' + TYPES[qType(q)] + '</span> ' + esc(tagOf(q)) + ' · ' + esc(plain(q.q).slice(0, 36)) + '… <span class="chip ' + (grad ? 'g' : dd ? 'd' : '') + '">' + due + '</span> <span class="note">오답 ' + r[4] + '회 · 연속 ' + r[3] + '/' + GRAD + (r[9] ? ' · ★' : '') + '</span></summary><div class="ninner"></div></details>';
}
function noteInner(q) {
  const r = rec(q), sel = r[6] >= 0 ? r[6] : null, grad = r[3] >= GRAD;
  let h = metaHtml(q) + stemHtml(q, true);
  if (canA(q)) h += '<ul class="opts">' + q.o.map((o, i) => '<li><button class="opt' + (i === q.a - 1 ? ' ok' : i === sel ? ' bad' : '') + '" disabled><span class="n">' + MARK[i] + '</span><span>' + tx(o) + '</span></button></li>').join('') + '</ul>';
  h += lastBHtml(q) + expBlock(q) + aiBlock(q);
  if (r[10].length) h += '<p class="note">최근 오답: ' + r[10].slice().reverse().map(x => fdate(x[0]) + ' ' + (x[1] >= 0 ? 'A ' + MARK[x[1]] : 'B')).join(' · ') + '</p>';
  h += '<label>메모<textarea class="memo" rows="2" placeholder="헷갈린 이유, 외울 포인트">' + esc(r[8] || '') + '</textarea></label>';
  h += '<div class="row noprint"><button class="star">' + (r[9] ? '★ 북마크 해제' : '☆ 북마크') + '</button><button class="grad">' + (grad ? '오답노트로 되돌리기' : '이해함 (졸업)') + '</button>' + (canA(q) ? '<button class="redoA">A로 다시 풀기</button>' : '') + (canB(q) ? '<button class="redoB">B로 다시 풀기</button>' : '') + (P.ans[q.id] && (JSON.stringify(P.ans[q.id]).length > 2000) ? '<button class="rmans">B 첨부 이미지 지우기</button>' : '') + '</div>';
  return h;
}
function drawList() {
  const l = noteItems(), el = $('nl');
  el.innerHTML = '<p class="note">' + l.length + '문항' + (l.length > NF.lim ? ' 중 ' + NF.lim + '문항 표시' : '') + '</p>' + (l.length ? l.slice(0, NF.lim).map(noteCard).join('') : '<div class="panel">조건에 맞는 오답이 없습니다.</div>');
  $('n-more').hidden = l.length <= NF.lim;
  $('n-go').textContent = '이 조건으로 풀기 (' + l.length + ')'; $('n-go').disabled = !l.length;
  el.querySelectorAll('.ncard').forEach(d => d.addEventListener('toggle', () => {
    if (!d.open || d.dataset.ok) return; d.dataset.ok = 1;
    const q = QM[d.dataset.id], r = rec(q), inner = d.querySelector('.ninner'); inner.innerHTML = noteInner(q);
    bindExp(inner); bindAI(inner, q);
    inner.querySelector('.memo').onchange = e => { r[8] = e.target.value; r[11] = Date.now(); save(); };
    inner.querySelector('.star').onclick = e => { r[9] = r[9] ? 0 : 1; r[11] = Date.now(); save(); e.target.textContent = r[9] ? '★ 북마크 해제' : '☆ 북마크'; };
    inner.querySelector('.grad').onclick = () => { if (r[3] >= GRAD) { r[3] = 0; r[7] = Date.now() + DAY; } else { r[3] = GRAD; r[7] = 0; } r[11] = Date.now(); save(); render(); };
    const ra = inner.querySelector('.redoA'); if (ra) ra.onclick = () => startQuiz([q], '오답 다시 풀기', 'practice', 'all', 0, 'A');
    const rb = inner.querySelector('.redoB'); if (rb) rb.onclick = () => startQuiz([q], '오답 다시 풀기', 'practice', 'all', 0, 'B');
    const rm = inner.querySelector('.rmans'); if (rm) rm.onclick = () => { Object.values(P.ans[q.id].u || {}).forEach(u => { u.img = []; }); save(); d.dataset.ok = ''; d.open = false; };
  }));
}
function notes() {
  const allN = noteList(false), dueN = allN.filter(q => isDue(rec(q)));
  let h = '<div class="top"><div><h1>오답노트</h1><p class="sub">진행 중 ' + allN.length + '문항 · 오늘 복습 ' + dueN.length + '문항 · A·B 기록 합산 · 연속 ' + GRAD + '회 정답이면 졸업</p></div><div class="row noprint"><button id="back">← 홈</button><button onclick="window.print()">인쇄</button></div></div>';
  h += '<div class="panel noprint"><div class="row"><label>유형<select id="n-ty"><option value="all">전체</option>' + Object.keys(TYPES).map(t => '<option value="' + t + '">' + TYPES[t] + '</option>').join('') + '</select></label><label>마지막 모드<select id="n-md"><option value="all">전체</option><option value="A">A 객관식</option><option value="B">B 필답형</option></select></label><label>정렬<select id="n-sort"><option value="recent">최근 틀린 순</option><option value="most">많이 틀린 순</option><option value="due">복습일 순</option><option value="year">연도·번호순</option></select></label><label>검색<input type="search" id="n-kw" placeholder="낱말"></label></div>';
  h += '<div class="row"><label class="chk"><input type="checkbox" id="n-star"> 북마크만</label><label class="chk"><input type="checkbox" id="n-grad"> 졸업한 문제 포함</label><label>풀 모드<select id="n-mode"><option value="B">B 필답형</option><option value="A">A 객관식</option></select></label><button class="primary" id="n-go">이 조건으로 풀기</button></div></div>';
  h += '<div id="nl"></div><button id="n-more" class="noprint">더 보기</button>';
  $app.innerHTML = h;
  $('back').onclick = () => go('home');
  [['n-ty', 'ty'], ['n-sort', 'sort'], ['n-md', 'md']].forEach(([id, k]) => { $(id).value = NF[k]; $(id).onchange = e => { NF[k] = e.target.value; drawList(); }; });
  $('n-kw').value = NF.kw; $('n-kw').oninput = e => { NF.kw = e.target.value; drawList(); };
  $('n-star').checked = NF.star; $('n-star').onchange = e => { NF.star = e.target.checked; drawList(); };
  $('n-grad').checked = NF.grad; $('n-grad').onchange = e => { NF.grad = e.target.checked; drawList(); };
  $('n-mode').value = MODE();
  $('n-more').onclick = () => { NF.lim += 30; drawList(); };
  $('n-go').onclick = () => { const md = $('n-mode').value, l = noteItems().filter(q => canM(q, md)); if (!l.length) { alert('이 모드로 풀 수 있는 문항이 없습니다.'); return; } startQuiz(shuffle(l), '오답노트 복습', 'practice', 'all', 0, md); };
  drawList();
}

/* ===== 이론 정리 ===== */
function theory() {
  const back = S.back;
  let h = '<div class="top"><div><h1>이론 정리</h1><p class="sub">' + THEORY.length + '개 · 문제와 분리한 정리 박스·비교표</p></div><div class="row"><button id="back">' + (back ? '← 문제로' : '← 홈') + '</button></div></div>';
  h += '<div class="panel"><label>검색<input type="search" id="t-kw" placeholder="예: 축전지, 감지기, 전압강하" value="' + esc(S.kw || '') + '"></label></div><div id="tl"></div>';
  $app.innerHTML = h;
  const draw = () => {
    const kw = ($('t-kw').value || '').trim(); S.kw = kw;
    const l = THEORY.filter(t => !kw || (t.title + ' ' + plain(t.md)).indexOf(kw) >= 0);
    $('tl').innerHTML = l.length ? l.map(t => { const q = QM[t.near]; return '<details class="ncard" id="th-' + esc(t.id) + '"' + (S.th === t.id ? ' open' : '') + '><summary><b>' + esc(t.title) + '</b>' + (q ? ' <span class="note">' + esc(tagOf(q)) + ' 관련</span>' : '') + '</summary><div class="ninner">' + mdx(t.md) + (q ? '<div class="row"><button class="t-q" data-id="' + q.id + '">관련 문제 풀기 (' + esc(tagOf(q)) + ')</button></div>' : '') + '</div></details>'; }).join('') : '<div class="panel">검색 결과가 없습니다.</div>';
    $('tl').querySelectorAll('.t-q').forEach(b => b.onclick = () => startQuiz([QM[b.dataset.id]], '이론 관련 문제', 'practice', 'all', 0, canM(QM[b.dataset.id], MODE()) ? MODE() : (canB(QM[b.dataset.id]) ? 'B' : 'A')));
  };
  $('t-kw').oninput = draw; draw();
  if (S.th) { const el = document.getElementById('th-' + S.th); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 0); }
  $('back').onclick = () => { if (back) { S = back; render(); } else go('home'); };
}
