// 그림: 좌표가 묶음 안에 있고 용량이 정한 만큼이며, 그림을 하나도 못 읽어도 모든 것을 그린다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { ART, ACT } from '../web/js/data/art-map.js';

const web = new URL('../web/', import.meta.url).pathname;
function size(file) { // WebP 머리에서 너비·높이
  const b = readFileSync(web + file), k = b.toString('latin1', 12, 16);
  if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (k === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}
const files = (d) => readdirSync(d).flatMap((f) => (statSync(d + f).isDirectory() ? files(`${d}${f}/`) : [d + f]));

test('지역 6곳과 움직이는 것 모두 그림 자리가 묶음 안에 있다', () => {
  const [sw, sh] = size('art/scene.webp'), [cw, ch] = size('art/cast.webp'), out = [];
  const look = (o, w, h, path) => { if (!Array.isArray(o)) { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) look(v, w, h, `${path}.${k}`); } else if (typeof o[0] === 'number' && o.length >= 4) { if (o[0] < 0 || o[1] < 0 || o[2] < 1 || o[3] < 1 || o[0] + o[2] > w || o[1] + o[3] > h) out.push(`${path} ${o}`); } else o.forEach((v, i) => v && look(v, w, h, `${path}[${i}]`)); };
  for (const z of [1, 2, 3, 4, 5, 6]) { assert.ok(ART[z].layers.length >= 2, `지역 ${z} 배경 겹`); for (const k of ['top', 'left', 'right', 'bottom', 'fill', 'plat', 'spike', 'save', 'saveLit']) assert.ok(ART[z].tiles[k].length, `지역 ${z} ${k}`); }
  look(ART, sw, sh, 'ART'); look(ACT, cw, ch, 'ACT'); assert.deepEqual(out, []);
});

test('그림 묶음은 두 장, 모두 0.6MB 안이고 놀이는 바깥 주소를 부르지 않는다', () => {
  const list = files(web), art = list.filter((f) => /\.(webp|png|jpe?g|gif)$/.test(f)); assert.equal(art.length, 2); assert.ok(art.reduce((n, f) => n + statSync(f).size, 0) < 600 * 1024); assert.ok(list.reduce((n, f) => n + statSync(f).size, 0) < 1024 * 1024);
  for (const f of list.filter((q) => /\.(js|css|html)$/.test(q))) assert.ok(!/https?:\/\//.test(readFileSync(f, 'utf8')), f);
  const lic = readFileSync(`${web}art/LICENSE.txt`, 'utf8'); for (const w of ['CC0', 'ansimuz', 'Duelyst', 'opengameart.org']) assert.ok(lic.includes(w), w);
});

test('그림을 못 읽어도 방 66개·주인공·적·보스·물건·장치를 모두 그린다', async () => {
  let n = 0; const make = (w, h) => { const raw = { canvas: null, getImageData: (x, y, a, b) => ({ data: new Uint8ClampedArray(a * b * 4), width: a, height: b }), createImageData: (a, b) => ({ data: new Uint8ClampedArray(a * b * 4), width: a, height: b }), createLinearGradient: () => ({ addColorStop() {} }) }; const c = new Proxy(raw, { get: (o, k) => (k in o ? o[k] : (...a) => { if (['fillRect', 'drawImage', 'fill', 'stroke'].includes(k)) { n++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)} ${a}`); } }), set: (o, k, v) => { o[k] = v; return true; } }); const cv = { width: w, height: h, getContext: () => c }; raw.canvas = cv; return cv; };
  globalThis.OffscreenCanvas = function OffscreenCanvas(w, h) { return make(w, h); };
  const art = await import('../web/js/art.js'), scene = await import('../web/js/scene.js'), sim = await import('../web/js/sim.js'), act = await import('../web/js/actors.js'), { newSave } = await import('../web/js/save.js');
  assert.ok(!scene.hasArt() && !scene.castSheet()); const ctx = make(480, 272).getContext('2d'), did = (what, f) => { const a = n; f(); assert.ok(n > a, `${what} 그림 없음`); };
  const S = newSave(); S.ab = { swim: true }; const g = sim.newGame(S, 4), kinds = new Set();
  for (const r of sim.ROOMS) {
    sim.loadRoom(g, r.id, Object.keys(r.doors)[0]); did(`방 ${r.id}`, () => { art.drawBackground(ctx, r.zone, 1, 3, { rx: 1, ry: 1, x: 9, y: 9 }); art.renderTiles(r, g.G.room.tiles); art.drawWater(ctx, g.G.room.tiles, 1, true); });
    for (const q of g.G.gear) { kinds.add(q.kind); for (const t of [0, 2.2, 3]) { q.t = t; if (q.kind !== 'blink' || t < 2) did(q.kind, () => art.drawGear(ctx, q, 1)); else art.drawGear(ctx, q, 1); } } for (const i of g.G.items) did(i.kind, () => art.drawItem(ctx, i, 1, '#fff')); if (r.save) did('별돌', () => art.drawSave(ctx, r.save, 1, true, r.zone));
    if (g.G.boss) did(`보스 ${r.boss}`, () => { g.G.boss.hide = 0; art.drawBoss(ctx, g.G.boss, 1); });
  }
  for (const k of ['mush', 'icicle', 'geyser', 'vent', 'updraft', 'blink', 'pot', 'chest']) assert.ok(kinds.has(k), k);
  for (const type of Object.keys(sim.FOES)) did(type, () => { const e = act.makeFoe(g, type, 200, 200, 1); if (e.st === 'under') e.st = 'jump'; art.drawFoe(ctx, e, 1, 1); });
  did('주인공', () => art.drawHero(ctx, g.G, 1, 2, 'play')); did('별빛', () => art.drawShot(ctx, { x: 9, y: 9, vx: 1, vy: 0, big: true, life: 1 }, 1));
  const code = readFileSync(`${web}js/actors.js`, 'utf8') + readFileSync(`${web}js/sim.js`, 'utf8'), all = (f) => [...new Set([...code.matchAll(new RegExp(`${f}\\(g, '([a-z]+)'`, 'g'))].map((m) => m[1]))], shots = all('shot'), zones = all('zone');
  assert.ok(shots.length >= 12 && zones.length >= 8);
  for (const kind of shots) did(kind, () => art.drawEshot(ctx, { kind, x: 50, y: 50, vx: 30, vy: 10, r: 6, hh: 12, life: 1, wait: 0 }, 1));
  for (const kind of zones) if (kind !== 'boom' && kind !== 'bite') did(kind, () => art.drawZone(ctx, { kind, x: 60, y: 60, w: 30, h: 30, warn: 0.5, on: 0.5, t: 0.6 }, 1));
});
