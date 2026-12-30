// 그리기: 주인공·적·보스·물건·탄·위험한 자리·지형 장치. 그림(cast.webp)을 아직 못 읽었으면 간단한 도형으로 대신한다.
// 여기서는 상태를 읽기만 한다. 어떤 장을 보일지는 heroPose·foePose·bossPose 가 상태에서 바로 고른다.
import { T, COLS, ROWS, W, H, TILE } from './physics.js';
import { ZONES } from './worldspec.js';
import { ACT } from './data/art-map.js';
import { FLOOR, FOES, prog, mid, midY, shieldStars } from './actors.js';
import { phaseOf, CYCLE } from './sim.js';
import { hash, canvas, calm, hasArt, castSheet, whiteSheet, drawLayers, drawMotes, renderRoom, drawSaveArt, light } from './scene.js';
import { pixelText } from './fx.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ── 한 장 그리기 ─────────────────────────────────
// (x, y) 는 발 가운데. rot 은 90도 단위.
export function cel(ctx, name, an, i, x, y, { flip = false, white = false, alpha = 1, rot = 0, src = null, sx: kx = 1, sy: ky = 1 } = {}) {
  const sh = src || (castSheet() && (white ? whiteSheet() : castSheet()));
  if (!sh) return false;
  const row = ACT[name][an], f = row[((Math.floor(i) % row.length) + row.length) % row.length];
  if (!f) return true;
  const [sx, sy, w, h, dx, dy] = src ? dyed.at.get(f) : f, X = Math.round(x), Y = Math.round(y);
  ctx.globalAlpha = alpha;
  if (!flip && !rot && kx === 1 && ky === 1) ctx.drawImage(sh, sx, sy, w, h, X + dx, Y + dy, w, h);
  else { ctx.save(); ctx.translate(X, Y); if (rot) ctx.rotate(rot * Math.PI / 2); ctx.scale(flip ? -kx : kx, ky); ctx.drawImage(sh, sx, sy, w, h, dx, dy, w, h); ctx.restore(); }
  ctx.globalAlpha = 1;
  return true;
}
export const framesOf = (name, an) => ACT[name]?.[an]?.length || 0;

export function drawBackground(ctx, zone, t, rid, view) {
  if (view && hasArt(zone)) { drawLayers(ctx, zone, t, view); drawMotes(ctx, zone, t, rid); return; }
  const z = ZONES[zone];
  const gr = ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, z.bg[0]); gr.addColorStop(1, z.bg[1]);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = z.color;
  for (let i = 0; i < 14; i++) {
    const x = hash(i, rid) * W, y = hash(rid, i + 9) * H, s = 6 + hash(i, i + rid) * 22;
    if (zone === 1) { ctx.fillRect(x, 0, 2 + s / 8, y); } // 뿌리
    else if (zone === 2) { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s / 3, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s / 3, y); ctx.fill(); } // 수정
    else if (zone === 3) { ctx.beginPath(); ctx.arc(x, (y - t * 12 * (1 + (i % 3))) % H + (y < 0 ? H : 0), s / 6, 0, 7); ctx.fill(); } // 거품
    else if (zone === 4) { ctx.fillRect(x, (y - t * 20 * (1 + (i % 2)) + H * 4) % H, 2, 2); ctx.fillRect(x - 20, y, s * 2, 3); } // 불씨·관
    else if (zone === 5) { ctx.fillRect((x + t * 40 * (1 + (i % 3))) % (W + 60) - 60, y, s * 2, 1); } // 바람줄
    else { ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + i); ctx.fillRect(x, y, 2, 2); ctx.globalAlpha = 0.18; } // 별
  }
  ctx.restore();
}

export function renderTiles(def, tiles) {
  if (hasArt(def.zone)) return renderRoom(def, tiles);
  const cv = canvas(W, H);
  const ctx = cv.getContext('2d');
  const z = ZONES[def.zone];
  const at = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS ? TILE.ROCK : tiles[r * COLS + c]);
  const rocky = (t) => t === TILE.ROCK || t === TILE.FAKE || t === TILE.SMOOTH || t === TILE.CRACK || t === TILE.FLOORCRACK;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const t = at(c, r); const x = c * T, y = r * T;
    if (t === TILE.ROCK || t === TILE.FAKE || t === TILE.CRACK || t === TILE.FLOORCRACK) {
      ctx.fillStyle = z.rock; ctx.fillRect(x, y, T, T);
      ctx.fillStyle = z.rock2;
      for (let i = 0; i < 3; i++) { const h = hash(c * 3 + i, r + def.x * 7); ctx.fillRect(x + Math.floor(h * 13), y + Math.floor(hash(r * 5 + i, c) * 13), 3, 2); }
      if (!rocky(at(c, r - 1)) && at(c, r - 1) !== TILE.ICE) { ctx.fillStyle = z.color; ctx.fillRect(x, y, T, 3); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, y + 3, T, 1); }
      if (t === TILE.FAKE) { ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(x + 5, y + 5, 6, 6); }
      if (t === TILE.CRACK) { ctx.strokeStyle = '#e9e2c8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 3, y + 2); ctx.lineTo(x + 8, y + 7); ctx.lineTo(x + 5, y + 11); ctx.lineTo(x + 11, y + 15); ctx.moveTo(x + 8, y + 7); ctx.lineTo(x + 14, y + 5); ctx.stroke(); }
      if (t === TILE.FLOORCRACK) { ctx.fillStyle = '#2a2a33'; ctx.fillRect(x, y, T, T); ctx.strokeStyle = '#c9c9d6'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 1, y + 4); ctx.lineTo(x + 6, y + 9); ctx.lineTo(x + 10, y + 3); ctx.lineTo(x + 15, y + 10); ctx.stroke(); }
    } else if (t === TILE.SMOOTH) {
      ctx.fillStyle = z.dark; ctx.fillRect(x, y, T, T);
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x + 2, y + 2, T - 4, 2); ctx.fillRect(x + 2, y + 2, 2, T - 6);
      ctx.strokeStyle = z.rock2; ctx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
    } else if (t === TILE.PLAT) {
      ctx.fillStyle = z.rock2; ctx.fillRect(x, y, T, 4); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x, y + 4, T, 2);
      ctx.fillStyle = z.color; ctx.fillRect(x + 1, y, T - 2, 1);
    } else if (t === TILE.SPIKE) {
      ctx.fillStyle = '#d9d2c4';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + i * 4, y + T); ctx.lineTo(x + i * 4 + 2, y + 5); ctx.lineTo(x + i * 4 + 4, y + T); ctx.fill(); }
    } else if (t === TILE.ICE) {
      ctx.fillStyle = 'rgba(170,230,255,.85)'; ctx.fillRect(x, y, T, T);
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x + 3, y + 3, 3, 8); ctx.strokeStyle = '#5fb6dd'; ctx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
    } else if (t === TILE.BOSSDOOR) {
      ctx.fillStyle = '#3a1020'; ctx.fillRect(x, y, T, T); ctx.fillStyle = '#e0466a'; ctx.fillRect(x + 6, y, 4, T); ctx.fillRect(x, y + 6, T, 2);
    } else if (t === TILE.KEYDOOR) {
      ctx.fillStyle = '#3d3010'; ctx.fillRect(x, y, T, T); ctx.fillStyle = '#ffd86b'; ctx.fillRect(x + 5, y, 6, T);
      ctx.beginPath(); ctx.arc(x + 8, y + 8, 3, 0, 7); ctx.fillStyle = '#fff4c2'; ctx.fill();
    }
  }
  return cv;
}

