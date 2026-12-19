/* 채점 모듈 — 브라우저와 Node 테스트가 같은 파일을 쓴다. 전역 SG에 함수를 붙인다. */
(function (G) {
  'use strict';

  /* 반올림(사사오입). 35.555 → 35.56 처럼 부동소수 오차 없이 처리한다. */
  function roundHalfUp(x, d) {
    if (!isFinite(x)) return NaN;
    d = d | 0;
    const s = x < 0 ? -1 : 1, a = Math.abs(x);
    let str = String(a);
    if (/e/i.test(str)) str = a.toFixed(Math.min(20, d + 10));
    const r = Math.round(Number(str + 'e' + d));
    return s * Number(r + 'e-' + d);
  }

  /* 숫자 입력 해석: "1,234.5", "3.5×10^3", "3.5x10^-2", "1.2e3", 전각 숫자 */
  function parseNum(s) {
    s = String(s == null ? '' : s).normalize('NFKC').trim().replace(/,/g, '').replace(/\s+/g, '');
    if (!s) return NaN;
    s = s.replace(/[−–]/g, '-').replace(/[×xX*·]10\^?\{?(-?\d+)\}?$/, 'e$1');
    const fr = s.match(/^([-+]?(?:\d+\.?\d*|\.\d+))\/((?:\d+\.?\d*|\.\d+))$/);
    if (fr) { const b = parseFloat(fr[2]); return b ? parseFloat(fr[1]) / b : NaN; }
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
    return parseFloat(s);
  }

  /* 단위 정규화: 공백·괄호 제거, 곱 기호 통일, 위첨자·그리스 문자 통일, 대소문자 무시 */
  function normUnit(u) {
    let s = String(u == null ? '' : u).normalize('NFKC');
    s = s.replace(/\\mathrm\{([^}]*)\}/g, '$1').replace(/\\cdot/g, '·').replace(/\\Omega/g, 'Ω').replace(/\\mu/g, 'μ');
    s = s.replace(/[\s\[\]\(\)\{\}$\\]/g, '');
    s = s.replace(/[·.*⋅×\-]/g, '·').replace(/\^/g, '');
    s = s.replace(/²/g, '2').replace(/³/g, '3').replace(/[µμ]/g, 'u');
    s = s.toLowerCase();
    s = s.replace(/ohms?|옴/g, 'ω').replace(/^lux$/, 'lx');
    return s;
  }

  /* 문제 본문에 [단위] 또는 (단위)가 있는지 */
  function unitInText(text, spec) {
    if (!text || !spec || !spec.unit) return false;
    const units = [spec.unit].concat(spec.unit_aliases || []).map(normUnit);
    const re = /[\[\(（［]\s*([^\]\)）］]{1,24})\s*[\]\)）］]/g;
    let m;
    const t = String(text).replace(/\\left|\\right/g, '');
    while ((m = re.exec(t))) { if (units.indexOf(normUnit(m[1])) >= 0) return true; }
    return false;
  }

  /* 7.1 수치 채점. omitOk: 문제에 단위가 주어져 단위 생략을 허용할지 */
  function gradeNumeric(spec, inputValue, inputUnit, omitOk) {
    const v = parseNum(inputValue);
    if (!isFinite(v)) return { ok: false, valueOk: false, unitOk: false, reason: '숫자 없음' };
    const d = spec.decimals == null ? 2 : spec.decimals;
    /* alt_values: 책 값 말고 인정할 다른 정답(예: 엄밀한 재계산 값) */
    const cands = [spec.value].concat(Array.isArray(spec.alt_values) ? spec.alt_values : []);
    const rv = roundHalfUp(v, d);
    const valueOk = cands.some(c => rv === roundHalfUp(Number(c), d));
    const units = [spec.unit].concat(spec.unit_aliases || []).map(normUnit).filter(Boolean);
    const given = normUnit(inputUnit) !== '';
    let unitOk;
    if (!spec.unit || spec.unit_required === false) unitOk = given ? units.indexOf(normUnit(inputUnit)) >= 0 || !spec.unit : true;
    else unitOk = given ? units.indexOf(normUnit(inputUnit)) >= 0 : !!omitOk;
    let reason = '';
    if (!valueOk) reason = '값이 다름(소수 ' + d + '자리 반올림 기준 ' + roundHalfUp(Number(spec.value), d) + ')';
    else if (!unitOk) reason = given ? '단위가 다름' : '단위 누락';
    return { ok: valueOk && unitOk, valueOk, unitOk, reason };
  }

  /* 7.2 키워드 채점 */
  function normKw(s) {
    return String(s == null ? '' : s).normalize('NFC').replace(/[\s·,.()\[\]「」'"‘’“”:;~\-]/g, '').toLowerCase();
  }
  function gradeKeywords(spec, lines, userSyn) {
    const pick = spec.pick || (spec.required_items || []).length || 1;
    const taken = (lines || []).map(normKw).filter(Boolean).slice(0, pick);
    const syn = userSyn || {};
    /* exact: 빈칸 채우기처럼 짧은 답(예: "5")은 부분 일치 대신 전체 일치로 본다 */
    const items = (spec.required_items || []).map(it => ({
      label: it.label,
      exact: !!(it.exact || spec.exact),
      keys: (it.any_of || []).concat(syn[it.label] || []).concat([it.label]).map(normKw).filter(Boolean)
    }));
    const hits = (it, line) => it.keys.some(key => it.exact ? line === key : line.indexOf(key) >= 0);
    const used = new Set();
    const match = [];
    let hit = 0;
    taken.forEach((line, pos) => {
      let k = -1;
      if (spec.order_matters) {
        const it = items[pos];
        if (it && !used.has(pos) && hits(it, line)) k = pos;
      } else {
        k = items.findIndex((it, i) => !used.has(i) && hits(it, line));
      }
      if (k >= 0) { used.add(k); hit++; }
      match.push(k);
    });
    return { hit, need: pick, ok: hit >= pick, match, counted: taken.length };
  }

  /* 채점 단위 목록: 소문항이 있으면 소문항별, 없으면 문항 전체 */
  function unitsOf(q) {
    const x = q.x || {};
    const total = Number(x.points) || 0;
    const sub = Array.isArray(x.subq) ? x.subq : [];
    const mk = (src, i, pts) => {
      const numeric = src.numeric || null, kw = src.kw || null;
      const forceSelf = (src.type || (i < 0 ? x.type : '')) === 'drawing' && !numeric && !kw;
      return {
        k: i < 0 ? 'm' : String(i), label: i < 0 ? '' : (src.label || '(' + (i + 1) + ')'), text: i < 0 ? '' : (src.text || ''),
        points: pts, mode: forceSelf ? 'self' : numeric ? 'num' : kw ? 'kw' : 'self',
        numeric, kw, model: src.model || [], calc: src.calc || null, drawing: (src.type || x.type) === 'drawing'
      };
    };
    if (!sub.length) return [mk(x, -1, total)];
    const given = sub.reduce((a, s) => a + (Number(s.points) > 0 ? Number(s.points) : 0), 0);
    const nNull = sub.filter(s => !(Number(s.points) > 0)).length;
    /* 배점 없는 소문항은 남은 점수를 0.1점 단위로 나누고, 마지막 칸이 나머지를 받아 합계가 정확히 맞게 한다 */
    const rest = Math.max(0, total - given), each = nNull ? Math.floor(rest / nNull * 10) / 10 : 0;
    let left = rest, seen = 0;
    return sub.map((s, i) => {
      if (Number(s.points) > 0) return mk(s, i, Number(s.points));
      seen++;
      const p = seen === nNull ? Math.round(left * 10) / 10 : each;
      left -= p;
      return mk(s, i, p);
    });
  }

  /* B 채점: ans.u[k] = {val, unit, calcOk, lines:[], text, self:'ok'|'part'|'bad', score} */
  function gradeB(q, ans, opt) {
    opt = opt || {};
    const us = unitsOf(q);
    const qtext = (q.q || '');
    const out = us.map(u => {
      const a = (ans && ans.u && ans.u[u.k]) || {};
      const r = { k: u.k, mode: u.mode, points: u.points, auto: null, suggested: null };
      if (u.mode === 'num') {
        const omit = u.numeric.unit_omit_ok === true || (!!opt.omitUnitIfGiven && unitInText(qtext + ' ' + (u.text || ''), u.numeric));
        r.auto = gradeNumeric(u.numeric, a.val, a.unit, omit);
        r.suggested = r.auto.ok && a.calcOk ? u.points : 0;
        r.needCalc = r.auto.ok && !a.calcOk;
      } else if (u.mode === 'kw') {
        r.auto = gradeKeywords(u.kw, a.lines || [], (opt.syn || {}));
        r.suggested = Math.round(u.points * Math.min(r.auto.hit, r.auto.need) / r.auto.need * 10) / 10;
      }
      if (a.self === 'ok') r.suggested = u.points;
      else if (a.self === 'bad') r.suggested = 0;
      else if (a.self === 'part') r.suggested = a.score != null && a.score !== '' ? clamp(+a.score, 0, u.points) : Math.round(u.points * 5) / 10;
      if (a.score != null && a.score !== '' && isFinite(+a.score)) r.suggested = clamp(+a.score, 0, u.points);
      r.pending = r.suggested == null;
      return r;
    });
    const total = us.reduce((s, u) => s + u.points, 0);
    const got = out.reduce((s, r) => s + (r.suggested || 0), 0);
    return { units: out, total: Math.round(total * 10) / 10, score: Math.round(got * 10) / 10, pending: out.some(r => r.pending) };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  G.SG = { roundHalfUp, parseNum, normUnit, unitInText, gradeNumeric, normKw, gradeKeywords, unitsOf, gradeB };
})(typeof globalThis !== 'undefined' ? globalThis : this);
