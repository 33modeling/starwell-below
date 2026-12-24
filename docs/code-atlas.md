# starwell-below · 코드와 운영 흐름

[README](../README.md) · [SVG](./code-atlas.svg) · [Git `90fd4c2816`](https://github.com/33modeling/starwell-below/tree/90fd4c2816ad6987c45e94e74c71f02419962621)

대상 파일 23개 중 23개를 선택했습니다. 실행 기록은 수집하지 않습니다. 경로와 줄 번호를 누르면 분석한 버전으로 이동합니다.

![starwell-below · 유지보수 점검](./code-atlas.svg)

## 01 · 데이터가 드나드는 지점

각 단계에서 찾은 독립적인 코드 위치입니다. 같은 데이터가 모든 지점을 통과하는지는 호출부에서 확인하세요.

- **입력** · `addEventListener` [`web/js/main.js:475`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L475) · `addEventListener` [`web/js/input.js:19`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/input.js#L19)
- **처리** · `filter` [`web/js/main.js:24`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L24) · `JSON.parse` [`web/js/save.js:15`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/save.js#L15)
- **저장** · `localStorage` [`web/js/save.js:13`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/save.js#L13) · `writeFileSync` [`tools/build-world.mjs:4`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/build-world.mjs#L4)
- **출력** · `renderTiles` [`web/js/main.js:9`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L9) · `renderTiles` [`web/js/art.js:27`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/art.js#L27)

## 02 · 주요 호출 순서

[`web/js/main.js:46`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L46) · `loadRoom` · 함수 호출식

1. [`Set:48`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L48)
2. [`doorCells:51`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L51)
3. [`buildTiles:57`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L57)
4. [`savePoint:60`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L60)
5. [`spawnPoint:61`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L61)
6. [`makePlayer:62`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L62)

소스에 나타난 순서입니다. 분기, 중첩 호출, 비동기 처리에 따라 실행 순서는 달라집니다.

## 03 · 변경 영향

파일을 바꾸기 전에 직접 참조하는 코드와 역방향으로 연결된 테스트를 확인하세요. 합계에는 간접 참조도 들어갑니다.

- **[`web/js/physics.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/physics.js)** · 영향 후보 12 · [`tests/physics.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/physics.test.mjs), [`tests/world.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/world.test.mjs), [`tools/build-world.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/build-world.mjs), [`tools/solver.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/solver.mjs) …
  - 관련 테스트 · [`tests/physics.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/physics.test.mjs), [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs), [`tests/world.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/world.test.mjs)
- **[`web/js/world.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/world.js)** · 영향 후보 9 · [`tests/physics.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/physics.test.mjs), [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs), [`tests/world.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/world.test.mjs), [`tools/solver.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/solver.mjs) …
  - 관련 테스트 · [`tests/physics.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/physics.test.mjs), [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs), [`tests/world.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/world.test.mjs)
- **[`web/js/worldspec.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/worldspec.js)** · 영향 후보 8 · [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs), [`tests/world.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/world.test.mjs), [`tools/build-world.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/build-world.mjs), [`web/js/art.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/art.js) …
  - 관련 테스트 · [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs), [`tests/world.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/world.test.mjs)
- **[`tools/build-world.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/build-world.mjs)** · 영향 후보 3 · [`package.json`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/package.json), [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs), [`tools/debug-room.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/debug-room.mjs)
  - 관련 테스트 · [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs)
- **[`tools/solver.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/solver.mjs)** · 영향 후보 4 · [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs), [`tools/build-world.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/build-world.mjs), [`tools/debug-room.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/debug-room.mjs)
  - 관련 테스트 · [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs)

## 04 · 구성 요소와 경계

[구조도](./code-structure.svg)에서 모듈과 선언 위치를 확인할 수 있습니다.

- **화면** · `body` [`web/index.html:11`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/index.html#L11) · `document.getElementById` [`web/js/main.js:13`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L13)
- **데이터 저장** · `localStorage` [`web/js/save.js:13`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/save.js#L13)

- [`web/index.html`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/index.html) → 스타일 적용 [`web/style.css`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/style.css) · 불러옴 [`web/js/main.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js)
- [`web/js/main.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js) → 가져옴 [`web/js/world.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/world.js) · 가져옴 [`web/js/actors.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/actors.js) · 가져옴 [`web/js/art.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/art.js)
- [`web/js/art.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/art.js) → 가져옴 [`web/js/physics.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/physics.js) · 가져옴 [`web/js/worldspec.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/worldspec.js)
- [`tick:413`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L413) → 호출식 [`openPause:464`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L464) · 호출식 [`stepPlay:160`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L160) · 호출식 [`respawnAtSave:125`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L125)

## 05 · 다른 저장소와의 연결

검사한 코드·설정과 README에서 표시할 직접 참조를 찾지 못했습니다.

## 06 · 저장 구조와 관계

분석 범위에서 CREATE TABLE 선언을 찾지 못했습니다. 외부 DB나 ORM이 있을 수 있습니다.

- **데이터 저장** · `localStorage` [`web/js/save.js:13`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/save.js#L13)
- **저장** · `localStorage` [`web/js/save.js:13`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/save.js#L13) · `writeFileSync` [`tools/build-world.mjs:4`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/build-world.mjs#L4)

## 07 · 빌드와 배포

파일별 선언 순서입니다. 배포 성공 여부는 원격 실행 기록으로 확인하세요.

- [`tools/build.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/build.mjs) · [`build.mjs:1`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/build.mjs#L1)
- [`package.json`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/package.json) · [`npm run test:9`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/package.json#L9) → [`npm run test:e2e:10`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/package.json#L10) → [`npm run build:11`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/package.json#L11)

## 08 · 문서 갱신

소유자 PC의 갱신기가 기본 브랜치의 새 커밋을 확인하고 입력이 달라졌을 때 이 문서와 그림을 다시 만듭니다. 관리 영역을 직접 고치거나 브랜치가 바뀌면 자동 반영을 중단합니다.

## 09 · 테스트 근거

테스트 파일 후보 6개 · 테스트에서 직접 참조한 파일 5개. 이 수치는 실행 통과율이나 코드 커버리지를 나타내지 않습니다.

루트 또는 coverage 폴더에 사용할 수 있는 coverage-summary.json이 없어 줄 커버리지는 미확인입니다.

[`tests/e2e/browser.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/e2e/browser.mjs), [`tests/e2e/server.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/e2e/server.mjs), [`tests/e2e/smoke.e2e.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/e2e/smoke.e2e.mjs), [`tests/physics.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/physics.test.mjs), [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs), [`tests/world.test.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/world.test.mjs)

- [`tests/reach.test.mjs:6`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs#L6) → [`web/js/world.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/world.js)
- [`tests/reach.test.mjs:7`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs#L7) → [`tools/solver.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/solver.mjs)
- [`tests/reach.test.mjs:8`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs#L8) → [`tools/build-world.mjs`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/build-world.mjs)
- [`tests/reach.test.mjs:9`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/reach.test.mjs#L9) → [`web/js/worldspec.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/worldspec.js)
- [`tests/world.test.mjs:5`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/world.test.mjs#L5) → [`web/js/world.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/world.js)
- [`tests/world.test.mjs:6`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tests/world.test.mjs#L6) → [`web/js/worldspec.js`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/worldspec.js)

## 10 · 유지보수 점검

순환 참조 그룹 0개 · 1 KiB 이상 동일 파일 그룹 0개. 정적 참조와 Git 파일 내용을 기준으로 확인했습니다.

Python과 JS·TS의 이름 있는 함수 166개 중 80줄 초과 4개, 분기 지표 15 초과 16개입니다. 지표는 1에 조건식, 반복, 예외 분기와 논리식 등을 더한 검토용 수치입니다.

- 길이 · [`makeRoom:78`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/build-world.mjs#L78) (164) · [`updateBoss:60`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/actors.js#L60) (135) · [`step:106`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/physics.js#L106) (132)
- 분기 지표 · [`makeRoom:78`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/tools/build-world.mjs#L78) (133) · [`stepPlay:160`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/main.js#L160) (111) · [`updateBoss:60`](https://github.com/33modeling/starwell-below/blob/90fd4c2816ad6987c45e94e74c71f02419962621/web/js/actors.js#L60) (106)