// 물: 깊을수록 짙고, 수면은 두 점짜리 물결, 속에는 흔들리는 빛줄기.
// 몸 뒤에 한 번 짙게 깔고(front=false), 몸 앞에는 수면과 옅은 물빛만 덮어 물속에서도 몸이 또렷하다.
export function drawWater(ctx, tiles, t, front) {
  const q = calm ? 0 : t;
  ctx.save();
  for (let c = 0; c < COLS; c++) for (let r = 0, deep = 0; r < ROWS; r++) {
    if (tiles[r * COLS + c] !== TILE.WATER) { deep = 0; continue; }
    const x = c * T, y = r * T, top = deep === 0 && (r === 0 || tiles[(r - 1) * COLS + c] === TILE.EMPTY);
    ctx.fillStyle = front ? 'rgba(60,150,210,.11)' : `rgba(${38 - deep * 2},${120 - deep * 8},${176 - deep * 8},${Math.min(0.5, 0.36 + deep * 0.02)})`;
    ctx.fillRect(x, top ? y + 3 : y, T, top ? T - 3 : T);
    if (!front) for (let i = 0; i < 2; i++) {
      const h = hash(c * 5 + i, r * 3 + i), w = 4 + ((h * 8) | 0), px = x + ((h * 97 + q * 6 * (i ? -1 : 1)) % (T - w) + (T - w)) % (T - w);
      ctx.fillStyle = `rgba(176,236,250,${0.08 + 0.08 * Math.sin(q * 1.7 + c + r * 2 + i)})`; ctx.fillRect(px | 0, y + 3 + ((h * 53) % 11 | 0), w, 1);
    }
    if (top) for (let i = 0; i < T; i += 2) {
      const h = Math.round(1.5 + Math.sin(q * 3 + (x + i) * 0.22) * 1.2 + Math.sin(q * 1.7 - (x + i) * 0.13) * 0.6);
      ctx.fillStyle = 'rgba(214,246,255,.92)'; ctx.fillRect(x + i, y + h, 2, 1);
      ctx.fillStyle = 'rgba(96,190,226,.62)'; ctx.fillRect(x + i, y + h + 1, 2, 4 - h > 0 ? 4 - h : 1);
    }
    deep++;
  }
  ctx.restore();
}

// 도형으로 그린 것을 작은 판에 옮겨 가장자리를 또렷한 점으로 다듬는다.
// 윗면은 밝게, 아랫면은 어둡게 하고 어두운 테두리를 둘러 어느 배경에서도 보이게 한다.
let bench = null;
export function sprite(ctx, x0, y0, w, h, paint, { edge = [10, 8, 18], shade = 1, alpha = 1 } = {}) {
  bench ||= canvas(160, 140).getContext('2d', { willReadFrequently: true });
  bench.setTransform(1, 0, 0, 1, 0, 0); bench.clearRect(0, 0, w, h);
  bench.save(); bench.translate(-x0, -y0); paint(bench); bench.restore();
  const im = bench.getImageData(0, 0, w, h), d = im.data, on = new Uint8Array(w * h);
  for (let i = 0; i < on.length; i++) on[i] = d[i * 4 + 3] > 112 ? 1 : 0;
  const has = (x, y) => x >= 0 && x < w && y >= 0 && y < h && on[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4;
    if (on[i]) {
      const k = !shade ? 1 : !has(x, y - 1) ? 1.28 : !has(x, y + 1) ? 0.66 : !has(x, y + 2) ? 0.82 : 1;
      d[o] = d[o] * k + (k > 1 ? 14 : 0); d[o + 1] = d[o + 1] * k + (k > 1 ? 14 : 0); d[o + 2] = d[o + 2] * k + (k > 1 ? 14 : 0); d[o + 3] = 255;
    } else if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) { d[o] = edge[0]; d[o + 1] = edge[1]; d[o + 2] = edge[2]; d[o + 3] = 235; } else d[o + 3] = 0;
  }
  bench.putImageData(im, 0, 0);
  ctx.globalAlpha = alpha; ctx.drawImage(bench.canvas, 0, 0, w, h, x0, y0, w, h); ctx.globalAlpha = 1;
}

