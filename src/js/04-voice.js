/* ===== 음성 입력 — 받아쓰기 결과를 숫자·단위·줄로 바꾸는 순수 함수 (브라우저·node 테스트 공용) ===== */
(function (G) {
  const D = { 영: '0', 공: '0', 일: '1', 이: '2', 삼: '3', 사: '4', 오: '5', 육: '6', 륙: '6', 칠: '7', 팔: '8', 구: '9' };
  const U = { 십: 10, 백: 100, 천: 1000 }, B = { 만: 1e4, 억: 1e8 };
  /* 정수부: "삼십오", "천이백", "이만삼천", "3천", "일이삼"(자릿수 읽기) → 숫자 문자열 */
  function korInt(t) {
    if (!t) return null;
    if (/^\d+$/.test(t)) return String(+t);
    if ([...t].every(c => c in D || /\d/.test(c)) && t.length > 1) return String(+[...t].map(c => D[c] || c).join(''));
    let total = 0, sec = 0, num = null, i = 0;
    while (i < t.length) {
      const c = t[i];
      if (/\d/.test(c)) { let j = i; while (j < t.length && /\d/.test(t[j])) j++; num = +t.slice(i, j); i = j; continue; }
      if (c in D) { num = +D[c]; i++; continue; }
      if (c in U) { sec += (num == null ? 1 : num) * U[c]; num = null; i++; continue; }
      if (c in B) { total += ((sec + (num || 0)) || 1) * B[c]; sec = 0; num = null; i++; continue; }
      return null;
    }
    return String(total + sec + (num || 0));
  }
  /* 소수부: 자릿수를 하나씩 읽는다 "오육" → "56" */
  function korDec(t) {
    if (!t) return null;
    const s = [...t].map(c => /\d/.test(c) ? c : D[c]).join('');
    return /^\d+$/.test(s) && s.length === [...t].length ? s : null;
  }
  function plainNum(t) {
    let neg = false;
    t = t.replace(/^(마이너스|minus|-|−)/i, () => { neg = true; return ''; });
    if (!t) return null;
    let ip, dp = null;
    const m = t.match(/^(.*?)(?:점|쩜|\.)(.+)$/);
    if (m) { ip = m[1] === '' ? '0' : korInt(m[1]); dp = korDec(m[2]); if (dp == null) return null; }
    else ip = korInt(t);
    if (ip == null) return null;
    return (neg ? '-' : '') + ip + (dp != null ? '.' + dp : '');
  }
  /* 숫자 칸: "35.56", "삼십오 점 오육", "마이너스 영 점 오", "3분의 1" → {ok, s} */
  function voNum(text) {
    const raw = String(text == null ? '' : text).normalize('NFKC').trim();
    let t = raw.replace(/[\s,]/g, '').replace(/(입니다|이요|요|정도)$/, '');
    if (/^[-+]?(\d+\.?\d*|\.\d+)(\/(\d+\.?\d*|\.\d+))?$/.test(t)) return { ok: true, s: t.replace(/^\+/, '') };
    const f = t.match(/^(.+)분의(.+)$/);
    if (f) { const den = plainNum(f[1]), nu = plainNum(f[2]); return den != null && nu != null && +den !== 0 ? { ok: true, s: nu + '/' + den } : { ok: false, s: raw }; }
    const s = plainNum(t);
    return s != null ? { ok: true, s } : { ok: false, s: raw };
  }
  /* 단위 칸: 말한 단위 → 기호 (긴 이름부터) */
  const UNITS = [
    ['킬로볼트암페어', 'kVA'], ['케이브이에이', 'kVA'], ['킬로볼트에이', 'kVA'], ['킬로와트시', 'kWh'], ['킬로와트아워', 'kWh'], ['킬로와트', 'kW'], ['킬로볼트', 'kV'],
    ['볼트암페어', 'VA'], ['밀리암페어', 'mA'], ['암페어시', 'Ah'], ['암페어아워', 'Ah'], ['에이에이치', 'Ah'], ['암페어', 'A'], ['볼트', 'V'],
    ['메가옴', 'MΩ'], ['킬로옴', 'kΩ'], ['옴', 'Ω'], ['와트', 'W'], ['럭스', 'lx'], ['룩스', 'lx'], ['루멘', 'lm'], ['칸델라', 'cd'],
    ['퍼센트', '%'], ['프로', '%'], ['제곱밀리미터', 'mm²'], ['평방밀리미터', 'mm²'], ['스퀘어', 'mm²'], ['제곱미터', 'm²'], ['평방미터', 'm²'],
    ['밀리미터', 'mm'], ['센티미터', 'cm'], ['킬로미터', 'km'], ['미터', 'm'], ['헤르츠', 'Hz'], ['알피엠', 'rpm'], ['킬로그램미터', 'kg·m'], ['킬로그램', 'kg'],
    ['섭씨도', '℃'], ['섭씨', '℃'], ['시간', 'h'], ['분', 'min'], ['초', 's'], ['개', '개'], ['등', '등'], ['회로', '회로'], ['경계구역', '경계구역']
  ];
  function voUnit(text) {
    const raw = String(text == null ? '' : text).normalize('NFKC').trim();
    const t = raw.replace(/\s+/g, '').replace(/(입니다|이요|요)$/, '');
    if (!t) return '';
    for (const [k, v] of UNITS) if (t === k) return v;
    return t;
  }
  /* 줄마다 말하기: "다음"으로 끊은 조각 */
  function voSplit(text) {
    return String(text == null ? '' : text).split(/(?:^|\s+)(?:다음|넥스트)(?:\s+|$)/).map(s => s.trim()).filter(Boolean);
  }
  /* 확정 결과 병합: Android Chrome은 말이 길어질 때마다 "지금까지 전체 문장"을 확정 결과로 반복해 보낸다.
     이전 확정 조각을 접두로 포함하면 이어 붙이지 않고 교체한다. */
  function voMerge(segs, f) {
    const norm = x => String(x).replace(/\s+/g, '');
    const out = segs.slice(); f = String(f == null ? '' : f).trim();
    if (!norm(f)) return { segs: out, replaced: false, changed: false };
    if (out.length) {
      const nf = norm(f), all = norm(out.join(''));
      if (nf.startsWith(all)) return { segs: [f], replaced: out.length > 1 || nf !== all, changed: nf !== all };
      const nl = norm(out[out.length - 1]);
      if (nf.startsWith(nl)) { const ch = nf !== nl; out[out.length - 1] = f; return { segs: out, replaced: true, changed: ch }; }
      if (nl.startsWith(nf)) return { segs: out, replaced: false, changed: false };
    }
    out.push(f); return { segs: out, replaced: false, changed: true };
  }
  G.VO = { voNum, voUnit, voSplit, voMerge };
})(typeof globalThis !== 'undefined' ? globalThis : this);
