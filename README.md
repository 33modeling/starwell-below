# 별우물 아래 (Starwell Below)

> **에이전트 작업 안내** · 수정 전 [AGENTS.md](./AGENTS.md)를 먼저 읽고 작업할 하위 폴더의 지침도 확인하세요. 자동으로 읽지 않는 도구에서는 첫 요청에 `저장소 루트의 AGENTS.md와 작업 경로의 하위 지침을 먼저 읽고 진행해.`를 덧붙이세요.

떨어진 별 조각을 쫓아 우물 아래 지하 세계로 내려간 흙인형 **모아**의 메트로배니아 웹 게임입니다.
이어진 큰 지도 하나를 돌아다니며 능력을 얻어 막힌 길을 열고, 보스를 쓰러뜨려 별 심장에 닿으면 엔딩입니다.

- 방 66개 · 지역 6곳(뿌리 마을터, 수정 동굴, 잠긴 물길, 불씨 대장간, 바람 첨탑, 별 심장)
- 능력 6개: 이끼 장갑(벽 타기), 바람 신(대시), 구름 씨앗(이단 점프), 물방울 숨(수영), 무쇠 발(내려찍기), 불씨 구슬(불탄)
- 보스 6마리, 별돌 7곳(저장·회복), 숨은 체력 조각 13개·탄 강화 9개, 지도 화면
- 적 19종: 저마다 이기는 법이 다르다. 큰 별빛(잠깐 쉬었다 쏘기), 밟기, 돌진으로 지나가기, 지형 장치 이용하기
- 별돌: 별가루로 별자리 힘 8가지를 배워 끼우고, 찾은 별돌로 바로 가고, 이긴 보스와 다시 겨룬다
- 별우물 시련: 열여덟 밤을 버티며 밤마다 힘을 고른다. 날마다 같은 판이 나오는 오늘의 시련이 있다
- Canvas 2D 점그림(CC0, 출처 [web/art/LICENSE.txt](web/art/LICENSE.txt)), 소리는 코드로 만든다. 키보드·마우스·터치·게임패드, 저장은 localStorage

<!-- code-structure:begin -->
## 아키텍처

[**데이터 흐름 · 변경 영향 · 테스트 · 유지보수 보기 →**](./docs/code-atlas.md)

![starwell-below · 아키텍처](./docs/code-structure.svg)

