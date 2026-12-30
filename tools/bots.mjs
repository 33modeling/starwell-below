// 화면 없이 규칙을 돌려 균형을 잰다.
//   node tools/bots.mjs trial [판 수] [idle|random|good]   별우물 시련을 끝까지
//   node tools/bots.mjs boss  [판 수] [보스 번호]           여행의 보스만, 그 무렵 가진 능력으로
// 가만히: 아무것도 안 함 · 아무거나: 아무 단추 · 잘하는: 몇 걸음 앞을 돌려 보고 덜 다치고 많이 맞히는 쪽을 고른다.
import { newGame, loadRoom, step, fork, startTrial, pickCard, maxHp, ROOMS, NIGHTS } from '../web/js/sim.js';
import { newSave } from '../web/js/save.js';
import { mid, midY } from '../web/js/actors.js';

const KEYS = ['left', 'right', 'up', 'down', 'jump', 'shoot', 'dash'];
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const press = (now, was) => { const i = { ...now }; for (const k of KEYS) i[k + 'P'] = !!now[k] && !was[k]; return i; };

export function idleBot() { return () => ({}); }
export function randomBot(R) { let now = {}, k = 0; return () => { if (--k < 0) { k = 6 + R() * 24 | 0; now = { left: R() < 0.35, right: R() < 0.35, up: R() < 0.15, down: R() < 0.1, jump: R() < 0.45, shoot: R() < 0.6, dash: R() < 0.15 }; } return now; }; }

// 한 묶음 동작: [방향, 점프, 돌진, 내려찍기]
const MOVES = [[0, 0], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [-1, 0, 1], [1, 0, 1], [-1, 2], [1, 2], [0, 0, 0, 1]];
const act = (m, f, g, up) => { const d = m[0]; return { left: d < 0, right: d > 0, up: up && !d, jump: m[1] ? (m[1] === 2 ? f < 9 || (f > 15 && f < 26) : f < 13) : false, dash: !!m[2] && f < 3, down: !!m[3] && f < 3, shoot: f % 14 < 12 }; };
const worth = (g) => { const G = g.G; let v = g.scene === 'play' ? G.hp * 26 : g.scene === 'dead' ? -400 : 60; for (const e of G.foes) v -= Math.max(0, e.hp) * 2.2 + 5; if (G.boss) v -= G.boss.hp * 1.6; return v; };
function lean(g) { // 가까이 있는 적과 알맞은 거리를 둔다
  const G = g.G, p = G.p, list = G.boss && !G.boss.dead ? [G.boss] : G.foes; let best = 999, dy = 0, dir = 0;
  for (const e of list) { const d = Math.abs(mid(e) - mid(p)); if (d < best) { best = d; dy = Math.abs(midY(e) - midY(p)); dir = Math.sign(mid(e) - mid(p)); } }
  if (best === 999) return 0;
  return -Math.abs(best - 84) * 0.045 - dy * 0.012 - (dir && p.facing !== dir ? 1.6 : 0);
}
export function goodBot(R, slip = 0.26, depth = 30) {
  let m = MOVES[0], f = 0, up = false, was = {};
  return (g) => {
    if (f % 13 === 0 && g.scene === 'play') {
      let best = -1e9, pick = m, pu = false;
      const blind = R() < slip; // 가끔은 날아오는 것을 못 본다
      const G = g.G, near = G.boss && !G.boss.dead ? [G.boss] : G.foes, over = near.some((e) => Math.abs(mid(e) - mid(G.p)) < 26 && e.y + e.h < G.p.y);
      for (const c of MOVES) for (const u of over && !c[0] ? [false, true] : [false]) {
        const s = fork(g); let prev = was; if (blind) { s.G.eshots = []; s.G.zones = []; } s.rs = 1 + Math.floor(R() * 1e9); // 앞으로의 운은 모른다
        for (let i = 0; i < depth && s.scene === 'play'; i++) { const now = act(c, i, s, u); step(s, press(now, prev)); prev = now; }
        const v = worth(s) + lean(s) + R() * 0.6 - (c === m ? -0.3 : 0);
        if (v > best) { best = v; pick = c; pu = u; }
      }
      if (R() < slip) pick = MOVES[Math.floor(R() * MOVES.length)];
      m = pick; up = pu; f = 0;
    }
    const now = act(m, f++, g, up); was = now; return now;
  };
}
export function playTrial(seed, kind, o = {}) {
  const R = rng(seed * 7919 + 3), bot = kind === 'idle' ? idleBot() : kind === 'random' ? randomBot(R) : goodBot(R, o.slip ?? 0.26), g = startTrial(seed * 131 + 7, { from: o.from });
  let was = {}, n = 0; const nights = [];
  let t0 = 0;
  for (; n < 60 * 60 * 25 && g.scene !== 'over'; n++) {
    if (g.scene === 'pick') { nights.push([g.tr.night + 1, +((n - t0) / 60).toFixed(1), g.G.hp]); t0 = n; const c = g.tr.cards, want = ['heal', 'clay', 'power', 'fork', 'seek', 'dew', 'swift', 'quick', 'comet', 'bounce']; pickCard(g, kind === 'good' ? c.indexOf(want.find((w) => c.includes(w))) : Math.floor(R() * c.length)); was = {}; continue; }
    const now = bot(g); step(g, press(now, was)); was = now; g.ev.length = 0;
    if (o.max && g.tr.night >= o.max) break;
  }
  return { night: g.tr.won ? NIGHTS + 1 : g.tr.night + 1, won: g.tr.won, sec: Math.round(n / 60), score: g.tr.score, nights };
}
// 여행에서 그 보스를 만날 때쯤 가진 것
export const STAGE = [null,
  { ab: ['climb'], hp: 5, shot: 1 }, { ab: ['climb', 'dash'], hp: 6, shot: 2 }, { ab: ['climb', 'dash', 'double', 'swim'], hp: 7, shot: 4 },
  { ab: ['climb', 'dash', 'double', 'swim', 'pound', 'fire'], hp: 10, shot: 5 }, { ab: ['climb', 'dash', 'double', 'swim', 'pound', 'fire'], hp: 12, shot: 7 }, { ab: ['climb', 'dash', 'double', 'swim', 'pound', 'fire'], hp: 14, shot: 8 }];
