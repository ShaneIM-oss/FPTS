# 소방설비기사(전기) 실기 기출 학습앱 v9

같은 실기 기출 데이터를 **A 객관식(4지선다)** 과 **B 필답형(계산·서술·도면)** 으로 풀 수 있는 단일 HTML 학습앱입니다. 같은 문항의 A·B 풀이 기록은 하나로 합산되어 오답노트·간격 복습을 함께 씁니다.

- 앱: [`dist/소방설비기사_전기_실기_v9.html`](dist/) — 파일 하나, 오프라인 동작(수식 KaTeX·글꼴 내장)
- 계획: [`docs/작업계획서.md`](docs/작업계획서.md) · 설계: [`docs/design/`](docs/design/) · 사용법: [`docs/사용안내.md`](docs/사용안내.md)

> 이 저장소에는 **앱과 도구만** 있습니다. 기출 스캔본에서 옮긴 문항·해설·도면(`data/`)은 출판사 저작물이라 공개 저장소에 올리지 않습니다(`.gitignore`). 앱을 열고 **설정·자료 → 팩 파일 선택**으로 개인 팩을 넣어 쓰세요. 시험용으로 직접 만든 예시 팩은 [`tests/fixtures/demo-pack.json`](tests/fixtures/demo-pack.json)입니다.

## 기능

| 구분 | 내용 |
|---|---|
| 모드 | 홈 상단 토글 `[A 객관식 \| B 필답형]` (마지막 선택 저장) |
| B 계산 | 계산과정 + 답 + 단위. 소수 자리 반올림 비교(35.555→35.56), 단위 별칭, 단위 누락 오답, "계산과정 맞음" 확인해야 만점 |
| B 서술 | 요구 가지 수만큼 한 줄씩. 키워드·동의어 자동채점, 초과 기재 시 앞 N개만, 중복 1개, 순서 지정 문항, 빈칸 숫자는 전체 일치. "이 표현도 정답으로 인정" |
| B 도면 | 종이에 그린 답안 사진 첨부 → 정답 도면과 비교해 자가채점 |
| 기록 | 확정 점수가 만점일 때만 "맞음". 득점 이력·마지막 답안·모드별 로그 별도 저장 |
| 학습 | 연도·회차·유형별 모듈, 연습/실전(3시간 타이머)/오늘 복습/오답 복습, 이어서 풀기, 오답노트, 이론 정리 검색, 모드·유형별 통계 |
| 부가 | B 답안 음성 입력(🎤, 숫자·단위 자동 변환), AI 답변 보기(문제 자동 복사 → Claude·Gemini·ChatGPT 웹으로 보내기, 받은 답 텍스트·이미지 보관·수정), AI 채점 의견(선택, 기본 꺼짐), 법령 원문 링크·현행 조문 조회(중계 필요), 백업/복원, 비공개 저장소 GitHub 동기화 |

## 모바일에서 쓰기 (음성 입력 포함)

음성 입력은 보안 연결(https)에서만 작동합니다. HTML 파일을 직접 열거나 카카오톡 등 앱 안의 브라우저로 열면 막힙니다.

1. 저장소에 푸시하면 GitHub Actions가 **기출 데이터가 없는 앱**을 GitHub Pages에 올립니다(`.github/workflows/pages.yml`). 저장소 Settings → Pages → Source를 **GitHub Actions**로 설정해야 합니다.
2. 휴대폰 Chrome(Android) 또는 Safari(iPhone)로 Pages 주소를 엽니다.
3. 주소창 왼쪽 아이콘 → 마이크 허용. iPhone은 설정 → 일반 → 키보드 → 받아쓰기를 켭니다.
4. 설정·자료 → 팩 파일 선택으로 `data/packs/*.json`을 넣습니다. 데이터는 그 기기 브라우저 안에만 저장되며 인터넷에 올라가지 않습니다.

## 폴더

```
src/        앱 소스 (index.html 틀, css/app.css, js/*.js — 번호순으로 이어 붙음, grade.js는 채점 순수 함수)
vendor/     KaTeX 0.16.47 (MIT)
tools/      build.py · make_pack.py · validate.py · check_tex.mjs · law-relay-worker.js
tests/      grade.test.mjs (채점) · ai-notes.test.mjs (AI 답변 보관) · voice.test.mjs (음성 변환) · fixtures/demo-pack.json
dist/       빌드 결과(자료 없음)
data/       (git 제외) master/ 문항 JSON · figures/ 도면 · packs/ 팩 · build/ 자료 내장 개인용 빌드
```

## 개발

```powershell
node tests/grade.test.mjs                               # 채점 테스트
node tests/ai-notes.test.mjs                            # AI 답변 보관 테스트
node tests/voice.test.mjs                               # 음성 입력 변환 테스트
python tools/validate.py data/master/2025-1.json        # 데이터 검증(번호·배점 100·그림·객관식·수식)
python tools/make_pack.py data/master/2025-1.json       # → data/packs/silgi-2025-1.json
python tools/build.py                                   # → dist/ (자료 없음)
python tools/build.py --embed data/packs/*.json --out data/build/실기_자료포함.html   # 개인용(자료 내장)
```

필요: Python 3 + Pillow, Node.js. 데이터 형식은 작업계획서 §4.1(마스터 JSON)·§4.2(v9-addpack)를 따릅니다.

## 법령 API

국가법령정보센터 Open API(`law.go.kr/DRF`)는 CORS 헤더가 없어 브라우저에서 직접 호출할 수 없습니다. [`tools/law-relay-worker.js`](tools/law-relay-worker.js)를 Cloudflare Workers에 올리고(인증값 OC는 Worker 비밀 변수), 앱 설정에 중계 URL을 넣으면 해설 화면에서 현행 조문을 볼 수 있습니다. 중계가 없어도 원문 링크는 항상 열립니다.
