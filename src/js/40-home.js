/* ===== 홈 ===== */
const MODE = () => P.mode === 'A' ? 'A' : 'B';
function mq(m, mode) { return m.q.filter(q => canM(q, mode || MODE())); }
function modStats(list) { let solved = 0, tries = 0, cor = 0, wrong = 0; list.forEach(q => { const r = rec(q); if (r) { solved++; tries += r[0]; cor += r[1]; if (isW(r)) wrong++; } }); return { solved, tries, cor, wrong }; }
function wrongList(list) { return (list || Q).filter(q => isW(rec(q))); }
function dueList(list) { return (list || Q).filter(q => isDue(rec(q))); }
function card(m) {
  const list = mq(m), s = modStats(list), acc = s.tries ? Math.round(s.cor / s.tries * 100) : 0;
  return '<button class="panel mod" data-m="' + m.id + '"' + (list.length ? '' : ' disabled') + '><span class="name">' + esc(m.name) + '</span><span class="st">' + (m.sub ? esc(m.sub) + ' · ' : '') + list.length + '문항' + (list.length !== m.q.length ? ' <span title="다른 모드 포함 전체">/ ' + m.q.length + '</span>' : '') + '</span><span class="st">풀이 ' + s.solved + ' · 정답률 ' + (s.tries ? acc + '%' : '-') + ' · 오답 ' + s.wrong + '</span><span class="prog"><i style="width:' + (list.length ? s.solved / list.length * 100 : 0) + '%"></i></span></button>';
}
/* 모드별·유형별 정답률 (P.mh 기준, 최근 2000건) */
function statsHtml() {
  if (!P.mh.length) return '';
  const by = {}, ty = {};
  P.mh.forEach(([t, id, m, ok]) => { (by[m] = by[m] || [0, 0]); by[m][1]++; by[m][0] += ok; const q = QM[id]; if (q) { const k = m + ':' + qType(q); (ty[k] = ty[k] || [0, 0]); ty[k][1]++; ty[k][0] += ok; } });
  let h = '<details class="panel"><summary><b>통계</b> <span class="note">모드별 정답률 A ' + (by.A ? Math.round(by.A[0] / by.A[1] * 100) + '%' : '-') + ' · B ' + (by.B ? Math.round(by.B[0] / by.B[1] * 100) + '%' : '-') + ' (B는 만점만 정답)</span></summary><div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">';
  h += brow('A 객관식', (by.A || [0])[0], (by.A || [0, 0])[1]) + brow('B 필답형', (by.B || [0])[0], (by.B || [0, 0])[1]);
  ['A', 'B'].forEach(m => Object.keys(TYPES).forEach(t => { const v = ty[m + ':' + t]; if (v) h += brow(m + ' · ' + TYPES[t], v[0], v[1]); }));
  const bsc = Object.keys(P.bs).map(k => P.bs[k][P.bs[k].length - 1]).filter(Boolean);
  if (bsc.length) { const g = bsc.reduce((a, x) => a + x[1], 0), t = bsc.reduce((a, x) => a + x[2], 0); h += '<p class="note" style="margin:4px 0 0">B 최근 득점 합계: ' + Math.round(g * 10) / 10 + ' / ' + t + '점 (' + bsc.length + '문항, 득점률 ' + (t ? Math.round(g / t * 100) : 0) + '%)</p>'; }
  return h + '</div></details>';
}
function home() {
  const mode = MODE(), pool = Q.filter(q => canM(q, mode)), nA = Q.filter(canA).length, nB = Q.filter(canB).length;
  let h = '<div class="top"><div><h1>' + esc(M.title) + '</h1><p class="sub">' + (Q.length ? (YS.length ? YS[0] + (YS.length > 1 ? '–' + YS[YS.length - 1] : '') + ' · ' : '') + NROUND + '회 · ' + Q.length + '문항' : '학습자료를 추가하세요') + ' · 오프라인 동작</p></div>';
  h += '<div class="row"><button id="b-note" class="primary">오답노트 (' + wrongList().length + ')</button><button id="b-due">오늘 복습 (' + dueList(pool).length + ')</button>' + (THEORY.length ? '<button id="b-th">이론 정리</button>' : '') + '<button id="b-set">설정·자료</button></div></div>';
  h += '<div class="modes" role="radiogroup" aria-label="학습 방식"><button role="radio" data-mode="A" aria-checked="' + (mode === 'A') + '">A 객관식<small>4지선다 · ' + nA + '문항</small></button><button role="radio" data-mode="B" aria-checked="' + (mode === 'B') + '">B 필답형<small>계산·서술·도면 · ' + nB + '문항</small></button></div>';
  if (!Q.length) h += '<div class="panel"><h2>학습자료가 없습니다</h2><p style="margin:0">실기 기출 팩(<code>v9-addpack</code> JSON)을 추가하면 연도·회차별로 들어갑니다.</p><div class="row"><button class="primary" id="b-add">학습자료 파일 선택</button><input type="file" id="f-add" accept=".json,application/json" multiple hidden></div><p class="note" style="margin:0">팩은 <code>tools/make_pack.py</code>로 만듭니다(README 참고).</p></div>';
  const ss = sessAll(); if (ss.length) h += '<div class="panel"><h2>이어서 풀기</h2>' + ss.map(sessRow).join('') + '</div>';
  if (Q.length) h += '<div class="banner">' + esc(M.banner) + '</div>';
  h += ghBadge() + (ghOn() ? '' : bkBanner());
  if (Q.length) {
    h += statsHtml();
    h += '<h2>통합 · 유형별</h2><div class="grid">' + MODS.filter(m => m.group === '통합' || (m.group === '유형' && m.q.length)).map(card).join('') + '</div>';
    for (const y of YS.slice().reverse()) { const ms = MODS.filter(m => m.group === y + '년'); if (ms.length) h += '<h2>' + y + '년</h2><div class="grid">' + ms.map(card).join('') + '</div>'; }
  }
  if (P.h.length) {
    h += '<div class="panel"><h2>최근 기록</h2><div class="tbl"><table><tr><th>일시</th><th>대상</th><th>방식</th><th>결과</th></tr>';
    P.h.slice(-8).reverse().forEach(r => { h += '<tr><td>' + ftime(r.t) + '</td><td>' + esc(r.name) + '</td><td>' + esc((r.m ? r.m + ' · ' : '') + r.mode) + '</td><td>' + (r.m === 'B' ? r.ok + ' / ' + r.n + '점' : r.ok + '/' + r.n + ' (' + Math.round(r.ok / Math.max(1, r.n) * 100) + '점)') + '</td></tr>'; });
    h += '</table></div></div>';
  }
  $app.innerHTML = h;
  $app.querySelectorAll('.modes button').forEach(b => b.onclick = () => { P.mode = b.dataset.mode; save(); render(); });
  $app.querySelectorAll('.mod').forEach(b => b.onclick = () => go('setup', { mod: b.dataset.m }));
  $('b-note').onclick = () => go('notes');
  $('b-due').onclick = () => { const l = dueList(pool); if (!l.length) { alert('오늘 복습할 오답이 없습니다(' + (mode === 'A' ? 'A 객관식' : 'B 필답형') + ' 기준).'); return; } startQuiz(shuffle(l), '오늘 복습', 'practice', 'all', 0, mode); };
  $('b-set').onclick = () => go('settings');
  if ($('b-th')) $('b-th').onclick = () => go('theory');
  if ($('b-bk')) $('b-bk').onclick = () => { exportJSON(); render(); };
  if ($('b-add')) { $('b-add').onclick = () => $('f-add').click(); $('f-add').onchange = e => addFiles(e.target.files); }
  bindSess($app);
}

