// 놀이 규칙: 쏘기·큰 별빛·밟기·돌진·방패·별돌·시련. 화면 없이 sim.js 만 돌린다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSave } from '../web/js/save.js';
import { newGame, loadRoom, step, startTrial, runOf, pickCard, learn, wear, slotsOf, rematch, stonesOf, maxHp, goalOf, guide, route, NIGHTS, WAVES, POWERS, ROOMS, ROOM_BY_ID, FOES } from '../web/js/sim.js';
import { makeFoe } from '../web/js/actors.js';
import { BOSSES } from '../web/js/worldspec.js';

const AB = { climb: true, dash: true, double: true, swim: true, pound: true, fire: true };
function room(id = '3,3', o = {}) { const S = Object.assign(newSave(), { seen: [] }, o.S); S.ab = { ...AB, ...o.ab }; const g = newGame(S, o.seed || 7); loadRoom(g, id, Object.keys(ROOM_BY_ID.get(id).doors)[0]); g.G.foes = []; g.G.calm = 0; return g; }
const flat = (g, x = 200) => { const t = g.G.room.tiles; t.fill(0); for (let c = 0; c < 30; c++) { t[15 * 30 + c] = 1; t[16 * 30 + c] = 1; } g.G.gear = []; Object.assign(g.G.p, { x, y: 15 * 16 - 22.01, vx: 0, vy: 0, facing: 1 }); run(g, 3); return g; };
const run = (g, n, f = () => ({})) => { const ev = []; for (let i = 0; i < n; i++) { step(g, f(i)); ev.push(...g.ev.splice(0)); } return ev; };
const has = (ev, t) => ev.some((e) => e.t === t);
const put = (g, type, x, o = {}) => { const e = Object.assign(makeFoe(g, type, x, FOES[type].kind === 'air' ? 228 : 240, 1), o); g.G.foes.push(e); return e; };

test('누르면 그 걸음에 바로 쏘고, 한 걸음 안에 눌렀다 뗀 것도 나간다', () => {
  const g = flat(room()); step(g, { shoot: true, shootP: true }); assert.equal(g.G.shots.length, 1);
  const x = g.G.shots[0].x; step(g, {}); assert.ok(g.G.shots[0].x > x);
});

test('쏘는 동안 미리 누른 것은 0.12초 기억했다가 나간다', () => {
  const g = flat(room()); step(g, { shoot: true, shootP: true }); run(g, 6); const n = g.G.shots.length; step(g, { shootP: true, shoot: true }); const ev = run(g, 8); assert.ok(has(ev, 'shoot'), '기억한 쏘기'); assert.ok(n >= 1);
});

test('큰 별빛: 0.7초쯤 쉬면 모이고 네 배로 세며, 누르고만 있으면 모이지 않는다', () => {
  const g = flat(room()); const ev = run(g, 60); assert.ok(has(ev, 'ready')); step(g, { shoot: true, shootP: true }); const big = g.G.shots[0]; assert.ok(big.big);
  const h = flat(room()); step(h, { shoot: true, shootP: true }); const small = h.G.shots[0]; assert.ok(!small.big); assert.ok(Math.abs(big.dmg / small.dmg - 4) < 1e-9);
  const k = flat(room()); step(k, { shoot: true, shootP: true }); assert.ok(!has(run(k, 240, () => ({ shoot: true })), 'ready'));
});

test('수정게: 앞은 막고, 뒤와 큰 별빛은 듣는다', () => {
  for (const [dir, big, want] of [[-1, false, 'block'], [1, false, 'hit'], [-1, true, 'crack']]) {
    const g = flat(room()); if (big) run(g, 60); const e = put(g, 'crab', 262, { dir, hp: 99 }); assert.ok(e.shield); g.G.calm = 9;
    const ev = run(g, 24, (i) => ({ shoot: i === 0, shootP: i === 0 })); assert.ok(has(ev, want), `${dir} ${big} → ${[...new Set(ev.map((q) => q.t))]}`); if (want === 'block') assert.equal(e.hp, 99); else assert.ok(e.hp < 99);
  }
});

