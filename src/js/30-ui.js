/* ===== 공용 화면 조각 ===== */
let S = { view: 'home' }, tick = null;
/* 그림: 화면마다 GAL에 모아 두고 data-z 번호로 확대 */
let GAL = [];
function figsHtml(list, cap) {
  list = imgs(list); if (!list.length) return '';
  const start = GAL.length; list.forEach((u, i) => GAL.push({ u, label: cap + (list.length > 1 ? ' ' + (i + 1) : '') }));
  return '<div class="figs">' + list.map((u, i) => '<figure><img src="' + u + '" alt="' + esc(cap) + '" data-z="' + (start + i) + '" loading="lazy"><figcaption>' + esc(cap) + (list.length > 1 ? ' ' + (i + 1) : '') + ' · 눌러서 확대</figcaption></figure>').join('') + '</div>';
}
function zoom(i) {
  const g = GAL[i]; if (!g) return;
  const d = document.createElement('div'); d.className = 'lb'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', '그림 확대');
  d.innerHTML = '<span class="lbh">' + esc(g.label) + ' · 그림을 누르면 원래 크기</span><button class="lbx">닫기 ✕</button><img src="' + g.u + '" alt="">';
  const close = () => { d.remove(); document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); };
  d.onclick = e => { if (e.target.tagName === 'IMG') { d.classList.toggle('full'); return; } close(); };
  d.querySelector('.lbx').onclick = close;
  document.addEventListener('keydown', key);
  document.body.appendChild(d); d.querySelector('.lbx').focus();
}
document.addEventListener('click', e => { const im = e.target.closest && e.target.closest('img[data-z]'); if (im) zoom(+im.dataset.z); });

