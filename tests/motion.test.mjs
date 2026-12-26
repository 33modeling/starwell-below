import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playerPose } from '../web/js/art.js';
import { makePlayer } from '../web/js/physics.js';
const motion = { stride: Math.PI / 2, cd: 0, landT: 0 };
test('모아의 공중·벽·물 상태와 착지 동작을 물리 상태로 구별한다', () => {
  const p = makePlayer(0, 0);
  const pose = (patch) => playerPose({ ...p, onGround: false, ...patch }, 0, 0, motion);
  for (const [mode, patch] of Object.entries({
    idle: { onGround: true }, rise: { vy: -1 }, fall: { vy: 120 }, run: { onGround: true, vx: 90 },
    dash: { dashT: 0.1 }, swim: { inWater: true }, climb: { cling: -1 }, pound: { pounding: true },
  })) assert.equal(pose(patch).mode, mode);
  assert.equal(pose({ onGround: true, vx: 90 }).step, 1);
  assert.equal(playerPose({ ...p, onGround: true }, 0, 0, { ...motion, landT: 0.075 }).land, 1);
});
test('발사와 피격은 렌더링 중 물리 상태를 바꾸지 않는다', () => {
  const p = Object.freeze(makePlayer(7, 23));
  const m = playerPose(p, 0.8, 1.1, { ...motion, cd: 0.16 });
  assert.equal(m.fire, 1); assert.ok(m.lean < -2); assert.equal(p.x, 7);
});
