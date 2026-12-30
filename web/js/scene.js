// 지역 그림: 먼 풍경 겹 · 바위와 발판 · 장식 · 떠다니는 티끌 · 빛.
// 그림(web/art/*.webp)은 놀이 중에 읽는다. 못 읽으면 art.js 의 코드 그림이 대신한다.
// 여기서는 보이는 것만 만든다. 타일 배열과 판정은 읽기만 한다.
import { T, COLS, ROWS, W, H, TILE } from './physics.js';
import { ZONES } from './worldspec.js';
import { ART } from './data/art-map.js';

export const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export function canvas(w, h) { return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); }

// ── 그림 읽기 ─────────────────────────────────
// scene.webp: 여섯 지역의 풍경과 바위. cast.webp: 주인공·적·보스·효과. 둘 다 늦게 와도 놀 수 있다.
const sheet = { scene: null, cast: null };
let white = null;
export const hasArt = () => !!sheet.scene;
export const castSheet = () => sheet.cast;
// 맞는 순간 번쩍이는 하얀 그림자
export function whiteSheet() {
  if (white) return white;
  const im = sheet.cast, c = canvas(im.width, im.height), x = c.getContext('2d');
  x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
  return (white = c);
}
export function loadArt(each) {
  if (typeof Image === 'undefined') return;
  for (const k of ['scene', 'cast']) {
    const im = new Image(); let again = 1;
    im.onload = () => { sheet[k] = im; each?.(k); };
    im.onerror = () => { if (again-- > 0) setTimeout(() => { im.src = `${url}?1`; }, 1500); };
    const url = new URL(`../art/${k}.webp`, import.meta.url).href;
    im.src = url;
  }
}

export const rockColor = (z) => (sheet.scene ? ART[z].base : ZONES[z].rock);
const put = (ctx, z, [sx, sy, w, h], x, y) => ctx.drawImage(sheet.scene, sx, sy, w, h, x, y, w, h);
const pick = (list, n) => list[Math.floor(n * list.length) % list.length];
const mod = (a, n) => ((a % n) + n) % n;

// ── 먼 풍경 ─────────────────────────────────
// view: { rx, ry 방 자리, x, y 주인공 자리, lamps 마을 등잔이 켜졌는지 }
export function drawLayers(ctx, z, t, view) {
  const a = ART[z];
  for (const l of a.layers) {
    if (l.lamps && !view.lamps) continue;
    const [sx, sy, w, h] = l.at;
    const step = calm ? 0 : l.s;
    const off = Math.round(mod(view.rx * 197 + view.ry * 331 + view.x * step + (calm ? 0 : t * (l.drift || 0)), w));
    const y = l.y - Math.round(calm ? 0 : (view.y - H / 2) * l.v);
    if (l.alpha) ctx.globalAlpha = l.alpha;
    for (let x = -off; x < W; x += w) ctx.drawImage(sheet.scene, sx, sy, w, h, x, y, w, h);
    ctx.globalAlpha = 1;
  }
}

