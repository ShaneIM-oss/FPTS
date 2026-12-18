// AI 답변 보관 순수 함수 테스트 — 실행: node tests/ai-notes.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

vm.runInThisContext(fs.readFileSync(new URL('../src/js/03-ainote.js', import.meta.url), 'utf8'));
const { aiNorm, aiMergeRec, aiLive, aiWebUrl, URLMAX } = globalThis.AIN;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}
const it = (id, u, o = {}) => Object.assign({ id, src: 'c', m: '', via: 'web', x: id + '@' + u, img: [], t: 1000, u, del: 0 }, o);

console.log('형식 변환');
t('빈 값 → 빈 목록', () => assert.deepEqual(aiNorm(null), { v: 2, list: [] }));
t('이전 형식 {c,g} → legacy 항목 2개, 시각순', () => {
  const r = aiNorm({ g: { x: 'G답', m: 'gem', t: 5 }, c: { x: 'C답', m: 'cl', t: 3 }, o: { x: '' } });
  assert.deepEqual(r.list.map(x => x.id), ['legacy-c', 'legacy-g']);
  assert.equal(r.list[0].via, 'api'); assert.equal(r.list[1].x, 'G답');
});
t('이전 형식 두 번 변환해도 id 같음', () => assert.equal(aiNorm({ c: { x: 'a', t: 1 } }).list[0].id, aiNorm({ c: { x: 'a', t: 1 } }).list[0].id));
t('v2: 모르는 출처는 기타(e), id 없는 항목 버림', () => {
  const r = aiNorm({ v: 2, list: [{ id: 'a', src: 'zz', x: 'q', t: 1 }, { src: 'c', x: 'no id' }] });
  assert.equal(r.list.length, 1); assert.equal(r.list[0].src, 'e'); assert.equal(r.list[0].u, 1);
});

console.log('합치기');
t('서로 다른 항목은 모두 남음', () => assert.equal(aiMergeRec({ v: 2, list: [it('a', 1)] }, { v: 2, list: [it('b', 1)] }).list.length, 2));
t('같은 id는 수정 시각이 큰 쪽', () => {
  const m = aiMergeRec({ v: 2, list: [it('a', 5)] }, { v: 2, list: [it('a', 9)] });
  assert.equal(m.list[0].x, 'a@9');
  assert.equal(aiMergeRec({ v: 2, list: [it('a', 9)] }, { v: 2, list: [it('a', 5)] }).list[0].x, 'a@9');
});
t('나중에 삭제한 항목은 예전 백업으로 되살아나지 않음', () => {
  const m = aiMergeRec({ v: 2, list: [it('a', 10, { del: 1, x: '' })] }, { v: 2, list: [it('a', 5)] });
  assert.equal(aiLive(m).length, 0);
});
t('이전 형식과 v2 합치기', () => assert.equal(aiMergeRec({ c: { x: 'old', t: 1 } }, { v: 2, list: [it('n', 2)] }).list.length, 2));

console.log('웹 주소');
t('Claude·ChatGPT는 질문 미리 채움', () => {
  const c = aiWebUrl('c', '문제 1'), o = aiWebUrl('o', '문제 1');
  assert.ok(c.filled && c.url.startsWith('https://claude.ai/new?q=')); assert.ok(o.filled && o.url.startsWith('https://chatgpt.com/?q='));
  assert.equal(decodeURIComponent(c.url.split('q=')[1]), '문제 1');
});
t('Gemini는 미리 채우기 없음', () => assert.deepEqual(aiWebUrl('g', 'x'), { url: 'https://gemini.google.com/app', filled: false }));
t('너무 길면 q 없이', () => {
  const long = '가'.repeat(Math.ceil(URLMAX / 9) + 10);
  assert.deepEqual(aiWebUrl('o', long), { url: 'https://chatgpt.com/', filled: false });
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