test('밟기: 튀어 오르고 이단 점프와 돌진이 돌아온다. 가시 달린 적은 밟으면 다친다', () => {
  const g = flat(room()); g.G.calm = 9; const e = put(g, 'frog', 206, { hp: 99 }); Object.assign(g.G.p, { y: 170, vy: 100, doubleUsed: true, dashUsed: true, onGround: false });
  const ev = run(g, 30); assert.ok(has(ev, 'stomp')); assert.ok(e.hp < 99); assert.ok(!g.G.p.doubleUsed && !g.G.p.dashUsed); assert.ok(!has(ev, 'hurt'));
  const h = flat(room()); h.G.calm = 9; put(h, 'plant', 206, { hp: 99 }); Object.assign(h.G.p, { y: 150, vy: 100, onGround: false }); assert.ok(has(run(h, 40), 'hurt'));
});

test('밟자마자 찍기를 거듭 눌러도 한 번씩만 맞는다(적과 보스)', () => {
  const g = flat(room()); g.G.calm = 9; const e = put(g, 'lizard', 206, { hp: 999 }); Object.assign(g.G.p, { y: 150, vy: 100, onGround: false }); const ev = run(g, 30, (i) => ({ down: i % 2 === 0, downP: i % 2 === 0 }));
  assert.ok(ev.filter((q) => q.t === 'stomp').length <= 3, `적 ${ev.filter((q) => q.t === 'stomp').length}`); assert.ok(e.hp < 999);
  const h = startTrial(4, { from: 11 }), b = h.G.boss; run(h, 60); let n = 0; for (let i = 0; i < 60; i++) { Object.assign(b, { st: 'rest', k: 2, k0: 2, open: 2, x: 200, y: 190 }); h.G.inv = 9; if (i === 0) Object.assign(h.G.p, { x: b.x + 20, y: b.y - 40, vy: 60, vx: 0, onGround: false }); step(h, { down: i % 2 === 0, downP: i % 2 === 0 }); n += h.ev.filter((q) => q.t === 'stomp').length; h.ev.length = 0; }
  assert.ok(n >= 1 && n <= 3, `보스 ${n}`);
});

test('돌진하는 동안은 적과 탄을 지나가고, 끝나면 다친다', () => {
  const g = flat(room()); g.G.calm = 9; put(g, 'crab', 236, { hp: 99 }); g.G.foes[0].w = 20; const hp = g.G.hp;
  const ev = run(g, 12, (i) => ({ dash: i === 0, dashP: i === 0, right: true })); assert.ok(has(ev, 'dash')); assert.equal(g.G.hp, hp);
  const h = flat(room()); h.G.calm = 9; put(h, 'crab', 214, { hp: 99 }); assert.ok(has(run(h, 6), 'hurt'));
});

test('한 번 다치면 1초 넘게 다시 다치지 않는다', () => {
  const g = flat(room()); g.G.calm = 9; put(g, 'crab', 214, { hp: 99 }); const ev = run(g, 60); assert.equal(ev.filter((e) => e.t === 'hurt').length, 1);
});

test('내려찍기는 옆의 땅 적을 뒤집는다', () => {
  const g = flat(room()); g.G.calm = 9; const e = put(g, 'ant', 240, { hp: 99 }); Object.assign(g.G.p, { y: 150, onGround: false }); const ev = run(g, 40, (i) => ({ down: i === 1, downP: i === 1 })); assert.ok(has(ev, 'slam')); assert.ok(e.stun > 0);
});

test('기뢰가 터지면 옆의 적도 휘말린다', () => {
  const g = flat(room(), 60); const m = put(g, 'mine', 300, { st: 'fuse', k: 0.05, k0: 0.2 }), e = put(g, 'frog', 330, { hp: 3 }); g.G.calm = 0; run(g, 20); assert.ok(!g.G.foes.includes(m)); assert.ok(!g.G.foes.includes(e));
});

