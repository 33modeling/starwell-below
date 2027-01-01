# starwell-below · 코드와 운영 흐름

[README](../README.md) · [SVG](./code-atlas.svg) · [Git `c2ed6bbb43`](https://github.com/33modeling/starwell-below/tree/c2ed6bbb439a884930fbc5803fb42e84a0bf0296)

대상 파일 35개 중 35개를 선택했습니다. 실행 기록은 수집하지 않습니다. 경로와 줄 번호를 누르면 분석한 버전으로 이동합니다.

![starwell-below · 소스에서 확인한 구조](./code-atlas.svg)

## 01 · 데이터가 드나드는 지점

각 단계에서 찾은 독립적인 코드 위치입니다. 같은 데이터가 모든 지점을 통과하는지는 호출부에서 확인하세요.

- **입력** · `addEventListener` [`web/js/main.js:301`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L301) · `addEventListener` [`web/js/input.js:23`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/input.js#L23)
- **처리** · `filter` [`web/js/main.js:27`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L27) · `filter` [`web/js/ui.js:10`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/ui.js#L10)
- **저장** · `localStorage` [`web/js/save.js:15`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/save.js#L15) · `writeFileSync` [`tools/build-world.mjs:4`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tools/build-world.mjs#L4)
- **출력** · `renderTiles` [`web/js/main.js:61`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L61) · `textContent` [`web/js/ui.js:122`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/ui.js#L122)

## 02 · 주요 호출 순서

[`web/js/main.js:66`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L66) · `paintWorld` · 함수 호출식

1. [`drawBackground:68`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L68)
2. [`light:69`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L69)
3. [`mid:69`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L69)
4. [`drawImage:70`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L70)
5. [`tilesNow:70`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L70)
6. [`drawSave:71`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L71)

소스에 나타난 순서입니다. 분기, 중첩 호출, 비동기 처리에 따라 실행 순서는 달라집니다.

## 03 · 변경 영향

파일을 바꾸기 전에 직접 참조하는 코드와 역방향으로 연결된 테스트를 확인하세요. 합계에는 간접 참조도 들어갑니다.

- **[`web/js/physics.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/physics.js)** · 영향 후보 22 · [`tests/motion.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/motion.test.mjs), [`tests/physics.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/physics.test.mjs), [`tests/world.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/world.test.mjs), [`tools/build-world.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tools/build-world.mjs) …
  - 관련 테스트 · [`tests/art.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/art.test.mjs), [`tests/balance.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/balance.test.mjs), [`tests/motion.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/motion.test.mjs) …
- **[`web/js/sim.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/sim.js)** · 영향 후보 10 · [`tests/art.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/art.test.mjs), [`tests/balance.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/balance.test.mjs), [`tests/motion.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/motion.test.mjs), [`tests/rules.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/rules.test.mjs) …
  - 관련 테스트 · [`tests/art.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/art.test.mjs), [`tests/balance.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/balance.test.mjs), [`tests/motion.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/motion.test.mjs) …
- **[`web/js/worldspec.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/worldspec.js)** · 영향 후보 18 · [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/reach.test.mjs), [`tests/rules.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/rules.test.mjs), [`tests/world.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/world.test.mjs), [`tools/build-world.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tools/build-world.mjs) …
  - 관련 테스트 · [`tests/art.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/art.test.mjs), [`tests/balance.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/balance.test.mjs), [`tests/motion.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/motion.test.mjs) …
- **[`web/js/actors.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/actors.js)** · 영향 후보 15 · [`tests/art.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/art.test.mjs), [`tests/motion.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/motion.test.mjs), [`tests/rules.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/rules.test.mjs), [`tools/bots.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tools/bots.mjs) …
  - 관련 테스트 · [`tests/art.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/art.test.mjs), [`tests/balance.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/balance.test.mjs), [`tests/motion.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/motion.test.mjs) …
- **[`web/js/save.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/save.js)** · 영향 후보 8 · [`tests/art.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/art.test.mjs), [`tests/balance.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/balance.test.mjs), [`tests/motion.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/motion.test.mjs), [`tests/rules.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/rules.test.mjs) …
  - 관련 테스트 · [`tests/art.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/art.test.mjs), [`tests/balance.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/balance.test.mjs), [`tests/motion.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/motion.test.mjs) …

## 04 · 구성 요소와 경계

[구조도](./code-structure.svg)에서 모듈과 선언 위치를 확인할 수 있습니다.

- **화면** · `body` [`web/index.html:11`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/index.html#L11) · `document.getElementById` [`web/js/main.js:16`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L16)
- **데이터 저장** · `localStorage` [`web/js/save.js:15`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/save.js#L15)

- [`web/index.html`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/index.html) → 스타일 적용 [`web/style.css`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/style.css) · 불러옴 [`web/js/main.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js)
- [`web/js/main.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js) → 가져옴 [`web/js/world.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/world.js) · 가져옴 [`web/js/sim.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/sim.js) · 가져옴 [`web/js/actors.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/actors.js)
- [`web/js/sim.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/sim.js) → 가져옴 [`web/js/physics.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/physics.js) · 가져옴 [`web/js/world.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/world.js) · 가져옴 [`web/js/worldspec.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/worldspec.js)
- [`tick:217`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L217) → 호출식 [`menu:240`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L240) · 호출식 [`pause:284`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L284) · 호출식 [`openMap:289`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L289)

## 05 · 다른 저장소와의 연결

검사한 코드·설정과 README에서 표시할 직접 참조를 찾지 못했습니다.

## 06 · 저장 구조와 관계

분석 범위에서 CREATE TABLE 선언을 찾지 못했습니다. 외부 DB나 ORM이 있을 수 있습니다.

- **데이터 저장** · `localStorage` [`web/js/save.js:15`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/save.js#L15)
- **저장** · `localStorage` [`web/js/save.js:15`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/save.js#L15) · `writeFileSync` [`tools/build-world.mjs:4`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tools/build-world.mjs#L4)

## 07 · 빌드와 배포

파일별 선언 순서입니다. 배포 성공 여부는 원격 실행 기록으로 확인하세요.

- [`tools/build.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tools/build.mjs) · [`build.mjs:1`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tools/build.mjs#L1)
- [`package.json`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/package.json) · [`npm run test:9`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/package.json#L9) → [`npm run test:e2e:10`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/package.json#L10) → [`npm run build:11`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/package.json#L11)
- [`artwork-source/build.py`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/artwork-source/build.py) · [`build.py:1`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/artwork-source/build.py#L1)

## 08 · 문서 갱신

소유자 PC의 갱신기가 기본 브랜치의 새 커밋을 확인하고 입력이 달라졌을 때 이 문서와 그림을 다시 만듭니다. 관리 영역을 직접 고치거나 브랜치가 바뀌면 자동 반영을 중단합니다.

## 09 · 테스트 근거

테스트 파일 후보 11개 · 테스트에서 직접 참조한 파일 12개. 이 수치는 실행 통과율이나 코드 커버리지를 나타내지 않습니다.

루트 또는 coverage 폴더에 사용할 수 있는 coverage-summary.json이 없어 줄 커버리지는 미확인입니다.

[`tests/art.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/art.test.mjs), [`tests/balance.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/balance.test.mjs), [`tests/e2e/browser.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/e2e/browser.mjs), [`tests/e2e/server.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/e2e/server.mjs), [`tests/e2e/smoke.e2e.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/e2e/smoke.e2e.mjs), [`tests/motion.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/motion.test.mjs), [`tests/physics.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/physics.test.mjs), [`tests/reach.test.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/reach.test.mjs) …

- [`tests/reach.test.mjs:6`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/reach.test.mjs#L6) → [`web/js/world.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/world.js)
- [`tests/reach.test.mjs:7`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/reach.test.mjs#L7) → [`tools/solver.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tools/solver.mjs)
- [`tests/reach.test.mjs:8`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/reach.test.mjs#L8) → [`tools/build-world.mjs`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tools/build-world.mjs)
- [`tests/reach.test.mjs:9`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/reach.test.mjs#L9) → [`web/js/worldspec.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/worldspec.js)
- [`tests/physics.test.mjs:4`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/physics.test.mjs#L4) → [`web/js/physics.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/physics.js)
- [`tests/physics.test.mjs:5`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/physics.test.mjs#L5) → [`web/js/world.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/world.js)

## 10 · 유지보수 점검

순환 참조 그룹 0개 · 1 KiB 이상 동일 파일 그룹 0개. 정적 참조와 Git 파일 내용을 기준으로 확인했습니다.

Python과 JS·TS의 이름 있는 함수 651개 중 80줄 초과 7개, 분기 지표 15 초과 46개입니다. 지표는 1에 조건식, 반복, 예외 분기와 논리식 등을 더한 검토용 수치입니다.

- 길이 · [`makeRoom:150`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tools/build-world.mjs#L150) (189) · [`step:106`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/physics.js#L106) (132) · [`createUI:79`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/ui.js#L79) (107)
- 분기 지표 · [`makeRoom:150`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tools/build-world.mjs#L150) (166) · [`step:318`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/sim.js#L318) (134) · [`step:106`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/physics.js#L106) (100)