export function playBoss(seed, id, kind, o = {}) {
  const R = rng(seed * 977 + id), S = newSave(), st = STAGE[id], def = ROOMS.find((r) => r.boss === id);
  for (const a of st.ab) S.ab[a] = true; S.maxHp = st.hp; S.shot = st.shot; for (let i = 1; i < id; i++) S.bosses.push(i); S.fails[id] = o.fails || 0;
  const g = newGame(S, seed * 31 + id); loadRoom(g, def.id, Object.keys(def.doors)[0]);
  g.G.p.x = id === 6 ? 120 : g.G.p.x; const bot = kind === 'idle' ? idleBot() : kind === 'random' ? randomBot(R) : goodBot(R, o.slip ?? 0.26);
  let was = {}, n = 0;
  for (; n < 60 * 180 && g.scene === 'play' && !g.G.boss.dead; n++) { const now = n < 26 ? { [g.G.p.x < 240 ? 'right' : 'left']: true } : bot(g); step(g, press(now, was)); was = now; g.ev.length = 0; if (g.S.room !== def.id) return { win: false, sec: n / 60, out: true, hp: g.G.hp }; }
  return { win: g.G.boss.dead, sec: n / 60, hp: g.G.hp, max: maxHp(g) };
}
const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
if (process.argv[1] && process.argv[1].endsWith('bots.mjs')) {
  const [, , what = 'trial', num = '20', arg] = process.argv, n = Number(num);
  if (what === 'boss') {
    for (const id of arg ? [Number(arg)] : [1, 2, 3, 4, 5, 6]) { const o = {}; for (const k of ['idle', 'random', 'good']) { const r = Array.from({ length: n }, (_, i) => playBoss(i + 1, id, k)); const w = r.filter((x) => x.win); o[k] = `${w.length}/${n} 이김, 평균 ${avg(r.map((x) => x.sec)).toFixed(0)}초` + (w.length ? `, 남은 체력 ${avg(w.map((x) => x.hp)).toFixed(1)}/${w[0].max}` : ''); } console.log(`보스 ${id}`, JSON.stringify(o)); }
  } else for (const k of arg ? [arg] : ['idle', 'random', 'good']) {
    const t = Date.now(), r = Array.from({ length: n }, (_, i) => playTrial(i + 1, k)), s = r.map((x) => x.night).sort((a, b) => a - b);
    console.log(`${k}: ${n}판 · 닿은 밤 평균 ${avg(s).toFixed(1)} (가운데 ${s[n >> 1]}, 가장 낮음 ${s[0]}, 가장 높음 ${s[n - 1]}) · 첫 지역(3밤) 넘김 ${r.filter((x) => x.night > 3).length} · 끝까지 ${r.filter((x) => x.won).length} · 평균 ${avg(r.map((x) => x.sec)).toFixed(0)}초 · 평균 점수 ${avg(r.map((x) => x.score)).toFixed(0)} (${((Date.now() - t) / 1000).toFixed(0)}초 걸림)`);
  }
}