// ── 떠다니는 티끌: 지역마다 다르게 ─────────────────
export function drawMotes(ctx, z, t, rid) {
  const T0 = calm ? 0 : t;
  const n = calm ? 8 : 22;
  for (let i = 0; i < n; i++) {
    const hx = hash(i, rid) * W, hy = hash(rid, i + 9) * H, k = 1 + (i % 3);
    if (z === 1) { // 반딧불
      const x = hx + Math.sin(T0 * 0.5 * k + i) * 14, y = hy * 0.8 + 20 + Math.sin(T0 * 0.8 + i * 2) * 8, a = 0.5 + 0.5 * Math.sin(T0 * 2 + i * 1.7);
      if (a > 0.35) { ctx.fillStyle = a > 0.8 ? '#f4ffb0' : '#a8cf6a'; ctx.fillRect(x | 0, y | 0, 1 + (k > 2), 1 + (k > 2)); }
    } else if (z === 2) { // 수정 가루
      const a = Math.sin(T0 * (1 + k * 0.4) + i * 2.1);
      if (a > 0.3) { ctx.fillStyle = a > 0.85 ? '#ffffff' : i % 2 ? '#c9b4ff' : '#8fd6ee'; const x = hx | 0, y = hy | 0; ctx.fillRect(x, y, 1, 1); if (a > 0.85) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } }
    } else if (z === 3) { // 거품
      const y = mod(hy - T0 * 10 * k, H), x = hx + Math.sin(T0 * 2 + i) * 2;
      ctx.fillStyle = 'rgba(150,215,235,.55)'; const r = 1 + (i % 3);
      if (r === 1) ctx.fillRect(x | 0, y | 0, 1, 1); else { ctx.fillRect((x | 0) + 1, y | 0, r - 1, 1); ctx.fillRect(x | 0, (y | 0) + 1, 1, r - 1); ctx.fillRect((x | 0) + r, (y | 0) + 1, 1, r - 1); ctx.fillRect((x | 0) + 1, (y | 0) + r, r - 1, 1); }
    } else if (z === 4) { // 불씨
      const y = mod(hy - T0 * 16 * k, H), x = mod(hx + Math.sin(T0 * 1.4 + i) * 10, W);
      ctx.fillStyle = y > 190 ? '#ffe08a' : y > 110 ? '#ff9a4a' : '#a8431f'; ctx.fillRect(x | 0, y | 0, 1 + (i % 4 === 0), 1 + (i % 4 === 0));
    } else if (z === 5) { // 바람줄과 깃털
      const x = mod(hx + T0 * 46 * k, W + 80) - 60, y = (hy + Math.sin(T0 + i) * 3) | 0, w = 10 + (i % 4) * 8;
      ctx.fillStyle = 'rgba(214,246,236,.30)'; ctx.fillRect(x | 0, y, w, 1); if (i % 3 === 0) { ctx.fillRect((x | 0) + w, y - 1, 3, 1); ctx.fillRect((x | 0) + w + 3, y - 2, 1, 1); }
    } else { // 별
      const a = 0.5 + 0.5 * Math.sin(T0 * 1.6 + i * 1.9);
      if (a > 0.25) { ctx.fillStyle = a > 0.85 ? '#fff6c8' : '#b89a5a'; const x = hx | 0, y = mod(hy + T0 * 3, H) | 0; ctx.fillRect(x, y, 1, 1); if (a > 0.85) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } }
    }
  }
}

// ── 바위 · 발판 · 가시 · 문 ───────────────────────
const OPEN = new Set([TILE.EMPTY, TILE.PLAT, TILE.SPIKE, TILE.WATER]);
const ROCKY = new Set([TILE.ROCK, TILE.FAKE, TILE.CRACK]);

// 모서리 한 칸의 가림판. 열린 쪽 위에서 멀어질수록 점으로 스러진다
let nook = null, pitShade = null; const nooks = {};
const nookMask = (d) => (nooks[d] ||= stepped(T, T, '#ffffff', 1, 1, (x, y) => 1.35 - Math.hypot(d < 0 ? x : T - 1 - x, y * 0.8) / 11));