test('적마다 이기는 법이 적혀 있고, 18종 모두 이름과 도움말이 있다', () => {
  const tips = Object.values(FOES).map((f) => f.tip); assert.ok(tips.every((t) => t.length > 6)); assert.equal(new Set(tips).size, tips.length); assert.ok(tips.length >= 18);
  const used = new Set(ROOMS.flatMap((r) => r.enemies.map((e) => e.type))); for (const k of Object.keys(FOES)) assert.ok(used.has(k), `${k} 가 어느 방에도 없다`);
});

test('별돌: 별가루로 힘을 배우고, 칸 수만큼만 끼운다', () => {
  const S = newSave(); S.dust = 45; assert.ok(!learn(S, 'fork')); assert.ok(learn(S, 'bounce')); assert.equal(S.dust, 5); assert.deepEqual(S.worn, ['bounce']);
  S.dust = 999; for (const p of POWERS.filter((q) => !q.trial)) learn(S, p.id); assert.equal(S.worn.length, slotsOf(S)); assert.ok(!learn(S, 'power'), '시련 힘은 못 배움');
  const free = S.own.find((i) => !S.worn.includes(i)); assert.ok(!wear(S, free)); assert.ok(wear(S, S.worn[0])); assert.ok(wear(S, free)); S.bosses.push(3, 5); assert.equal(slotsOf(S), 4);
  const g = room('3,3', { S: { worn: ['clay'], own: ['clay'], maxHp: 5 } }); assert.equal(maxHp(g), 7);
});

test('보스: 이기면 별을 받고 다시 겨룰 수 있으며, 거듭 지면 약해진다', () => {
  const S = Object.assign(newSave(), { ab: { ...AB }, bosses: [1], got: ['hp:boss1'], visited: ROOMS.map((r) => r.id) }), g = newGame(S, 2); assert.ok(!rematch(g, 2)); assert.ok(rematch(g, 1)); const full = g.G.boss.max;
  run(g, 60, () => ({ right: g.G.p.x < 200 })); g.G.boss.hp = 0.1; for (let i = 0; i < 400 && !g.G.boss.dead; i++) { g.G.inv = 9; const b = g.G.boss; g.G.p.facing = b.x > g.G.p.x ? 1 : -1; if (!b.hide) g.G.shots.push({ x: b.x + 9, y: b.y + 9, vx: 0, vy: 0, life: 1, dmg: 9, big: true, n: 0, hits: [] }); step(g); }
  assert.ok(g.G.boss.dead); assert.ok(S.stars[1] >= 1); assert.equal(S.got.filter((x) => x === 'hp:boss1').length, 1);
  S.fails[2] = 5; loadRoom(g, ROOMS.find((r) => r.boss === 2).id, 'L'); assert.ok(g.G.boss.max < BOSSES[2].hp * 0.65); assert.ok(full >= BOSSES[1].hp * 0.9);
});

test('길잡이: 처음부터 엔딩까지 늘 다음 방향이 있다', () => {
  const S = newSave(); const gain = { climb: () => { S.ab.climb = true; }, dash: () => { S.ab.dash = true; }, swim: () => { S.ab.swim = true; }, fire: () => { S.ab.fire = true; } }; let at = '2,3', n = 0;
  for (let goal; (goal = goalOf(S)); n++) {
    assert.ok(n < 12); const w = guide(S, at); assert.ok(w.text); if (at !== goal[1]) assert.ok(w.side && w.far > 0, `${goal[0]}: ${at} → ${goal[1]}`);
    for (let k = 0; k < 40 && at !== goal[1]; k++) { const r = route(S, at, goal[1]); const def = ROOM_BY_ID.get(at), [dx, dy] = { L: [-1, 0], R: [1, 0], T: [0, -1], B: [0, 1] }[r.side]; at = `${def.x + dx},${def.y + dy}`; } assert.equal(at, goal[1]);
    if (goal[0][0] === 'b') { const id = Number(goal[0][1]); S.bosses.push(id); const it = BOSSES[id].reward.item; if (it) { S.got.push(it); if (it === 'key') S.key = true; else S.ab[it] = true; } } else gain[goal[0]]();
  }
  assert.equal(n, 10); assert.ok(stonesOf(Object.assign(S, { visited: ROOMS.map((r) => r.id) })).length >= 6);
});

