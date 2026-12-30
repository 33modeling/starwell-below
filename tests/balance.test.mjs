// 균형: 가만히 있거나 아무 단추나 누르면 버티지 못하고, 잘 피하고 노리면 첫 지역을 넘는다.
// 100판씩 잰 값은 docs/ARCHITECTURE.md 에 있다. 여기서는 짧게 어긋남만 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { playTrial, playBoss } from '../tools/bots.mjs';

const many = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1)), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;

test('시련: 가만히는 첫 지역에서 지고, 아무거나는 가만히보다 낫지만 첫 보스를 못 넘고, 잘하면 넘는다', () => {
  const idle = many(20, (i) => playTrial(i, 'idle')), random = many(20, (i) => playTrial(i, 'random')), good = many(3, (i) => playTrial(i, 'good', { max: 3 }));
  assert.ok(idle.every((r) => r.night <= 2), `가만히 ${idle.map((r) => r.night)}`);
  assert.ok(random.every((r) => r.night <= 6) && random.filter((r) => r.night > 3).length <= 1, `아무거나 ${random.map((r) => r.night)}`); assert.ok(avg(random.map((r) => r.score)) > avg(idle.map((r) => r.score)));
  assert.ok(good.filter((r) => r.night > 3).length >= 2, `잘하는 ${good.map((r) => r.night)}`);
});

test('보스: 가만히와 아무거나는 못 이기고, 잘하면 이긴다', () => {
  for (const id of [1, 3]) for (const k of ['idle', 'random']) assert.equal(many(4, (i) => playBoss(i, id, k)).filter((r) => r.win).length, 0, `보스 ${id} ${k}`);
  assert.ok(many(5, (i) => playBoss(i, 1, 'good')).filter((r) => r.win).length >= 2);
});

test('첫 방 30초: 아무 단추나 눌러도 죽지 않는다', async () => {
  const { newGame, loadRoom, step } = await import('../web/js/sim.js'), { newSave } = await import('../web/js/save.js'), { randomBot, rng } = await import('../tools/bots.mjs'); let dead = 0;
  for (let n = 1; n <= 20; n++) { const g = newGame(newSave(), n); loadRoom(g, '2,3', 'S'); const bot = randomBot(rng(n)); let was = {}; for (let i = 0; i < 1800; i++) { const now = bot(), inp = { ...now }; for (const k of Object.keys(now)) inp[`${k}P`] = now[k] && !was[k]; was = now; step(g, inp); if (g.ev.some((e) => e.t === 'dead')) { dead++; break; } g.ev.length = 0; } }
  assert.ok(dead <= 3, `스무 판에 ${dead}번 쓰러짐`);
});
