// 저장: 예전 판의 기록을 그대로 이어 하고, 깨진 값이 있어도 시작된다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_KEY, OPT_KEY, TRIAL_KEY, newSave, loadSave, writeSave, loadOptions, loadTrial, writeTrial } from '../web/js/save.js';
import { newGame, loadRoom, step, goalOf, guide, stonesOf, slotsOf, maxHp, ROOMS } from '../web/js/sim.js';

const box = new Map();
globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) };
// 첫 판(2026-10)이 쓰던 형식 그대로
const OLD = {
  version: 1, room: '5,3', saveRoom: '0,5', ab: { climb: true, dash: true }, key: false, bosses: [1], got: ['climb', 'dash', 'hp:boss1'], maxHp: 6, shot: 2,
  visited: ['2,3', '3,3', '4,3', '5,3', '4,2', '0,5', '1,2'], broken: { '1,3': ['0,11', '0,12', '0,13', '0,14'], '2,3': ['14,8'] }, time: 1834.5, deaths: 7, cleared: false, seenGates: ['d'],
};

test('예전 저장: 능력·보스·체력·다닌 방·시간이 그대로 남고 새 칸은 기본값으로 채워진다', () => {
  box.set(SAVE_KEY, JSON.stringify(OLD)); const s = loadSave();
  for (const k of Object.keys(OLD)) assert.deepEqual(s[k], OLD[k], k);
  assert.deepEqual([s.dust, s.own, s.worn, s.fails, s.stars, s.kills, s.seen, s.retry], [0, [], [], {}, {}, 0, [], null]);
  const g = newGame(s, 3); loadRoom(g, s.saveRoom, 'S');
  for (let i = 0; i < 300; i++) step(g, { right: i % 60 < 30, left: i % 60 >= 30, shoot: true });
  assert.equal(g.S.maxHp, 6); assert.ok(maxHp(g) === 6 && slotsOf(s) === 2); assert.ok(stonesOf(s).length >= 3); assert.equal(goalOf(s)[0], 'b2'); assert.ok(guide(s, s.saveRoom).side);
  writeSave(s); assert.equal(JSON.parse(box.get(SAVE_KEY)).deaths, 7);
});

test('예전 저장의 부순 벽 자리는 부술 수 있는 칸일 때만 비운다', () => {
  box.set(SAVE_KEY, JSON.stringify({ ...OLD, broken: Object.fromEntries(ROOMS.map((r) => [r.id, ['5,16', '12,15', '0,0']])) }));
  const g = newGame(loadSave(), 1); for (const r of ROOMS.filter((q) => !q.boss)) { loadRoom(g, r.id, Object.keys(r.doors)[0]); assert.ok(g.G.room.tiles[0] !== 0, r.id); }
});

test('끝까지 깬 예전 저장도 이어진다', () => {
  box.set(SAVE_KEY, JSON.stringify({ ...OLD, cleared: true, bosses: [1, 2, 3, 4, 5, 6], ab: { climb: true, dash: true, double: true, swim: true, pound: true, fire: true }, key: true, got: ['climb', 'dash', 'double', 'swim', 'pound', 'fire', 'key', 'heart'] }));
  const s = loadSave(); assert.equal(goalOf(s), null); assert.equal(guide(s, '2,3'), null); assert.equal(slotsOf(s), 4);
});

test('깨진 저장은 버리거나 고쳐서 시작한다', () => {
  for (const bad of ['', '{', 'null', '[]', '{"version":9}']) { box.set(SAVE_KEY, bad); assert.equal(loadSave(), null, bad); }
  box.set(SAVE_KEY, JSON.stringify({ version: 1, bosses: null, got: 'x', visited: {}, ab: [], broken: 3, maxHp: '8', time: 12 }));
  const s = loadSave(), base = newSave(); for (const k of ['bosses', 'got', 'visited', 'ab', 'broken', 'maxHp']) assert.deepEqual(s[k], base[k], k); assert.equal(s.time, 12);
  box.set(OPT_KEY, '{"sound":false}'); assert.deepEqual(loadOptions(), { sound: false, music: true, guide: true }); box.set(OPT_KEY, 'x'); assert.equal(loadOptions().sound, true); box.set(OPT_KEY, 'null'); assert.equal(loadOptions().music, true);
  box.set(TRIAL_KEY, '{"daily":null,"plays":"x"}'); assert.deepEqual(loadTrial(), { best: null, daily: {}, run: null, plays: 0 });
});

test('오늘의 시련 기록은 서른 날만 남긴다', () => {
  const r = { best: null, daily: {}, run: null, plays: 0 }; for (let i = 0; i < 45; i++) r.daily[`2027-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + i % 28).padStart(2, '0')}`] = { score: i, night: 1 };
  writeTrial(r); const back = loadTrial(); assert.equal(Object.keys(back.daily).length, 30); assert.ok(back.daily['2027-02-17']);
});

test('저장이 막힌 곳에서도 멈추지 않는다', () => {
  const was = globalThis.localStorage; globalThis.localStorage = { getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); }, removeItem() { throw new Error('막힘'); } };
  assert.equal(loadSave(), null); assert.equal(writeSave(newSave()), false); assert.equal(loadOptions().sound, true); assert.equal(loadTrial().plays, 0); writeTrial({ daily: {} }); globalThis.localStorage = was;
});
