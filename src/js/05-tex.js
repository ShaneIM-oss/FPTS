/* ===== 수식(KaTeX) ===== */
const HASTEX = typeof katex !== 'undefined';
const TEXC = new Map();
function texOne(src, display) {
  const k = (display ? 'D' : 'I') + src;
  if (TEXC.has(k)) return TEXC.get(k);
  let h;
  if (!HASTEX) h = '<span class="mono">' + esc(display ? '$$' + src + '$$' : '$' + src + '$') + '</span>';
  else {
    try { h = katex.renderToString(src, { displayMode: display, throwOnError: true, trust: false, strict: 'ignore', output: 'html' }); }
    catch (e) { h = '<span class="texerr" title="' + esc(e.message) + '">' + esc(src) + '</span>'; }
  }
  if (TEXC.size > 3000) TEXC.clear();
  TEXC.set(k, h); return h;
}
/* 원문 → HTML. $$…$$(블록), $…$(인라인)만 수식, 나머지는 이스케이프. \$는 달러 문자. */
function tx(raw) {
  const s = String(raw == null ? '' : raw);
  if (s.indexOf('$') < 0) return esc(s).replace(/\n/g, '<br>');
  let out = '', i = 0, buf = '';
  const flush = () => { if (buf) { out += esc(buf).replace(/\n/g, '<br>'); buf = ''; } };
  while (i < s.length) {
    const c = s[i];
    if (c === '\\' && s[i + 1] === '$') { buf += '$'; i += 2; continue; }
    if (c === '$') {
      const disp = s[i + 1] === '$', open = disp ? 2 : 1;
      let j = i + open, end = -1;
      while (j < s.length) {
        if (s[j] === '\\') { j += 2; continue; }
        if (s[j] === '$' && (!disp || s[j + 1] === '$')) { end = j; break; }
        j++;
      }
      if (end > i + open - 1 && end >= 0) { flush(); out += texOne(s.slice(i + open, end).trim(), disp); i = end + open; continue; }
    }
    buf += c; i++;
  }
  flush(); return out;
}
/* 수식이 섞인 문자열의 일반 텍스트(검색·요약용) */
function plain(raw) {
  return String(raw == null ? '' : raw).replace(/\$\$?([^$]*)\$\$?/g, (m, t) => t.replace(/\\mathrm\{([^}]*)\}/g, '$1').replace(/\\(times)/g, '×').replace(/\\cdot/g, '·').replace(/\\[a-zA-Z]+/g, '').replace(/[{}^_]/g, '').replace(/\\,/g, ''));
}
/* 작은 마크다운: 표, 목록, 제목, 굵게 + 수식 */
function mdx(raw) {
  const lines = String(raw == null ? '' : raw).replace(/\r/g, '').split('\n');
  let h = '', i = 0;
  const inl = t => tx(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const cells = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*\|/.test(l)) {
      const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      const body = rows.filter(r => !/^\s*\|?\s*:?-{2,}/.test(r)).map(cells);
      const hasHead = rows.length > 1 && /^\s*\|?\s*:?-{2,}/.test(rows[1]);
      h += '<div class="tbl"><table>' + body.map((r, k) => '<tr>' + r.map(c => (hasHead && k === 0 ? '<th>' : '<td>') + inl(c) + (hasHead && k === 0 ? '</th>' : '</td>')).join('') + '</tr>').join('') + '</table></div>';
      continue;
    }
    if (/^\s*([-*]|\d+[.)])\s+/.test(l)) {
      const ord = /^\s*\d/.test(l); const it = [];
      while (i < lines.length && /^\s*([-*]|\d+[.)])\s+/.test(lines[i])) it.push(lines[i++].replace(/^\s*([-*]|\d+[.)])\s+/, ''));
      h += (ord ? '<ol>' : '<ul>') + it.map(x => '<li>' + inl(x) + '</li>').join('') + (ord ? '</ol>' : '</ul>'); continue;
    }
    if (/^#{1,6}\s/.test(l)) { h += '<p><b>' + inl(l.replace(/^#+\s*/, '')) + '</b></p>'; i++; continue; }
    if (!l.trim()) { i++; continue; }
    const para = []; while (i < lines.length && lines[i].trim() && !/^\s*(\||[-*]\s|\d+[.)]\s|#)/.test(lines[i])) para.push(lines[i++]);
    if (!para.length) { para.push(lines[i++]); }
    h += '<p>' + inl(para.join('\n')) + '</p>';
  }
  return '<div class="md">' + h + '</div>';
}