test('시련: 열여덟 밤, 세 번째 밤마다 보스, 같은 씨앗은 같은 판', () => {
  assert.equal(WAVES.length, NIGHTS); WAVES.forEach((w, i) => assert.equal(w === 'boss', i % 3 === 2, `${i + 1}번째 밤`)); const kinds = new Set(WAVES.filter((w) => w !== 'boss').flat(2)); assert.ok(kinds.size >= 17, `${kinds.size}`);
  const line = (seed) => { const g = startTrial(seed), out = []; for (let i = 0; i < 1500; i++) { step(g, { right: i % 50 < 20, shoot: true, jump: i % 70 < 12, jumpP: i % 70 === 0 }); if (i % 100 === 0) out.push(g.G.foes.map((e) => `${e.type}${e.x.toFixed(2)}`).join(), g.G.hp, g.tr.score); g.ev.length = 0; } return out.join('|'); };
  assert.equal(line(42), line(42)); assert.notEqual(line(42), line(43));
});

test('시련: 밤을 넘기면 서로 다른 힘 셋을 내고, 저장한 밤에서 그대로 잇는다', () => {
  const g = startTrial(5), clear = () => { for (let i = 0; i < 4000 && g.scene === 'play'; i++) { g.G.inv = 9; g.G.foes = []; g.G.spawns = []; if (g.G.boss && !g.G.boss.dead) { g.G.boss.hide = 0; g.G.boss.shield = 0; g.G.shots.push({ x: g.G.boss.x + 9, y: g.G.boss.y + 9, vx: 0, vy: 0, life: 1, dmg: 999, big: true, n: 0, hits: [] }); } step(g); } };
  for (let n = 0; n < 5; n++) { clear(); assert.equal(g.scene, 'pick', `${n + 1}번째 밤`); assert.equal(new Set(g.tr.cards).size, 3); assert.ok(!pickCard(g, 3)); assert.ok(pickCard(g, n % 3)); assert.equal(g.tr.night, n + 1); }
  const saved = JSON.parse(JSON.stringify(runOf(g))), h = startTrial(saved.seed, { run: saved }); assert.equal(h.tr.night, 5); assert.deepEqual(h.tr.pw, g.tr.pw); assert.equal(h.tr.score, g.tr.score); assert.equal(h.G.hp, g.G.hp); assert.equal(h.G.def.tiles, g.G.def.tiles);
  while (g.scene !== 'over') { clear(); if (g.scene === 'pick') pickCard(g, 0); } assert.ok(g.tr.won); assert.equal(g.tr.night, NIGHTS - 1);
});

test('시련: 오래 끌면 별똥별이 떨어지고, 땅 적은 발판 위에 갇히지 않는다', () => {
  const g = startTrial(3), up = new Map(); let late = false, most = 0;
  for (let i = 0; i < 60 * 44; i++) {
    g.G.hp = 9; g.G.inv = 9; step(g); late ||= g.ev.some((e) => e.t === 'late'); g.ev.length = 0;
    for (const e of g.G.foes) if (FOES[e.type].kind === 'ground') { const n = e.onGround && e.y + e.h < 200 ? (up.get(e.id) || 0) + 1 : 0; up.set(e.id, n); most = Math.max(most, n); }
  }
  assert.ok(late); assert.ok(most < 60 * 6, `발판 위에 ${(most / 60).toFixed(1)}초`);
});
