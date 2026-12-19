// 채점 모듈 테스트 — 실행: node tests/grade.test.mjs  (작업계획서 §9 B 수치·키워드 케이스)
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

vm.runInThisContext(fs.readFileSync(new URL('../src/js/grade.js', import.meta.url), 'utf8'));
const { gradeNumeric, gradeKeywords, roundHalfUp, unitsOf, gradeB, unitInText, parseNum } = globalThis.SG;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}

const torque = { value: 48.72, unit: 'kg·m', unit_aliases: ['kg.m', 'kgm', 'kg-m'], decimals: 2, unit_required: true };
const lux = { value: 35.56, unit: 'lx', decimals: 2, unit_required: true };
const ohm = { value: 3, unit: 'Ω', decimals: 0, unit_required: true };

console.log('수치 채점');
t('반올림 35.555 → 35.56', () => assert.equal(roundHalfUp(35.555, 2), 35.56));
t('반올림 1.005 → 1.01', () => assert.equal(roundHalfUp(1.005, 2), 1.01));
t('반올림 음수 -2.345 → -2.35', () => assert.equal(roundHalfUp(-2.345, 2), -2.35));
t('35.555 lx → 정답', () => assert.equal(gradeNumeric(lux, '35.555', 'lx').ok, true));
t('35.55 lx → 오답', () => assert.equal(gradeNumeric(lux, '35.55', 'lx').ok, false));
const alt = { value: 2.61, alt_values: [2.77], unit: 'V', unit_aliases: ['v'], decimals: 2, unit_required: true };
t('alt_values: 책 값 2.61 V → 정답', () => assert.equal(gradeNumeric(alt, '2.61', 'V').ok, true));
t('alt_values: 계산 값 2.77 V → 정답', () => assert.equal(gradeNumeric(alt, '2.77', 'V').ok, true));
t('alt_values: 둘 다 아닌 2.70 V → 오답', () => assert.equal(gradeNumeric(alt, '2.70', 'V').ok, false));
t('alt_values: 대체 값도 단위 누락이면 오답(단위 필수)', () => assert.equal(gradeNumeric(alt, '2.77', '').ok, false));
t('alt_values 없는 문항은 기존대로', () => assert.equal(gradeNumeric({ value: 2.61, unit: 'V', decimals: 2 }, '2.77', 'V').ok, false));
t('alt_values: 9.28 / 9.296(→9.30) 둘 다 정답', () => { const s = { value: 9.28, alt_values: [9.296], unit: 'kVar', decimals: 2 }; assert.equal(gradeNumeric(s, '9.28', 'kVar').ok, true); assert.equal(gradeNumeric(s, '9.30', 'kVar').ok, true); assert.equal(gradeNumeric(s, '9.29', 'kVar').ok, false); });
t('35.56 단위 누락 → 오답(단위)', () => { const r = gradeNumeric(lux, '35.56', ''); assert.equal(r.ok, false); assert.equal(r.valueOk, true); assert.equal(r.unitOk, false); });
t('문제에 단위가 주어지면 생략 → 정답', () => assert.equal(gradeNumeric(lux, '35.56', '', true).ok, true));
t('48.72 kg·m → 정답', () => assert.equal(gradeNumeric(torque, '48.72', 'kg·m').ok, true));
t('48.72 kg.m(별칭) → 정답', () => assert.equal(gradeNumeric(torque, '48.72', 'kg.m').ok, true));
t('48.72 [kg·m] 괄호 → 정답', () => assert.equal(gradeNumeric(torque, '48.72', '[kg·m]').ok, true));
t('48.72 단위 없음 → 오답(단위)', () => assert.equal(gradeNumeric(torque, '48.72', '').ok, false));
t('48.72 N·m → 오답(단위 다름)', () => assert.equal(gradeNumeric(torque, '48.72', 'N·m').ok, false));
t('3 Ω → 정답', () => assert.equal(gradeNumeric(ohm, '3', 'Ω').ok, true));
t('3 ohm → 정답', () => assert.equal(gradeNumeric(ohm, '3', 'ohm').ok, true));
t('숫자 아님 → 오답', () => assert.equal(gradeNumeric(ohm, '삼', 'Ω').ok, false));
t('지수 표기 3.5×10^3', () => assert.equal(parseNum('3.5×10^3'), 3500));
t('쉼표 1,234.5', () => assert.equal(parseNum('1,234.5'), 1234.5));
t('본문 [kg·m] 감지', () => assert.equal(unitInText('토크$[\\mathrm{kg\\cdot m}]$를 구하시오', torque), true));
t('본문 단위 없음 감지 안 함', () => assert.equal(unitInText('조도는 몇 lx가 되는지', lux), false));

