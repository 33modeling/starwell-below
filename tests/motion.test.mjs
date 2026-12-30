// 움직임: 상태마다 서로 다른 장을 고르고, 고른 장이 그림 묶음에 실제로 있다. 한 장만 미끄러지는 상태가 없다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { heroPose, foePose, bossPose, framesOf } from '../web/js/art.js';
import { ACT } from '../web/js/data/art-map.js';
import { makePlayer } from '../web/js/physics.js';
import { newSave } from '../web/js/save.js';
import { newGame, loadRoom, step, startTrial, NIGHTS, ROOMS, FOES } from '../web/js/sim.js';
import { makeFoe, stepFoe } from '../web/js/actors.js';

const G = (o) => ({ hitBy: 0, cd: 0, landT: 0, stride: 0, deadK: 0, shotUp: false, ...o });
const pose = (patch, g = {}, t = 0) => heroPose({ ...makePlayer(0, 0), onGround: false, ...patch }, G(g), t);

test('모아: 서기·걷기·뛰기·떨어지기·헤엄·벽·돌진·찍기·쏘기·다침이 저마다 다른 동작이다', () => {
  const names = {
    idle: pose({ onGround: true }), run: pose({ onGround: true, vx: 90 }), jump: pose({ vy: -300 }), fall: pose({ vy: 200 }), swim: pose({ inWater: true }), climb: pose({ cling: -1 }),
    dash: pose({ dashT: 0.1 }), pound: pose({ pounding: true }), shoot: pose({ onGround: true }, { cd: 0.2 }), up: pose({ onGround: true }, { cd: 0.2, shotUp: true }), duck: pose({ onGround: true }, { landT: 0.12 }), hurt: pose({}, { hitBy: 0.2 }),
  };
  for (const [an, got] of Object.entries(names)) { assert.equal(got[0], an); assert.ok(framesOf('moa', an) > 0, an); }
});

test('모아: 걷는 장은 걸은 거리에 맞춰 넘어가고, 서 있을 때도 숨을 쉰다', () => {
  const steps = new Set(), rest = new Set();
  for (let d = 0; d < 68; d += 2) steps.add(Math.floor(pose({ onGround: true, vx: 90 }, { stride: d })[1]) % framesOf('moa', 'run'));
  for (let t = 0; t < 2; t += 0.05) rest.add(Math.floor(pose({ onGround: true }, {}, t)[1]) % framesOf('moa', 'idle'));
  assert.equal(steps.size, 8); assert.ok(rest.size >= 6, `${rest.size}`);
});

test('그리기는 주인공 상태를 바꾸지 않는다', () => {
  const p = Object.freeze({ ...makePlayer(7, 23), onGround: true }), g = Object.freeze(G({ cd: 0.16 }));
  assert.deepEqual(heroPose(p, g, 1.1), ['shoot', 0]); assert.equal(p.x, 7);
});

test('적 19종: 움직이는 동안 두 장 넘게 바뀌고 예고할 때 모습이 달라진다', () => {
  const g = newGame(newSave(), 5); g.S.ab = { climb: true, dash: true, double: true, swim: true };
  for (const [type, f] of Object.entries(FOES)) {
    const def = f.kind === 'wet' ? ROOMS.find((r) => r.tiles.includes('~') && r.zone === 3) : ROOMS.find((r) => r.id === '3,3'); loadRoom(g, def.id, Object.keys(def.doors)[0]);
    let c = 20, r = f.kind === 'air' ? 8 : 15; if (f.kind === 'wet') { const i = def.tiles.lastIndexOf('~'); c = i % 30; r = Math.floor(i / 30); }
    const e = makeFoe(g, type, c * 16 + 8, f.kind === 'wet' ? r * 16 + 8 : r * 16, 1), p = g.G.p; Object.assign(p, { x: c * 16 - (type === 'plant' ? 30 : 60), y: f.kind === 'wet' ? r * 16 - 4 : 15 * 16 - 22.01, inWater: f.kind === 'wet' }); g.G.foes = [e];
    const seen = new Set(), tells = new Set();
    for (let i = 0; i < 900; i++) { stepFoe(g, e); g.G.eshots.length = 0; g.G.zones.length = 0; g.ev.length = 0; if (e.dead || e.boom) break; const [an, n] = foePose(e); assert.ok(ACT[type][an]?.length, `${type} ${an}`); assert.ok(Number.isFinite(n), `${type} ${an} ${n}`); const k = `${an}${Math.floor(n) % ACT[type][an].length}`; seen.add(k); if (['tell', 'fuse', 'roar'].includes(e.st)) tells.add(k); }
    if (type !== 'mine') assert.ok(seen.size > 1, `${type} 장 ${[...seen]}`);
    if (!['snail', 'mine', 'dart', 'ant', 'keeper'].includes(type)) assert.ok(tells.size > 0, `${type} 예고 없음`);
  }
});

test('보스 6마리: 서기·예고·공격·쉼이 여러 장으로 이어진다', () => {
  for (let night = 2; night < NIGHTS; night += 3) {
    const g = startTrial(11, { from: night }), b = g.G.boss, seen = new Set(), states = new Set();
    for (let i = 0; i < 60 * 40; i++) { g.G.inv = 9; b.hp = i < 1500 ? b.max : b.max * 0.4; g.tr.k = 0; step(g); g.ev.length = 0; states.add(b.st); if (b.hide) continue; const [an, n] = bossPose(b, g.t); assert.ok(ACT[`boss${b.id}`][an]?.length, `보스 ${b.id} ${an}`); assert.ok(Number.isFinite(n), `보스 ${b.id} ${b.st} ${n}`); seen.add(`${an}${Math.floor(n) % ACT[`boss${b.id}`][an].length}`); }
    assert.ok(seen.size >= 16, `보스 ${b.id} 장 ${seen.size}`); assert.ok(states.size >= 4, `보스 ${b.id} 상태 ${[...states]}`);
    assert.ok(framesOf(`boss${b.id}`, 'die') >= 8 && framesOf(`boss${b.id}`, 'hit') >= 3);
  }
});
