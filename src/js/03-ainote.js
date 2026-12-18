/* ===== AI 답변 보관 — 순수 함수 (브라우저·node 테스트 공용) ===== */
(function (G) {
  const SRCS = ['c', 'g', 'o', 'e'];
  /* 이전 형식 {c:{x,m,t}, g:…} 또는 v2 → {v:2, list:[…]} */
  function aiNorm(raw) {
    const out = { v: 2, list: [] };
    if (!raw || typeof raw !== 'object') return out;
    if (Array.isArray(raw.list)) {
      raw.list.forEach(it => {
        if (!it || typeof it !== 'object' || !it.id) return;
        out.list.push({
          id: String(it.id), src: SRCS.includes(it.src) ? it.src : 'e', m: String(it.m || ''), via: it.via === 'api' ? 'api' : 'web',
          x: String(it.x || ''), img: Array.isArray(it.img) ? it.img.filter(u => typeof u === 'string') : [],
          t: +it.t || 0, u: +it.u || +it.t || 0, del: it.del ? 1 : 0
        });
      });
    } else {
      ['c', 'g', 'o'].forEach(k => {
        const r = raw[k]; if (!r || !r.x) return;
        out.list.push({ id: 'legacy-' + k, src: k, m: String(r.m || ''), via: 'api', x: String(r.x), img: [], t: +r.t || 0, u: +r.t || 0, del: 0 });
      });
    }
    out.list.sort((a, b) => a.t - b.t);
    return out;
  }
  /* 항목 id 기준 합치기 — 수정 시각(u)이 큰 쪽 우선, 같으면 삭제 표시 우선 */
  function aiMergeRec(a, b) {
    a = aiNorm(a); b = aiNorm(b);
    const m = new Map();
    a.list.concat(b.list).forEach(it => {
      const o = m.get(it.id);
      if (!o || it.u > o.u || (it.u === o.u && it.del && !o.del)) m.set(it.id, it);
    });
    return { v: 2, list: [...m.values()].sort((x, y) => x.t - y.t) };
  }
  const aiLive = rec => aiNorm(rec).list.filter(it => !it.del);
  /* 웹 AI 주소. 미리 채우기 주소가 너무 길면 q 없이 연다(붙여넣기 안내) */
  const WEB = {
    c: { base: 'https://claude.ai/new', q: 'https://claude.ai/new?q=' },
    g: { base: 'https://gemini.google.com/app', q: null },
    o: { base: 'https://chatgpt.com/', q: 'https://chatgpt.com/?q=' }
  };
  const URLMAX = 8000;
  function aiWebUrl(k, text) {
    const w = WEB[k] || WEB.c;
    if (!w.q) return { url: w.base, filled: false };
    const e = encodeURIComponent(String(text || ''));
    return e.length <= URLMAX ? { url: w.q + e, filled: true } : { url: w.base, filled: false };
  }
  G.AIN = { aiNorm, aiMergeRec, aiLive, aiWebUrl, URLMAX };
})(typeof globalThis !== 'undefined' ? globalThis : this);