console.log('키워드 채점');
const kw = {
  pick: 3, order_matters: false,
  required_items: [
    { label: '교차회로방식', any_of: ['교차회로'] },
    { label: '급속한 연소확대', any_of: ['급속한 연소확대', '급속 연소확대', '연소확대'] },
    { label: '축적형(기능) 수신기 연결', any_of: ['축적기능이 있는 수신기', '축적형 수신기', '축적 수신기'] }
  ]
};
t('3/3 정답', () => { const r = gradeKeywords(kw, ['교차회로', '급속한 연소확대', '축적형 수신기']); assert.equal(r.hit, 3); assert.equal(r.ok, true); });
t('순서 무관', () => assert.equal(gradeKeywords(kw, ['축적형 수신기', '교차회로', '급속한 연소확대']).hit, 3));
t('4개 기재 시 앞 3개만 채점 → 2/3', () => { const r = gradeKeywords(kw, ['교차회로', '지하층', '급속 연소확대', '축적기능 있는 수신기']); assert.equal(r.hit, 2); assert.equal(r.counted, 3); });
t('중복 기재는 1개로', () => assert.equal(gradeKeywords(kw, ['교차회로', '교차회로방식', '급속 연소확대']).hit, 2));
t('사용자 동의어 인정', () => assert.equal(gradeKeywords(kw, ['교차회로', '연소확대 우려', '축적되는 수신기'], { '축적형(기능) 수신기 연결': ['축적되는수신기'] }).hit, 3));
t('빈 줄은 무시', () => assert.equal(gradeKeywords(kw, ['', '교차회로', '  ', '연소확대', '축적형 수신기']).hit, 3));
const ord = { pick: 3, order_matters: true, required_items: [{ label: 'A', any_of: ['감지기'] }, { label: 'B', any_of: ['수신기'] }, { label: 'C', any_of: ['음향장치'] }] };
t('순서 지정: 맞는 순서 3/3', () => assert.equal(gradeKeywords(ord, ['감지기', '수신기', '음향장치']).hit, 3));
t('순서 지정: 바뀐 순서 1/3', () => assert.equal(gradeKeywords(ord, ['수신기', '감지기', '음향장치']).hit, 1));

const blank = { pick: 2, order_matters: true, required_items: [{ label: '5', any_of: ['5'], exact: true }, { label: '15', any_of: ['15'], exact: true }] };
t('빈칸 전체 일치: 5 / 15 → 2/2', () => assert.equal(gradeKeywords(blank, ['5', '15']).hit, 2));
t('빈칸 전체 일치: 15 / 5 → 0/2 (부분 일치 안 함)', () => assert.equal(gradeKeywords(blank, ['15', '5']).hit, 0));

console.log('B 단위·종합 채점');
const qCalc = { q: '토크$[\\mathrm{kg\\cdot m}]$를 구하시오', x: { type: 'calc', points: 5, numeric: torque, subq: [] } };
t('계산과정 체크 없으면 0점 제안', () => { const g = gradeB(qCalc, { u: { m: { val: '48.72', unit: 'kg·m' } } }); assert.equal(g.score, 0); assert.equal(g.units[0].needCalc, true); });
t('계산과정 체크하면 만점', () => assert.equal(gradeB(qCalc, { u: { m: { val: '48.72', unit: 'kg·m', calcOk: true } } }).score, 5));
t('설정: 본문 단위 있으면 생략 허용', () => assert.equal(gradeB(qCalc, { u: { m: { val: '48.72', unit: '', calcOk: true } } }, { omitUnitIfGiven: true }).score, 5));
t('설정 끔: 단위 생략 0점', () => assert.equal(gradeB(qCalc, { u: { m: { val: '48.72', unit: '', calcOk: true } } }).score, 0));
const qKw = { q: '3가지 쓰시오', x: { type: 'descriptive', points: 5, kw, subq: [] } };
t('키워드 2/3 → 3.3점', () => assert.equal(gradeB(qKw, { u: { m: { lines: ['교차회로', '지하층', '급속 연소확대'] } } }).score, 3.3));
const qSub = { q: '', x: { type: 'calc', points: 6, subq: [{ label: '(가)', numeric: ohm }, { label: '(나)', points: 2 }, { label: '(다)' }] } };
t('소문항 배점 균등 분배(6점, 하나 2점)', () => assert.deepEqual(unitsOf(qSub).map(u => u.points), [2, 2, 2]));
const q8in7 = { q: '', x: { type: 'calc', points: 8, subq: Array.from({ length: 7 }, (_, i) => ({ label: String(i) })) } };
t('8점을 7칸에 나눠도 합계 8', () => assert.equal(Math.round(unitsOf(q8in7).reduce((a, u) => a + u.points, 0) * 10) / 10, 8));
t('소문항 유형: 수치/자가/자가', () => assert.deepEqual(unitsOf(qSub).map(u => u.mode), ['num', 'self', 'self']));
t('자가채점 대기 표시', () => assert.equal(gradeB(qSub, { u: {} }).pending, true));
t('자가채점 맞음·부분 득점 합산', () => assert.equal(gradeB(qSub, { u: { 0: { val: '3', unit: 'Ω', calcOk: true }, 1: { self: 'ok' }, 2: { self: 'part', score: 1.5 } } }).score, 5.5));
const qDraw = { q: '', x: { type: 'drawing', points: 5, subq: [] } };
t('도면형은 자가채점만', () => assert.equal(unitsOf(qDraw)[0].mode, 'self'));

console.log('분수 입력');
t('1/16 → 0.0625 정답', () => assert.ok(gradeNumeric({ value: 0.0625, unit: '', decimals: 4, unit_required: false }, '1/16', '').ok));
t('-3/4 → -0.75, 1/0 → NaN', () => { assert.equal(parseNum('-3/4'), -0.75); assert.ok(Number.isNaN(parseNum('1/0'))); });

console.log(`\n${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