// ── 주인공 모아 ─────────────────────────────────
// 옷 색은 얻은 능력 수에 따라 바뀐다. 색마다 주인공 장만 모은 작은 판을 하나 만들어 둔다.
const TUNIC = [['#c83c5a', '#96283c'], ['#4fa04a', '#2f7038'], ['#4a86d8', '#2f5ca6'], ['#e4dcf2', '#a99cc8'], ['#2fb0c8', '#1d7a94'], ['#8a90a8', '#5c6078'], ['#f0823a', '#b8501c']];
const dyed = { n: -1, cv: null, at: new Map() };
function heroSheet(n) {
  n = Math.min(TUNIC.length - 1, n);
  if (dyed.n === n) return dyed.cv;
  const all = Object.values(ACT.moa).flat().filter(Boolean), w = all.reduce((a, f) => a + f[2] + 1, 0), h = Math.max(...all.map((f) => f[3]));
  const cv = canvas(w, h), c = cv.getContext('2d', { willReadFrequently: true }); let x = 0;
  dyed.at = new Map();
  for (const f of all) { c.drawImage(castSheet(), f[0], f[1], f[2], f[3], x, 0, f[2], f[3]); dyed.at.set(f, [x, 0, f[2], f[3], f[4], f[5]]); x += f[2] + 1; }
  if (n) {
    const im = c.getImageData(0, 0, w, h), d = im.data, hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), from = TUNIC[0].map(hex), to = TUNIC[n].map(hex);
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 2; k++) if (d[i] === from[k][0] && d[i + 1] === from[k][1] && d[i + 2] === from[k][2]) { d[i] = to[k][0]; d[i + 1] = to[k][1]; d[i + 2] = to[k][2]; break; }
    c.putImageData(im, 0, 0);
  }
  dyed.n = n; dyed.cv = cv;
  return cv;
}
export function heroPose(p, G, t, scene = 'play') {
  if (scene === 'dead') return G.deadK < 0.35 ? ['hurt', G.deadK < 0.18 ? 0 : 1] : ['duck', Math.min(3, (G.deadK - 0.35) * 8)];
  if (G.hitBy > 0) return ['hurt', G.hitBy > 0.14 ? 0 : 1];
  if (p.dashT > 0) return ['dash', p.dashT > 0.09 ? 0 : 1];
  if (p.pounding) return ['pound', 0];
  if (p.inWater) return ['swim', t * (Math.abs(p.vx) + Math.abs(p.vy) > 30 ? 9 : 4)];
  if (p.cling) return ['climb', G.stride / 8];
  const shooting = G.cd > 0.05;
  if (!p.onGround) return shooting ? (G.shotUp ? ['fall', 0] : ['jump', 1]) : p.vy < 0 ? ['jump', p.vy < -300 ? 0 : p.vy < -170 ? 1 : 2] : ['fall', p.vy < 90 ? 1 : 2 + Math.floor(t * 8) % 2];
  if (G.landT > 0.04) return ['duck', G.landT > 0.09 ? 0 : 1];
  if (Math.abs(p.vx) > 12) return ['run', G.stride / 8.4];
  if (shooting) return G.shotUp ? ['up', 0] : ['shoot', G.cd > 0.12 ? 0 : 1];
  return ['idle', t * 6];
}
const trail = [];
export function drawHero(ctx, G, t, nAb, scene) {
  const p = G.p, x = p.x + p.w / 2, y = p.y + p.h, [an, i] = heroPose(p, G, t, scene), flip = p.facing < 0;
  const blink = G.inv > 0 && G.hitBy <= 0 && scene !== 'dead' && Math.floor(t * 18) % 2, alpha = scene === 'dead' ? clamp(1.5 - G.deadK * 1.4, 0, 1) : blink ? 0.45 : 1;
  if (p.dashT > 0 && !calm) { if (!trail.length || Math.abs(trail[trail.length - 1].x - x) > 9) trail.push({ x, y, an, i, flip, t }); }
  while (trail.length && (t - trail[0].t > 0.22 || t < trail[0].t)) trail.shift();
  if (!castSheet()) { plainHero(ctx, p, alpha); return; }
  const src = heroSheet(nAb);
  for (const q of trail) cel(ctx, 'moa', q.an, q.i, q.x, q.y, { flip: q.flip, alpha: 0.4 * (1 - (t - q.t) / 0.22), src });
  if (scene === 'dead' ? G.deadK < 0.12 : G.hitBy > 0.2) cel(ctx, 'moa', an, i, x, y, { flip, white: true }); else cel(ctx, 'moa', an, i, x, y, { flip, alpha, src });
  // 모이는 별빛: 작은 점이 새싹으로 모이다가, 다 모이면 새싹이 빛난다
  const hx = Math.round(x + p.facing * 2), hy = Math.round(y - 25);
  if (scene === 'dead') return;
  if (G.ready) { light(ctx, hx, hy, 15, '#ffe27a', 0.5 + (calm ? 0 : 0.12 * Math.sin(t * 9))); star(ctx, hx, hy - 4, 2 + (Math.floor(t * 7) % 2), '#fff6c0'); } else if (G.gather > 0.16 && !calm) for (let k = 0; k < 3; k++) { const a = t * 7 + k * 2.1, r = 13 * (1 - Math.min(1, G.gather / 0.7)) + 3; ctx.fillStyle = '#ffe9a0'; ctx.fillRect(Math.round(hx + Math.cos(a) * r), Math.round(hy + Math.sin(a) * r), 1, 1); }
  if (p.inWater) { ctx.fillStyle = 'rgba(206,242,255,.7)'; for (const [a, b, w, h] of [[-4, -11, 8, 1], [-4, 10, 8, 1], [-11, -4, 1, 8], [10, -4, 1, 8], [-8, -9, 3, 1], [6, -9, 3, 1], [-10, -7, 1, 2], [9, -7, 1, 2]]) ctx.fillRect(hx + a, hy + 7 + b, w, h); }
}
function plainHero(ctx, p, alpha) {
  const x = Math.round(p.x), y = Math.round(p.y); ctx.globalAlpha = alpha;
  ctx.fillStyle = '#2c1622'; ctx.fillRect(x - 2, y - 1, 14, 24); ctx.fillStyle = '#f3cfa2'; ctx.fillRect(x - 1, y, 12, 11); ctx.fillStyle = '#c83c5a'; ctx.fillRect(x - 1, y + 11, 12, 8); ctx.fillStyle = '#d9915a'; ctx.fillRect(x, y + 19, 3, 3); ctx.fillRect(x + 7, y + 19, 3, 3);
  ctx.fillStyle = '#2c1622'; ctx.fillRect(x + (p.facing > 0 ? 5 : 1), y + 4, 2, 3); ctx.fillRect(x + (p.facing > 0 ? 8 : 4), y + 4, 2, 3); ctx.fillStyle = '#a9df5c'; ctx.fillRect(x + 3, y - 6, 4, 6); ctx.globalAlpha = 1;
}
export function star(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.fillRect(x - r, y, r * 2 + 1, 1); ctx.fillRect(x, y - r, 1, r * 2 + 1); if (r > 1) ctx.fillRect(x - 1, y - 1, 3, 3); }