export function renderRoom(def, tiles) {
  const z = def.zone, a = ART[z], q = a.tiles;
  const cv = canvas(W, H), ctx = cv.getContext('2d');
  const at = (c, r) => tiles[Math.max(0, Math.min(ROWS - 1, r)) * COLS + Math.max(0, Math.min(COLS - 1, c))];
  const out = (c, r) => c < 0 || c >= COLS || r < 0 || r >= ROWS;
  const open = (c, r) => !out(c, r) && OPEN.has(at(c, r));
  const rock = (c, r) => out(c, r) || ROCKY.has(at(c, r));
  const rnd = (c, r, k) => hash(c * 7 + k * 131 + def.x * 41, r * 13 + def.y * 57 + k);
  const up = a.topUp || 0, side = a.sideOut || 0;

  // 아래로 뚫린 구멍은 밑으로 갈수록 어둡다. 뒤 풍경의 바닥 무늬를 땅으로 잘못 보지 않게 한다
  for (let c = 0; c < COLS; c++) if (at(c, ROWS - 1) === TILE.EMPTY && at(c, ROWS - 2) === TILE.EMPTY) ctx.drawImage(pitShade ||= stepped(T, T * 2, '#05040c', 5, 0.86, (x, y) => (y + 5) / 26), c * T, (ROWS - 2) * T);
  drawProps(ctx, def, { open, rock, rnd, at });

  // 1) 바위 속
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!ROCKY.has(at(c, r))) continue;
    ctx.fillStyle = a.base; ctx.fillRect(c * T, r * T, T, T);
    if (rnd(c, r, 1) < 0.6) put(ctx, z, pick(q.fill, rnd(c, r, 2)), c * T, r * T);
  }
  const topOf = (c, r) => (a.run ? q.top[c % q.top.length] : pick(q.top, rnd(c, r, 6)));
  // 2) 드러난 면. 옆 → 아래 → 위 순서로 얹는다
  // run 이면 조각을 차례로 이어 붙인다(기둥 무늬, 긴 돌판). 아니면 자리마다 섞는다
  const strip = (list, c, r, x, y, k, i) => put(ctx, z, a.run ? list[i % list.length] : pick(list, rnd(c, r, k)), x, y);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!ROCKY.has(at(c, r))) continue;
    const x = c * T, y = r * T;
    if (open(c - 1, r)) strip(q.left, c, r, x - side, y, 3, r);
    if (open(c + 1, r)) strip(q.right, c, r, x, y, 4, r);
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!ROCKY.has(at(c, r)) || !open(c, r + 1)) continue;
    const L = open(c - 1, r), R = open(c + 1, r);
    strip(L && q.bottomL ? q.bottomL : R && q.bottomR ? q.bottomR : q.bottom, c, r, c * T, r * T, 5, c);
  }
  for (let r = ROWS - 1; r >= 0; r--) for (let c = 0; c < COLS; c++) {
    if (!ROCKY.has(at(c, r)) || !open(c, r - 1)) continue;
    const x = c * T, y = r * T, p = topOf(c, r);
    const deep = p[3] - up > T && rock(c, r + 1) && r + 1 < ROWS;
    const h = deep ? p[3] : Math.min(p[3], T + up);
    ctx.drawImage(sheet.scene, p[0], p[1], T, h, x, y - up, T, h);
  }
  // 3) 안쪽으로 꺾인 모서리: 흙이 벽 속으로 둥글게 스러지며 이어진다
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!ROCKY.has(at(c, r))) continue;
    for (const d of [-1, 1]) {
      if (!rock(c + d, r) || !rock(c, r - 1) || !open(c + d, r - 1)) continue;
      nook ||= canvas(T, T); const p = topOf(c, r), k = nook.getContext('2d'); k.globalCompositeOperation = 'copy';
      k.drawImage(sheet.scene, p[0], p[1] + up + Math.min(7, p[3] - up - T), T, T, 0, 0, T, T);
      k.globalCompositeOperation = 'destination-in'; k.drawImage(nookMask(d), 0, 0); ctx.drawImage(nook, c * T, r * T);
    }
  }
  // 4) 나머지 칸
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const t = at(c, r), x = c * T, y = r * T;
    if (t === TILE.FAKE) { ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(x + 5, y + 5, 6, 6); }
    else if (t === TILE.CRACK) put(ctx, z, q.crack[0], x, y);
    else if (t === TILE.FLOORCRACK) put(ctx, z, q.plate[0], x, y);
    else if (t === TILE.SMOOTH) put(ctx, z, q.smooth[0], x, y);
    else if (t === TILE.ICE) { ctx.globalAlpha = 0.92; put(ctx, z, q.ice[0], x, y); ctx.globalAlpha = 1; }
    else if (t === TILE.BOSSDOOR) put(ctx, z, q.bossdoor[0], x, y);
    else if (t === TILE.KEYDOOR) put(ctx, z, q.keydoor[0], x, y);
    else if (t === TILE.SPIKE) put(ctx, z, q.spike[0], x, y);
    else if (t === TILE.PLAT) {
      put(ctx, z, pick(q.plat, rnd(c, r, 7)), x, y);
      if (at(c - 1, r) !== TILE.PLAT) { ctx.clearRect(x, y, 1, 1); ctx.clearRect(x, y + 6, 1, 3); }
      if (at(c + 1, r) !== TILE.PLAT) { ctx.clearRect(x + T - 1, y, 1, 1); ctx.clearRect(x + T - 1, y + 6, 1, 3); }
    }
  }
  return cv;
}

