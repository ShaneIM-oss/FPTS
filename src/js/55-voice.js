/* ===== B 필답형 음성 입력 (Web Speech API, ko-KR) ===== */
const SRC_ = window.SpeechRecognition || window.webkitSpeechRecognition;
const micSupported = () => !!SRC_;
let MIC = null; /* 듣는 중: {rec, sel, view, idx, k, f, mode, interim} — 화면이 다시 그려져도 식별자로 칸을 다시 찾는다 */
const MICF = { calcTxt: 'text', text: 'text', val: 'num', unit: 'unit' };
const micErr = { 'not-allowed': '마이크 권한이 막혀 있습니다 — 주소창 왼쪽 아이콘에서 마이크를 허용하세요', 'service-not-allowed': '이 브라우저에서 음성 인식을 쓸 수 없습니다', network: '음성 인식에 인터넷 연결이 필요합니다', 'no-speech': '말소리를 듣지 못했습니다', 'audio-capture': '마이크를 찾지 못했습니다' };
function micStop() {
  if (!MIC) return; const m = MIC; MIC = null;
  try { m.rec.onend = null; m.rec.abort(); } catch (e) { }
  micUi();
}
/* 화면 전환·다른 문항으로 이동하면 멈춘다 (render 시작 시 호출) */
function micGuard() { if (MIC && (S.view !== MIC.view || (S.view === 'quiz' && S.i !== MIC.idx))) micStop(); }
function micRoot() { return MIC ? document.querySelector(MIC.sel) : null; }
function micField(root, k, f) { return root && root.querySelector('.bi[data-k="' + k + '"][data-f="' + f + '"]'); }
function micUi() {
  document.querySelectorAll('.micb').forEach(b => {
    const on = !!MIC && b.dataset.k === MIC.k && b.dataset.f === MIC.f && b.dataset.sel === MIC.sel;
    b.setAttribute('aria-pressed', on); b.classList.toggle('on', on);
    b.textContent = b.dataset.f === 'lines' ? (on ? '⏹ 그만 듣기' : '🎤 줄마다 말하기') : (on ? '⏹' : '🎤');
  });
  document.querySelectorAll('.micst').forEach(x => x.remove());
  if (!MIC) return;
  const b = document.querySelector('.micb.on'); if (!b) return;
  const st = document.createElement('div'); st.className = 'micst'; st.setAttribute('role', 'status');
  st.textContent = '🎙 듣는 중… ' + (MIC.mode === 'lines' ? '(한 가지 말하고 잠깐 쉬거나 "다음") ' : '') + (MIC.interim || '');
  (b.closest('.micbox') || b.parentNode).after(st);
}
/* 이번 듣기 구간(세션)의 확정 글자 전체를 칸에 "다시 쓴다" — Android가 누적 결과를 반복해 보내도 중복되지 않는다 */
function micPut(full) {
  let root = micRoot(); if (!root) { micStop(); return; }
  const m = MIC, fire = el => el.dispatchEvent(new Event('input', { bubbles: true }));
  if (m.mode === 'lines') {
    (m.filled || []).forEach(el => { if (el.isConnected) { el.value = ''; fire(el); } });
    m.filled = [];
    const empty = r => [...r.querySelectorAll('.bi[data-f="lines"][data-k="' + m.k + '"]')].find(x => !x.disabled && !x.value.trim());
    for (const part of VO.voSplit(full)) {
      root = micRoot(); let el = root && empty(root);
      if (!el) { const add = root && root.querySelector('.addln[data-k="' + m.k + '"]'); if (!add) break; add.click(); root = micRoot(); el = root && empty(root); }
      if (!el) break;
      el.value = part; m.filled.push(el); fire(el);
    }
    return;
  }
  const el = micField(root, m.k, m.f); if (!el || el.disabled) { micStop(); return; }
  if (m.mode === 'num') { const r = VO.voNum(full); el.value = r.s; if (!r.ok) toast('숫자로 바꾸지 못했습니다 — "' + full + '" 확인하세요'); }
  else if (m.mode === 'unit') el.value = VO.voUnit(full);
  else {
    if (m.pre == null) { /* 첫 확정 때 삽입 위치를 한 번만 정한다 */
      const pos = document.activeElement === el && el.selectionStart != null ? el.selectionStart : el.value.length;
      m.pre = el.value.slice(0, pos); m.post = el.value.slice(pos);
      m.sep = m.pre && !/\s$/.test(m.pre) ? ' ' : '';
    }
    el.value = m.pre + m.sep + full + m.post;
    const c = (m.pre + m.sep + full).length; try { el.setSelectionRange(c, c); } catch (e) { }
  }
  fire(el);
}
/* 확정 결과 하나를 받는다: 이전 확정 조각의 누적판이면 교체, 새 문장이면 이어 붙임 */
function micFinal(f) {
  const r = VO.voMerge(MIC.segs, f); if (!r.changed) return;
  MIC.segs = r.segs; micPut(r.segs.join(' '));
}
function micStart(t) {
  micStop();
  let rec;
  try { rec = new SRC_(); } catch (e) { toast('음성 인식을 시작하지 못했습니다'); return; }
  rec.lang = 'ko-KR'; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
  MIC = Object.assign({ rec, interim: '', segs: [] }, t);
  rec.onresult = e => {
    if (!MIC || MIC.rec !== rec) return;
    let intr = '';
    for (let j = e.resultIndex; j < e.results.length; j++) {
      const r = e.results[j], tr = r[0].transcript;
      if (r.isFinal) { if (MIC && MIC.rec === rec && tr.trim()) micFinal(tr.trim()); } /* 결과마다 따로 병합 — 한 이벤트에 누적본이 여러 개 와도 중복되지 않게 */
      else intr += tr;
    }
    if (!MIC || MIC.rec !== rec) return;
    MIC.interim = intr;
    if (MIC) micUi();
  };
  rec.onerror = e => { const msg = micErr[e.error]; if (msg) toast(msg); };
  rec.onend = () => { if (MIC && MIC.rec === rec) { MIC = null; micUi(); } };
  try { rec.start(); } catch (e) { MIC = null; toast('음성 인식을 시작하지 못했습니다'); micUi(); return; }
  if (!CFG.voiceSeen) { CFG.voiceSeen = 1; cfgSave(); toast('말한 내용은 브라우저 제조사 서버에서 글자로 바뀝니다(인터넷 필요). 🎤를 다시 누르면 멈춥니다.'); }
  micUi();
}
/* B 답안 칸에 🎤 버튼 붙이기 — bindB 끝에서 호출 */
function micAttach(root, idx) {
  if (!micSupported() || !CFG.voice || !root) return;
  const sel = root.closest('details[data-ri]') ? 'details[data-ri="' + idx + '"] .rb' : '.qp';
  const t0 = { sel, view: S.view, idx };
  const mk = (k, f, label) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'micb'; b.dataset.k = k; b.dataset.f = f; b.dataset.sel = sel;
    b.setAttribute('aria-label', label); b.title = label;
    b.addEventListener('mousedown', e => e.preventDefault()); /* 커서 위치를 지키려고 입력칸 포커스를 뺏지 않는다 */
    b.onclick = () => { if (MIC && MIC.k === k && MIC.f === f && MIC.sel === sel) micStop(); else micStart(Object.assign({ k, f, mode: f === 'lines' ? 'lines' : MICF[f] }, t0)); };
    return b;
  };
  root.querySelectorAll('.bi').forEach(el => {
    const f = el.dataset.f; if (!MICF[f] || el.disabled || el.closest('.micbox')) return;
    const box = document.createElement('div'); box.className = 'micbox'; el.before(box); box.append(el, mk(el.dataset.k, f, '음성으로 입력'));
  });
  root.querySelectorAll('.addln').forEach(a => a.after(mk(a.dataset.k, 'lines', '줄마다 음성으로 입력')));
  micUi();
}
