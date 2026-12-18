/* ===== 풀이 화면 (공통 + A 객관식) ===== */
function startQuiz(items, title, kind, modId, limit, mode, st) {
  mode = mode || MODE();
  items = items.filter(q => canM(q, mode));
  if (!items.length) { alert('이 모드에서 풀 수 있는 문항이 없습니다.'); return; }
  S = { view: 'quiz', items, title, kind, modId, mode, i: 0, ans: items.map(() => null), done: items.map(() => false), sc: items.map(() => null), start: Date.now(), limit: limit || 0, finished: false };
  if (st) { S.i = Math.min(Math.max(0, st.i | 0), items.length - 1); S.ans = st.ans || S.ans; S.done = st.done || S.done; S.sc = st.sc || S.sc; S.start = Date.now() - (st.el || 0) * 1000; }
  stop();
  if (kind === 'exam') {
    let c = 0;
    tick = setInterval(() => {
      const el = $('timer'), left = S.limit - Math.floor((Date.now() - S.start) / 1000);
      if (el) { el.textContent = fmt(left); el.classList.toggle('low', left <= 300); }
      if (++c % 15 === 0) sessSave();
      if (left <= 0) { alert('시간이 끝났습니다. 제출합니다.'); submit(); }
    }, 1000);
  }
  render(); window.scrollTo(0, 0);
}
function navCls(i) {
  const q = S.items[i];
  if (S.kind === 'exam') return S.mode === 'A' ? (S.ans[i] != null ? 'done' : '') : (bHasInput(S.ans[i]) ? 'done' : '');
  if (!S.done[i]) return '';
  if (S.mode === 'A') return S.ans[i] === q.a - 1 ? 'okb' : 'bad';
  const tot = SG.unitsOf(q).reduce((a, u) => a + u.points, 0);
  return S.sc[i] >= tot - 1e-9 ? 'okb' : S.sc[i] > 0 ? 'part' : 'bad';
}
function quiz() {
  const q = S.items[S.i], n = S.items.length, exam = S.kind === 'exam';
  let h = '<div class="qtop"><div class="bar"><b>' + esc(S.title) + '</b><span class="row" style="align-items:center">' + (exam ? '<span>남은 시간 <span class="timer" id="timer">' + fmt(S.limit - Math.floor((Date.now() - S.start) / 1000)) + '</span></span>' : '') + '<button id="quit">종료</button></span></div>';
  h += '<div class="prog"><i style="width:' + ((S.i + 1) / n * 100) + '%"></i></div><div class="meta">' + (S.i + 1) + ' / ' + n + ' · ' + (S.mode === 'A' ? 'A 객관식' : 'B 필답형') + (exam ? ' · 제출 전까지 답을 바꿀 수 있습니다' : '') + '<span class="touch-only"> · ↔ 밀어서 이동</span></div></div>';
  h += '<div class="panel qp">' + (S.mode === 'A' ? qBlockA(q, S.ans[S.i], !exam && S.done[S.i]) : qBlockB(q)) + '</div>';
  h += '<div class="bar qnav"><button id="prev"' + (S.i === 0 ? ' disabled' : '') + '>← 이전</button>' + (exam ? '<button class="primary" id="sub">제출</button>' : '') + '<button id="next" class="' + (!exam && S.done[S.i] ? 'primary' : '') + '">' + (S.i === n - 1 && !exam ? '결과 보기' : '다음 →') + '</button></div>';
  h += '<div class="panel noprint"><div class="bar"><b style="font-size:.9rem">문제 이동</b><span class="note">' + (exam ? '작성 ' + S.items.filter((_, i) => navCls(i)).length : '푼 문항 ' + S.done.filter(Boolean).length) + ' / ' + n + '</span></div>';
  h += '<div class="nav box" id="j-box">' + S.items.map((qq, i) => '<button class="' + navCls(i) + (i === S.i ? ' cur' : '') + '" data-n="' + i + '" title="' + esc(tagOf(qq)) + '">' + (i + 1) + '</button>').join('') + '</div>' + (exam ? '' : '<div class="row"><button id="j-fin">지금까지 결과 보기</button></div>') + '</div>';
  $app.innerHTML = h;
  if (S.mode === 'A') bindA(q); else bindB($app.querySelector('.qp'), q, S.i);
  bindExp($app);
  const jumpTo = i => { if (i >= 0 && i < n && i !== S.i) { S.i = i; render(); window.scrollTo(0, 0); } };
  $('j-box').onclick = e => { const b = e.target.closest('button[data-n]'); if (b) jumpTo(+b.dataset.n); };
  { const box = $('j-box'), cur = box.querySelector('.cur'); if (cur) box.scrollTop = Math.max(0, cur.offsetTop - box.clientHeight / 2); }
  { const qp = $app.querySelector('.qp'); let sx = null, sy = 0, st = 0;
    qp.addEventListener('touchstart', e => { if (e.touches.length !== 1 || e.target.closest('input,textarea,select,.katex-display,.tbl')) { sx = null; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); }, { passive: true });
    qp.addEventListener('touchend', e => { if (sx == null) return; const c = e.changedTouches[0], dx = c.clientX - sx, dy = c.clientY - sy; sx = null; if (Date.now() - st > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return; if (dx < 0) { if (S.i < n - 1) next(); } else if (S.i > 0) prev(); }, { passive: true }); }
  const jf = $('j-fin'); if (jf) jf.onclick = () => { const k = S.done.filter(Boolean).length; if (!k) { alert('아직 푼(확정한) 문제가 없습니다.'); return; } if (k === n || confirm('푼 ' + k + '문항으로 결과를 봅니다. 계속할까요?')) finish(); };
  sessSave();
  $('quit').onclick = () => { if (confirm('종료할까요? 현재 위치가 저장되어 홈의 [이어서 풀기]로 계속할 수 있습니다.' + (S.mode === 'B' ? ' (작성 중인 B 답안은 저장되지 않습니다)' : ''))) { sessSave(); go('home'); } };
  $('prev').onclick = prev; $('next').onclick = next;
  const sb = $('sub'); if (sb) sb.onclick = () => { const un = S.items.filter((_, i) => !navCls(i)).length; if (!un || confirm('작성하지 않은 문제가 ' + un + '개 있습니다. 제출할까요?')) submit(); };
}
function prev() { if (S.i > 0) { S.i--; render(); window.scrollTo(0, 0); } }
function next() {
  const n = S.items.length;
  if (S.i < n - 1) { S.i++; render(); window.scrollTo(0, 0); return; }
  if (S.kind === 'practice') { if (S.done.some(Boolean)) finish(); else alert('아직 푼(확정한) 문제가 없습니다.'); }
}
function finish() {
  const idx = S.items.map((_, i) => i).filter(i => S.done[i]); sessDel(S.title);
  if (!idx.length) { go('home'); return; }
  const items = idx.map(i => S.items[i]), ans = idx.map(i => S.ans[i]), sc = idx.map(i => S.sc[i]);
  const m = modById(S.modId), mname = m ? m.name : '전체', label = S.title.split(' · ').pop();
  if (S.mode === 'A') { const ok = items.filter((q, i) => ans[i] === q.a - 1).length; pushHist(mname, label, ok, items.length, 'A'); }
  else { const tot = items.reduce((a, q) => a + SG.unitsOf(q).reduce((s, u) => s + u.points, 0), 0); pushHist(mname, label, Math.round(sc.reduce((a, b) => a + (b || 0), 0) * 10) / 10, tot, 'B'); }
  save();
  go('result', { items, ans, sc, title: S.title, kind: 'practice', modId: S.modId, mode: S.mode, sec: Math.floor((Date.now() - S.start) / 1000) });
}
function submit() {
  if (S.finished) return; S.finished = true; stop(); sessDel(S.title);
  const m = modById(S.modId), mname = m ? m.name : '전체';
  if (S.mode === 'A') {
    let ok = 0; S.items.forEach((q, i) => { if (recordA(q, S.ans[i])) ok++; });
    pushHist(mname, '실전', ok, S.items.length, 'A'); save();
    go('result', { items: S.items, ans: S.ans, title: S.title, kind: 'exam', modId: S.modId, mode: 'A', sec: Math.min(S.limit, Math.floor((Date.now() - S.start) / 1000)) });
  } else {
    S.items.forEach((q, i) => { const a = S.ans[i] || (S.ans[i] = { u: {} }); a.graded = true; });
    go('result', { items: S.items, ans: S.ans, sc: S.items.map(() => null), title: S.title, kind: 'exam', modId: S.modId, mode: 'B', sec: Math.min(S.limit, Math.floor((Date.now() - S.start) / 1000)) });
  }
}

/* --- A 객관식 --- */
function qBlockA(q, chosen, fb) {
  let h = metaHtml(q, 'A') + stemHtml(q, true) + '<ul class="opts">';
  q.o.forEach((o, i) => {
    let c = 'opt'; if (fb) { if (i === q.a - 1) c += ' ok'; else if (i === chosen) c += ' bad'; } else if (i === chosen) c += ' sel';
    h += '<li><button class="' + c + '" data-o="' + i + '"' + (fb ? ' disabled' : '') + '><span class="n">' + MARK[i] + '</span><span>' + tx(o) + '</span></button></li>';
  });
  h += '</ul>';
  if (fb) h += feedbackA(q, chosen);
  return h;
}
function feedbackA(q, chosen) {
  const ok = chosen === q.a - 1;
  let h = '<div class="verdict ' + (ok ? 'ok' : 'bad') + '">' + (chosen == null || chosen < 0 ? '미응답 · ' : ok ? '✓ 정답 · ' : '✗ 오답 · ') + '정답 ' + MARK[q.a - 1] + '</div>';
  const ws = (q.w || []).map((w, i) => ({ w, i })).filter(x => x.i !== q.a - 1 && x.w);
  if (ws.length) h += '<ul class="why">' + ws.map(x => '<li><b>' + MARK[x.i] + ' 오답 이유</b> ' + tx(x.w) + '</li>').join('') + '</ul>';
  if (q.x) h += (q.e ? '<div class="exp"><b>요점</b>' + mdx(q.e) + '</div>' : '') + '<details open><summary><b>상세 해설 · 모범답안</b></summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">' + expBlock(q) + '</div></details>';
  else h += expBlock(q);
  return h + aiBlock(q);
}
function bindA(q) {
  $app.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    const o = +b.dataset.o;
    if (S.kind === 'exam') { S.ans[S.i] = o; render(); return; }
    if (S.done[S.i]) return;
    S.ans[S.i] = o; S.done[S.i] = true; recordA(q, o); save(); render();
  });
  bindAI($app, q);
}

