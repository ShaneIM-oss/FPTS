// 음성 입력 변환 테스트 — 실행: node tests/voice.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

vm.runInThisContext(fs.readFileSync(new URL('../src/js/04-voice.js', import.meta.url), 'utf8'));
const { voNum, voUnit, voSplit, voMerge } = globalThis.VO;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}
const num = s => { const r = voNum(s); assert.ok(r.ok, s + ' 변환 실패'); return r.s; };

console.log('숫자');
t('35.56 그대로', () => assert.equal(num('35.56'), '35.56'));
t('"35 . 56", "1,200" 공백·쉼표', () => { assert.equal(num('35 . 56'), '35.56'); assert.equal(num('1,200'), '1200'); });
t('삼십오 점 오육 → 35.56', () => assert.equal(num('삼십오 점 오육'), '35.56'));
t('마이너스 영 점 오 → -0.5', () => assert.equal(num('마이너스 영 점 오'), '-0.5'));
t('천이백 → 1200, 이만 삼천 → 23000, 백 → 100', () => { assert.equal(num('천이백'), '1200'); assert.equal(num('이만 삼천'), '23000'); assert.equal(num('백'), '100'); });
t('3천 → 3000, 2만5천 → 25000', () => { assert.equal(num('3천'), '3000'); assert.equal(num('2만5천'), '25000'); });
t('일이삼 자릿수 읽기 → 123', () => assert.equal(num('일이삼'), '123'));
t('점 오 → 0.5, 사십팔 점 칠이 → 48.72', () => { assert.equal(num('점 오'), '0.5'); assert.equal(num('사십팔 점 칠이'), '48.72'); });
t('분수: 3분의 1 → 1/3, 십육분의 일 → 1/16, 1/16 그대로', () => { assert.equal(num('3분의 1'), '1/3'); assert.equal(num('십육분의 일'), '1/16'); assert.equal(num('1/16'), '1/16'); });
t('끝말 "입니다" 무시', () => assert.equal(num('이백 입니다'), '200'));
t('숫자가 아니면 실패·원문', () => { const r = voNum('모르겠음'); assert.equal(r.ok, false); assert.equal(r.s, '모르겠음'); });
t('0분의 1은 실패', () => assert.equal(voNum('영분의 일').ok, false));

console.log('단위');
t('럭스 → lx, 볼트 → V, 밀리암페어 → mA', () => { assert.equal(voUnit('럭스'), 'lx'); assert.equal(voUnit('볼트'), 'V'); assert.equal(voUnit('밀리암페어'), 'mA'); });
t('킬로 볼트 암페어 → kVA (띄어 말해도)', () => assert.equal(voUnit('킬로 볼트 암페어'), 'kVA'));
t('제곱 밀리미터 → mm², 옴 → Ω, 퍼센트 → %', () => { assert.equal(voUnit('제곱 밀리미터'), 'mm²'); assert.equal(voUnit('옴'), 'Ω'); assert.equal(voUnit('퍼센트'), '%'); });
t('이미 기호면 그대로, 모르는 말은 원문', () => { assert.equal(voUnit('lx'), 'lx'); assert.equal(voUnit('뭔가'), '뭔가'); });

console.log('줄 나누기');
t('"감지기 다음 발신기 다음 수신기" → 3줄', () => assert.deepEqual(voSplit('감지기 다음 발신기 다음 수신기'), ['감지기', '발신기', '수신기']));
t('"다음"이 단어 일부면 안 나눔', () => assert.deepEqual(voSplit('다음날 점검'), ['다음날 점검']));
t('빈 조각 제거', () => assert.deepEqual(voSplit('다음 표시등 다음'), ['표시등']));

console.log('확정 결과 병합(Android 누적)');
const feed = fs => fs.reduce((segs, f) => voMerge(segs, f).segs, []);
t('보고된 누적 시퀀스 → 한 문장', () => assert.deepEqual(feed(['유도', '유도 전동기', '유도 전동기 아이엠을', '유도 전동기 아이엠을 현장측과']), ['유도 전동기 아이엠을 현장측과']));
t('같은 결과 재전달은 무시', () => { const r = voMerge(['유도 전동기'], '유도 전동기'); assert.deepEqual(r.segs, ['유도 전동기']); assert.equal(r.changed, false); });
t('짧은 사본이 늦게 와도 무시', () => assert.deepEqual(voMerge(['유도 전동기 아이엠'], '유도').segs, ['유도 전동기 아이엠']));
t('PC: 서로 다른 문장은 이어 붙임', () => assert.deepEqual(feed(['감지기를 설치한다', '발신기도 설치한다']), ['감지기를 설치한다', '발신기도 설치한다']));
t('공백 차이 무시', () => assert.deepEqual(feed(['유도전동기', '유도 전동기 아이엠']), ['유도 전동기 아이엠']));
t('누적 교체 후 새 문장 추가', () => assert.deepEqual(feed(['유도', '유도 전동기', '정지 제어']), ['유도 전동기', '정지 제어']));
t('새 문장 뒤 누적은 마지막만 교체', () => assert.deepEqual(feed(['가나', '다라', '다라 마바']), ['가나', '다라 마바']));
t('전체를 포괄하는 누적은 전부 교체', () => assert.deepEqual(feed(['가나', '다라', '가나 다라 마바']), ['가나 다라 마바']));
t('빈 결과 무시', () => assert.deepEqual(voMerge(['가'], '  ').segs, ['가']));
t('replaced 표시', () => { assert.equal(voMerge(['가'], '가나').replaced, true); assert.equal(voMerge(['가'], '나다').replaced, false); });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