/* ===== 모듈 화면(방식 선택) ===== */
function setup() {
  const m = modById(S.mod); if (!m) { go('home'); return; }
  const mode = MODE(), list = mq(m), wl = wrongList(list).length, dl_ = dueList(list).length;
  const ys = [...new Set(list.map(q => q.y))].sort();
  let h = '<div class="top"><div><h1>' + esc(m.name) + '</h1><p class="sub">' + (mode === 'A' ? 'A 객관식' : 'B 필답형') + ' · ' + list.length + '문항' + (m.sub ? ' · ' + esc(m.sub) : '') + '</p></div><button id="back">← 홈</button></div>';
  let opts = '<option value="practice">연습 (문항별 즉시 ' + (mode === 'A' ? '해설' : '채점') + ')</option>';
  if (m.exam) opts += '<option value="full">실전 (전체 ' + list.length + '문항, 번호순, ' + (mode === 'B' ? '3시간' : Math.round(list.length * 3) + '분') + ', 제출 후 채점)</option>';
  else opts += '<option value="mock">랜덤 모의 (' + Math.min(16, list.length) + '문항, ' + (mode === 'B' ? '3시간' : '48분') + ')</option>';
  opts += '<option value="due">오늘 복습 (' + dl_ + '문항)</option><option value="wrong">오답 복습 (' + wl + '문항)</option><option value="unseen">안 푼 문제만 (' + list.filter(q => !rec(q)).length + '문항)</option>';
  h += '<div class="panel"><div class="row"><label>방식<select id="kind">' + opts + '</select></label>';
  h += '<label id="l-cnt">문항 수<select id="cnt"><option>5</option><option selected>10</option><option>20</option><option value="0">전체</option></select></label>';
  h += '<label id="l-ord">순서<select id="ord"><option value="r">랜덤</option><option value="n"' + (m.exam ? ' selected' : '') + '>연도·번호순</option></select></label></div>';
  if (ys.length > 1) h += '<div class="row" id="l-ys"><label>부터<select id="y1">' + ys.map(y => '<option>' + y + '</option>').join('') + '</select></label><label>까지<select id="y2">' + ys.map((y, i) => '<option' + (i === ys.length - 1 ? ' selected' : '') + '>' + y + '</option>').join('') + '</select></label></div>';
  if (m.group !== '유형') { const tys = Object.keys(TYPES).filter(t => list.some(q => qType(q) === t)); if (tys.length > 1) h += '<div class="row" id="l-ty">' + tys.map(t => '<label class="chk"><input type="checkbox" class="tyc" value="' + t + '" checked> ' + TYPES[t] + ' (' + list.filter(q => qType(q) === t).length + ')</label>').join('') + '</div>'; }
  h += '<div class="row"><button class="primary" id="go">시작</button><span class="note" id="hint"></span></div></div>';
  if (mode === 'B') h += '<p class="note" style="margin:0">B 필답형: 계산은 계산과정·답·단위, 서술은 요구 가지 수만큼 한 줄씩, 도면은 종이에 그린 뒤 사진을 첨부하고 정답 도면과 비교해 자가채점합니다. 점수를 확정해야 기록됩니다(만점일 때만 "맞음").</p>';
  else if (list.length < m.q.length) h += '<p class="note" style="margin:0">보기가 없는 ' + (m.q.length - list.length) + '문항은 A 모드에서 빠집니다(B 필답형에서 풀 수 있음).</p>';
  const ms = sessAll().filter(o => o.modId === m.id && (o.mode || 'A') === mode); if (ms.length) h += '<div class="panel"><h2>이어서 풀기</h2>' + ms.map(sessRow).join('') + '</div>';
  $app.innerHTML = h; bindSess($app);
  const sync = () => {
    const k = $('kind').value, full = k === 'full' || k === 'mock';
    ['l-cnt', 'l-ord', 'l-ys', 'l-ty'].forEach(id => { if ($(id)) $(id).hidden = full; });
    $('hint').textContent = k === 'full' ? '타이머가 흐르고 제출 전까지 정답을 보여 주지 않습니다.' : k === 'due' ? '틀린 뒤 1일, 연속 1회 정답 후 3일, 2회 후 7일에 다시 나옵니다.' : k === 'wrong' ? '연속 3회 맞히면 오답노트에서 졸업합니다.' : '';
  };
  $('kind').onchange = sync; sync();
  $('back').onclick = () => go('home');
  $('go').onclick = () => {
    const k = $('kind').value; let pool = list.slice();
    if (k === 'full') { pool.sort((a, b) => a.n - b.n); startQuiz(pool, m.name + ' · 실전', 'exam', m.id, mode === 'B' ? 3 * 3600 : pool.length * 180, mode); return; }
    if (k === 'mock') { pool = shuffle(pool).slice(0, 16); startQuiz(pool, m.name + ' · 랜덤 모의', 'exam', m.id, mode === 'B' ? 3 * 3600 : 48 * 60, mode); return; }
    if ($('y1')) { const a = +$('y1').value, b = +$('y2').value; pool = pool.filter(q => q.y >= Math.min(a, b) && q.y <= Math.max(a, b)); }
    const tc = [...document.querySelectorAll('.tyc')]; if (tc.length) { const on = tc.filter(x => x.checked).map(x => x.value); pool = pool.filter(q => on.includes(qType(q))); }
    if (k === 'wrong') pool = pool.filter(q => isW(rec(q)));
    if (k === 'due') pool = pool.filter(q => isDue(rec(q)));
    if (k === 'unseen') pool = pool.filter(q => !rec(q));
    if (!pool.length) { alert('조건에 맞는 문제가 없습니다.'); return; }
    pool = $('ord').value === 'r' ? shuffle(pool) : pool.sort((a, b) => a.y - b.y || String(a.r).localeCompare(String(b.r)) || a.n - b.n);
    const n = +$('cnt').value; if (n > 0) pool = pool.slice(0, n);
    startQuiz(pool, m.name + ' · ' + { practice: '연습', wrong: '오답 복습', due: '오늘 복습', unseen: '안 푼 문제' }[k], 'practice', m.id, 0, mode);
  };
}
