// JSON 파일 안의 모든 $…$ / $$…$$ 수식을 내장 KaTeX로 렌더해 오류를 찾는다.
// 사용: node tools/check_tex.mjs data/master/2025-1.json [더 많은 파일]
import fs from 'node:fs';
import vm from 'node:vm';

vm.runInThisContext(fs.readFileSync(new URL('../vendor/katex/katex.min.js', import.meta.url), 'utf8'));
const katex = globalThis.katex;
let n = 0, bad = 0;
function segs(s) {
  const out = []; let i = 0;
  while (i < s.length) {
    if (s[i] === '\\' && s[i + 1] === '$') { i += 2; continue; }
    if (s[i] === '$') {
      const d = s[i + 1] === '$', o = d ? 2 : 1; let j = i + o;
      while (j < s.length) { if (s[j] === '\\') { j += 2; continue; } if (s[j] === '$' && (!d || s[j + 1] === '$')) break; j++; }
      if (j < s.length) { out.push([s.slice(i + o, j), d]); i = j + o; continue; }
      out.push([null, s.slice(i, i + 40)]); break;
    }
    i++;
  }
  return out;
}
function walk(v, path, file) {
  if (typeof v === 'string') {
    if (v.startsWith('data:image')) return;
    for (const [tex, d] of segs(v)) {
      if (tex === null) { bad++; console.log(`${file} ${path}: 닫히지 않은 $ → ${d}`); continue; }
      n++;
      try { katex.renderToString(tex, { displayMode: d, throwOnError: true, strict: 'ignore' }); }
      catch (e) { bad++; console.log(`${file} ${path}: ${e.message.split('\n')[0]}\n    ${tex.slice(0, 120)}`); }
    }
  } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, path + '[' + i + ']', file));
  else if (v && typeof v === 'object') Object.keys(v).forEach(k => walk(v[k], path + '.' + k, file));
}
for (const f of process.argv.slice(2)) walk(JSON.parse(fs.readFileSync(f, 'utf8')), '', f);
console.log(`수식 ${n}개 검사 · 오류 ${bad}개`);
process.exit(bad ? 1 : 0);