// ── 적 ─────────────────────────────────────────
// 상태에서 [동작, 장 번호] 를 고른다. 예고(tell)는 저마다 다른 장을 보인다.
const FOE = {
  snail: (e) => (e.st === 'hide' ? ['walk', 0] : ['walk', e.t * 5]),
  frog: (e) => (e.st === 'jump' ? ['jump', e.vy < 0 ? 0 : 1] : e.st === 'tell' ? ['idle', 1 + prog(e) * 2.9] : ['idle', e.t % 1.6 > 1.3 ? 1 : 0]),
  bee: (e) => ['fly', e.st === 'stuck' ? 5 : e.st === 'dive' ? 3 : e.t * 16],
  plant: (e) => (e.st === 'tell' ? ['act', prog(e) * 2] : e.st === 'bite' ? ['act', 2 + prog(e) * 1.9] : e.st === 'spit' ? ['act', prog(e) * 2.9] : ['idle', e.t * 6]),
  crab: (e) => (e.st === 'walk' && e.vx ? ['walk', e.t * 8] : e.st === 'rush' ? ['walk', e.t * 18] : ['idle', e.st === 'tell' ? e.t * 16 : e.t * 5]),
  jumper: (e) => (e.st === 'jump' ? ['jump', 0] : ['idle', e.st === 'tell' ? 1 + prog(e) * 1.9 : e.t * 5]),
  crystal: (e) => (e.st === 'tell' ? ['act', prog(e) * 6.9] : e.st === 'rest' ? ['act', 7 + prog(e) * 4.9] : ['idle', e.t * 9]),
  fish: (e) => ['swim', e.t * (e.st === 'dash' ? 16 : 7)],
  dart: (e) => ['swim', e.t * 12],
  octo: (e) => ['fly', e.st === 'tell' ? 2 + prog(e) * 1.9 : Math.hypot(e.vx, e.vy) > 60 ? 1 : e.t * 5],
  mine: () => ['swim', 0],
  ant: (e) => ['walk', e.t * (Math.abs(e.vx) > 60 ? 18 : 10)],
  lizard: (e) => (e.st === 'tell' ? ['act', prog(e) * 7.9] : e.st === 'breath' ? ['act', 8 + prog(e) * 1.9] : e.st === 'rest' ? ['act', 10 + prog(e) * 3.9] : e.st === 'roar' ? ['act', prog(e) * 4.9] : e.st === 'charge' ? ['walk', e.t * 18] : e.stun > 0 ? ['hit', e.t * 6] : e.vx ? ['walk', e.t * 9] : ['idle', e.t * 8]),
  ember: (e) => (e.st === 'tell' ? ['act', prog(e) * 3.9] : e.st === 'lunge' ? ['fly', e.t * 18] : ['idle', e.t * 10]),
  eagle: (e) => ['fly', e.st === 'swoop' ? (prog(e) < 0.5 ? 2 : e.t * 12) : e.t * (e.st === 'tell' ? 18 : 9)],
  hopper: (e) => (e.st === 'jump' ? (e.vy < 0 ? ['jump', e.t * 8] : ['fall', e.t * 8]) : ['idle', e.st === 'tell' ? e.t * 14 : e.t * 5]),
  crane: (e) => ['fly', e.t * (e.st === 'tell' ? 16 : 9)],
  shade: (e) => (e.st === 'tell' ? ['act', prog(e) * 5.9] : e.st === 'slash' ? ['act', 6 + prog(e) * 2.9] : e.st === 'rest' ? ['act', 9 + prog(e) * 1.9] : e.vx ? ['walk', e.t * 12] : ['idle', e.t * 9]),
  keeper: (e) => (e.st === 'open' ? ['idle', e.t * 10] : ['act', e.t * 3 % 2]),
};
export const foePose = (e) => (e.flash > 0 && ACT[e.type].hit ? ['hit', (1 - e.flash / 0.1) * ACT[e.type].hit.length] : FOE[e.type](e));
const TELL = new Set(['tell', 'spit', 'roar', 'fuse']);
export function drawFoe(ctx, e, t, zoneNo) {
  if (e.st === 'under') return;
  const f = FOES[e.type], x = mid(e), feet = f.kind === 'ground' || f.kind === 'fixed' ? e.y + e.h : e.y + e.h + (e.type === 'crane' ? 26 : e.type === 'eagle' ? 9 : e.type === 'dart' ? 3 : 6), white = e.flash > 0.03;
  if (e.type === 'dart' && e.st === 'tell') { for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#a9e2f4'; ctx.fillRect(Math.round(e.ax - 9 + i * 4.5), Math.round(e.ay - Math.abs(Math.sin(t * 11 + i)) * 7), 3, 3); } mark(ctx, e.ax, e.ay - 18, t); return; }
  const shake = (e.st === 'tell' || e.st === 'fuse') && !calm ? Math.round(Math.sin(t * 60)) : 0;
  let alpha = 1; if (e.st === 'fade') alpha = 1 - prog(e); if (e.st === 'show') alpha = prog(e);
  if (e.type === 'ember') light(ctx, x, midY(e), 24, '#ff7a2a', 0.5);
  if (e.type === 'keeper' && e.st === 'open') light(ctx, x, midY(e), 26, '#ffe27a', 0.6);
  if (e.type === 'ant' && e.hot > 0) light(ctx, x - e.dir * 4, midY(e), 20, '#ff6a2a', 0.65);
  if (!castSheet()) plainFoe(ctx, e, t, zoneNo, white, alpha); else {
    const [an, i] = foePose(e), rot = e.type === 'dart' ? (e.vy < 0 ? -1 : 1) : 0, q = e.flash > 0 && !ACT[e.type].hit ? e.flash / 0.1 : 0, ready = e.st === 'tell' && ['frog', 'jumper', 'hopper', 'crab', 'ant'].includes(e.type) ? prog(e) * 0.14 : 0, puff = e.type === 'mine' && !calm ? Math.sin(t * (e.st === 'fuse' ? 26 : 3) + e.id) * 0.06 : 0;
    if (rot) { const row = ACT.dart.swim[Math.floor(i) % 4]; ctx.save(); ctx.translate(Math.round(x), Math.round(midY(e))); ctx.rotate(rot * Math.PI / 2); ctx.drawImage(white ? whiteSheet() : castSheet(), row[0], row[1], row[2], row[3], -row[2] >> 1, -row[3] >> 1, row[2], row[3]); ctx.restore(); } else cel(ctx, e.type, an, i, x + shake, feet, { flip: e.dir < 0, white: white || (e.st === 'fuse' && Math.floor(t * 14) % 2 === 0), alpha, sx: 1 + q * 0.22 + ready + puff, sy: 1 - q * 0.2 - ready - puff });
  }
  if (e.type === 'ant' && e.hot > 0) for (let k = 0; k < 4; k++) { const h = 3 + Math.floor(hash(k, Math.floor(t * 10)) * 5); ctx.fillStyle = k % 2 ? '#ffd23a' : '#ff7a2a'; ctx.fillRect(Math.round(x - e.dir * 9 + (k - 1.5) * 4), Math.round(e.y + 2 - h), 2, h); }
  if (e.shield) { // 앞을 막은 수정 방패
    const sx = Math.round(x + e.dir * (e.w / 2 + 4)), sy = Math.round(e.y + e.h - 21);
    for (const [dy, h, dx] of [[0, 3, -1], [3, 14, 0], [17, 3, -1]]) { ctx.fillStyle = '#1d3048'; ctx.fillRect(sx + dx * e.dir - 2, sy + dy - (dy ? 0 : 1), 5, h + 1); ctx.fillStyle = '#8fe0ff'; ctx.fillRect(sx + dx * e.dir - 1, sy + dy, 3, h); }
    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 1, sy + 4, 1, 6);
  }
  if (e.stun > 0 || e.st === 'stuck') dizzy(ctx, x, e.y - 6, t); else if (TELL.has(e.st)) mark(ctx, x, e.y - (e.type === 'plant' ? 14 : e.type === 'lizard' ? 24 : 10), t);
}
function mark(ctx, x, y, t) { // 곧 온다
  const b = calm ? 0 : Math.floor(t * 12) % 2, X = Math.round(x) - 1, Y = Math.round(y) - 6 - b;
  ctx.fillStyle = '#2a0c14'; ctx.fillRect(X - 1, Y - 1, 5, 10); ctx.fillStyle = '#ffe14a'; ctx.fillRect(X, Y, 3, 5); ctx.fillRect(X, Y + 6, 3, 2);
}
function dizzy(ctx, x, y, t) { for (let i = 0; i < 3; i++) { const a = (calm ? 0 : t * 5) + i * 2.1; star(ctx, Math.round(x + Math.cos(a) * 11), Math.round(y + Math.sin(a) * 3), 1, i % 2 ? '#ffffff' : '#ffe14a'); } }
function plainFoe(ctx, e, t, zoneNo, white, alpha) {
  const x = Math.round(e.x), y = Math.round(e.y), c = white ? '#ffffff' : ZONES[zoneNo].color, up = FOES[e.type].kind === 'air' ? Math.round(Math.sin(t * 16) * 3) : 0;
  ctx.globalAlpha = alpha; ctx.fillStyle = '#140d1c'; ctx.fillRect(x - 1, y - 1, e.w + 2, e.h + 2); ctx.fillStyle = c; ctx.fillRect(x, y, e.w, e.h);
  if (FOES[e.type].kind === 'air') { ctx.fillRect(x - 6, y + 3 + up, 6, 4); ctx.fillRect(x + e.w, y + 3 + up, 6, 4); } if (FOES[e.type].spiky) for (let i = 0; i < e.w - 3; i += 5) ctx.fillRect(x + i + 1, y - 4, 2, 4);
  ctx.fillStyle = '#140d1c'; const ex = e.dir > 0 ? x + e.w - 9 : x + 3; ctx.fillRect(ex, y + 4, 2, 4); ctx.fillRect(ex + 4, y + 4, 2, 4); ctx.globalAlpha = 1;
}