[원본 SVG](./docs/code-structure.svg) · [분석 기준 `c2ed6bbb43`](https://github.com/33modeling/starwell-below/tree/c2ed6bbb439a884930fbc5803fb42e84a0bf0296)

<details>
<summary>그림에 표시한 경로와 근거</summary>

- [`web/index.html`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/index.html)
  - [L9](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/index.html#L9) 스타일 적용 → [`web/style.css`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/style.css)
  - [L84](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/index.html#L84) 불러옴 → [`web/js/main.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js)
- [`web/js/main.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js)
  - [L3](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L3) 가져옴 → [`web/js/world.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/world.js)
  - [L5](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L5) 가져옴 → [`web/js/sim.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/sim.js)
  - [L6](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L6) 가져옴 → [`web/js/actors.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/actors.js)
- [`web/js/sim.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/sim.js)
  - [L4](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/sim.js#L4) 가져옴 → [`web/js/physics.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/physics.js)
  - [L5](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/sim.js#L5) 가져옴 → [`web/js/world.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/world.js)
  - [L6](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/sim.js#L6) 가져옴 → [`web/js/worldspec.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/worldspec.js)
- [`web/js/main.js:217`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L217) · [`tick`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L217)
  - [L222](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L222) 호출식 → [`menu`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L240)
  - [L224](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L224) 호출식 → [`pause`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L284)
  - [L225](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L225) 호출식 → [`openMap`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/main.js#L289)

같이 읽을 테스트

- [`tests/art.test.mjs:32`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/art.test.mjs#L32) → [`web/js/sim.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/sim.js)
- [`tests/save.test.mjs:5`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/tests/save.test.mjs#L5) → [`web/js/sim.js`](https://github.com/33modeling/starwell-below/blob/c2ed6bbb439a884930fbc5803fb42e84a0bf0296/web/js/sim.js)

[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) · [AGENTS.md](./AGENTS.md)

표시한 버전에서 확인한 경로만 발췌했습니다. 실행 순서와 조건별 분기는 해당 줄에서 확인하세요.

</details>
<!-- code-structure:end -->

## 실행

```sh
node scripts/serve.mjs        # http://localhost:8650/
```

빌드 도구가 없는 정적 웹앱입니다. `web/` 을 그대로 올리면 됩니다(`npm run build` 는 검사 후 `dist/` 로 복사).

## 조작

← → 이동 · Z/스페이스 점프 · X/마우스 왼쪽 쏘기(↑ 누르면 위로) · C/Shift/마우스 오른쪽 대시 · 공중에서 ↓ 내려찍기 · M 지도 · Esc 멈춤.
쏘기를 0.7초쯤 쉬면 새싹이 빛나고, 다음 한 발이 네 배로 세다. 별돌 앞에서 ↑ 를 누르면 별돌 창이 열린다.
벽에 붙어 ↑ 로 오르고, 붙은 채 점프하면 벽 차기. 게임패드는 A 점프 · X 쏘기 · B 대시 · Y 지도.
휴대폰은 왼쪽을 누른 채 밀어 움직이고 오른쪽 단추로 점프·쏘기·대시를 한다.

## 구조

| 경로 | 내용 |
|---|---|
| `web/js/physics.js` | 물리·충돌(순수 함수). 게임과 검사기가 같이 씀 |
| `web/js/worldspec.js` | 손으로 짠 지도·연결(능력 문)·방 특징·보스 |
| `web/js/data/rooms.js` | `tools/build-world.mjs` 가 만든 방 타일(손으로 고치지 않음) |
| `tools/solver.mjs` | 도달 검사기: 진짜 물리로 동작 묶음을 흉내 내 방 안 도달·지도 전체 진행을 계산 |
| `web/js/sim.js` | 놀이 규칙(화면·소리·저장 없음). 전투, 지형 장치, 별돌, 별우물 시련 |
| `web/js/actors.js` | 적 19종과 보스 6마리의 움직임 |
| `web/js/main.js` | 장면과 입력을 잇고, 규칙이 알린 일을 그림·소리·저장으로 옮김 |
| `web/js/art.js`, `scene.js`, `fx.js` | 주인공·적·보스, 지역 풍경과 바위, 효과 |
| `web/js/ui.js` | 체력·길잡이·지도·별돌·시련 창(DOM) |
| `artwork-source/build.py` | 원본 점그림에서 `web/art/*.webp` 와 좌표표를 만듦 |
| `tools/bots.mjs` | 가만히·아무거나·잘하는 봇으로 균형을 잼 |

## 시험

```sh
npm test                      # 물리 · 규칙 · 움직임 · 그림 · 저장 · 균형 · 세계 자료 · 능력 잠금 그래프(지도 전체 도달·순서·잠금·갇힘)
PLAYWRIGHT_MODULE=<playwright 경로>/index.mjs npm run test:e2e   # 헤드리스 스모크(없으면 건너뜀)
node tools/build-world.mjs    # worldspec.js 를 고친 뒤 방 다시 만들기
python3 -I artwork-source/build.py          # 그림 다시 묶기(Pillow·numpy)
node tools/bots.mjs trial 100 good          # 봇 100판. trial 은 별우물 시련, boss 는 여행의 보스
```

능력 잠금 검사는 방마다 "그 능력 없이 그 문을 못 지나는지", 지도 전체는 "능력을 설계한 순서대로만 얻고 66방·모든 물건·모든 보스에 닿는지",
그리고 "닿은 어느 자리에서든 그때 능력만으로 별돌 방에 돌아갈 수 있는지"를 봅니다.

## 만든 방식

방 넘기기·능력 문·충돌·카메라 방식은 MIT 라이선스 공개 게임 두 개를 REA 로 정적 분석해 참고했고 코드는 옮기지 않았습니다.
이름·세계관·지도·규칙은 새로 만들었고, 그림은 CC0 점그림을 자르고 다시 칠해 만들었습니다. 자세한 기록은 [docs/rea/](docs/rea/) 에 있습니다.

라이선스: MIT
