# 설계서: GitHub Pages 자동 배포 (모바일 음성 입력용 https 주소)

* 작성일: 2026-12-19
* 상태: 구현 완료(푸시 후 Pages 설정 확인 필요)
* 관련 요청: 모바일에서 음성 인식이 막힘 → 앱을 https 주소로 제공

## 1. 목적 및 배경
Web Speech API는 보안 컨텍스트(https)에서만 마이크를 쓸 수 있다. HTML 파일을 직접 열거나(file://) 메신저 인앱 브라우저로 열면 막힌다. GitHub Pages로 https 주소를 제공한다.

## 2. 문제 정의
저장소에 배포 설정이 없어 공개 주소가 없다(404).

## 3. 요구사항
### 3.1 기능
* main 푸시 시 `tools/build.py`로 **기출 데이터가 없는** 앱 단일 HTML을 만들어 Pages에 올린다.
* 수동 실행(workflow_dispatch) 가능.
### 3.2 비기능
* 출판사 저작물(`data/`, 내장 빌드)은 절대 배포하지 않는다.
* 외부 액션은 GitHub 공식 액션만 사용한다.

## 4. 범위
### 포함
* `.github/workflows/pages.yml`
* 데이터 미포함 검증 단계(산출물에 문항 팩이 없는지 확인)
* README·사용안내에 모바일 접속 방법
### 제외
* 저장소 이름 변경, Pages 소스 설정(GitHub 화면에서 사용자가 수행)
* 서비스 워커/PWA(별도 과제)

## 5. 현재 구조 및 영향받는 파일
* `tools/build.py` (`--out`, 기본은 데이터 없는 앱), `vendor/katex/`, `src/`
* 신규: `.github/workflows/pages.yml`
* 수정: `README.md`, `docs/사용안내.md`

## 6. 사용자 흐름
푸시 → Actions가 빌드 → `https://<계정>.github.io/<저장소명>/` → 휴대폰 Chrome/Safari에서 열기 → 설정·자료에서 팩 파일 추가(데이터는 기기 안에만 저장).

## 7. 기술 설계
* 워크플로: checkout → setup-python → `python tools/build.py --out _site/index.html` → 검증(grep) → configure-pages → upload-pages-artifact → deploy-pages.
* 권한: contents read, pages write, id-token write. concurrency `pages`.
* 앱은 단일 파일이라 base path 문제가 없다. 저장소 이름이 바뀌어도 워크플로 수정이 필요 없다.

## 8. 예외 처리
* 빌드 실패 시 배포하지 않는다. 산출물에 `v9-addpack` 데이터 문항이 있으면 실패 처리한다.

## 9. 보안·개인정보
* Pages 사이트는 누구나 접근 가능. 앱 코드만 공개(이미 공개 저장소). 토큰·키는 저장소에 없다.
* 음성은 브라우저 제공자 서버로 전송됨(앱 안내에 이미 표기).

## 10. 호환성
기존 코드 변경 없음. localStorage/IndexedDB는 origin별이므로 Pages 주소에서는 새로 시작한다(백업 복원으로 이전).

## 11. 구현 계획
1. 워크플로 작성 2. 로컬에서 같은 빌드 명령 실행·산출물 확인 3. 문서 갱신 4. 커밋·푸시

## 12. 검증 계획
* 로컬: 빌드 성공, 산출물 크기·문항 0 확인, 브라우저에서 열려 오류 없음.
* 원격: Actions 실행 결과(사용자 설정 후), 휴대폰 실기기 마이크 — 미검증.

## 13. 완료 기준
* [x] 워크플로 푸시됨
* [x] 로컬 빌드 산출물에 데이터 없음(내장 팩 0, 문항 0 확인)
* [x] Pages 주소 200 응답 확인

## 14. 가정·미해결
* 저장소 이름을 FPTS로 변경했고 Pages 주소는 https://shaneim-oss.github.io/FPTS/ (200 확인, 2026-12-19).

## 15. 위험
* Pages 소스가 "GitHub Actions"로 설정되지 않으면 배포 실패 → 안내.

## 16. 변경 이력
* 2026-12-19 초안·구현
