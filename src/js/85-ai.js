/* ===== AI 해설 요청 · AI 채점 보조 (Claude · Gemini · ChatGPT) — v8 호출 방식 재사용 ===== */
const AIS = [
  { k: 'c', name: 'Claude', def: 'claude-opus-5-5', keyUrl: 'https://console.anthropic.com/settings/keys' },
  { k: 'g', name: 'Gemini', def: 'gemini-4-argon', keyUrl: 'https://aistudio.google.com/apikey' },
  { k: 'o', name: 'ChatGPT', def: 'gpt-6-astra', keyUrl: 'https://platform.openai.com/api-keys' }];
const AIK = k => AIS.find(a => a.k === k);
const ACKEY = NS + '.ai.cfg', AIPFX = 'ai:' + NS + ':', SIBS = ['sobangE', 'gasgisa', 'sanan', 'suzil', 'wiheom'];
function acLoad() {
  const o = lsGet(ACKEY, {}); o.keys = o.keys || {}; o.models = o.models || {};
  if (!Object.values(o.keys).some(Boolean)) for (const sb of SIBS) { const p = lsGet(sb + '.ai.cfg', null); if (p && p.keys && Object.values(p.keys).some(Boolean)) { o.keys = Object.assign({}, p.keys); o.models = Object.assign({}, p.models || {}, o.models); o.from = sb; break; } }
  return o;
}
let AC = acLoad();
function acSave() { lsSet(ACKEY, AC); }
const aiKeys = () => AIS.filter(a => (AC.keys[a.k] || '').trim());
async function aiFetch(url, opt) {
  const r = await fetch(url, opt); let j = null; try { j = await r.json(); } catch (e) { }
  if (!r.ok) { const e = new Error(j && j.error ? (j.error.message || JSON.stringify(j.error)) : 'HTTP ' + r.status); e.status = r.status; throw e; }
  return j;
}
async function callAI(k, prompt, im) {
  im = (im || []).filter(x => IMGRE.test(x.u));
  const sp = u => { const m = u.match(/^data:([^;]+);base64,(.*)$/); return { t: m[1], d: m[2] }; };
  const key = (AC.keys[k] || '').trim(), model = (AC.models[k] || AIK(k).def).trim().replace(/^models\//, '');
  if (!key) throw new Error('API 키가 없습니다.');
  if (k === 'c') {
    const content = [].concat(...im.map(x => { const p = sp(x.u); return [{ type: 'text', text: x.label + ':' }, { type: 'image', source: { type: 'base64', media_type: p.t, data: p.d } }]; }), [{ type: 'text', text: prompt }]);
    const j = await aiFetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model, max_tokens: 4096, messages: [{ role: 'user', content }] }) });
    return { x: (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim(), m: j.model || model };
  }
  if (k === 'o') {
    const j = await aiFetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', 'authorization': 'Bearer ' + key }, body: JSON.stringify({ model, messages: [{ role: 'user', content: im.length ? [].concat(...im.map(x => [{ type: 'text', text: x.label + ':' }, { type: 'image_url', image_url: { url: x.u } }]), [{ type: 'text', text: prompt }]) : prompt }] }) });
    return { x: String((((j.choices || [])[0] || {}).message || {}).content || '').trim(), m: j.model || model };
  }
  const j = await aiFetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ role: 'user', parts: [].concat(...im.map(x => { const p = sp(x.u); return [{ text: x.label + ':' }, { inline_data: { mime_type: p.t, data: p.d } }]; }), [{ text: prompt }]) }] }) });
  const c = (j.candidates || [])[0]; return { x: (c && c.content && c.content.parts || []).map(p => p.thought ? '' : (p.text || '')).join('').trim(), m: j.modelVersion || model };
}
function qText(q) {
  const x = q.x || {};
  let s = plain(q.q);
  if (x.subq && x.subq.length) s += '\n' + x.subq.map(u => (u.label || '') + ' ' + plain(u.text || '') + (u.points ? ' (' + u.points + '점)' : '')).join('\n');
  if (canA(q) && !q.x) s += '\n' + q.o.map((o, i) => MARK[i] + ' ' + plain(o)).join('\n');
  if (x.points) s += '\n[배점 ' + x.points + '점]';
  return s;
}
function modelText(q) {
  const x = q.x; if (!x) return canA(q) ? '정답: ' + MARK[q.a - 1] : '';
  const L = [];
  (x.subq || []).forEach(u => L.push((u.label || '') + ' ' + (u.model || []).map(plain).join(' / ') + (u.calc ? ' [계산과정] ' + plain(u.calc) : '')));
  if (x.model && x.model.length) L.push(x.model.map(plain).join(' / '));
  if (x.calc) L.push('[계산과정] ' + plain(x.calc));
  return L.join('\n');
}
function aiImgsOf(q) { return (q.qi || []).map((u, i) => ({ u, label: '문제 그림 ' + (i + 1) })).concat(((q.x && q.x.fa) || []).map((u, i) => ({ u, label: '정답 도면 ' + (i + 1) }))); }
function aiPrompt(q) {
  return '다음은 한국산업인력공단 소방설비기사(전기분야) 실기(필답형) 기출문제와 교재의 모범답안입니다. 풀이 과정과 근거(관련 공식·NFPC/NFTC·법령 조항)를 한국어로 간결하게 설명하고, 모범답안에 의심스러운 점이 있으면 지적해 주세요. 수식은 LaTeX($…$)로 써도 됩니다.\n\n[문제]\n' + qText(q) + '\n\n[모범답안]\n' + modelText(q) + (aiImgsOf(q).length ? '\n\n※ 그림 ' + aiImgsOf(q).length + '장을 함께 보냅니다.' : '');
}
/* ===== AI 답변 보기 — 문제 자동 복사 → 웹 AI로 보내기, 받은 답(텍스트·이미지) 보관·수정 ===== */
const ASRC = { c: { name: 'Claude', col: '#d97757' }, g: { name: 'Gemini', col: '#4285f4' }, o: { name: 'ChatGPT', col: '#10a37f' }, e: { name: '기타', col: '#8a8f98' } };
function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 3000);
}
/* 클립보드 복사 — 첫 호출은 클릭 직후 동기적으로 시작해야 브라우저가 허용한다 */
async function aiCopy(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) { }
  const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { } ta.remove(); return ok;
}
/* 그림을 PNG로 클립보드에 — 안 되면 내려받기 */
async function aiCopyImg(u, name) {
  const png = new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0); c.toBlob(b => b ? res(b) : rej(new Error('png')), 'image/png'); };
    im.onerror = () => rej(new Error('img')); im.src = u;
  });
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); return true; }
  catch (e) { try { const b = await png, a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name + '.png'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } catch (e2) { } return false; }
}
async function aiLoad(id) { return AIN.aiNorm(await idbGet(AIPFX + id)); }
function aiStore(id, rec) { return idbPut(rec, AIPFX + id); }
const aiNewId = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function aiBlock(q) {
  return '<div class="ai noprint" data-aiq="' + esc(q.id) + '"><div class="row"><button class="ai-open">🤖 AI 답변 보기<span class="ai-n"></span></button></div><div class="ai-pane" hidden></div></div>';
}
function aiItemHtml(it) {
  const s = ASRC[it.src] || ASRC.e;
  return '<div class="ai-item" data-id="' + esc(it.id) + '" style="border-left-color:' + s.col + '"><div class="ai-ih"><b>' + s.name + '</b><span class="note">' + (it.m ? esc(it.m) + ' · ' : '') + (it.via === 'api' ? '앱에서 받음 · ' : '') + ftime(it.u || it.t) + (it.u > it.t + 1000 ? ' 수정' : '') + '</span><span class="row"><button class="ai-ed">수정</button><button class="ai-del danger">삭제</button></span></div>'
    + (it.x ? '<div class="ai-x">' + mdx(it.x) + '</div>' : '') + figsHtml(it.img, s.name + ' 답변 이미지') + '</div>';
}
function aiFormHtml(it, st) {
  const e = it || { id: '', src: st.src || AC.pref || 'c', x: '' }, d = st.draft || {};
  const src = d.src || e.src, x = d.x != null ? d.x : e.x;
  return '<div class="ai-form" data-id="' + esc(e.id) + '"><b>' + (it ? '답변 수정' : '답변 추가') + '</b><label>출처<select class="af-src">' + Object.keys(ASRC).map(k => '<option value="' + k + '"' + (k === src ? ' selected' : '') + '>' + ASRC[k].name + '</option>').join('') + '</select></label>'
    + '<label>답변 텍스트<textarea class="af-x" rows="8" placeholder="AI가 준 답을 붙여 넣으세요. 수식은 $…$, 표·목록 마크다운이 그대로 보입니다.">' + esc(x) + '</textarea></label>'
    + '<div class="af-imgs"></div><div class="af-drop" tabindex="0"><button class="af-pick">이미지 파일 선택</button><span class="note">또는 이 칸을 누르고 Ctrl+V(캡처 붙여넣기) · 끌어다 놓기</span><input type="file" class="af-file" accept="image/*" multiple hidden></div>'
    + '<div class="row"><button class="primary af-save">저장</button><button class="af-cancel">취소</button></div></div>';
}
function aiPaneHtml(q, rec, st) {
  const fig = aiImgsOf(q), live = AIN.aiLive(rec);
  let h = '<div class="ai-send"><span class="note ai-msg">' + (st.copied ? '✓ 문제를 복사했습니다. 보낼 AI를 누르면 새 탭이 열립니다(Gemini는 입력칸에 Ctrl+V).' : '보낼 AI를 누르면 문제를 복사하고 새 탭을 엽니다.') + '</span>'
    + '<div class="row">' + ['c', 'g', 'o'].map(k => '<button class="ai-go" data-k="' + k + '" style="border-color:' + ASRC[k].col + ';color:' + ASRC[k].col + '">' + ASRC[k].name + '로 보내기 ↗</button>').join('') + '</div>'
    + '<div class="row"><button class="ai-cp">문제 다시 복사</button>' + fig.map((f, i) => '<button class="ai-cpi" data-i="' + i + '">' + esc(f.label) + ' 복사</button>').join('') + '</div>';
  if (aiKeys().length) h += '<div class="row"><span class="note">API 키로 앱에서 바로 받기</span>' + aiKeys().map(a => '<button class="ai-ask" data-k="' + a.k + '">' + a.name + '</button>').join('') + '</div>';
  h += '<textarea class="ai-q" rows="6" readonly' + (st.copied ? ' hidden' : '') + ' aria-label="AI에 보낼 문제 글">' + esc(aiPrompt(q)) + '</textarea></div>';
  h += '<div class="ai-list">' + (live.length ? live.map(it => st.edit === it.id ? aiFormHtml(it, st) : aiItemHtml(it)).join('') : '<p class="note">저장한 AI 답변이 없습니다. 받은 답을 [+ 답변 추가]로 붙여 넣으세요.</p>') + '</div>';
  h += st.edit === 'new' ? aiFormHtml(null, st) : st.edit ? '' : '<div class="row"><button class="ai-add primary">+ 답변 추가</button></div>';
  return h;
}
function bindAI(root, q) {
  const box = root.querySelector('.ai[data-aiq="' + q.id + '"]'); if (!box || box.dataset.b) return; box.dataset.b = 1;
  const pane = box.querySelector('.ai-pane'), ob = box.querySelector('.ai-open'), st = { edit: null, imgs: [], copied: false, draft: null, src: null };
  let rec = { v: 2, list: [] };
  const cnt = () => { const n = AIN.aiLive(rec).length; box.querySelector('.ai-n').textContent = n ? ' (' + n + ')' : ''; };
  aiLoad(q.id).then(r => { rec = r; cnt(); });
  const put = async () => { if (!(await aiStore(q.id, rec))) alert('AI 답변을 저장하지 못했습니다(저장 공간 부족 등).'); };
  const draw = () => {
    const f = pane.querySelector('.ai-form'); st.draft = f ? { x: f.querySelector('.af-x').value, src: f.querySelector('.af-src').value } : null;
    pane.innerHTML = aiPaneHtml(q, rec, st); wire(); cnt();
  };
  const edit = id => { st.edit = id; st.draft = null; const it = rec.list.find(x => x.id === id); st.imgs = it ? it.img.slice() : []; pane.innerHTML = aiPaneHtml(q, rec, st); wire(); const ta = pane.querySelector('.af-x'); if (ta) ta.focus(); };
  ob.onclick = async () => {
    if (!pane.hidden) { pane.hidden = true; ob.firstChild.textContent = '🤖 AI 답변 보기'; return; }
    const cp = aiCopy(aiPrompt(q));
    rec = await aiLoad(q.id); st.copied = await cp;
    toast(st.copied ? '문제를 복사했습니다 — AI 입력칸에 붙여 넣으세요' : '자동 복사가 막혔습니다 — 아래 문제 글을 직접 복사하세요');
    pane.hidden = false; ob.firstChild.textContent = 'AI 답변 닫기'; draw();
    if (!st.copied) pane.querySelector('.ai-q').select();
  };
  function wire() {
    pane.querySelectorAll('.ai-go').forEach(b => b.onclick = () => {
      const k = b.dataset.k, t = aiPrompt(q), w = AIN.aiWebUrl(k, t), nm = ASRC[k].name;
      aiCopy(t).then(ok => { st.copied = st.copied || ok; });
      const win = window.open(w.url, '_blank'); if (win) win.opener = null;
      const figs = aiImgsOf(q).length ? ' 그림은 [그림 복사] 후 붙여 넣으세요.' : '';
      const msg = win ? (w.filled ? nm + '에 문제를 채워 열었습니다.' : nm + '를 열었습니다 — 입력칸에 Ctrl+V로 붙여 넣으세요.') + figs : '새 탭이 막혔습니다 — 아래 링크로 여세요.';
      toast(msg); st.src = k;
      pane.querySelector('.ai-msg').innerHTML = esc(msg) + (win ? '' : ' <a href="' + esc(w.url) + '" target="_blank" rel="noopener">' + nm + ' 열기 ↗</a>') + ' 답을 받으면 아래 [+ 답변 추가]로 붙여 넣으세요.';
    });
    const cp = pane.querySelector('.ai-cp'); if (cp) cp.onclick = async () => { const ok = await aiCopy(aiPrompt(q)); toast(ok ? '문제를 복사했습니다' : '복사하지 못했습니다 — 아래 글을 직접 복사하세요'); if (!ok) { const ta = pane.querySelector('.ai-q'); ta.hidden = false; ta.select(); } };
    pane.querySelectorAll('.ai-cpi').forEach(b => b.onclick = async () => { const f = aiImgsOf(q)[+b.dataset.i]; const ok = await aiCopyImg(f.u, q.id + ' ' + f.label); toast(ok ? f.label + '을(를) 복사했습니다 — AI 입력칸에 Ctrl+V' : '그림 복사가 안 되는 브라우저라 파일로 내려받았습니다 — AI 화면에 첨부하세요'); });
    pane.querySelectorAll('.ai-ask').forEach(b => b.onclick = async () => {
      b.disabled = true; const old = b.textContent; b.textContent = old + ' …';
      try { const r = await callAI(b.dataset.k, aiPrompt(q), aiImgsOf(q)); const now = Date.now(); rec.list.push({ id: aiNewId(), src: b.dataset.k, m: r.m, via: 'api', x: r.x, img: [], t: now, u: now, del: 0 }); await put(); draw(); }
      catch (e) { alert(AIK(b.dataset.k).name + ' 호출 실패: ' + (e.message || e)); b.disabled = false; b.textContent = old; }
    });
    const add = pane.querySelector('.ai-add'); if (add) add.onclick = () => edit('new');
    pane.querySelectorAll('.ai-item').forEach(el => {
      const id = el.dataset.id;
      el.querySelector('.ai-ed').onclick = () => edit(id);
      el.querySelector('.ai-del').onclick = async () => {
        if (!confirm('이 AI 답변을 삭제할까요? (되돌릴 수 없습니다)')) return;
        const it = rec.list.find(x => x.id === id); if (!it) return;
        Object.assign(it, { del: 1, x: '', img: [], u: Date.now() }); await put(); draw(); toast('삭제했습니다');
      };
    });
    const f = pane.querySelector('.ai-form'); if (f) wireForm(f);
  }
  function drawImgs(f) {
    const w = f.querySelector('.af-imgs');
    w.innerHTML = st.imgs.map((u, i) => '<span class="af-im"><img src="' + u + '" alt="답변 이미지 ' + (i + 1) + '"><button class="af-rm" data-i="' + i + '" aria-label="이미지 ' + (i + 1) + ' 빼기">✕</button></span>').join('');
    w.querySelectorAll('.af-rm').forEach(b => b.onclick = () => { st.imgs.splice(+b.dataset.i, 1); drawImgs(f); });
  }
  async function addFiles(f, files) {
    let bad = 0;
    for (const file of files) {
      if (!/^image\//.test(file.type)) { bad++; continue; }
      const d = await shrinkImg(await readFile(file, true), 1400, 0.85); if (d) st.imgs.push(d); else bad++;
    }
    drawImgs(f); if (bad) toast('이미지가 아닌 파일 ' + bad + '개는 건너뛰었습니다');
  }
  function wireForm(f) {
    drawImgs(f);
    const fi = f.querySelector('.af-file');
    f.querySelector('.af-pick').onclick = () => fi.click();
    fi.onchange = () => { addFiles(f, [...fi.files]); fi.value = ''; };
    f.addEventListener('paste', e => {
      const items = [...((e.clipboardData && e.clipboardData.items) || [])], files = items.filter(i => i.kind === 'file' && /^image\//.test(i.type)).map(i => i.getAsFile()).filter(Boolean);
      if (!files.length) return;
      const hasText = items.some(i => i.kind === 'string' && i.type === 'text/plain');
      if (!(hasText && e.target.classList.contains('af-x'))) e.preventDefault();
      addFiles(f, files);
    });
    const dz = f.querySelector('.af-drop');
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('over'));
    dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); addFiles(f, [...(e.dataTransfer.files || [])]); });
    f.querySelector('.af-cancel').onclick = () => { st.edit = null; st.draft = null; st.imgs = []; pane.innerHTML = aiPaneHtml(q, rec, st); wire(); };
    f.querySelector('.af-save').onclick = async () => {
      const x = f.querySelector('.af-x').value.trim(), src = f.querySelector('.af-src').value;
      if (!x && !st.imgs.length) { toast('답변 텍스트나 이미지를 넣어 주세요'); f.querySelector('.af-x').focus(); return; }
      const now = Date.now();
      if (st.edit === 'new') rec.list.push({ id: aiNewId(), src, m: '', via: 'web', x, img: st.imgs.slice(), t: now, u: now, del: 0 });
      else { const it = rec.list.find(o => o.id === st.edit); if (it) Object.assign(it, { src, x, img: st.imgs.slice(), u: now }); }
      await put(); st.edit = null; st.draft = null; st.imgs = []; pane.innerHTML = aiPaneHtml(q, rec, st); wire(); cnt(); toast('AI 답변을 저장했습니다');
    };
  }
}
/* 백업 파일에 AI 답변 포함 · 복원 시 합치기 */
async function aiExportAll() {
  const out = {};
  for (const k of await idbKeys(AIPFX)) { const r = AIN.aiNorm(await idbGet(k)); if (r.list.length) out[k.slice(AIPFX.length)] = r; }
  return out;
}
async function aiImport(o) {
  if (!o || typeof o !== 'object') return 0; let n = 0;
  for (const id of Object.keys(o)) { const m = AIN.aiMergeRec(await idbGet(AIPFX + id), o[id]); if (m.list.length) { await aiStore(id, m); if (AIN.aiLive(m).length) n++; } }
  return n;
}
/* 7.4 AI 채점 보조 — 참고 의견만. 기록은 사용자가 확정한 점수 */
async function aiGrade(q, a, box) {
  const ks = aiKeys(); if (!ks.length) { alert('설정에서 AI API 키를 먼저 넣으세요.'); return; }
  const k = (AC.pref && AC.keys[AC.pref]) ? AC.pref : ks[0].k;
  const us = SG.unitsOf(q);
  const mine = us.map(u => { const v = a.u[u.k] || {}; return (u.label || '답') + ' (' + u.points + '점): ' + [v.calcTxt ? '계산과정 ' + v.calcTxt : '', v.val ? '답 ' + v.val + ' ' + (v.unit || '') : '', (v.lines || []).filter(Boolean).map((l, i) => (i + 1) + '. ' + l).join(' '), v.text || '', (v.img || []).length ? '(답안 사진 첨부)' : ''].filter(Boolean).join(' / '); }).join('\n');
  const prompt = '소방설비기사(전기) 실기 채점자로서 아래 수험자 답안을 모범답안과 비교해 소문항별 득점 의견을 주세요. 실제 시험 기준: 계산문제는 계산과정이 없거나 틀리면 0점, 단위 누락 시 오답, 나열형은 요구 가지 수까지만 채점. 형식: 각 줄에 "라벨: 득점/배점 — 이유". 마지막 줄에 "합계: X/Y".\n\n[문제]\n' + qText(q) + '\n\n[모범답안]\n' + modelText(q) + '\n\n[수험자 답안]\n' + mine;
  const im = aiImgsOf(q); us.forEach(u => ((a.u[u.k] || {}).img || []).forEach((d, i) => im.push({ u: d, label: '수험자 답안 사진 ' + (u.label || '') + ' ' + (i + 1) })));
  box.hidden = false; box.innerHTML = '<span class="note">' + AIK(k).name + ' 채점 의견 요청 중…</span>';
  try { const r = await callAI(k, prompt, im); box.innerHTML = '<div class="aitxt"><b>AI 채점 의견 (참고)</b> <span class="note">' + esc(r.m) + ' · 기록에는 내가 확정한 점수만 반영</span>\n' + tx(r.x) + '</div>'; }
  catch (e) { box.innerHTML = '<span class="note">AI 호출 실패: ' + esc(e.message || e) + '</span>'; }
}
function aiSettings() {
  return '<div class="panel"><h2>AI (선택)</h2><p class="note" style="margin:0">풀이 후 [🤖 AI 답변 보기]의 [앱에서 바로 받기]와 B 채점의 [AI 채점 의견]에 씁니다. 키가 없어도 웹 AI로 보내기·답변 보관은 됩니다. 키는 이 기기의 브라우저에만 저장되고 백업·동기화에 들어가지 않습니다.' + (AC.from ? ' (다른 기출 앱(' + esc(AC.from) + ')의 키를 불러왔습니다)' : '') + '</p>'
    + AIS.map(a => '<div class="row"><label>' + a.name + ' API 키<input type="password" class="ak" data-k="' + a.k + '" autocomplete="off" value="' + esc(AC.keys[a.k] || '') + '" style="min-width:16em"></label><label>모델<input type="text" class="am" data-k="' + a.k + '" value="' + esc(AC.models[a.k] || '') + '" placeholder="' + a.def + '"></label><a href="' + a.keyUrl + '" target="_blank" rel="noopener" class="note">키 발급 ↗</a></div>').join('')
    + '<label>채점 의견·답변 추가 기본 출처<select id="a-pref">' + AIS.map(a => '<option value="' + a.k + '">' + a.name + '</option>').join('') + '</select></label></div>';
}
function bindAISettings() {
  $app.querySelectorAll('.ak').forEach(i => i.onchange = () => { AC.keys[i.dataset.k] = i.value.trim(); acSave(); });
  $app.querySelectorAll('.am').forEach(i => i.onchange = () => { AC.models[i.dataset.k] = i.value.trim(); acSave(); });
  $('a-pref').value = AC.pref || 'c'; $('a-pref').onchange = e => { AC.pref = e.target.value; acSave(); };
}
