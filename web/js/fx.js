// 보이기만 하는 효과: 먼지 · 물보라 · 불꽃 · 퍼지는 고리 · 조각 · 피해 숫자 · 여러 장짜리 효과 그림.
// 놀이 난수와 판정을 건드리지 않는다. 움직임 줄이기 설정이면 고리와 숫자만 남긴다.
import { calm } from './scene.js';

const MAX = 170;
let list = [], cels = [], nums = [];
const R = (a, b) => a + Math.random() * (b - a);
const add = (o) => { if (list.length < MAX) list.push({ vx: 0, vy: 0, g: 0, t: 0, size: 2, ...o }); };

export function clearFx() { list = []; cels = []; nums = []; }
export function dust(x, y, n, color, spread = 34) {
  if (calm) return;
  for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1; add({ x: x + d * R(1, 5), y: y - R(0, 2), vx: d * R(8, spread), vy: -R(2, 16), g: -6, life: R(0.22, 0.42), color, size: 3, puff: true }); }
}
export function spark(x, y, color, n = 5, sp = 120) {
  for (let i = 0; i < (calm ? 2 : n); i++) { const a = R(0, 6.28), v = R(sp * 0.4, sp); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: R(0.12, 0.26), color, size: 2, streak: true }); }
}
export function ring(x, y, r, color, life = 0.3) { add({ x, y, r, life, color, ring: true }); }
export function splash(x, y, n = 12) {
  if (calm) return;
  for (let i = 0; i < n; i++) add({ x: x + R(-7, 7), y, vx: R(-46, 46), vy: -R(50, 130), g: 420, life: R(0.3, 0.5), color: i % 3 ? '#bfeaf8' : '#ffffff', size: i % 3 ? 2 : 1 });
}
export function bubble(x, y) { if (!calm) add({ x: x + R(-3, 3), y, vx: R(-4, 4), vy: -R(16, 30), life: R(0.6, 1.1), color: 'rgba(190,236,248,.8)', size: Math.random() < 0.5 ? 1 : 2 }); }
// 튀어 떨어지는 조각
export function chunks(x, y, colors, n = 8, sp = 110) {
  for (let i = 0; i < (calm ? 3 : n); i++) add({ x: x + R(-4, 4), y: y + R(-4, 4), vx: R(-sp, sp) * 0.8, vy: -R(sp * 0.4, sp * 1.4), g: 520, life: R(0.4, 0.75), color: colors[i % colors.length], size: i % 3 ? 2 : 3 });
}
// 여러 장짜리 그림 효과. draw 는 art.js 의 cel 을 부른다
export function play(name, x, y, o = {}) { if (cels.length < 40) cels.push({ name, an: 'play', x, y, t: 0, fps: 18, n: 6, flip: false, ...o }); }
export function num(x, y, n, color = '#ffffff', big = false) { if (nums.length > 14) nums.shift(); nums.push({ x: x + R(-5, 5), y, s: String(n), t: 0, color, big }); }

export function stepFx(dt) {
  for (const f of list) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += f.g * dt; if (f.puff) f.vx *= 0.92; }
  list = list.filter((f) => f.t < f.life);
  for (const c of cels) c.t += dt;
  cels = cels.filter((c) => c.t * c.fps < c.n + (c.hold || 0));
  for (const n of nums) n.t += dt;
  nums = nums.filter((n) => n.t < 0.6);
}
// 뒤에 깔리는 그림(쓰러지는 적)과 앞에 뜨는 그림을 나눠 그린다
export function drawCels(ctx, cel, back) {
  for (const c of cels) if (!!c.back === back) { const i = Math.min(c.n - 1, Math.floor(c.t * c.fps)), left = c.n + (c.hold || 0) - c.t * c.fps; cel(ctx, c.name, c.an, i, c.x, c.y, { flip: c.flip, alpha: c.back ? Math.min(1, Math.max(0, left / 4)) : 1 }); }
}
export function drawFx(ctx) {
  for (const f of list) {
    const k = 1 - f.t / f.life, x = Math.round(f.x), y = Math.round(f.y);
    ctx.fillStyle = f.color;
    if (f.ring) {
      const r = Math.round(f.r * (1 - k * k)), n = Math.max(8, Math.round(r * 3.2)), w = k > 0.6 ? 2 : 1;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; ctx.fillRect(Math.round(f.x + Math.cos(a) * r), Math.round(f.y + Math.sin(a) * r), w, w); }
    } else if (f.streak) {
      ctx.globalAlpha = Math.min(1, k * 1.5);
      ctx.fillRect(x, y, 2, 2); ctx.fillRect(Math.round(f.x - f.vx * 0.02), Math.round(f.y - f.vy * 0.02), 1, 1);
    } else {
      ctx.globalAlpha = f.puff ? Math.min(0.7, k) : Math.min(1, k * 2);
      const s = f.puff ? 1 + Math.round(f.size * (1 - k * 0.6)) - (k < 0.3 ? 1 : 0) : f.size;
      ctx.fillRect(x - (s >> 1), y - (s >> 1), s, s);
    }
  }
  ctx.globalAlpha = 1;
}

// 세 칸 × 다섯 칸 숫자(점그림 크기 그대로)
const GLYPH = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001011001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', '+': '000010111010000', '!': '010010010000010' };
export function pixelText(ctx, s, x, y, color, edge = '#1a1020') {
  const w = s.length * 4 - 1; let px = Math.round(x - w / 2); const py = Math.round(y);
  for (const ch of s) {
    const g = GLYPH[ch]; if (!g) { px += 4; continue; }
    ctx.fillStyle = edge; for (let i = 0; i < 15; i++) if (g[i] === '1') ctx.fillRect(px + i % 3 - 1, py + Math.floor(i / 3) - 1, 3, 3);
    px += 4;
  }
  px = Math.round(x - w / 2); ctx.fillStyle = color;
  for (const ch of s) { const g = GLYPH[ch]; if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') ctx.fillRect(px + i % 3, py + Math.floor(i / 3), 1, 1); px += 4; }
}
export function drawNums(ctx) { for (const n of nums) { ctx.globalAlpha = Math.min(1, (0.6 - n.t) * 5); pixelText(ctx, n.s + (n.big ? '!' : ''), n.x, n.y - 10 - 26 * (1 - (1 - n.t / 0.6) ** 2), n.color); } ctx.globalAlpha = 1; }
