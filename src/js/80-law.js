/* ===== 법령(국가법령정보센터 Open API) =====
   law.go.kr/DRF는 CORS 헤더가 없어 브라우저에서 바로 부르면 막힌다(2026-12-18 확인).
   설정의 "중계 URL"(tools/law-relay-worker.js 같은 개인 중계)을 거쳐 부른다. 실패하면 원문 링크만 보인다. */
const LAWTTL = 7 * DAY, LAWMEM = {};
function lawOn() { return !!(CFG.lawRelay || CFG.lawOC); }
function lawLabel(r) { return (r.name || r.title || '') + (r.article ? ' ' + r.article : '') + (r.item ? ' (' + r.item + ')' : ''); }
function lawUrl(r) {
  let nm = String(r.title || r.name || '').replace(/\s+/g, '');
  /* NFPC·NFTC는 한글주소에 "(NFPC203)" 꼬리가 붙어야 열린다(2026-12-18 확인) */
  const code = String(r.name || '').replace(/\s+/g, '');
  if (r.kind === 'admrul' && /^NF[PT]C\d+$/.test(code) && nm.indexOf(code) < 0) nm += '(' + code + ')';
  if (r.kind === 'admrul') return 'https://www.law.go.kr/행정규칙/' + encodeURIComponent(nm);
  return 'https://www.law.go.kr/법령/' + encodeURIComponent(nm) + (r.article ? '/' + encodeURIComponent(String(r.article).replace(/\s+/g, '')) : '');
}
function lawKey(r) { return 'law:' + NS + ':' + (r.kind || 'law') + ':' + (r.title || r.name) + ':' + (r.article || ''); }
function lawBlock(q) {
  const refs = (q.x && q.x.law) || []; if (!refs.length) return '';
  return '<div class="law"><b>⚖ 관련 법령·기준</b>' + refs.map((r, i) => {
    const c = LAWMEM[lawKey(r)];
    return '<div data-law="' + esc(q.id) + '|' + i + '"><a href="' + esc(lawUrl(r)) + '" target="_blank" rel="noopener">' + esc(lawLabel(r)) + ' ↗</a>' + (lawOn() ? ' <button class="law-go" style="padding:1px 8px;font-size:.78rem">' + (c ? '현행 조문 다시 조회' : '현행 조문 보기') + '</button>' : '') + '<div class="law-out">' + (c ? lawOut(c) : '') + '</div></div>';
  }).join('') + (lawOn() ? '' : '<span class="note">설정에서 법령 API(중계 URL)를 넣으면 현행 조문을 이 자리에서 볼 수 있습니다.</span>') + '</div>';
}
function lawOut(c) { return c.text ? '<pre>' + esc(c.text) + '</pre><span class="note">' + esc(c.src || '') + ' · ' + ftime(c.t) + ' 조회</span>' : ''; }
function bindLaw(root) {
  root.querySelectorAll('.law-go').forEach(b => b.onclick = async () => {
    const box = b.parentElement, [id, i] = box.dataset.law.split('|'), q = QM[id], r = q && q.x.law[+i]; if (!r) return;
    const out = box.querySelector('.law-out'); b.disabled = true; out.innerHTML = '<span class="note">조회 중…</span>';
    try { const c = await lawFetch(r, true); out.innerHTML = c && c.text ? lawOut(c) : '<span class="note">조문을 찾지 못했습니다. 원문 링크를 여세요.</span>'; }
    catch (e) { out.innerHTML = '<span class="note">조회하지 못했습니다(' + esc(e.message || e) + '). 원문 링크를 여세요.</span>'; }
    b.disabled = false;
  });
}
async function lawCall(path, params) {
  const base = (CFG.lawRelay || 'https://www.law.go.kr').replace(/\/+$/, '');
  const u = new URL(base + '/DRF/' + path);
  Object.keys(params).forEach(k => u.searchParams.set(k, params[k]));
  if (CFG.lawOC) u.searchParams.set('OC', CFG.lawOC);
  u.searchParams.set('type', 'JSON');
  const res = await fetch(u.toString(), { cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const t = await res.text();
  try { return JSON.parse(t); } catch (e) { throw new Error('응답 형식 오류'); }
}
/* JSON을 순서대로 문자열 목록으로 펼친다 */
function flatStr(o, out) { out = out || []; if (o == null) return out; if (typeof o === 'string') { if (o.trim()) out.push(o.trim()); } else if (Array.isArray(o)) o.forEach(v => flatStr(v, out)); else if (typeof o === 'object') Object.keys(o).forEach(k => flatStr(o[k], out)); return out; }
function pickArticle(strs, art) {
  const m = String(art || '').match(/제?\s*(\d+)\s*조(?:\s*의\s*(\d+))?/); if (!m) return strs.slice(0, 40).join('\n');
  const head = new RegExp('^제' + m[1] + '조' + (m[2] ? '의' + m[2] : '(?!의)') + '\\s*[(（]');
  const any = /^제\d+조(의\d+)?\s*[(（]/;
  const i = strs.findIndex(s => head.test(s)); if (i < 0) return '';
  const res = [strs[i]];
  for (let j = i + 1; j < strs.length && res.length < 80; j++) { if (any.test(strs[j])) break; if (!/^\d+$/.test(strs[j]) && strs[j] !== res[res.length - 1]) res.push(strs[j]); }
  return res.join('\n');
}
async function lawFetch(r, force) {
  const k = lawKey(r);
  if (!force) { const c = LAWMEM[k] || await idbGet(k); if (c && Date.now() - c.t < LAWTTL) { LAWMEM[k] = c; return c; } }
  const target = r.kind === 'admrul' ? 'admrul' : 'law', query = r.title || r.name;
  const sr = await lawCall('lawSearch.do', { target, query, display: '20' });
  const list = flatList(sr, target);
  const nn = s => String(s || '').replace(/\s+/g, '');
  const hit = list.find(x => nn(x.name) === nn(query)) || list.find(x => nn(x.name).indexOf(nn(r.name)) >= 0) || list[0];
  if (!hit) throw new Error('검색 결과 없음');
  const sv = await lawCall('lawService.do', target === 'law' ? { target, ID: hit.id } : { target, ID: hit.id });
  const text = pickArticle(flatStr(sv), r.article);
  const c = { t: Date.now(), text, src: hit.name };
  LAWMEM[k] = c; idbPut(c, k);
  return c;
}
function flatList(sr, target) {
  const out = [];
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    const nm = o['법령명한글'] || o['행정규칙명'], id = target === 'law' ? (o['법령ID'] || o['법령일련번호']) : (o['행정규칙일련번호'] || o['행정규칙ID']);
    if (nm && id) out.push({ name: nm, id });
    Object.keys(o).forEach(k => walk(o[k]));
  })(sr);
  return out;
}
function lawSettings() {
  return '<div class="panel"><h2>법령 API (국가법령정보센터)</h2><p class="note" style="margin:0">해설의 관련 법령·NFPC/NFTC 조문을 현행 기준으로 조회합니다. law.go.kr은 브라우저 직접 호출(CORS)을 막으므로 개인 중계 주소가 필요합니다(<code>tools/law-relay-worker.js</code>, README 참고). 인증값(OC)은 이 기기에만 저장되고 백업·동기화에 들어가지 않습니다.</p>'
    + '<div class="row"><label>중계 URL<input type="url" id="l-relay" placeholder="https://law-relay.내계정.workers.dev" value="' + esc(CFG.lawRelay) + '" style="min-width:18em"></label><label>인증값 OC<input type="password" id="l-oc" autocomplete="off" placeholder="중계에 넣었으면 비워 둠" value="' + esc(CFG.lawOC) + '"></label><button id="l-test">시험 조회</button></div><span class="note" id="l-st"></span></div>';
}
function bindLawSettings() {
  $('l-relay').onchange = e => { CFG.lawRelay = e.target.value.trim(); cfgSave(); };
  $('l-oc').onchange = e => { CFG.lawOC = e.target.value.trim(); cfgSave(); };
  $('l-test').onclick = async () => {
    CFG.lawRelay = $('l-relay').value.trim(); CFG.lawOC = $('l-oc').value.trim(); cfgSave();
    $('l-st').textContent = '조회 중…';
    try { const c = await lawFetch({ kind: 'admrul', name: 'NFPC 203', title: '자동화재탐지설비 및 시각경보장치의 화재안전성능기준(NFPC 203)', article: '제7조' }, true); $('l-st').textContent = c.text ? '성공: ' + c.src + ' — ' + c.text.slice(0, 60) + '…' : '연결은 되었으나 조문을 찾지 못했습니다(' + c.src + ').'; }
    catch (e) { $('l-st').textContent = '실패: ' + (e.message || e) + (CFG.lawRelay ? '' : ' — 중계 URL 없이 직접 호출은 브라우저가 막습니다.'); }
  };
}
