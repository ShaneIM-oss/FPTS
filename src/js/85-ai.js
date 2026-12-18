/* ===== AI 해설 요청 · AI 채점 보조 (Claude · Gemini · ChatGPT) — v8 호출 방식 재사용 ===== */
const AIS = [
  { k: 'c', name: 'Claude', def: 'claude-opus-5-5', keyUrl: 'https://console.anthropic.com/settings/keys', web: t => 'https://claude.ai/new?q=' + encodeURIComponent(t) },
  { k: 'g', name: 'Gemini', def: 'gemini-4-argon', keyUrl: 'https://aistudio.google.com/apikey', web: () => 'https://gemini.google.com/app' },
  { k: 'o', name: 'ChatGPT', def: 'gpt-6-astra', keyUrl: 'https://platform.openai.com/api-keys', web: t => 'https://chatgpt.com/?q=' + encodeURIComponent(t) }];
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
function aiBlock(q) {
  return '<div class="ai noprint" data-aiq="' + esc(q.id) + '"><div class="row" style="align-items:center"><b style="font-size:.88rem">AI에게 묻기</b>' + (aiKeys().length ? aiKeys().map(a => '<button class="ai-ask" data-k="' + a.k + '">' + a.name + '</button>').join('') : '<span class="note">설정에서 API 키를 넣으면 앱 안에서 답을 받습니다.</span>') + '<button class="ai-web">웹에서 묻기(질문 복사)</button></div><div class="ai-out"></div></div>';
}
function aiShow(box, rec_) { box.querySelector('.ai-out').innerHTML = Object.keys(rec_ || {}).filter(k => AIK(k) && rec_[k] && rec_[k].x).map(k => '<div class="aitxt"><b>' + AIK(k).name + '</b> <span class="note">' + esc(rec_[k].m || '') + ' · ' + ftime(rec_[k].t) + '</span>\n' + tx(rec_[k].x) + '</div>').join(''); }
function bindAI(root, q) {
  const box = root.querySelector('.ai[data-aiq="' + q.id + '"]'); if (!box || box.dataset.b) return; box.dataset.b = 1;
  idbGet(AIPFX + q.id).then(r => { if (r) aiShow(box, r); });
  box.querySelectorAll('.ai-ask').forEach(b => b.onclick = async () => {
    b.disabled = true; const old = b.textContent; b.textContent = old + ' …';
    try { const r = await callAI(b.dataset.k, aiPrompt(q), aiImgsOf(q)); const cur = (await idbGet(AIPFX + q.id)) || {}; cur[b.dataset.k] = { x: r.x, m: r.m, t: Date.now() }; await idbPut(cur, AIPFX + q.id); aiShow(box, cur); }
    catch (e) { alert(AIK(b.dataset.k).name + ' 호출 실패: ' + (e.message || e)); }
    b.disabled = false; b.textContent = old;
  });
  box.querySelector('.ai-web').onclick = async () => {
    const t = aiPrompt(q);
    try { await navigator.clipboard.writeText(t); } catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) { } ta.remove(); }
    alert('질문을 복사했습니다. 열리는 AI 화면에 붙여 넣으세요' + (aiImgsOf(q).length ? ' (그림은 직접 첨부)' : '') + '.');
    window.open(AIK(AC.pref || 'c').web(t.slice(0, 1800)), '_blank', 'noopener');
  };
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
  return '<div class="panel"><h2>AI (선택)</h2><p class="note" style="margin:0">문제 화면의 [AI에게 묻기]와 B 채점의 [AI 채점 의견]에 씁니다. 키는 이 기기의 브라우저에만 저장되고 백업·동기화에 들어가지 않습니다.' + (AC.from ? ' (다른 기출 앱(' + esc(AC.from) + ')의 키를 불러왔습니다)' : '') + '</p>'
    + AIS.map(a => '<div class="row"><label>' + a.name + ' API 키<input type="password" class="ak" data-k="' + a.k + '" autocomplete="off" value="' + esc(AC.keys[a.k] || '') + '" style="min-width:16em"></label><label>모델<input type="text" class="am" data-k="' + a.k + '" value="' + esc(AC.models[a.k] || '') + '" placeholder="' + a.def + '"></label><a href="' + a.keyUrl + '" target="_blank" rel="noopener" class="note">키 발급 ↗</a></div>').join('')
    + '<label>채점 의견·웹 질문에 쓸 AI<select id="a-pref">' + AIS.map(a => '<option value="' + a.k + '">' + a.name + '</option>').join('') + '</select></label></div>';
}
function bindAISettings() {
  $app.querySelectorAll('.ak').forEach(i => i.onchange = () => { AC.keys[i.dataset.k] = i.value.trim(); acSave(); });
  $app.querySelectorAll('.am').forEach(i => i.onchange = () => { AC.models[i.dataset.k] = i.value.trim(); acSave(); });
  $('a-pref').value = AC.pref || 'c'; $('a-pref').onchange = e => { AC.pref = e.target.value; acSave(); };
}
