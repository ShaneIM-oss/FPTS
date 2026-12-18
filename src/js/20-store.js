/* ===== 풀이 기록 (A·B 공용) ===== */
/* P.s[id] 12칸: 0풀이 1맞힘 2마지막결과 3연속정답 4오답 5마지막오답시각 6마지막선택 7다음복습 8메모 9별표 10오답이력 11마지막풀이 */
const PAD = [0, 0, 0, 0, 0, 0, -1, 0, '', 0, [], 0];
function mig(o) {
  if (!o || typeof o !== 'object' || !o.s || typeof o.s !== 'object') o = Object.assign({}, o && typeof o === 'object' ? o : {}, { s: {} });
  if (!Array.isArray(o.h)) o.h = [];
  Object.keys(o.s).forEach(k => {
    let r = o.s[k];
    if (!Array.isArray(r)) { delete o.s[k]; return; }
    if (r.length < 5) { const t = r[0] || 0, c = r[1] || 0, l = r[2] ? 1 : 0; r = [t, c, l, l ? GRAD : 0, Math.max(t - c, l ? 0 : 1), 0, -1, l ? 0 : Date.now(), '', 0, [], 0]; }
    for (let i = r.length; i < 12; i++) r[i] = Array.isArray(PAD[i]) ? [] : PAD[i];
    if (!Array.isArray(r[10])) r[10] = [];
    o.s[k] = r;
  });
  ['bs', 'ans', 'syn', 'cx'].forEach(k => { if (!o[k] || typeof o[k] !== 'object' || Array.isArray(o[k])) o[k] = {}; });
  if (!Array.isArray(o.mh)) o.mh = [];
  if (o.mode !== 'A' && o.mode !== 'B') o.mode = 'B';
  return o;
}
let MEM = null, GHQ = false;
function load() { try { const s = localStorage.getItem(KEY); if (s) return mig(JSON.parse(s)); } catch (e) { } return mig(MEM); }
let P = load();
let SAVEWARN = false;
function save() {
  P.u = Date.now();
  let ok = true;
  try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { ok = false; MEM = P; }
  if (!ok && !SAVEWARN) { SAVEWARN = true; setTimeout(() => alert('브라우저 저장 공간이 부족해 기록을 IndexedDB에만 저장했습니다. 설정에서 백업(JSON)을 받아 두세요. 첨부 이미지가 많으면 오답노트에서 지울 수 있습니다.'), 0); }
  idbPut(P, KEY);
  if (!GHQ && typeof ghSchedule === 'function') ghSchedule();
}
const rec = q => P.s[q.id];
const isW = r => !!r && r[4] > 0 && r[3] < GRAD;
function dueEnd() { const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); }
const isDue = r => isW(r) && (r[7] || 0) <= dueEnd();
function record(q, ok, sel) {
  const r = P.s[q.id] || (P.s[q.id] = PAD.map(v => Array.isArray(v) ? [] : v)), now = Date.now();
  r[0]++; r[11] = now;
  if (ok) { r[1]++; r[2] = 1; r[3]++; if (r[4] > 0) r[7] = r[3] >= GRAD ? 0 : now + IV[Math.min(r[3], IV.length) - 1] * DAY; }
  else { r[2] = 0; r[3] = 0; r[4]++; r[5] = now; r[6] = (sel == null ? -1 : sel); r[7] = now + DAY; r[10].push([now, r[6]]); if (r[10].length > 5) r[10].shift(); }
}
function logMode(q, mode, ok) { P.mh.push([Date.now(), q.id, mode, ok ? 1 : 0]); if (P.mh.length > 2000) P.mh.splice(0, P.mh.length - 2000); }
/* A 기록 */
function recordA(q, sel) { const ok = sel === q.a - 1; record(q, ok, sel); logMode(q, 'A', ok); return ok; }
/* B 기록: 확정 점수가 배점과 같을 때만 맞음 */
function recordB(q, score, total, how, answer) {
  const full = total > 0 && Math.abs(score - total) < 1e-9;
  record(q, full, -1); logMode(q, 'B', full);
  const a = P.bs[q.id] || (P.bs[q.id] = []);
  a.push([Date.now(), Math.round(score * 10) / 10, total, how]); if (a.length > 10) a.splice(0, a.length - 10);
  if (answer) P.ans[q.id] = answer;
  return full;
}
function pushHist(name, mode, ok, n, m) { P.h.push({ t: Date.now(), name, mode, ok, n, m }); if (P.h.length > 100) P.h.shift(); }

