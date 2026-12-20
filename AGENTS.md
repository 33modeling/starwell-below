> **작업 순서** · 이 문서와 [프로젝트 안내](./README.md)를 먼저 읽는다. 수정할 파일까지 경로를 따라 하위 지침을 확인하고, 기존 변경 사항과 이번 작업의 검증 범위를 구분한다.

<!-- repo-navigation:begin -->
# 에이전트 작업 가이드 · starwell-below

별우물 아래 (Starwell Below) — 떨어진 별 조각을 쫓아 우물 아래 지하 세계로 내려간 흙인형 모아의 메트로배니아 웹 게임입니다.

- 작업 전 읽을 문서 · `README.md`, `docs/ARCHITECTURE.md`.

## 변경 지점 찾기

- 환경·빌드 설정 · `package.json`. 버전과 작업 디렉터리를 확인하고 기존 잠금 파일을 유지한다.
- 진입 후보 — `web/js/main.js` · `loadRoom`, `startGame`, `respawnAtSave`, `stepPlay` · `requestAnimationFrame`
- 화면 구성 — `web/index.html` · `game`, `save-info`, `app`, `stage`
- 산출물 생성 — `tools/build.mjs` · `walk`
- `scripts/serve.mjs`
- `web/js/input.js` · `createInput`, `refresh`, `onKey`, `keyAt`
- `web/js/art.js` · `renderTiles`, `drawSave`, `hash`, `drawBackground`
- `web/js/save.js` · `newSave`, `loadSave`, `writeSave`, `clearSave` · `localStorage`
- `web/js/audio.js` · `tone`, `setSound`, `unlock` · `AudioContext`

## 함께 추적할 참조

- `web/js/main.js`에서 참조하는 경로 · `web/js/physics.js`, `web/js/world.js`, `web/js/worldspec.js`, `web/js/input.js`.
- `web/index.html`에서 참조하는 경로 · `web/style.css`, `web/js/main.js`.
- `tools/build.mjs`에서 참조하는 경로 · `tools/build-world.mjs`.
- `scripts/serve.mjs`에서 참조하는 경로 · `tests/e2e/server.mjs`.
- 이름이나 형식을 바꾸기 전에 참조 측의 기본값과 경로 해석을 확인한다. 직접 적힌 참조만으로 동적 로딩이나 모든 호출 관계가 드러나지는 않는다.
- 작성 당시 변경 이력에서 함께 살펴볼 파일 · `package.json`, `scripts/serve.mjs`. 작업 시점에는 `git log -5 --oneline -- .`에서 범위를 다시 확인한다.

## 작업 순서와 회귀 기준

- `web/js/main.js` · `stepPlay` 정의 부근의 `burst`, `markBroken`, `retile`, `hurt` 호출을 대조한다. 입력 가공과 결과 반영 중 어느 단계에서 값이 달라지는지 나눠 본다.
- `web/js/input.js` · `poll` 정의 부근의 `pad` 호출을 대조한다. 입력 가공과 결과 반영 중 어느 단계에서 값이 달라지는지 나눠 본다.
- `web/js/save.js` · `loadSave` 정의 부근의 `newSave` 호출을 대조한다. 입력 가공과 결과 반영 중 어느 단계에서 값이 달라지는지 나눠 본다.
- `web/js/input.js` · `keydown`, `keyup`, `blur`, `pointerdown`, `pointermove`, `pointerup` 이벤트 등록 지점을 찾는다. 동일 동작에서 핸들러가 두 번 불리거나 화면 전환 후 남는지 확인한다.
- 같은 시작 상태로 입력 한 번, 연속 입력, 일시정지 후 재개, 종료 후 재시작을 비교한다. 화면 갱신과 규칙 갱신을 분리하고 프레임 간격이 길어져도 한 사건이 중복 계산되지 않는지 확인한다.
- 판정 오류는 입력 직전과 직후 상태를 먼저 비교한다. 판정은 맞는데 표시만 다르면 화면 좌표 변환, 크기 조정, 이전 장면의 이벤트 구독을 역순으로 점검한다.
- `web/js/save.js` · 빈 저장소와 이전 버전 데이터로 각각 시작한다. 읽기 실패가 정상 데이터 덮어쓰기로 이어지지 않는지 확인한다.
- `web/js/main.js` · 중지와 재진입에서 예약된 콜백이 누적되지 않는지 확인한다. 탭 복귀 직후의 시간 차도 검사한다.
- `web/js/audio.js` · 권한 거절 또는 오디오 초기화 실패 후 재시도와 종료 시 리소스 해제를 확인한다.

## 검증과 인계

- `tests/reach.test.mjs`에서 `web/js/world.js`, `tools/build-world.mjs` 참조를 확인한다. 검토할 사례 · `지도 전체(66방)와 모든 물건에 닿는다`, `능력·보스는 설계한 순서대로만 열린다(건너뛰기 없음)`.
- `tests/world.test.mjs`에서 `web/js/world.js`, `web/js/worldspec.js` 참조를 확인한다. 검토할 사례 · `타일 문자열 길이와 글자가 맞다`, `rooms.js 는 설계(worldspec.js)로 다시 만든 것과 같다`.
- `tests/physics.test.mjs`에서 `web/js/physics.js`, `web/js/world.js` 참조를 확인한다. 검토할 사례 · `바닥에 서면 땅에 닿은 상태가 되고 떨어지지 않는다`, `이단 점프는 능력이 있을 때만, 합쳐 7칸 남짓`.
- 기존 의존성 환경에서 `package.json`의 실행 내용을 확인한다. 변경 범위에 맞춰 `npm test` → `npm run build` 순으로 선택한다.
- 검사 후보 · `tests/e2e/server.mjs` — `startServer`.
- 검사 후보 · `tests/reach.test.mjs` — `phaseOf`.
- 검사 후보 · `tests/world.test.mjs` — `open`.
- 검사 후보 · `tests/physics.test.mjs` — `run`, `room`.
- 좁은 범위로 재현할 때는 테스트의 사전 조건과 외부 의존성을 먼저 읽고 `node --test tests/reach.test.mjs`, `node --test tests/world.test.mjs` 중 해당하는 명령을 선택한다.
- 작업 전후 `git status --short`로 기존 변경을 구분한다. `git diff --cached --check`와 `git diff --cached --stat`으로 커밋 범위를 확인한다. 실행한 검사와 미실행 사유를 구분하고 인증값과 개인 자료는 제외한다.
<!-- repo-navigation:end -->
