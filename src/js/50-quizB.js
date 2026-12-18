/* ===== B 필답형: 입력 · 채점 · 자가채점 · 기록 ===== */
function bHasInput(a) {
  if (!a || !a.u) return false;
  return Object.values(a.u).some(u => u && ((u.val || '').trim() || (u.text || '').trim() || (u.calcTxt || '').trim() || (u.lines || []).some(l => (l || '').trim()) || (u.img || []).length || u.drawn));
}
function bAns(i) { return S.ans[i] || (S.ans[i] = { u: {}, graded: false }); }
const gopt = q => ({ syn: P.syn[q.id] || {}, omitUnitIfGiven: !!CFG.omitUnit });

/* 단위별 입력 칸 */
function unitInput(q, u, a, lock, final) {
  const v = a.u[u.k] || {}, dis = lock ? ' disabled' : '', key = ' data-k="' + u.k + '"';
  let h = '';
  if (u.mode === 'num') {
    h += '<label>계산과정<textarea rows="3" class="bi" data-f="calcTxt"' + key + dis + ' placeholder="식과 대입 과정을 쓰세요 (실제 시험: 계산과정이 없거나 틀리면 0점)">' + esc(v.calcTxt || '') + '</textarea></label>';
    h += '<div class="ansrow"><label>답<input type="text" class="bi" data-f="val"' + key + dis + ' inputmode="decimal" autocomplete="off" value="' + esc(v.val || '') + '" placeholder="숫자"></label><label>단위<input type="text" class="bi" data-f="unit"' + key + dis + ' autocomplete="off" value="' + esc(v.unit || '') + '" placeholder="단위"></label></div>';
  } else if (u.mode === 'kw') {
    const pick = u.kw.pick || 1, lines = (v.lines || []).slice(); while (lines.length < pick) lines.push('');
    const g = a.graded ? SG.gradeKeywords(u.kw, lines, (P.syn[q.id] || {})) : null;
    const filled = lines.map((l, i) => ({ l, i })).filter(x => (x.l || '').trim());
    h += '<div class="kwl"><span class="note">' + pick + '가지를 한 줄에 하나씩 (' + (u.kw.order_matters ? '순서대로' : '순서 무관') + ', 초과 기재 시 앞 ' + pick + '개만 채점)</span>';
    lines.forEach((l, i) => {
      let cls = '', extra = '';
      if (g) {
        const fi = filled.findIndex(x => x.i === i);
        if (!(l || '').trim()) cls = ''; else if (fi >= pick) cls = 'skip'; else if (g.match[fi] >= 0) cls = 'hit'; else {
          cls = 'miss';
          const used = new Set(g.match.filter(m => m >= 0));
          const left = u.kw.required_items.map((it, k) => ({ it, k })).filter(o => !used.has(o.k));
          if (left.length && !final) extra = '<select class="syn" data-k="' + u.k + '" data-line="' + i + '" aria-label="이 표현을 정답 항목으로 인정"><option value="">이 표현도 정답으로 인정…</option>' + left.map(o => '<option value="' + o.k + '">→ ' + esc(o.it.label) + '</option>').join('') + '</select>';
        }
      }
      h += '<div class="ln ' + cls + '"><span>' + (i + 1) + '.</span><input type="text" class="bi" data-f="lines" data-i="' + i + '"' + key + (lock || a.graded ? ' disabled' : '') + ' value="' + esc(l || '') + '" autocomplete="off">' + extra + '</div>';
    });
    if (!lock && !a.graded) h += '<div><button class="addln" data-k="' + u.k + '">줄 추가</button></div>';
    h += '</div>';
  } else {
    if (u.drawing) {
      h += '<div class="row"><label class="chk"><input type="checkbox" class="bi" data-f="drawn"' + key + dis + (v.drawn ? ' checked' : '') + '> 다 그렸음(종이에 작성)</label>' + (lock ? '' : '<label class="chk"><input type="file" class="bimg" data-k="' + u.k + '" accept="image/*" capture="environment" hidden><button class="pick" data-k="' + u.k + '">📷 사진 첨부</button></label>') + '</div>';
      if ((v.img || []).length) h += '<div class="thumbs">' + figsHtml(v.img, '내 답안') + (lock ? '' : '<button class="rmimg" data-k="' + u.k + '">첨부 지우기</button>') + '</div>';
      h += '<label>메모(선택)<textarea rows="2" class="bi" data-f="text"' + key + dis + '>' + esc(v.text || '') + '</textarea></label>';
    } else h += '<label>답안<textarea rows="4" class="bi" data-f="text"' + key + dis + ' placeholder="답안을 쓰세요">' + esc(v.text || '') + '</textarea></label>';
  }
  return h;
}
/* 단위별 채점 결과 */
function unitGrade(q, u, a, r, lock) {
  const v = a.u[u.k] || {}, x = q.x;
  let cls = r.pending ? 'wait' : r.suggested >= u.points - 1e-9 ? 'ok' : r.suggested > 0 ? 'part' : 'bad';
  let h = '<div class="grade ' + cls + '">';
  if (u.mode === 'num') {
    const A = r.auto;
    h += '<div class="verdict ' + (A.ok ? 'ok' : 'bad') + '">' + (A.ok ? '✓ 답·단위 일치' : '✗ ' + esc(A.reason)) + '</div>';
    h += '<div>정답: ' + tx('$' + String(u.numeric.value) + '$') + ' ' + esc(u.numeric.unit || '') + (u.numeric.unit_aliases && u.numeric.unit_aliases.length ? ' <span class="note">(인정 단위: ' + esc([u.numeric.unit].concat(u.numeric.unit_aliases).join(', ')) + ')</span>' : '') + '</div>';
    const calc = u.k === 'm' ? x.calc : u.calc;
    if (calc) h += '<div><b>모범 계산과정</b><div>' + tx(calc) + '</div></div>';
    if (A.ok) h += '<label class="chk"><input type="checkbox" class="bi" data-f="calcOk" data-k="' + u.k + '"' + (v.calcOk ? ' checked' : '') + (lock ? ' disabled' : '') + '> 내 계산과정이 모범 계산과정과 맞음 (체크해야 만점)</label>';
  } else if (u.mode === 'kw') {
    const A = r.auto;
    h += '<div class="verdict ' + (A.ok ? 'ok' : A.hit ? 'part' : 'bad') + '">' + (A.ok ? '✓ ' : '') + '요구 ' + A.need + '가지 중 ' + A.hit + '가지 인정' + (A.counted < A.need ? ' · ' + (A.need - A.counted) + '가지 미기재' : '') + '</div>';
    h += '<div><b>정답 항목</b><ul>' + u.kw.required_items.map((it, k) => '<li>' + (A.match.indexOf(k) >= 0 ? '✓ ' : '') + tx(it.label) + ' <span class="note">(' + esc((it.any_of || []).join(', ')) + ')</span></li>').join('') + '</ul></div>';
  } else {
    h += '<div class="verdict wait">자가채점: 모범답안' + (u.drawing ? '·정답 도면' : '') + '과 비교해 점수를 정하세요</div>';
  }
  if (u.model && u.model.length && u.k !== 'm') h += '<div class="model"><b>모범답안</b>' + modelHtml(u.model) + '</div>';
  const self = v.self || '';
  h += '<div class="selfg"' + (lock ? ' hidden' : '') + '><span class="note">자가채점</span><button class="sg" data-k="' + u.k + '" data-v="ok" aria-pressed="' + (self === 'ok') + '">맞음</button><button class="sg" data-k="' + u.k + '" data-v="part" aria-pressed="' + (self === 'part') + '">부분</button><button class="sg" data-k="' + u.k + '" data-v="bad" aria-pressed="' + (self === 'bad') + '">틀림</button><label class="chk">득점 <input type="number" class="bi" data-f="score" data-k="' + u.k + '" min="0" max="' + u.points + '" step="0.5" value="' + (r.suggested == null ? '' : r.suggested) + '"> / ' + u.points + '점</label></div>';
  if (lock) h += '<div class="note">득점 ' + (r.suggested == null ? '-' : r.suggested) + ' / ' + u.points + '점</div>';
  return h + '</div>';
}
/* B 문항 전체 패널. ctx: {exam:true면 채점 숨김, result:true면 결과 화면} */
function bPanel(q, a, ctx) {
  ctx = ctx || {};
  const us = SG.unitsOf(q), x = q.x, lock = !!ctx.lock, showG = a.graded && !ctx.exam;
  const g = showG ? SG.gradeB(q, a, gopt(q)) : null;
  let h = metaHtml(q, 'B') + stemHtml(q, false);
  us.forEach((u, i) => {
    h += '<div class="unit" data-unit="' + u.k + '"><div class="uh"><b>' + (u.label ? esc(u.label) + ' ' : '') + (u.text ? tx(u.text) : us.length > 1 ? '' : '답안') + '</b><span class="note">' + (u.points ? u.points + '점 · ' : '') + { num: '수치 자동채점', kw: '키워드 자동채점', self: '자가채점' }[u.mode] + '</span></div>';
    h += unitInput(q, u, a, lock || a.graded, lock);
    if (g) h += unitGrade(q, u, a, g.units[i], lock);
    h += '</div>';
  });
  if (!ctx.exam && !a.graded && !lock) h += '<div class="row"><button class="primary" id="b-grade">채점</button><span class="note">채점 후에는 답안을 고칠 수 없습니다([다시 쓰기]로 지우고 새로 풀 수 있음)</span></div>';
  if (g) {
    h += x && x.model && x.model.length && us.length === 1 ? '<div class="model"><b>모범답안</b>' + modelHtml(x.model) + '</div>' : '';
    h += '<div style="display:flex;flex-direction:column;gap:8px">' + expBlock(q, 'b') + '</div>';
    if (!lock) h += '<div class="scoreline"><span>제안 점수 <span class="big">' + g.score + '</span> / ' + g.total + '점' + (g.pending ? ' <span class="note">· 자가채점할 칸이 남았습니다</span>' : '') + '</span><span class="row"><button class="redo-b">다시 쓰기</button>' + (CFG.aiGrade ? '<button class="ai-grade">AI 채점 의견</button>' : '') + '<button class="primary confirm-b"' + (g.pending ? ' disabled' : '') + '>점수 확정</button></span></div>';
    else h += '<div class="scoreline"><span class="verdict ' + (ctx.score >= g.total - 1e-9 ? 'ok' : ctx.score > 0 ? 'part' : 'bad') + '">확정 ' + ctx.score + ' / ' + g.total + '점</span></div>';
    h += '<div class="aig" hidden></div>';
    h += aiBlock(q);
  }
  return h;
}
function qBlockB(q) {
  const a = bAns(S.i), done = S.done[S.i];
  return bPanel(q, a, { exam: S.kind === 'exam', lock: done, score: S.sc[S.i] });
}
/* 이벤트 연결. idx = S.items 안의 위치 (풀이·결과 화면 공용) */
function bindB(root, q, idx) {
  const a = S.ans[idx] || (S.ans[idx] = { u: {}, graded: false });
  const uo = k => a.u[k] || (a.u[k] = {});
  const keepScroll = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
  root.querySelectorAll('.bi').forEach(el => {
    const ev = el.type === 'checkbox' ? 'change' : 'input';
    el.addEventListener(ev, () => {
      const u = uo(el.dataset.k), f = el.dataset.f;
      if (f === 'lines') { (u.lines = u.lines || [])[+el.dataset.i] = el.value; }
      else if (el.type === 'checkbox') { u[f] = el.checked; if (f === 'calcOk') { delete u.score; keepScroll(); } }
      else if (f === 'score') { u.score = el.value; if (el.value === '') delete u.score; }
      else u[f] = el.value;
      if (S.view === 'quiz' && S.kind === 'exam' && f !== 'score') { const b = root.ownerDocument.querySelector('#j-box button[data-n="' + idx + '"]'); if (b) b.classList.toggle('done', bHasInput(a)); }
    });
    if (el.dataset.f === 'score') el.addEventListener('change', keepScroll);
  });
  root.querySelectorAll('.addln').forEach(b => b.onclick = () => { const u = uo(b.dataset.k); u.lines = (u.lines || []); const unit = SG.unitsOf(q).find(x => x.k === b.dataset.k); while (u.lines.length < ((unit && unit.kw && unit.kw.pick) || 1)) u.lines.push(''); u.lines.push(''); keepScroll(); });
  root.querySelectorAll('.pick').forEach(b => b.onclick = () => root.querySelector('.bimg[data-k="' + b.dataset.k + '"]').click());
  root.querySelectorAll('.bimg').forEach(inp => inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    const d = await shrinkImg(await readFile(f, true), 1200, 0.8); if (!d) { alert('이미지를 읽을 수 없습니다.'); return; }
    const u = uo(inp.dataset.k); u.img = (u.img || []).concat([d]).slice(-2); u.drawn = true; keepScroll();
  });
  root.querySelectorAll('.rmimg').forEach(b => b.onclick = () => { uo(b.dataset.k).img = []; keepScroll(); });
  root.querySelectorAll('.sg').forEach(b => b.onclick = () => { const u = uo(b.dataset.k); u.self = u.self === b.dataset.v ? '' : b.dataset.v; delete u.score; keepScroll(); });
  root.querySelectorAll('select.syn').forEach(sel => sel.onchange = () => {
    if (sel.value === '') return;
    const unit = SG.unitsOf(q).find(x => x.k === sel.dataset.k), it = unit.kw.required_items[+sel.value], line = (uo(sel.dataset.k).lines || [])[+sel.dataset.line] || '';
    const w = SG.normKw(line); if (!w) return;
    if (!confirm('"' + line + '"을(를) "' + it.label + '"의 정답 표현으로 인정할까요? 이 문항을 다시 풀 때도 적용됩니다.')) { sel.value = ''; return; }
    const m = P.syn[q.id] || (P.syn[q.id] = {}); m[it.label] = [...new Set((m[it.label] || []).concat([w]))]; save(); keepScroll();
  });
  const gb = root.querySelector('#b-grade');
  if (gb) gb.onclick = () => { if (!bHasInput(a) && !confirm('작성한 답이 없습니다. 그래도 채점(모범답안 보기)할까요?')) return; a.graded = true; keepScroll(); };
  const rd = root.querySelector('.redo-b'); if (rd) rd.onclick = () => { if (confirm('작성한 답안과 채점을 지우고 다시 쓸까요?')) { S.ans[idx] = { u: {}, graded: false }; keepScroll(); } };
  const cf = root.querySelector('.confirm-b');
  if (cf) cf.onclick = () => {
    const g = SG.gradeB(q, a, gopt(q)); if (g.pending) return;
    const modes = new Set(SG.unitsOf(q).map(u => u.mode)), selfAny = Object.values(a.u).some(u => u && (u.self || u.score != null));
    const how = selfAny ? 'self' : modes.size > 1 ? 'mix' : ({ num: 'num', kw: 'kw', self: 'self' }[[...modes][0]]);
    const saved = { t: Date.now(), u: {} };
    Object.keys(a.u).forEach(k => { const u = a.u[k]; saved.u[k] = { calc: u.calcTxt || '', val: u.val || '', unit: u.unit || '', lines: (u.lines || []).filter(l => (l || '').trim()), text: u.text || '', img: (u.img || []).slice(-1) }; });
    recordB(q, g.score, g.total, how, saved);
    S.sc[idx] = g.score; if (S.done) S.done[idx] = true;
    save(); keepScroll();
  };
  const ag = root.querySelector('.ai-grade'); if (ag) ag.onclick = () => aiGrade(q, a, root.querySelector('.aig'));
  bindAI(root, q);
  micAttach(root, idx);
}
/* B 결과(실전 제출 후 / 연습 종료 후) */
function resultB() {
  const n = S.items.length, tot = S.items.map(q => SG.unitsOf(q).reduce((a, u) => a + u.points, 0)), T = tot.reduce((a, b) => a + b, 0);
  const done = S.sc.filter(v => v != null).length, got = S.sc.reduce((a, b) => a + (b || 0), 0);
  let h = '<div class="top"><div><h1>결과 · B 필답형</h1><p class="sub">' + esc(S.title) + ' · 소요 ' + fmt(S.sec) + '</p></div><button id="home">← 홈</button></div>';
  h += '<div class="panel"><div class="big">' + Math.round(got * 10) / 10 + ' <span style="font-size:1rem;font-weight:400">/ ' + T + '점 · 확정 ' + done + ' / ' + n + '문항</span></div>';
  if (S.kind === 'exam' && done === n) h += '<div>' + (got >= T * 0.6 ? '<span class="pass">합격 기준(60점) 충족</span>' : '<span class="fail">합격 기준(60점) 미달</span>') + ' <span class="note">(100점 만점 환산 ' + Math.round(got / T * 100) + '점)</span></div>';
  const bt = {}; S.items.forEach((q, i) => { if (S.sc[i] == null) return; const t = qType(q); (bt[t] = bt[t] || [0, 0]); bt[t][1] += tot[i]; bt[t][0] += S.sc[i]; });
  h += Object.keys(bt).map(t => brow(TYPES[t] + ' 득점률', Math.round(bt[t][0] * 10) / 10, bt[t][1])).join('');
  if (S.kind === 'exam' && done < n) h += '<p class="note" style="margin:0">각 문항의 채점 결과를 확인하고 [점수 확정]을 누르세요. 확정한 문항만 기록됩니다.</p><div class="row"><button id="b-all">자동채점 문항 모두 제안 점수로 확정</button></div>';
  const wrongIdx = S.items.map((_, i) => i).filter(i => S.sc[i] != null && S.sc[i] < tot[i] - 1e-9);
  h += '<div class="row">' + (wrongIdx.length ? '<button class="primary" id="retry">만점 못 받은 문제 다시 (' + wrongIdx.length + ')</button>' : '') + '<button id="tonote">오답노트</button></div></div><h2>문항별 채점</h2>';
  S.items.forEach((q, i) => {
    const sc = S.sc[i], st = sc == null ? '채점 확정 전' : sc + ' / ' + tot[i] + '점';
    h += '<details class="' + (sc != null && sc >= tot[i] - 1e-9 ? '' : 'w') + '"' + (sc == null || sc < tot[i] ? ' open' : '') + ' data-ri="' + i + '"><summary>' + (i + 1) + '. ' + esc(tagOf(q)) + ' · <b>' + st + '</b> · ' + esc(plain(q.q).slice(0, 40)) + '</summary><div class="rb" style="display:flex;flex-direction:column;gap:10px;margin-top:8px">' + bPanel(q, S.ans[i] || { u: {}, graded: true }, { lock: sc != null, score: sc }) + '</div></details>';
  });
  $app.innerHTML = h;
  $app.querySelectorAll('details[data-ri]').forEach(d => bindB(d.querySelector('.rb'), S.items[+d.dataset.ri], +d.dataset.ri));
  bindExp($app);
  $('home').onclick = () => go('home'); $('tonote').onclick = () => go('notes');
  if ($('retry')) $('retry').onclick = () => startQuiz(wrongIdx.map(i => S.items[i]), S.title + ' · 다시', 'practice', S.modId, 0, 'B');
  if ($('b-all')) $('b-all').onclick = () => {
    let k = 0;
    S.items.forEach((q, i) => {
      if (S.sc[i] != null) return; const a = S.ans[i] || (S.ans[i] = { u: {}, graded: true }); const g = SG.gradeB(q, a, gopt(q));
      if (g.pending || g.units.some(r => r.needCalc)) return;
      recordB(q, g.score, g.total, 'mix', null); S.sc[i] = g.score; k++;
    });
    save(); render(); alert(k + '문항을 확정했습니다. 계산과정 확인·자가채점이 필요한 문항은 직접 확정하세요.');
  };
  if (S.kind === 'exam' && !S.logged && done === n) { S.logged = true; const m = modById(S.modId); pushHist(m ? m.name : '전체', '실전', Math.round(got * 10) / 10, T, 'B'); save(); }
}