/* 백업·복원 */
/* 백업 파일 = 풀이 기록 P + AI 답변(IndexedDB, 이미지 포함). AI 답변은 P에 넣지 않는다(localStorage 용량 보호) */
async function exportJSON() { P.b = Date.now(); save(); let ai = {}; try { ai = await aiExportAll(); } catch (e) { } dl(NS + '-progress-' + stamp() + '.json', JSON.stringify(Object.keys(ai).length ? Object.assign({}, P, { ai }) : P), 'application/json'); }
function mergeP(o) {
  o = mig(o);
  Object.keys(o.s).forEach(k => {
    const a = P.s[k], b = o.s[k]; if (!a) { P.s[k] = b; return; }
    const nb = (b[11] || 0) > (a[11] || 0), n = (nb ? b : a).slice();
    n[0] = Math.max(a[0], b[0]); n[1] = Math.max(a[1], b[1]); n[4] = Math.max(a[4], b[4]); n[5] = Math.max(a[5] || 0, b[5] || 0);
    n[8] = (nb ? b[8] : a[8]) || ''; n[9] = (nb ? b[9] : a[9]) ? 1 : 0; n[11] = Math.max(a[11] || 0, b[11] || 0);
    n[10] = a[10].concat(b[10]).sort((x, y) => x[0] - y[0]).filter((x, i, ar) => !i || x[0] !== ar[i - 1][0]).slice(-5);
    P.s[k] = n;
  });
  const seen = new Set(P.h.map(x => x.t)); o.h.forEach(x => { if (!seen.has(x.t)) P.h.push(x); }); P.h.sort((x, y) => x.t - y.t); P.h = P.h.slice(-100);
  Object.keys(o.bs).forEach(k => { const m = new Map(); (P.bs[k] || []).concat(o.bs[k] || []).forEach(x => { if (Array.isArray(x)) m.set(x[0], x); }); P.bs[k] = [...m.values()].sort((x, y) => x[0] - y[0]).slice(-10); });
  Object.keys(o.ans).forEach(k => { const a = P.ans[k], b = o.ans[k]; if (!a || ((b && b.t) || 0) > (a.t || 0)) P.ans[k] = b; });
  { const m = new Map(); P.mh.concat(o.mh).forEach(x => { if (Array.isArray(x)) m.set(x[0] + x[1] + x[2], x); }); P.mh = [...m.values()].sort((x, y) => x[0] - y[0]).slice(-2000); }
  Object.keys(o.syn).forEach(k => { const a = P.syn[k] || (P.syn[k] = {}); Object.keys(o.syn[k] || {}).forEach(l => { a[l] = [...new Set((a[l] || []).concat(o.syn[k][l] || []))]; }); });
  Object.keys(o.cx).forEach(k => { const b = o.cx[k], a = P.cx[k]; if (Array.isArray(b) && (!Array.isArray(a) || (+b[1] || 0) > (+a[1] || 0))) P.cx[k] = [b[0] ? 1 : 0, +b[1] || 0]; });
  if (o.b && (!P.b || o.b > P.b)) P.b = o.b;
}
function bkBanner() {
  const n = Object.keys(P.s).length; if (!n) return '';
  const d = P.b ? Math.floor((Date.now() - P.b) / DAY) : null; if (d !== null && d < 7) return '';
  return '<div class="banner">' + (d === null ? '아직 백업하지 않았습니다.' : '마지막 백업이 ' + d + '일 전입니다.') + ' 브라우저 데이터를 지우면 기록이 사라질 수 있습니다. <button id="b-bk">지금 백업(JSON)</button></div>';
}

/* 이어서 풀기(세션) */
const SKEY = NS + '.sess.v1';
function sessAll() { const a = lsGet(SKEY, []); return Array.isArray(a) ? a : []; }
function sessPut(a) { lsSet(SKEY, a); }
function sessDel(k) { sessPut(sessAll().filter(x => x.k !== k)); }
function sessSave() {
  if (S.view !== 'quiz' || S.finished || !S.items || S.items.length < 2) return;
  const o = { k: S.title, ids: S.items.map(q => q.id), i: S.i, ans: S.mode === 'A' ? S.ans : S.items.map(() => null), done: S.done, sc: S.sc || null, title: S.title, kind: S.kind, modId: S.modId, limit: S.limit, mode: S.mode, el: Math.floor((Date.now() - S.start) / 1000), t: Date.now() };
  sessPut([o].concat(sessAll().filter(x => x.k !== o.k)).slice(0, 6));
}
function sessResume(k) {
  const o = sessAll().find(x => x.k === k); if (!o) return;
  const keep = o.ids.map((id, i) => i).filter(i => QM[o.ids[i]] && canM(QM[o.ids[i]], o.mode || 'A'));
  if (!keep.length) { sessDel(k); render(); return; }
  startQuiz(keep.map(i => QM[o.ids[i]]), o.title, o.kind, o.modId, o.limit, o.mode || 'A', {
    i: Math.max(0, keep.indexOf(o.i)), ans: keep.map(i => o.ans && o.ans[i] != null ? o.ans[i] : null), done: keep.map(i => !!(o.done && o.done[i])), sc: keep.map(i => o.sc ? o.sc[i] : null), el: o.el || 0
  });
}
function sessRow(o) {
  const n = o.ids.length, sv = (o.done || []).filter(Boolean).length;
  return '<div class="resume"><span><b>' + esc(o.title) + '</b> <span class="tag">' + (o.mode === 'B' ? 'B 필답형' : 'A 객관식') + '</span><br><span class="note">' + (o.i + 1) + ' / ' + n + '번째에서 멈춤 · ' + (o.kind === 'exam' ? '남은 시간 ' + fmt(o.limit - o.el) : '푼 문항 ' + sv) + ' · ' + ftime(o.t) + '</span></span><span class="row"><button class="primary rs-go" data-k="' + esc(o.k) + '">이어서 풀기</button><button class="rs-del" data-k="' + esc(o.k) + '">삭제</button></span></div>';
}
function bindSess(root) {
  root.querySelectorAll('.rs-go').forEach(b => b.onclick = () => sessResume(b.dataset.k));
  root.querySelectorAll('.rs-del').forEach(b => b.onclick = () => { if (confirm('저장된 진행 위치를 삭제할까요?')) { sessDel(b.dataset.k); render(); } });
}