// ── 보스 ────────────────────────────────────────
const span = (e, a, b) => a + prog(e) * (b - a + 0.95);
const BOSS = [null,
  (b, t) => (b.st === 'tell' ? (b.mv === 'spit' ? ['act', span(b, 1, 5)] : b.mv === 'leap' ? ['act', span(b, 5, 7)] : ['run', span(b, 0, 1)]) : b.st === 'spat' ? ['act', 6] : b.st === 'air' ? ['run', b.vy < 0 ? 2 + (b.vy > -160) : b.vy > 180 ? 5 : 4] : b.st === 'up' ? ['act', 8] : b.st === 'drop' ? ['run', 5] : b.st === 'rest' ? ['hit', t * 5] : ['idle', t * 9]),
  (b, t) => (b.st === 'tell' ? (b.mv === 'dive' ? ['act', span(b, 6, 11)] : ['act', span(b, 0, 4)]) : b.st === 'dive' ? ['act', 12] : b.st === 'rest' ? ['die', 5 + (Math.floor(t * 4) % 2)] : Math.abs(b.vx) > 1 ? ['run', t * 10] : ['idle', t * 10]),
  (b, t) => (b.st === 'tell' ? ['act', span(b, 1, 7)] : b.st === 'spew' ? ['act', 8 + Math.floor(t * 12) % 4] : b.st === 'rise' ? ['act', 9] : b.st === 'rest' ? ['hit', t * 4] : ['idle', t * 8]),
  (b, t) => (b.st === 'tell' ? (b.mv === 'fan' ? ['act', span(b, 10, 18)] : b.mv === 'charge' ? ['run', t * 14] : ['act', span(b, 3, 10)]) : b.st === 'swing' ? ['act', span(b, 11, 14)] : b.st === 'charge' ? ['run', t * 20] : b.st === 'rest' ? ['hit', t * 5] : b.st === 'idle' ? ['run', t * 8] : ['idle', t * 8]),
  (b, t) => (b.st === 'tell' ? (b.mv === 'skim' ? ['run', t * 14] : ['act', span(b, 0, 5)]) : b.st === 'gust' ? ['act', 6 + Math.floor(t * 9) % 4] : b.st === 'skim' ? ['run', t * 16] : b.st === 'rest' ? ['die', 8 + Math.floor(t * 3) % 2] : ['idle', t * 10]),
  (b, t) => (b.st === 'tell' ? (b.mv === 'step' ? ['act', span(b, 17, 19)] : b.mv === 'tide' ? ['act', span(b, 4, 9)] : ['act', span(b, 0, 6)]) : b.st === 'slash' ? ['act', span(b, 20, 22)] : b.st === 'rest' ? ['hit', t * 5] : ['idle', t * 8]),
];
export const bossPose = (b, t) => BOSS[b.id](b, t);
const LIFT = [0, 2, 12, 2, 2, 12, 8]; // 판정 아래 끝에서 그림 발까지
export function drawBoss(ctx, b, t) {
  const x = mid(b), feet = b.y + b.h + LIFT[b.id] - (b.st === 'rest' ? LIFT[b.id] - 2 : 0), white = b.flash > 0.03;
  // 그림자 표시: 보이지 않는 동안 떨어질·솟을 자리
  if (b.hide && b.st === 'mark') {
    const k = prog(b), r = Math.round(10 + k * 18), now = b.k < 0.4 && Math.floor(t * 16) % 2;
    if (b.id === 1) { ctx.fillStyle = now ? 'rgba(255,90,70,.75)' : 'rgba(10,6,20,.6)'; for (let i = -r; i <= r; i++) { const h = Math.round(4 * Math.sqrt(1 - (i / r) ** 2)); ctx.fillRect(Math.round(b.ax) + i, FLOOR - h + 1, 1, h + 1); } mark(ctx, b.ax, FLOOR - 26, t); } else { for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#8fd8f0'; const h = Math.abs(Math.sin(t * 12 + i * 1.3)) * (5 + k * 10); ctx.fillRect(Math.round(b.ax - 24 + i * 5.5), Math.round(FLOOR - 3 - h), 3, 3); } mark(ctx, b.ax, FLOOR - 34, t); }
    return;
  }
  if (b.id === 4) light(ctx, x, midY(b), 30, '#ff8a2a', b.st === 'tell' ? 0.8 : 0.45);
  if (b.id === 6) light(ctx, b.hide ? b.ax : x, midY(b), 36, b.phase === 3 ? '#ff4b72' : '#b48aff', 0.4);
  if (b.id === 2) light(ctx, x, midY(b), 30, '#ff5ac8', b.st === 'tell' ? 0.6 : 0.3);
  if (b.hide) { if (b.id === 6 && b.st === 'tell') { if (!cel(ctx, 'boss6', 'act', span(b, 17, 19), b.ax, FLOOR + 6, {})) { ctx.fillStyle = '#5a3aa0'; ctx.fillRect(Math.round(b.ax) - 6, FLOOR - 50, 12, 50); } mark(ctx, b.ax, FLOOR - 66, t); } return; }
  const shake = b.st === 'tell' && !calm && b.k < 0.3 ? Math.round(Math.sin(t * 70)) : 0;
  ctx.save();
  if (b.id === 3 && b.y + b.h > FLOOR) { ctx.beginPath(); ctx.rect(0, 0, W, FLOOR + 1); ctx.clip(); }
  if (castSheet()) { const [an, i] = bossPose(b, t); cel(ctx, `boss${b.id}`, an, i, x + shake, feet, { flip: b.dir < 0, white }); } else { ctx.fillStyle = '#120c1c'; ctx.fillRect(Math.round(b.x) - 2, Math.round(b.y) - 2, b.w + 4, b.h + 4); ctx.fillStyle = white ? '#fff' : b.color; ctx.fillRect(Math.round(b.x), Math.round(b.y), b.w, b.h); ctx.fillStyle = '#120c1c'; ctx.fillRect(Math.round(x + b.dir * 8) - 6, Math.round(b.y) + 8, 4, 6); ctx.fillRect(Math.round(x + b.dir * 8) + 3, Math.round(b.y) + 8, 4, 6); }
  ctx.restore();
  if (b.shield > 0) for (const [sx, sy] of shieldStars(b)) { light(ctx, sx, sy, 12, '#ffe27a', 0.6); if (!cel(ctx, 'star', 'play', t * 8, sx, sy + 6)) star(ctx, Math.round(sx), Math.round(sy), 3, '#ffe27a'); }
  if (b.open > 0) dizzy(ctx, x, b.y - 8, t); else if (b.st === 'tell' || b.st === 'sink') mark(ctx, x, b.y - (b.id === 1 ? 14 : 22), t);
}

// ── 물건 ────────────────────────────────────────
const GLOW = { hp: '#ff5d7a', shot: '#c07aff', orb: '#ff8da0' };
export function drawItem(ctx, it, t, color) {
  const bob = calm ? 0 : Math.round(Math.sin(t * 3) * 2), x = it.c * T + 8, y = it.r * T + 8 + bob, rare = it.kind === 'ability' || it.kind === 'key' || it.kind === 'heart';
  if (it.kind === 'ability') sprite(ctx, x - 10, it.r * T + 13, 20, 20, (c) => { const g = it.r * T; for (const [px, py, w, h, col] of [[-7, 15, 14, 3, '#a8977a'], [-5, 18, 10, 11, '#76674f'], [-4, 18, 3, 11, '#8d7c60'], [-7, 29, 14, 3, '#8d7c60']]) { c.fillStyle = col; c.fillRect(x + px, g + py, w, h); } }, { shade: 0 });
  light(ctx, x, y, rare ? 28 : 16, color || GLOW[it.kind] || '#ffffff', rare ? 0.55 + 0.12 * Math.sin(t * 4) : 0.42);
  const name = { hp: 'heart', shot: 'gem', key: 'key' }[it.kind] || 'star';
  if (!cel(ctx, name, 'play', t * 8, x, y + 6)) star(ctx, x, y, rare ? 5 : 3, color || GLOW[it.kind] || '#ffffff');
}
export function drawDrop(ctx, o, t) {
  if (o.t > 11 && Math.floor(o.t * 8) % 2) return;
  const x = Math.round(o.x), y = Math.round(o.y);
  if (o.kind === 'orb') { if (!cel(ctx, 'heart', 'play', 0, x, y + 5)) { ctx.fillStyle = '#ff5d7a'; ctx.fillRect(x - 3, y - 3, 6, 6); } return; }
  if (o.n >= 5) { if (!cel(ctx, 'star', 'play', o.t * 12, x, y + 6)) star(ctx, x, y, 3, '#ffd23c'); } else if (!cel(ctx, 'dust', 'play', 0, x, y + 3)) star(ctx, x, y, 1, '#ffd23c');
}

// ── 지형 장치 ─────────────────────────────────────
export function drawGear(ctx, q, t, ink) {
  const x = Math.round(q.x), y = Math.round(q.y);
  if (q.kind === 'mush') { const s = q.k > 0 ? Math.round(Math.sin(q.k * 34) * 2) : 0; if (!cel(ctx, 'mush', 'play', 0, x, y + (s > 0 ? s : 0))) { ctx.fillStyle = '#e2483e'; ctx.fillRect(x - 8, y - 12, 16, 7); ctx.fillStyle = '#f0d8ae'; ctx.fillRect(x - 3, y - 5, 6, 5); } } else if (q.kind === 'icicle') {
    if (q.st === 'gone') { if (q.k < 1) { const h = Math.round((1 - q.k) * 14); ctx.fillStyle = '#8f7be8'; ctx.fillRect(x - 3, q.y0, 6, h); } return; }
    const sx = q.st === 'shake' && !calm ? Math.round(Math.sin(t * 60)) : 0, top = Math.round(q.y0 + (q.dy || 0));
    if (!cel(ctx, 'icicle', 'play', 0, x + sx, top + 23)) { ctx.fillStyle = '#b9a8ff'; ctx.beginPath(); ctx.moveTo(x - 6, top); ctx.lineTo(x + 6, top); ctx.lineTo(x, top + 22); ctx.fill(); }
    if (q.st === 'shake') mark(ctx, x, top + 36, t);
  } else if (q.kind === 'pot') { if (q.st === 'on' && !cel(ctx, 'pot', 'play', 0, x, y + 1)) { ctx.fillStyle = '#c98a5a'; ctx.fillRect(x - 6, y - 12, 12, 12); } } else if (q.kind === 'chest') { if (!cel(ctx, 'chest', 'play', q.st === 'open' ? 1 : 0, x, y + 1)) { ctx.fillStyle = '#a5672c'; ctx.fillRect(x - 9, y - 11, 18, 11); } } else if (q.kind === 'geyser' || q.kind === 'vent') {
    const ph = phaseOf(q), wet = q.kind === 'geyser', [a, b, c] = CYCLE[q.kind], k = q.t % (a + b + c);
    if (!cel(ctx, wet ? 'geyser' : 'vent', 'play', 0, x, y + 1)) { ctx.fillStyle = wet ? '#4fc0e8' : '#8a7f78'; ctx.fillRect(x - 8, y - 4, 16, 4); }
    if (ph === 1) for (let i = 0; i < 6; i++) { ctx.fillStyle = wet ? (i % 2 ? '#ffffff' : '#9fe2f8') : i % 2 ? '#ffd23a' : '#ff7a2a'; ctx.fillRect(x - 6 + i * 2, Math.round(y - 5 - Math.abs(Math.sin(t * 13 + i * 1.7)) * (4 + (k - a) / b * 12)), 2, 2); }
    if (ph === 2) { const h = Math.round((wet ? 104 : 66) * Math.min(1, (k - a - b) * 9, (a + b + c - k) * 9)); if (wet) column(ctx, x, y, h, t); else { light(ctx, x, y - 24, 34, '#ff7a2a', 0.7); if (h > 30 && castSheet()) cel(ctx, 'flame', 'play', 4 + Math.floor(t * 14) % 3, x, y + 2); else { ctx.fillStyle = '#ff9a2a'; ctx.fillRect(x - 6, y - h, 12, h); } } }
  } else if (q.kind === 'updraft') {
    if (!cel(ctx, 'fan', 'play', 0, x, y + 1)) { ctx.fillStyle = '#9fc8c0'; ctx.fillRect(x - 8, y - 4, 16, 4); }
    for (let i = 0; i < 12; i++) { const k = ((calm ? 0.3 : t * (0.5 + hash(i, 3) * 0.4)) + hash(i, 7)) % 1, px = x - 17 + Math.round(hash(i, 5) * 33), py = Math.round(y - 6 - k * 166); ctx.fillStyle = `rgba(226,255,246,${(0.75 * (1 - k)).toFixed(2)})`; ctx.fillRect(px, py, 1, 8 + (i % 3) * 5); }
  } else if (q.kind === 'blink') { const ph = phaseOf(q); for (let i = 0; i < q.n; i++) { const px = (q.c + i) * T + 8, py = q.r * T + 5; if (ph === 2) { ctx.fillStyle = 'rgba(255,216,107,.35)'; ctx.fillRect(px - 6, q.r * T + 2, 2, 1); ctx.fillRect(px + 4, q.r * T + 2, 2, 1); } else if (ph === 0 || Math.floor(t * 14) % 2) { if (!cel(ctx, 'plate', 'play', 0, px, py)) { ctx.fillStyle = '#ffd86b'; ctx.fillRect(px - 8, q.r * T, 16, 5); } } } }
}
function column(ctx, x, y, h, t) { // 솟는 물기둥
  for (let j = 0; j < h; j += 2) { const w = 7 + Math.round(Math.sin(j * 0.16 - t * 18) * 1.5), py = y - j - 2; ctx.fillStyle = '#2f8fc8'; ctx.fillRect(x - w - 1, py, w * 2 + 2, 2); ctx.fillStyle = '#58c4ec'; ctx.fillRect(x - w + 1, py, w * 2 - 2, 2); if ((j + Math.floor(t * 50)) % 14 < 5) { ctx.fillStyle = '#e6faff'; ctx.fillRect(x - 3 + (j % 5), py, 3, 2); } }
  for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#bfeaf8'; ctx.fillRect(x - 11 + i * 3 + 1, Math.round(y - h - Math.abs(Math.sin(t * 15 + i)) * 7), 3, 3); }
}

// ── 탄 ─────────────────────────────────────────
// 방향마다 한 번만 그려 두고 다시 쓴다(16방향).
const bank = new Map();
function chip(key, size, paint, opt) { let c = bank.get(key); if (!c) { c = canvas(size, size); sprite(c.getContext('2d'), 0, 0, size, size, (g) => { g.translate(size / 2, size / 2); paint(g); }, { shade: 0, ...opt }); bank.set(key, c); } return c; }
const poly = (g, color, pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const ball = (g, color, r, x = 0, y = 0) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const SHAPE = {
  quill: (g) => { poly(g, '#ff4fc0', [[9, 0], [-3, -3], [-9, 0], [-3, 3]]); poly(g, '#ffe0f6', [[7, 0], [-3, -1], [-6, 0], [-3, 1]]); },
  shard: (g) => { poly(g, '#7f8cff', [[9, 0], [0, -4], [-8, 0], [0, 4]]); poly(g, '#d4f4ff', [[7, 0], [0, -2], [-5, 0]]); },
  feather: (g) => { poly(g, '#dff8f0', [[8, 0], [1, -4], [-8, -2], [-9, 1], [1, 3]]); g.fillStyle = '#5fa8a0'; g.fillRect(-9, 0, 15, 1); },
  paper: (g) => { poly(g, '#ffffff', [[8, 0], [-7, -5], [-3, 0]]); poly(g, '#d8455a', [[8, 0], [-3, 0], [-7, 5]]); },
};
const ROUND = {
  seed: (g) => { ball(g, '#a56a2c', 4); ball(g, '#f0c060', 2, -1, -1); }, glob: (g) => { ball(g, '#2fa088', 5.5); ball(g, '#a8f4d8', 2.4, -1.6, -1.8); }, ink: (g) => { ball(g, '#4a2a78', 5.5); ball(g, '#a07ae0', 2, -1.6, -1.8); },
  rock: (g) => { poly(g, '#8a5a40', [[-6, 2], [-4, -5], [2, -6], [6, -1], [4, 5], [-2, 6]]); poly(g, '#c98a5a', [[-4, -1], [-3, -4], [1, -5], [2, -2]]); }, fire: (g) => { ball(g, '#ff5a1c', 5.5); ball(g, '#ffb03a', 3.6, 0, 0.6); ball(g, '#fff2b0', 1.8, 0, 1); },
  star: (g) => { poly(g, '#ffd23c', [[0, -7], [2, -2], [7, 0], [2, 2], [0, 7], [-2, 2], [-7, 0], [-2, -2]]); ball(g, '#fffbe0', 2); }, star2: (g) => { poly(g, '#ffb83a', [[-5, -5], [0, -3], [5, -5], [3, 0], [5, 5], [0, 3], [-5, 5], [-3, 0]]); ball(g, '#fffbe0', 2.2); },
  dirt: (g) => { poly(g, '#8a5c34', [[-8, 6], [-5, -2], [-1, 2], [2, -7], [5, 1], [8, 6]]); poly(g, '#d9a768', [[1, 0], [2, -5], [4, 1]]); },
};
const LIGHT = { quill: '#ff5ac8', shard: '#8fb0ff', feather: '#cfeee6', star: '#ffd86b', fire: '#ff7a2a', hoop: '#6fe0ff', bubble: '#8fe0ff', ink: '#9a6ae0', glob: '#5fd8b0' };
export function drawEshot(ctx, s, t) {
  const x = Math.round(s.x), y = Math.round(s.y);
  if (s.wait > 0 && !s.floor && s.vy > 0) { // 떨어질 줄을 미리 보인다
    ctx.fillStyle = `rgba(255,226,120,${s.wait < 0.3 ? 0.75 : 0.4})`; for (let q = y + 10; q < FLOOR; q += 9) ctx.fillRect(x, q + (calm ? 0 : Math.floor(t * 30) % 9), 1, 4);
    ctx.fillRect(x - 6, FLOOR - 2, 13, 2);
  } else if (s.wait > 0 && s.kind === 'wave') return;
  if (LIGHT[s.kind]) light(ctx, x, y, 12 + s.r, LIGHT[s.kind], 0.38);
  if (SHAPE[s.kind]) { const a = Math.round(Math.atan2(s.vy, s.vx) / TAU * 16) & 15; ctx.drawImage(chip(s.kind + a, 24, (g) => { g.rotate(a / 16 * TAU); SHAPE[s.kind](g); }), x - 12, y - 12); return; }
  if (s.kind === 'hoop') { const b = Math.floor(t * 12) % 2; ctx.drawImage(chip(`hoop${b}`, 60, (g) => { g.strokeStyle = b ? '#bff4ff' : '#4fc8f0'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 5, 26, 0, 0, 7); g.stroke(); }), x - 30, y - 30); return; }
  if (s.kind === 'bubble') { const r = Math.round(s.r + Math.sin(t * 5 + s.x) * 0.8); ctx.drawImage(chip(`bub${r}`, 26, (g) => { g.strokeStyle = '#9fe8ff'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.fillStyle = '#ffffff'; g.fillRect(-r + 3, -r + 3, 3, 3); }), x - 13, y - 13); return; }
  if (s.kind === 'wave') { if (!cel(ctx, 'spray', 'play', 2 + Math.floor(t * 10) % 3, x, FLOOR + 2, { flip: s.vx < 0 })) { ctx.fillStyle = '#58c4ec'; ctx.fillRect(x - 10, FLOOR - 20, 20, 20); } return; }
  if (s.kind === 'tide') { light(ctx, x, y, 40, '#b48aff', 0.5); if (!cel(ctx, 'boss6', 'act', 10 + Math.floor(t * 8) % 2, x - Math.sign(s.vx) * 16, y + 46, { flip: s.vx < 0 })) { ctx.fillStyle = '#7a4ac0'; ctx.fillRect(x - 22, y - 16, 44, 32); } return; }
  if (s.kind === 'twister') { const top = FLOOR - 42; for (let j = 0; j < 42; j += 3) { const w = 4 + j * 0.26, o = Math.round(Math.sin(t * 9 + j * 0.24) * 3); ctx.fillStyle = 'rgba(70,120,118,.55)'; ctx.fillRect(Math.round(x + o - w), FLOOR - j - 3, Math.round(w * 2), 3); ctx.fillStyle = '#eafff8'; const q = (t * 40 + j * 5) % (w * 2); ctx.fillRect(Math.round(x + o - w + q), FLOOR - j - 2, Math.min(7, Math.round(w)), 1); } if (s.wait > 0) mark(ctx, x, top, t); return; }
  const k = s.kind === 'star' && Math.floor(t * 9) % 2 ? 'star2' : s.kind, paint = ROUND[k] || ROUND.seed;
  if (s.kind === 'fire' && !calm) { ctx.fillStyle = '#ff9a3a'; ctx.fillRect(Math.round(x - s.vx * 0.03), Math.round(y - s.vy * 0.03) - 1, 2, 2); }
  ctx.drawImage(chip(k, 20, paint), x - 10, y - 10);
}
export function drawShot(ctx, s, t) {
  const x = Math.round(s.x), y = Math.round(s.y), v = Math.hypot(s.vx, s.vy) || 1, dx = s.vx / v, dy = s.vy / v, main = s.fire ? '#ff9a4a' : '#ffe27a', deep = s.fire ? '#c8431c' : '#b98a2c';
  light(ctx, x, y, s.big ? 24 : 14, s.fire ? '#ff7a2a' : '#ffe27a', s.big ? 0.8 : 0.5);
  if (s.big) { const f = Math.floor(t * 20) % 2; for (let i = 8; i < 26; i += 4) { ctx.fillStyle = i % 8 ? main : deep; const q = 7 - i / 5 | 0; ctx.fillRect(Math.round(x - dx * i - q / 2), Math.round(y - dy * i - q / 2), q, q); } ctx.drawImage(chip(`big${s.fire}${f}`, 24, (g) => { g.rotate(f * 0.785); poly(g, main, [[0, -10], [3, -3], [10, 0], [3, 3], [0, 10], [-3, 3], [-10, 0], [-3, -3]]); ball(g, '#ffffff', 4); }), x - 12, y - 12); return; }
  ctx.fillStyle = deep; for (let i = 5; i < 11; i += 2) ctx.fillRect(Math.round(x - dx * i) - 1, Math.round(y - dy * i) - 1, i < 8 ? 2 : 1, i < 8 ? 2 : 1);
  ctx.fillStyle = main; ctx.fillRect(x - 3, y - 2, 6, 4); ctx.fillRect(x - 2, y - 3, 4, 6); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 3, 2);
}