function stars(n) { n = +n || 0; return n ? '<span class="tag" title="난이도">' + '★'.repeat(Math.min(5, n)) + '</span>' : ''; }
function metaHtml(q, mode) {
  const x = q.x || {}, ty = qType(q);
  return '<div class="meta"><span class="tag">' + esc(tagOf(q)) + '</span>' + '<span class="tag ' + TYCLS[ty] + '">' + TYPES[ty] + '</span>' + stars(x.stars) + (x.points ? '<span class="tag">' + x.points + '점</span>' : '') + (x.rv && x.rv.length ? '<span class="tag rv" title="' + esc(x.rv.join(' / ')) + '">⚠ 검토 필요</span>' : '') + (mode === 'A' && !canB(q) ? '' : '') + stTag(q) + '</div>';
}
function stTag(q) { const r = rec(q); if (!r || !r[4]) return ''; return r[3] >= GRAD ? '<span class="note">오답노트 졸업</span>' : '<span class="note">연속 정답 ' + r[3] + '/' + GRAD + '</span>'; }
/* 문제 본문 (A는 소문항을 본문에 함께, B는 답안 칸에서 표시) */
function stemHtml(q, withSub) {
  const x = q.x || {};
  let h = '<p class="q">' + tx(q.q) + '</p>';
  if (withSub && x.subq && x.subq.length) h += '<div class="exp" style="border-left-color:var(--line)">' + x.subq.map(s => '<div><b>' + esc(s.label || '') + '</b> ' + tx(s.text || '') + (s.points ? ' <span class="note">(' + s.points + '점)</span>' : '') + '</div>').join('') + '</div>';
  h += figsHtml(q.qi, '문제 그림');
  return h;
}
const EXPL = { title: '', items: '', symbols: '기호', formulas: '공식', table: '표', table2: '표', operation_description: '동작 설명', note: '참고', notes: '참고', reference: '근거', reference_box: '참고', important: '중요', important2: '중요', comparison: '비교', compare: '비교', alternative: '별해', steps: '풀이 순서', points: '핵심', summary: '정리', term: '용어', terms: '용어', definition: '정의', figure_note: '그림 설명', theory_ref: '이론 참고', smoke_transport: '연기 이동 방식', md: '' };
function expVal(v) {
  if (v == null) return '';
  if (typeof v === 'string') return /\n\s*\||^\s*\|/.test(v) ? mdx(v) : '<div>' + tx(v) + '</div>';
  if (typeof v === 'number' || typeof v === 'boolean') return '<div>' + esc(v) + '</div>';
  if (Array.isArray(v)) {
    if (v.every(r => Array.isArray(r))) return '<div class="tbl"><table>' + v.map((r, i) => '<tr>' + r.map(c => (i ? '<td>' : '<th>') + tx(c) + (i ? '</td>' : '</th>')).join('') + '</tr>').join('') + '</table></div>';
    return '<ul>' + v.map(it => '<li>' + (typeof it === 'object' ? expVal(it) : tx(it)) + '</li>').join('') + '</ul>';
  }
  if (typeof v === 'object') {
    const hd = v.headers || v.header;
    if (Array.isArray(hd) && Array.isArray(v.rows)) return expVal([hd].concat(v.rows));
    return Object.keys(v).map(k => '<div><b>' + esc(k) + '</b>' + expVal(v[k]) + '</div>').join('');
  }
  return '';
}
function expObj(o) {
  if (!o) return '';
  if (typeof o === 'string') return expVal(o);
  return Object.keys(o).map(k => {
    if (k === 'title' && typeof o[k] === 'string') return '<div><b>' + tx(o[k]) + '</b></div>';
    const body = expVal(o[k]); if (!body) return ''; const lb = EXPL[k] != null ? EXPL[k] : k;
    return '<div>' + (lb ? '<b>' + esc(lb) + '</b>' : '') + body + '</div>';
  }).join('');
}
function modelHtml(model) {
  model = (model || []).filter(Boolean); if (!model.length) return '';
  return model.length === 1 ? '<div>' + tx(model[0]) + '</div>' : '<ol>' + model.map(m => '<li>' + tx(m) + '</li>').join('') + '</ol>';
}
/* 모범답안 전체(소문항 포함) */
function answerHtml(q) {
  const x = q.x; if (!x) return '';
  let h = '';
  if (x.subq && x.subq.length) h += x.subq.map(s => '<div><b>' + esc(s.label || '') + '</b> ' + modelHtml(s.model) + (s.calc ? '<div class="note">계산과정</div><div>' + tx(s.calc) + '</div>' : '') + '</div>').join('');
  if (x.model && x.model.length) h += modelHtml(x.model);
  return h ? '<div class="model"><b>모범답안</b>' + h + '</div>' : '';
}
/* 해설 블록(A·B 공용). part: 'all' | 'noanswer' */
function expBlock(q, part) {
  const x = q.x;
  let h = '';
  if (!x) return q.e ? '<div class="exp"><b>해설</b>' + mdx(q.e) + '</div>' : '';
  if (x.lawChanged) h += '<div class="banner">⚖ 법령 개정 확인: ' + tx(x.lawChanged.note || '') + (x.lawChanged.checked_at ? ' (' + esc(x.lawChanged.checked_at) + ' 확인)' : '') + '</div>';
  if (part !== 'b') h += answerHtml(q);
  if (x.calc && part !== 'b') h += '<div class="exp"><b>계산과정</b><div>' + tx(x.calc) + '</div></div>';
  const eo = expObj(x.exp); if (eo) h += '<div class="exp"><b>해설</b>' + eo + '</div>';
  if (x.mn && x.mn.length) h += '<div class="exp"><b>기억법</b><ul>' + x.mn.map(m => '<li>' + tx(m) + '</li>').join('') + '</ul></div>';
  h += figsHtml(x.fa, '정답 도면') + figsHtml(x.fx, '해설 그림');
  const th = THEORY.filter(t => t.near === q.id);
  if (th.length) h += '<div class="row">' + th.map(t => '<button class="th-go" data-th="' + esc(t.id) + '">📘 이론 정리: ' + esc(t.title) + '</button>').join('') + '</div>';
  if (x.rep && x.rep.length) h += '<p class="note" style="margin:0">반복 출제: ' + x.rep.map(esc).join(' · ') + '</p>';
  if (x.law && x.law.length) h += lawBlock(q);
  if (x.rv && x.rv.length) h += '<div class="banner">⚠ 원문 대조 필요: ' + x.rv.map(esc).join(' / ') + '</div>';
  return h;
}
function bindExp(root) {
  root.querySelectorAll('.th-go').forEach(b => b.onclick = () => go('theory', { th: b.dataset.th, back: S }));
  bindLaw(root);
}
/* 통계 막대 */
function brow(label, ok, n) {
  const p = n ? Math.round(ok / n * 100) : 0;
  return '<div class="brow"><span>' + esc(label) + '</span><span class="bar2"><i style="width:' + p + '%"></i></span><span>' + (n ? p + '% (' + ok + '/' + n + ')' : '-') + '</span></div>';
}
function stop() { if (tick) { clearInterval(tick); tick = null; } }
function go(v, extra) { stop(); S = Object.assign({ view: v }, extra || {}); render(); window.scrollTo(0, 0); }
