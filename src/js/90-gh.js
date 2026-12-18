/* ===== GitHub 동기화 (비공개 저장소에 풀이 기록만) — v8 방식 재사용 =====
   sync/<NS>/progress.json 한 파일. 공개 저장소에는 올리지 않는다. 토큰은 이 기기에만 저장. */
const GHK = NS + '.gh.cfg', GHSK = NS + '.gh.state';
function ghCfg() { const c = lsGet(GHK, null); if (c) return c; const s = lsGet('sobangE.gh.cfg', null); return s ? { repo: s.repo, token: s.token, on: false } : {}; }
function ghSetCfg(o) { lsSet(GHK, o); }
let GHS = lsGet(GHSK, {}); let GHBUSY = null, GHT = null, GHAGAIN = false;
function ghStSave() { lsSet(GHSK, GHS); }
function ghOn() { const c = ghCfg(); return !!(c.on && c.repo && c.token); }
function cs(v) { if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v); if (Array.isArray(v)) return '[' + v.map(cs).join(',') + ']'; return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + cs(v[k])).join(',') + '}'; }
function hsh(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0'); }
function b64u(s) { const b = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < b.length; i += 0x8000) o += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(o); }
function u64(s) { const bin = atob(s.replace(/\s/g, '')), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return new TextDecoder().decode(b); }
async function gh(path, opt) {
  const c = ghCfg(); opt = opt || {};
  let r;
  try { r = await fetch('https://api.github.com/repos/' + String(c.repo || '').trim() + path, { method: opt.method || 'GET', headers: Object.assign({ authorization: 'Bearer ' + String(c.token || '').trim(), accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' }, opt.headers || {}), body: opt.body, cache: 'no-store' }); }
  catch (e) { const x = new Error('GitHub에 연결할 수 없습니다 (인터넷 연결 확인)'); x.net = 1; throw x; }
  let j = null; try { j = await r.json(); } catch (e) { }
  if (!r.ok) { const e = new Error((j && j.message) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
  return j;
}
async function ghOnce() {
  const c = ghCfg(); if (GHS.repo !== c.repo) GHS = { repo: c.repo };
  if (!GHS.br || GHS.priv === undefined || Date.now() - (GHS.ri || 0) > 6 * 3600e3) { const j = await gh(''); GHS.br = j.default_branch || 'main'; GHS.priv = !!j.private; GHS.ri = Date.now(); }
  if (!GHS.priv) { const e = new Error('공개(public) 저장소에는 풀이 기록을 동기화하지 않습니다. 비공개 저장소를 따로 만들어 지정하세요.'); e.stop = 1; throw e; }
  const path = 'sync/' + NS + '/progress.json', msg = NS + ' 동기화 (' + (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? '휴대폰' : 'PC') + ')';
  let got = 0, sent = 0, sha = null;
  try { const f = await gh('/contents/' + path + '?ref=' + encodeURIComponent(GHS.br)); sha = f.sha; if (sha !== GHS.sha) { const o = JSON.parse(u64(f.content || '')); if (o && o.P) { GHQ = true; try { mergeP(o.P); if (Array.isArray(o.sess)) { const m = {}; sessAll().concat(o.sess).forEach(x => { if (x && x.k && (!m[x.k] || x.t > m[x.k].t)) m[x.k] = x; }); sessPut(Object.values(m).sort((a, b) => b.t - a.t).slice(0, 6)); } save(); } finally { GHQ = false; } got = 1; } } }
  catch (e) { if (e.status !== 404) throw e; }
  const p = {}; Object.keys(P).forEach(k => { if (k !== 'u') p[k] = P[k]; });
  const loc = cs({ v: 1, P: p, sess: sessAll() }), lh = hsh(loc);
  if (lh !== GHS.h || !sha) {
    const body = { message: msg, content: b64u(loc), branch: GHS.br }; if (sha) body.sha = sha;
    const j = await gh('/contents/' + path, { method: 'PUT', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
    sha = j && j.content && j.content.sha; sent = 1;
  }
  GHS.sha = sha; GHS.h = lh; ghStSave();
  return { got, sent };
}
function ghMsg(e) { const m = String(e && e.message || e); if (e && e.status === 401) return '토큰이 올바르지 않거나 만료되었습니다.'; if (e && e.status === 404) return '저장소를 찾을 수 없습니다(이름·토큰 권한 확인).'; if (e && e.status === 403) return '권한 부족: 토큰의 Contents 권한을 Read and write로 설정하세요. (' + m + ')'; return m; }
function ghStatus(t) { GHS.msg = t; ['gh-st', 'gh-home'].forEach(id => { const el = $(id); if (el) el.textContent = (id === 'gh-home' ? '☁ GitHub 동기화: ' : '') + t; }); }
function ghSchedule(ms) { if (!ghOn()) return; clearTimeout(GHT); GHT = setTimeout(() => ghSync(), ms == null ? 8000 : ms); }
function ghSync() {
  if (!ghOn()) return Promise.resolve(); if (GHBUSY) { GHAGAIN = true; return GHBUSY; } clearTimeout(GHT);
  GHBUSY = (async () => {
    ghStatus('동기화 중…');
    try {
      let res; for (let n = 0; ; n++) { try { res = await ghOnce(); break; } catch (e) { if ((e.status === 409 || e.status === 422) && n < 4) { GHS.sha = null; await sleep(700 * (n + 1)); continue; } throw e; } }
      GHS.last = Date.now(); GHS.err = ''; ghStSave(); ghStatus('마지막 동기화 ' + ftime(GHS.last) + (res.got ? ' · 받음' : '') + (res.sent ? ' · 보냄' : ''));
      if (res.got && (S.view === 'home' || S.view === 'notes')) render();
    } catch (e) { GHS.err = ghMsg(e); ghStSave(); ghStatus('오류 — ' + GHS.err); if (e.stop) { const c = ghCfg(); c.on = false; ghSetCfg(c); } else if (e.net) ghSchedule(60000); }
    finally { GHBUSY = null; if (GHAGAIN) { GHAGAIN = false; ghSchedule(1500); } }
  })();
  return GHBUSY;
}
function ghBadge() { if (!ghOn()) return ''; return '<p class="note" id="gh-home" style="margin:0">☁ GitHub 동기화: ' + esc(GHS.msg || (GHS.last ? '마지막 동기화 ' + ftime(GHS.last) : '대기 중')) + '</p>'; }
function ghStart() { if (!ghOn()) return; ghSync(); setInterval(() => { if (document.visibilityState === 'visible') ghSync(); }, 120000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - (GHS.last || 0) > 15000) ghSync(); }); }
function ghSettings() {
  const c = ghCfg();
  return '<div class="panel"><h2>GitHub 동기화 (선택)</h2><p class="note" style="margin:0">PC·휴대폰 사이에 풀이 기록을 맞춥니다. <b>비공개(private)</b> 저장소와 fine-grained 토큰(해당 저장소 Contents: Read and write)이 필요합니다. 앱 소스 저장소(공개)와는 다른 저장소를 쓰세요. 토큰은 이 기기에만 저장됩니다.</p>'
    + '<div class="row"><label>저장소(사용자/이름)<input type="text" id="g-repo" value="' + esc(c.repo || '') + '" placeholder="ShaneIM-oss/study-sync"></label><label>토큰<input type="password" id="g-tok" autocomplete="off" value="' + esc(c.token || '') + '"></label><label class="chk"><input type="checkbox" id="g-on"' + (c.on ? ' checked' : '') + '> 자동 동기화</label><button id="g-now">지금 동기화</button></div><span class="note" id="gh-st">' + esc(GHS.msg || '') + '</span></div>';
}
function bindGhSettings() {
  const upd = () => { ghSetCfg({ repo: $('g-repo').value.trim(), token: $('g-tok').value.trim(), on: $('g-on').checked }); };
  ['g-repo', 'g-tok', 'g-on'].forEach(id => $(id).onchange = () => { upd(); if (ghOn()) ghStart(); });
  $('g-now').onclick = () => { upd(); if (!ghOn()) { alert('저장소·토큰을 넣고 [자동 동기화]를 켜세요.'); return; } ghSync(); };
}
