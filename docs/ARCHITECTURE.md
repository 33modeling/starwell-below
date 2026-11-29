# starwell-below 소프트웨어 설계

별우물 아래 — 흙인형 모아의 메트로배니아 웹 게임(Canvas 2D, 방 66·능력 6·보스 6)

브라우저 진입 파일은 `web/index.html`입니다.
HTML에 선언된 로컬 스크립트 순서는 `web/js/main.js`입니다.

### 실행과 구성

`web/index.html`, `web/js/main.js`, `package.json`, `tools/build.mjs`, `scripts/serve.mjs`, `tools/build-world.mjs`, `tools/debug-room.mjs`, `tools/solver.mjs`

### 모듈 연결

| 호출 또는 재노출 모듈 | 참조하는 로컬 모듈 |
|---|---|
| `web/js/main.js` | `web/js/physics.js`, `web/js/world.js`, `web/js/worldspec.js`, `web/js/input.js`, `web/js/save.js`, `web/js/audio.js`, `web/js/actors.js`, `web/js/art.js` |
| `scripts/serve.mjs` | `tests/e2e/server.mjs` |
| `tools/build-world.mjs` | `web/js/worldspec.js`, `web/js/physics.js`, `tools/solver.mjs` |
| `tools/debug-room.mjs` | `tools/solver.mjs` |
| `tools/solver.mjs` | `web/js/physics.js`, `web/js/world.js` |
| `web/js/actors.js` | `web/js/physics.js` |

### 코드에서 찾을 수 있는 동작

| 구현 위치 | 함수 또는 타입 |
|---|---|
| `web/js/main.js` | `doorCells`, `loadRoom`, `addReward`, `retile`, `markBroken` |
| `tools/build-world.mjs` | `rng`, `abstractProgress`, `makeRoom`, `gateHere`, `checkRoom` |
| `tools/solver.mjs` | `macrosFor`, `inputAt`, `snapshot`, `classify`, `RoomSolver` |
| `web/js/actors.js` | `makeEnemy`, `updateEnemy`, `makeBoss`, `aim`, `updateBoss` |

### 변경 검증

프로젝트가 제공하는 명령은 `npm run build`, `npm test`, `npm run test:e2e`입니다.
관련 검사는 `tests/physics.test.mjs`, `tests/reach.test.mjs`, `tests/world.test.mjs`에서 확인할 수 있습니다.

### 요청과 상태 변경

- `web/js/main.js` — 처리하는 이벤트는 `click`, `pointerdown`, `keydown`입니다.

### 구성요소 간 처리 흐름

- `web/js/main.js:133` · `pickup` → {`showMsg`, `toast`, `showEnding`, `burst`}
- `web/js/main.js:160` · `stepPlay` → {`burst`, `markBroken`, `retile`, `hurt`}
- `web/js/physics.js:106` · `step` → {`tileAt`, `wallSide`, `onPlatOnly`, `solidIn`}
- `web/js/physics.js:64` · `breakFlood` → {`tileAt`, `setTile`}

### 테스트로 고정한 동작

- 바닥에 서면 땅에 닿은 상태가 되고 떨어지지 않는다 (`tests/physics.test.mjs`)
- 점프 높이는 약 4칸(64~75px), 버튼을 일찍 떼면 낮게 뛴다 (`tests/physics.test.mjs`)
- 지도 전체(66방)와 모든 물건에 닿는다 (`tests/reach.test.mjs`)
- 능력·보스는 설계한 순서대로만 열린다(건너뛰기 없음) (`tests/reach.test.mjs`)

검토 기준 커밋은 `28b4e95655f177c525873fcd14fdd209de36ccf9`입니다.