// ── 위험한 자리 ───────────────────────────────────
export function drawZone(ctx, z, t) {
  const on = z.t >= z.warn && z.t < z.warn + z.on, x = Math.round(z.x), y = Math.round(z.y), cx = x + (z.w >> 1), k = clamp(z.t / (z.warn || 1), 0, 1), f = Math.floor(t * 14) % 2;
  if (z.kind === 'jet' || z.kind === 'beam') {
    const wet = z.kind === 'jet', c = wet ? ['#2f8fc8', '#7fdcf8', '#ffffff'] : ['#b03a6a', '#ff8ab0', '#fff0f6'];
    if (!on) { if (z.t > z.warn) return; ctx.fillStyle = wet ? 'rgba(127,220,248,.8)' : 'rgba(255,110,150,.85)'; const e = Math.round((1 - k) * z.h * 0.9); for (let q = x; q < x + z.w; q += 10) if (f || k < 0.7) { ctx.fillRect(q, y - e, 5, 1); ctx.fillRect(q, y + z.h + e, 5, 1); } ctx.fillStyle = wet ? 'rgba(127,220,248,.16)' : 'rgba(255,110,150,.16)'; ctx.fillRect(x, y, z.w, z.h); return; }
    light(ctx, cx, y + z.h / 2, 46, wet ? '#58c4ec' : '#ff6b9a', 0.6);
    ctx.fillStyle = c[0]; ctx.fillRect(x, y - 1 - f, z.w, z.h + 2 + f * 2); ctx.fillStyle = c[1]; ctx.fillRect(x, y + 2, z.w, z.h - 4); ctx.fillStyle = c[2]; for (let q = 0; q < z.w; q += 23) ctx.fillRect(x + (q + Math.floor(t * 300)) % z.w, y + 4 + (q * 7) % (z.h - 7), 12, 2);
  } else if (z.kind === 'pillar') {
    if (!on) { if (z.t < z.warn && z.warn - z.t < 0.42) { ctx.fillStyle = f ? '#ffd23a' : '#ff7a2a'; ctx.fillRect(x + 2, y + z.h - 3, z.w - 4, 2); for (let i = 0; i < 3; i++) ctx.fillRect(x + 4 + i * 7, y + z.h - 6 - ((t * 60 + i * 5) % 12 | 0), 2, 2); } return; }
    light(ctx, cx, y + 20, 30, '#ff7a2a', 0.7); if (!cel(ctx, 'flame', 'play', 4 + Math.min(2, Math.floor((z.t - z.warn) * 12)), cx, y + z.h + 2)) { ctx.fillStyle = '#ff9a2a'; ctx.fillRect(x + 4, y, z.w - 8, z.h); }
  } else if (z.kind === 'burst') { if (on) column(ctx, cx, y + z.h, z.h, t); } else if (z.kind === 'cinder') { const h = 4 + (f ? 3 : 0); ctx.fillStyle = '#ff7a2a'; ctx.fillRect(x + 2, y + z.h - h, 8, h); ctx.fillStyle = '#ffd23a'; ctx.fillRect(x + 4, y + z.h - h + 2, 4, h - 2); } else if (z.kind === 'breath' && on) { light(ctx, cx, y + 12, 34, '#ff7a2a', 0.6); for (let i = 0; i < 14; i++) { const q = (hash(i, 2) + t * 3) % 1; ctx.fillStyle = q < 0.4 ? '#fff2b0' : q < 0.7 ? '#ffb03a' : '#ff5a1c'; const w = 3 + Math.round(q * 4); ctx.fillRect(Math.round(x + (z.vx < 0 ? 1 - q : q) * z.w - w / 2), Math.round(y + 4 + hash(i, 9) * (z.h - 8)), w, w); } } else if (z.kind === 'slash') {
    const r = z.w / 2, a = on ? 1 : 0.35; if (!on && z.t > z.warn) return; ctx.globalAlpha = a; ctx.fillStyle = on ? '#e6d4ff' : '#b48aff'; for (let i = 0; i < 26; i++) { const q = i / 25 * Math.PI, w = on ? 3 : 1; ctx.fillRect(Math.round(cx - Math.cos(q) * r) - 1, Math.round(y + z.h - 4 - Math.sin(q) * (z.h - 4)), w, w); } ctx.globalAlpha = 1;
  }
}
// 시련에서 적이 나올 자리
export function drawSpawn(ctx, s, t) { const k = clamp(s.t / 0.75, 0, 1), r = 6 + Math.round(k * 14), x = Math.round(s.x), y = Math.round(s.y - 8); ctx.fillStyle = '#ffe27a'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * 2; ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 2, 2); } if (!cel(ctx, 'star', 'play', t * 14, x, y + 6)) star(ctx, x, y, 3, '#ffe27a'); }

export function drawSave(ctx, s, t, lit, zone) {
  const x = s.c * T + 8, y = (s.r + 1) * T;
  if (zone && hasArt(zone)) {
    light(ctx, x, y - 13, 34, '#5fc8e8', (lit ? 0.5 : 0.2) + (calm ? 0 : 0.06 * Math.sin(t * 3)));
    drawSaveArt(ctx, zone, s, lit);
    return;
  }
  ctx.save();
  ctx.fillStyle = '#4a4560'; ctx.fillRect(x - 8, y - 22, 16, 22); ctx.fillRect(x - 10, y - 4, 20, 4);
  ctx.fillStyle = lit ? '#9ff0ff' : '#6a86a0';
  ctx.globalAlpha = 0.7 + Math.sin(t * 3) * 0.3;
  ctx.beginPath(); ctx.moveTo(x, y - 19); ctx.lineTo(x + 4, y - 12); ctx.lineTo(x, y - 5); ctx.lineTo(x - 4, y - 12); ctx.fill();
  ctx.restore();
}