/* --- 결과 --- */
function result() {
  if (S.mode === 'B') { resultB(); return; }
  const n = S.items.length, ok = S.items.filter((q, i) => S.ans[i] === q.a - 1).length, score = Math.round(ok / n * 100);
  const bt = {}; S.items.forEach((q, i) => { const t = qType(q); (bt[t] = bt[t] || [0, 0]); bt[t][1]++; if (S.ans[i] === q.a - 1) bt[t][0]++; });
  let h = '<div class="top"><div><h1>결과 · A 객관식</h1><p class="sub">' + esc(S.title) + ' · 소요 ' + fmt(S.sec) + '</p></div><button id="home">← 홈</button></div>';
  h += '<div class="panel"><div class="big">' + score + '점 <span style="font-size:1rem;font-weight:400">(' + ok + ' / ' + n + ')</span></div>' + Object.keys(bt).map(t => brow(TYPES[t], bt[t][0], bt[t][1])).join('');
  const wrongIdx = S.items.map((_, i) => i).filter(i => S.ans[i] !== S.items[i].a - 1);
  h += '<div class="row">' + (wrongIdx.length ? '<button class="primary" id="retry">틀린 문제만 다시 (' + wrongIdx.length + ')</button>' : '') + (wrongIdx.some(i => canB(S.items[i])) ? '<button id="retryB">틀린 문제를 B 필답형으로</button>' : '') + '<button id="tonote">오답노트</button></div></div><h2>문항별 복습</h2>';
  S.items.forEach((q, i) => { const c = S.ans[i] === q.a - 1; h += '<details class="' + (c ? '' : 'w') + '"' + (c ? '' : ' open') + '><summary>' + (i + 1) + '. ' + (c ? '✓ ' : '✗ ') + esc(tagOf(q)) + ' · ' + esc(plain(q.q).slice(0, 50)) + '</summary><div style="display:flex;flex-direction:column;gap:10px;margin-top:8px">' + qBlockA(q, S.ans[i], true) + '</div></details>'; });
  $app.innerHTML = h; bindExp($app); S.items.forEach(q => bindAI($app, q));
  $('home').onclick = () => go('home'); $('tonote').onclick = () => go('notes');
  if ($('retry')) $('retry').onclick = () => startQuiz(wrongIdx.map(i => S.items[i]), S.title + ' · 틀린 문제', 'practice', S.modId, 0, 'A');
  if ($('retryB')) $('retryB').onclick = () => startQuiz(wrongIdx.map(i => S.items[i]).filter(canB), S.title + ' · 틀린 문제(B)', 'practice', S.modId, 0, 'B');
}