// 판정 없는 물건. 밟는 것과 헷갈리지 않게 어두운 색으로 만들어 두었고 바위보다 먼저 그린다.
function drawProps(ctx, def, { open, rock, rnd, at }) {
  const z = def.zone, p = ART[z].props;
  const busy = new Set();
  for (const it of [...def.items, ...(def.save ? [def.save] : [])]) for (let i = -1; i <= 1; i++) busy.add(it.c + i);
  const spiky = (c) => [c - 1, c, c + 1].some((i) => { for (let r = 0; r < ROWS; r++) if (at(i, r) === TILE.SPIKE) return true; return false; });
  // 큰 물건은 바닥이 넓은 자리에 하나
  if (p.back?.length) {
    const g = pick(p.back, hash(def.x * 17 + 3, def.y * 29 + 5)), need = Math.ceil(g[2] / T);
    const spots = [];
    for (let c = 1; c + need < COLS; c++) { let ok = true; for (let i = 0; i < need; i++) if (!rock(c + i, 15) || !open(c + i, 14) || !open(c + i, 11)) ok = false; if (ok) spots.push(c); }
    if (spots.length && hash(def.x + 11, def.y * 7) < 0.7) put(ctx, z, g, pick(spots, hash(def.y + 2, def.x * 5)) * T, 15 * T - g[3] + 1);
  }
  let last = -9;
  for (let c = 1; c < COLS - 1; c++) for (let r = 2; r < ROWS - 1; r++) {
    if (at(c, r) !== TILE.EMPTY) continue;
    if (p.floor?.length && rock(c, r + 1) && open(c, r - 1) && !busy.has(c) && !spiky(c) && c - last > 1 && rnd(c, r, 11) < 0.34) {
      const g = pick(p.floor, rnd(c, r, 12));
      if (g[2] > T + 4 && (!rock(c + 1, r + 1) || !rock(c - 1, r + 1) || !open(c + 1, r) || !open(c - 1, r))) continue;
      put(ctx, z, g, Math.round(c * T + T / 2 - g[2] / 2), (r + 1) * T - g[3] + 2);
      last = c;
    }
  }
  last = -9;
  for (let c = 1; c < COLS - 1; c++) for (let r = 1; r < ROWS - 2; r++) {
    if (at(c, r) !== TILE.EMPTY || !p.ceil?.length || !rock(c, r - 1) || !open(c, r + 1) || c - last < 3 || rnd(c, r, 13) > 0.26) continue;
    const g = pick(p.ceil, rnd(c, r, 14));
    if (g[2] > T + 4 && (!rock(c + 1, r - 1) || !rock(c - 1, r - 1) || !open(c + 1, r) || !open(c - 1, r))) continue;
    put(ctx, z, g, Math.round(c * T + T / 2 - g[2] / 2), r * T - 2);
    last = c;
  }
}

export function drawSaveArt(ctx, z, s, lit) {
  const g = ART[z].tiles[lit ? 'saveLit' : 'save'][0];
  put(ctx, z, g, s.c * T + 8 - (g[2] >> 1), (s.r + 1) * T - g[3]);
}

// ── 빛 ─────────────────────────────────────────
// 점그림에 맞춰 단계로 끊고 사이를 점으로 섞은 둥근 빛. 색과 크기마다 한 번만 만든다.
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// 자리마다 세기(0~1)를 받아 n 단계로 끊은 한 색 그림을 만든다.
function stepped(w, h, color, n, top, power) {
  const cv = canvas(w, h), c = cv.getContext('2d'), im = c.createImageData(w, h), d = im.data, [r, g, b] = rgbOf(color);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = Math.max(0, Math.min(1, power(x, y))) * n, k = Math.min(n, Math.floor(v) + (v % 1 > B4[(y & 3) * 4 + (x & 3)] ? 1 : 0));
    if (k) { const o = (y * w + x) * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255 * top * k / n; }
  }
  c.putImageData(im, 0, 0);
  return cv;
}
const lamps = new Map();
export function light(ctx, x, y, r, color, alpha = 1) {
  const key = color + r;
  let cv = lamps.get(key);
  if (!cv) lamps.set(key, cv = stepped(r * 2, r * 2, color, 5, 1, (i, j) => Math.max(0, 1 - Math.hypot(i - r + 0.5, j - r + 0.5) / r) ** 1.5));
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha;
  ctx.drawImage(cv, Math.round(x) - r, Math.round(y) - r); ctx.restore();
}

// 화면 가장자리 어두움
let vignette = null;
export function drawVignette(ctx) {
  vignette ||= stepped(W, H, '#04030a', 6, 0.42, (x, y) => (Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)) - 0.72) / 0.7);
  ctx.drawImage(vignette, 0, 0);
}

// ── 놀이 칸 바깥 ─────────────────────────────────
// 지금 지역의 먼 풍경을 아주 작게 옮겨 화면 전체에 흐리게 깐다.
let shown = 0;
export function paintBackdrop(cv, z) {
  if (shown === z || !sheet.scene) return;
  shown = z;
  const full = canvas(W, H), f = full.getContext('2d');
  drawLayers(f, z, 0, { rx: 1, ry: 1, x: 0, y: H / 2, lamps: false });
  cv.width = 60; cv.height = 34;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.drawImage(full, 0, 0, cv.width, cv.height);
  c.fillStyle = ZONES[z].bg[0]; c.globalAlpha = 0.45; c.fillRect(0, 0, cv.width, cv.height);
}
