// 적 18가지와 보스 6마리의 움직임. 화면·소리를 모른다(sim.js 가 부른다).
// 모든 공격은 'tell'(예고) 뒤에 나온다. 적마다 이기는 법이 다르다 — FOES 의 tip 을 본다.
import { T, W, H, DT, TILE, isSolid, tileAt } from './physics.js';

export const FLOOR = 15 * T;
const G = 1100; // 적이 받는 중력

// w,h 판정 크기 · hp 기본 체력 · dust 별가루 · kind: ground 땅 / air 공중 / fixed 붙박이 / wet 물속 · spiky 밟으면 내가 다침
export const FOES = {
  snail: { name: '달팽이', w: 20, h: 14, hp: 3, dust: 2, kind: 'ground', tip: '등껍데기는 별빛을 튕긴다. 머리 쪽을 쏘거나 밟고 높이 뛴다.' },
  frog: { name: '볼록개구리', w: 20, h: 14, hp: 3, dust: 2, kind: 'ground', tip: '목을 부풀리면 곧 뛴다.' },
  bee: { name: '쌩쌩벌', w: 18, h: 16, hp: 2, dust: 2, kind: 'air', tip: '떨다가 내리꽂는다. 땅에 박히면 무방비다.' },
  plant: { name: '덥석꽃', w: 18, h: 26, hp: 5, dust: 3, kind: 'fixed', spiky: true, tip: '가까이 가면 문다. 밟을 수 없다.' },
  crab: { name: '수정게', w: 22, h: 20, hp: 5, dust: 3, kind: 'ground', tip: '앞은 단단하다. 뒤로 돌거나 모은 별빛으로 깬다.' },
  jumper: { name: '긴다리뛰개', w: 22, h: 18, hp: 4, dust: 3, kind: 'ground', tip: '높이 뛰면 밑으로 달려 지나간다.' },
  crystal: { name: '수정 깨비', w: 16, h: 34, hp: 6, dust: 4, kind: 'air', tip: '큰 고리를 쏜다. 뛰어넘거나 돌진으로 지난다.' },
  fish: { name: '붉은치', w: 22, h: 16, hp: 4, dust: 3, kind: 'wet', tip: '물속에서 달려든다.' },
  dart: { name: '바늘물고기', w: 24, h: 12, hp: 3, dust: 3, kind: 'wet', tip: '물거품이 이는 자리에서 솟는다.' },
  octo: { name: '먹문어', w: 18, h: 22, hp: 5, dust: 4, kind: 'air', tip: '맞으면 먹물을 뿌린다. 한 번에 끝낸다.' },
  mine: { name: '가시 기뢰', w: 24, h: 24, hp: 1, dust: 1, kind: 'air', spiky: true, tip: '터지면 옆의 적도 휘말린다.' },
  ant: { name: '불개미', w: 24, h: 16, hp: 5, dust: 4, kind: 'ground', tip: '등이 타오를 때는 밟지 않는다.' },
  lizard: { name: '불도마뱀', w: 36, h: 28, hp: 15, dust: 9, kind: 'ground', tip: '벽에 부딪히게 하면 한동안 어지러워한다.' },
  ember: { name: '불씨새', w: 18, h: 18, hp: 5, dust: 4, kind: 'air', spiky: true, tip: '사라질 때 불똥이 떨어진다.' },
  eagle: { name: '돌풍매', w: 24, h: 20, hp: 6, dust: 5, kind: 'air', tip: '크게 휘어 내려온다. 낮게 지날 때 쏜다.' },
  hopper: { name: '바람여치', w: 26, h: 22, hp: 6, dust: 5, kind: 'ground', tip: '두 번 작게, 세 번째는 크게 뛴다.' },
  crane: { name: '종이학', w: 34, h: 18, hp: 8, dust: 6, kind: 'air', tip: '밟으면 높이 튄다. 밑에 서지 않는다.' },
  shade: { name: '그림자 조각', w: 24, h: 16, hp: 8, dust: 6, kind: 'ground', tip: '맞으면 반대쪽으로 숨는다.' },
  keeper: { name: '별지기', w: 20, h: 26, hp: 10, dust: 8, kind: 'air', tip: '빛날 때만 다친다.' },
};

// ── 작은 도구 ─────────────────────────────────
export function rnd(g) { g.rs = (Math.imul(g.rs, 1103515245) + 12345) & 0x7fffffff; return g.rs / 0x7fffffff; }
export const emit = (g, t, o) => { g.ev.push(o ? { t, ...o } : { t }); };
const sign = Math.sign, abs = Math.abs, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const mid = (o) => o.x + o.w / 2;
export const midY = (o) => o.y + o.h / 2;
// 탄: kind 는 그림 이름. grav 를 주면 휘고, wait 동안은 자리만 보이고 멈춰 있다. pop 이면 별빛으로 터뜨릴 수 있다.
export function shot(g, kind, x, y, vx, vy, o = {}) {
  const k = g.G.slow || 1;
  g.G.eshots.push({ kind, x, y, vx: vx * k, vy: vy * k, r: 4, life: 4, dmg: 1, ...o });
}
// 위험한 자리: warn 동안 예고만 하고 on 동안 다친다.
export function zone(g, kind, x, y, w, h, warn, on, o = {}) { g.G.zones.push({ kind, x, y, w, h, warn, on, t: 0, dmg: 1, ...o }); }
function aim(g, x, y, sp) { const p = g.G.p, dx = mid(p) - x, dy = midY(p) - y, d = Math.hypot(dx, dy) || 1; return [dx / d * sp, dy / d * sp]; }
function fan(g, kind, x, y, sp, spread, n, o) { const [vx, vy] = aim(g, x, y, sp), a = Math.atan2(vy, vx); for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * spread; shot(g, kind, x, y, Math.cos(b) * sp, Math.sin(b) * sp, o); } }
function ringShot(g, kind, x, y, sp, n, a0, gap, o) { for (let i = 0; i < n; i++) if (!(gap && i % n < gap)) { const a = a0 + i / n * Math.PI * 2; shot(g, kind, x, y, Math.cos(a) * sp, Math.sin(a) * sp, o); } }
const go = (e, st, k) => { e.st = st; e.k = e.k0 = k; };
export const prog = (e) => (e.k0 > 0 ? clamp(1 - e.k / e.k0, 0, 1) : 1); // 지금 상태가 얼마나 지났는지 0~1

function boxHit(room, x0, y0, x1, y1) {
  for (let r = Math.floor(y0 / T); r <= Math.floor((y1 - 0.01) / T); r++) for (let c = Math.floor(x0 / T); c <= Math.floor((x1 - 0.01) / T); c++) if (isSolid(tileAt(room, c, r))) return true;
  return false;
}
// 땅을 걷는 몸: 벽에 닿으면 wall, 바닥에 닿으면 onGround
function walk(g, e, dt = DT) {
  const room = g.G.room;
  e.wall = 0;
  const nx = e.x + e.vx * dt;
  if (nx < 3 || nx + e.w > W - 3 || boxHit(room, nx, e.y + 1, nx + e.w, e.y + e.h - 2)) { e.wall = sign(e.vx); } else e.x = nx;
  e.vy = Math.min(420, e.vy + G * dt);
  const b0 = e.y + e.h, ny = e.y + e.vy * dt, was = e.onGround;
  e.onGround = false;
  if (e.vy >= 0) {
    const r = Math.floor((ny + e.h) / T);
    for (let c = Math.floor((e.x + 2) / T); c <= Math.floor((e.x + e.w - 2) / T); c++) {
      const t = tileAt(room, c, r);
      if (isSolid(t) || (t === TILE.PLAT && b0 <= r * T + 0.6 && !(e.drop > 0))) { e.y = r * T - e.h; e.vy = 0; e.onGround = true; e.landed = !was; return; }
    }
    e.y = ny;
  } else if (boxHit(room, e.x + 2, ny, e.x + e.w - 2, ny + 4)) e.vy = 0; else e.y = ny;
  e.landed = false;
}
function ledge(g, e, d) { // 앞발 밑이 비었나
  const c = Math.floor((d > 0 ? e.x + e.w + 2 : e.x - 2) / T), r = Math.floor((e.y + e.h + 2) / T), t = tileAt(g.G.room, c, r);
  return !(isSolid(t) || t === TILE.PLAT);
}
function float(e, g, tx, ty, sp) { // 공중: 목표로 부드럽게
  const dx = tx - mid(e), dy = ty - midY(e), d = Math.hypot(dx, dy) || 1, v = Math.min(sp, d * 3);
  e.vx += (dx / d * v - e.vx) * 0.08; e.vy += (dy / d * v - e.vy) * 0.08;
  drift(e, g);
}
function drift(e, g) {
  const nx = e.x + e.vx * DT, ny = e.y + e.vy * DT, room = g.G.room;
  if (nx < 4 || nx + e.w > W - 4 || boxHit(room, nx, e.y, nx + e.w, e.y + e.h)) { e.vx = -e.vx * 0.6; e.wall = 1; } else e.x = nx;
  if (ny < 4 || ny + e.h > FLOOR + 1 || boxHit(room, e.x, ny, e.x + e.w, ny + e.h)) { e.vy = -e.vy * 0.6; e.floor = e.vy < 0; } else e.y = ny;
}
const wet = (g, x, y) => tileAt(g.G.room, Math.floor(x / T), Math.floor(y / T)) === TILE.WATER;

// ── 적 만들기 ─────────────────────────────────
// x 는 몸 가운데, y 는 땅 적이면 발, 나머지는 몸 가운데
export function makeFoe(g, type, x, y, lv = 1) {
  const f = FOES[type], up = f.kind === 'ground' || f.kind === 'fixed';
  const e = { id: g.G ? (g.G.nid = (g.G.nid || 0) + 1) : 1, type, w: f.w, h: f.h, x: x - f.w / 2, y: up ? y - f.h : y - f.h / 2, vx: 0, vy: 0, hp: Math.max(1, Math.round(f.hp * lv)), flash: 0, t: rnd(g) * 3, st: 'idle', k: 0.4 + rnd(g) * 0.8, k0: 1, dir: rnd(g) < 0.5 ? -1 : 1, n: 0, cd: 0, lv };
  e.max = e.hp; e.ox = x; e.oy = y;
  if (type === 'crab') e.shield = 1;
  if (type === 'keeper') go(e, 'closed', 1 + rnd(g));
  if (type === 'dart') { e.y = y; go(e, 'under', 0.6 + rnd(g)); }
  if (type === 'ant') e.hot = 1.2 + rnd(g);
  return e;
}

// ── 적 한 걸음 ─────────────────────────────────
export function stepFoe(g, e) {
  const p = g.G.p, dx = mid(p) - mid(e), dy = midY(p) - midY(e), d = Math.hypot(dx, dy), near = abs(dx), side = sign(dx) || 1;
  e.t += DT; e.k -= DT;
  if (e.flash > 0) e.flash -= DT;
  if (e.cd > 0) e.cd -= DT;
  if (e.stun > 0) { // 어지러움: 아무 행동도 못 한다
    e.stun -= DT; e.vx = 0;
    if (FOES[e.type].kind === 'ground') walk(g, e); else if (FOES[e.type].kind === 'air') { e.vy = 30; drift(e, g); }
    return;
  }
  if (e.drop > 0) e.drop -= DT;
  if (g.tr && FOES[e.type].kind === 'ground') { e.low = e.onGround && dy > 26 && p.onGround ? (e.low || 0) + DT : 0; if (e.low > 1.6) { e.low = 0; e.drop = 0.22; e.onGround = false; } }
  const F = AI[e.type];
  if (F) F(g, e, { p, dx, dy, d, near, side });
}

const AI = {
  snail(g, e) {
    if (e.st === 'hide') { e.vx = 0; walk(g, e); if (e.k <= 0) go(e, 'walk', 1); return; }
    e.vx = e.dir * 18; walk(g, e);
    if (e.onGround && (e.wall || ledge(g, e, e.dir))) e.dir = -e.dir;
  },
  frog(g, e, { near, side, dy }) {
    if (e.st === 'jump') { walk(g, e); if (e.onGround) { e.vx = 0; go(e, 'idle', 0.6 + rnd(g) * 0.4); } return; }
    e.vx = 0; walk(g, e); e.dir = side;
    if (e.st === 'tell') { if (e.k <= 0) { e.vy = -330; e.vx = e.dir * clamp(near * 1.7, 50, 125); e.onGround = false; go(e, 'jump', 2); emit(g, 'hop', { x: mid(e), y: e.y + e.h }); } } else if (e.k <= 0) { if (near < 190 && abs(dy) < 120) go(e, 'tell', 0.5); else e.k = 0.3; }
  },
  bee(g, e, { p, dx, dy, near, side }) {
    if (e.st === 'dive') {
      const v0 = e.vx, v1 = e.vy; drift(e, g);
      if (e.vx !== v0 || e.vy !== v1 || e.k <= 0) { if (e.floor || e.k > 0) { e.vx = e.vy = 0; go(e, 'stuck', 0.95); emit(g, 'thud', { x: mid(e), y: e.y + e.h }); } else go(e, 'idle', 0.8); }
    } else if (e.st === 'stuck') { e.vx = 0; e.vy = 60; drift(e, g); if (e.k <= 0) go(e, 'idle', 1.1); } else if (e.st === 'tell') {
      e.vx = e.vy = 0;
      if (e.k <= 0) { const [vx, vy] = [e.ax, e.ay]; e.vx = vx; e.vy = vy; e.floor = false; go(e, 'dive', 0.75); emit(g, 'whoosh'); }
    } else {
      e.dir = side;
      float(e, g, mid(p) - side * 56, midY(p) - 62 + Math.sin(e.t * 4) * 8, 74);
      if (e.k <= 0 && near < 120 && dy > 24) { const a = Math.atan2(dy + 6, dx); e.ax = Math.cos(a) * 265; e.ay = Math.sin(a) * 265; go(e, 'tell', 0.46); }
    }
  },
  plant(g, e, { near, side, dy, d }) {
    if (e.st === 'tell') { if (e.k <= 0) { go(e, 'bite', 0.24); zone(g, 'bite', e.dir > 0 ? e.x + e.w - 4 : e.x - 26, e.y - 2, 30, 24, 0, 0.2); emit(g, 'bite', { x: mid(e) + e.dir * 20, y: e.y + 8 }); } } else if (e.st === 'bite') { if (e.k <= 0) go(e, 'idle', 0.75); } else if (e.st === 'spit') { if (e.k <= 0) { const t = 0.9; shot(g, 'seed', mid(e) + e.dir * 8, e.y + 6, clamp((e.ax - mid(e)) / t, -190, 190), -230, { grav: 520, r: 4 }); go(e, 'idle', 1.6); emit(g, 'spit'); } } else {
      e.dir = side;
      if (near < 46 && abs(dy) < 30) go(e, 'tell', 0.36); else if (e.k <= 0 && d < 210 && near > 56 && e.lv > 1) { e.ax = mid(g.G.p); go(e, 'spit', 0.5); }
    }
  },
  crab(g, e, { near, side, dy }) {
    if (e.bare > 0) { e.bare -= DT; if (e.bare <= 0) { e.shield = 1; emit(g, 'regrow', { x: mid(e), y: midY(e) }); } }
    if (e.st === 'rush') { e.vx = e.dir * 165; walk(g, e); if (e.k <= 0 || e.wall || ledge(g, e, e.dir)) { e.vx = 0; go(e, 'rest', 0.75); } } else if (e.st === 'tell') { e.vx = 0; walk(g, e); if (e.k <= 0) go(e, 'rush', 0.42); } else if (e.st === 'rest') { e.vx = 0; walk(g, e); if (e.k <= 0) go(e, 'walk', 0.8); } else {
      if (side !== e.dir) { e.n += DT; if (e.n > 0.55) { e.dir = side; e.n = 0; } } else e.n = 0; // 뒤로 돌면 잠깐 늦게 돌아본다
      e.vx = near < 14 || (e.onGround && ledge(g, e, e.dir)) ? 0 : e.dir * 24; walk(g, e);
      if (e.k <= 0 && near < 74 && abs(dy) < 26 && side === e.dir) go(e, 'tell', 0.42);
    }
  },
  jumper(g, e, { dx, near, side }) {
    if (e.st === 'jump') {
      walk(g, e);
      if (e.onGround) { e.vx = 0; for (const s of [-1, 1]) shot(g, 'dirt', mid(e) + s * 12, e.y + e.h - 5, s * 125, 0, { life: 0.55, wave: true, r: 5 }); go(e, 'idle', 0.95); emit(g, 'thud', { x: mid(e), y: e.y + e.h }); }
      return;
    }
    e.vx = 0; walk(g, e); e.dir = side;
    if (e.st === 'tell') { if (e.k <= 0) { e.vy = -520; e.vx = clamp(dx / 0.95, -150, 150); e.onGround = false; go(e, 'jump', 3); emit(g, 'hop', { x: mid(e), y: e.y + e.h }); } } else if (e.k <= 0) { if (near < 210) go(e, 'tell', 0.36); else e.k = 0.3; }
  },
  crystal(g, e, { near, side }) {
    e.y = e.oy - e.h / 2 + Math.sin(e.t * 1.6) * 5; e.dir = side;
    if (e.st === 'tell') { if (e.k <= 0) { shot(g, 'hoop', mid(e) + e.dir * 12, midY(e), e.dir * 108, 0, { r: 4, hh: 24, life: 4 }); go(e, 'rest', 0.6); emit(g, 'chime'); } } else if (e.k <= 0) go(e, near < 260 && e.st !== 'rest' ? 'tell' : 'idle', near < 260 && e.st !== 'rest' ? 0.65 : 1.5);
  },
  fish(g, e, { p, dx, dy, d }) {
    const inside = (x, y) => wet(g, x - 8, y) && wet(g, x + 8, y);
    let vx = e.dir * 34, vy = Math.sin(e.t * 2) * 8;
    if (e.st === 'dash') { vx = e.ax; vy = e.ay; if (e.k <= 0) go(e, 'idle', 1.2); } else if (e.st === 'tell') { vx = vy = 0; if (e.k <= 0) { e.ax = dx / (d || 1) * 200; e.ay = dy / (d || 1) * 200; go(e, 'dash', 0.55); emit(g, 'whoosh'); } } else if (p.inWater && d < 160 && e.k <= 0) { e.dir = sign(dx) || 1; go(e, 'tell', 0.4); }
    const nx = mid(e) + vx * DT, ny = midY(e) + vy * DT;
    if (inside(nx, midY(e))) e.x += vx * DT; else { e.dir = -e.dir; if (e.st === 'dash') go(e, 'idle', 0.8); }
    if (inside(mid(e), ny - 6) && inside(mid(e), ny + 6)) e.y += vy * DT;
  },
  dart(g, e, { p }) {
    if (e.st === 'under') {
      e.x = e.ox - e.w / 2; e.y = e.oy;
      if (e.k <= 0) { // 물웅덩이 안에서 가까운 열을 고른다
        let lo = Math.floor(e.ox / T), hi = lo; const r = Math.floor(e.oy / T);
        while (wet(g, (lo - 1) * T + 8, r * T + 8)) lo--; while (wet(g, (hi + 1) * T + 8, r * T + 8)) hi++;
        e.ax = clamp(mid(p), lo * T + 10, hi * T + 6); let top = r; while (top > 0 && wet(g, e.ax, (top - 1) * T + 8)) top--; e.ay = top * T;
        if (abs(mid(p) - e.ax) < 120) go(e, 'tell', 0.62); else e.k = 0.5;
      }
    } else if (e.st === 'tell') { e.x = e.ax - e.w / 2; if (e.k <= 0) { e.vy = -(330 + e.lv * 20); e.y = e.ay; go(e, 'leap', 3); emit(g, 'splash', { x: e.ax, y: e.ay }); } } else { e.vy += 760 * DT; e.y += e.vy * DT; if (e.vy > 0 && e.y > e.ay + 8) { emit(g, 'splash', { x: e.ax, y: e.ay }); go(e, 'under', 1.3 + rnd(g) * 0.7); } }
  },
  octo(g, e, { dx, dy, d, side }) {
    e.vx *= 0.965; e.vy = e.vy * 0.965 + (e.st === 'idle' ? 0.35 : 0); drift(e, g); e.dir = side;
    if (e.st === 'tell') { if (e.k <= 0) { const v = 172; e.vx = dx / (d || 1) * v; e.vy = dy / (d || 1) * v - 24; go(e, 'idle', 1.15); emit(g, 'puff', { x: mid(e), y: e.y + e.h }); } } else if (e.k <= 0) { if (d < 250) go(e, 'tell', 0.34); else e.k = 0.4; }
  },
  mine(g, e, { d }) {
    if (e.st === 'fuse') { if (e.k <= 0) { e.hp = 0; e.boom = true; } return; }
    e.y = e.oy - e.h / 2 + Math.sin(e.t * 1.3) * 7;
    if (d < 40) { go(e, 'fuse', 0.62); emit(g, 'fuse'); }
  },
  ant(g, e, { near, side, dy }) {
    e.hot -= DT; if (e.hot < -1.7) e.hot = 2.3; // 0보다 크면 타오르는 중
    const see = near < 140 && abs(dy) < 26;
    if (see && side !== e.dir) { e.n += DT; if (e.n > 0.4) { e.dir = side; e.n = 0; } } else e.n = 0;
    e.vx = e.dir * (see ? 92 : 44); walk(g, e);
    if (e.onGround && (e.wall || ledge(g, e, e.dir))) { e.dir = -e.dir; e.n = -0.5; }
    if (e.hot > 0 && e.k <= 0 && e.onGround) { zone(g, 'cinder', mid(e) - 6, e.y + e.h - 9, 12, 9, 0.12, 0.65); e.k = 0.34; }
  },
  lizard(g, e, { near, side, dy }) {
    const s = e.st;
    if (s === 'charge') { e.vx = e.dir * 225; walk(g, e); if (e.wall) { e.vx = 0; e.stun = 1.4; go(e, 'idle', 0.4); emit(g, 'crash', { x: mid(e) + e.dir * 18, y: midY(e) }); } else if (e.k <= 0 || ledge(g, e, e.dir)) { e.vx = 0; go(e, 'rest', 0.6); } return; }
    if (s === 'tell') { e.vx = 0; walk(g, e); if (e.k <= 0) { zone(g, 'breath', e.dir > 0 ? e.x + e.w - 6 : e.x - 58, e.y + 2, 64, 24, 0, 0.42); go(e, 'breath', 0.46); emit(g, 'flame'); } return; }
    if (s === 'roar') { e.vx = -e.dir * 12; walk(g, e); if (e.k <= 0) { go(e, 'charge', 1.5); emit(g, 'whoosh'); } return; }
    if (s === 'breath' || s === 'rest') { e.vx = 0; walk(g, e); if (e.k <= 0) go(e, s === 'breath' ? 'rest' : 'idle', s === 'breath' ? 0.6 : 0.9); return; }
    e.dir = side; e.vx = near < 40 || ledge(g, e, e.dir) ? 0 : e.dir * 28; walk(g, e);
    if (e.k <= 0) { if (near < 82 && abs(dy) < 34) go(e, 'tell', 0.52); else if (abs(dy) < 60) go(e, 'roar', 0.62); }
  },
  ember(g, e, { p, dx, dy, d, side }) {
    if (e.st === 'lunge') { drift(e, g); if (e.k <= 0) go(e, 'idle', 1.3); return; }
    if (e.st === 'tell') { e.vx *= 0.9; e.vy *= 0.9; drift(e, g); if (e.k <= 0) { e.vx = dx / (d || 1) * 225; e.vy = dy / (d || 1) * 225; go(e, 'lunge', 0.55); emit(g, 'whoosh'); } return; }
    e.dir = side; float(e, g, mid(p) - side * 70, midY(p) - 34 + Math.sin(e.t * 3) * 26, 66);
    if (e.k <= 0 && d < 150) go(e, 'tell', 0.42);
  },
  eagle(g, e, { p, near, side }) {
    if (e.st === 'swoop') { const q = prog(e); e.x = e.ox + (e.ax - e.ox) * 2 * q - e.w / 2; e.y = e.oy + (e.ay - e.oy) * Math.sin(Math.PI * q) - e.h / 2; e.x = clamp(e.x, 6, W - 6 - e.w); if (e.k <= 0) { e.vx = e.vy = 0; go(e, 'idle', 1.2 + rnd(g) * 0.5); } return; }
    if (e.st === 'tell') { e.y -= 14 * DT; if (e.k <= 0) { e.ox = mid(e); e.oy = midY(e); e.ax = clamp(mid(p), 30, W - 30); e.ay = Math.min(FLOOR - 12, midY(p) + 2); e.dir = sign(e.ax - e.ox) || 1; go(e, 'swoop', 1.02); emit(g, 'whoosh'); } return; }
    float(e, g, clamp(mid(p) - e.dir * 96, 40, W - 40), 46 + Math.sin(e.t * 2) * 8, 88);
    if (rnd(g) < 0.004) e.dir = -e.dir;
    if (e.k <= 0 && near < 190) { e.dir = side; go(e, 'tell', 0.5); }
  },
  hopper(g, e, { dx, near, side }) {
    if (e.st === 'jump') {
      walk(g, e);
      if (e.onGround) { e.vx = 0; if (e.big) { emit(g, 'gust', { x: mid(e), y: e.y + e.h }); if (near < 78 && g.G.p.onGround) g.G.p.vx += side * 260; e.big = 0; go(e, 'idle', 0.9); } else go(e, 'idle', 0.24); }
      return;
    }
    e.vx = 0; walk(g, e); if (e.n % 3 === 2) e.dir = side;
    if (e.st === 'tell') { if (e.k <= 0) { e.vy = -470; e.vx = clamp(dx / 0.86, -190, 190); e.big = 1; e.n++; e.onGround = false; go(e, 'jump', 3); emit(g, 'hop', { x: mid(e), y: e.y + e.h }); } } else if (e.k <= 0) { if (e.n % 3 === 2) go(e, 'tell', 0.36); else { if (e.wall || ledge(g, e, e.dir)) e.dir = -e.dir; e.vy = -205; e.vx = e.dir * 62; e.n++; e.onGround = false; go(e, 'jump', 3); } }
  },
  crane(g, e, { near, dy }) {
    const nx = e.x + e.dir * 72 * DT;
    if (nx < 10 || nx + e.w > W - 10 || boxHit(g.G.room, nx, e.y, nx + e.w, e.y + e.h)) e.dir = -e.dir; else e.x = nx;
    e.y += (e.oy - e.h / 2 + Math.sin(e.t * 2) * 6 - e.y) * 0.05;
    if (e.st === 'tell') { if (e.k <= 0) { for (const s of [-1, 0, 1]) shot(g, 'paper', mid(e) + s * 8, e.y + e.h, s * 38, 150, { r: 4 }); go(e, 'idle', 1.5); emit(g, 'spit'); } } else if (e.k <= 0 && near < 34 && dy > 20) go(e, 'tell', 0.26);
  },
  shade(g, e, { p, near, side, dy }) {
    if (e.st === 'fade') { e.vx = 0; walk(g, e); if (e.k <= 0) { const x = clamp(mid(p) + side * 74, 24, W - 24) - e.w / 2; if (!boxHit(g.G.room, x, p.y, x + e.w, p.y + e.h)) { e.x = x; e.y = Math.min(e.y, p.y + p.h - e.h); } go(e, 'show', 0.3); e.dir = -side; } return; }
    if (e.st === 'show') { e.vx = 0; walk(g, e); if (e.k <= 0) go(e, 'idle', 0.4); return; }
    if (e.st === 'tell') { e.vx = 0; walk(g, e); if (e.k <= 0) { zone(g, 'slash', mid(e) - 30, e.y - 14, 60, 32, 0, 0.16); go(e, 'slash', 0.3); emit(g, 'slash'); } return; }
    if (e.st === 'slash' || e.st === 'rest') { e.vx = 0; walk(g, e); if (e.k <= 0) go(e, e.st === 'slash' ? 'rest' : 'idle', e.st === 'slash' ? 0.7 : 0.2); return; }
    e.dir = side; e.vx = ledge(g, e, e.dir) || near < 12 ? 0 : e.dir * 80; walk(g, e);
    if (e.k <= 0 && near < 36 && abs(dy) < 30) go(e, 'tell', 0.36);
  },
  keeper(g, e, { side }) {
    e.y = e.oy - e.h / 2 + Math.sin(e.t * 1.5) * 6; e.dir = side;
    if (e.st === 'open') { if (!e.n && e.k < 1.35) { e.n = 1; ringShot(g, 'star', mid(e), midY(e), 82, 10, e.t, 2, { r: 4, life: 5 }); emit(g, 'chime'); } if (e.k <= 0) { e.n = 0; go(e, 'closed', 1.5); } } else if (e.k <= 0) go(e, 'open', 1.9);
  },
};

// ── 보스 ───────────────────────────────────────
// open > 0 이면 빈틈이다: 피해 1.5배, 밟을 수 있고 닿아도 다치지 않는다.
const BOX = [null, [44, 30], [30, 40], [48, 40], [56, 56], [36, 48], [32, 58]];
export function makeBoss(g, id, info, hp, slow = 1) {
  const [w, h] = BOX[id], air = id === 2 || id === 5 || id === 6;
  const b = { id, name: info.name, color: info.color, w, h, hp, max: hp, x: 330, y: air ? 60 : FLOOR - h, vx: 0, vy: 0, dir: -1, t: 0, st: 'intro', k: 1.3, k0: 1.3, n: 0, flash: 0, open: 0, rage: 0, phase: 1, hide: 0, shield: 0, dead: false, slow };
  if (id === 6) b.x = W / 2 - w / 2;
  return b;
}
const face = (b, g) => { b.dir = sign(mid(g.G.p) - mid(b)) || 1; };
const opened = (g, b, k) => { b.open = k; go(b, 'rest', k); emit(g, 'open', { x: mid(b), y: b.y - 6 }); };
// 차례표에서 하나 고르되 같은 것을 두 번 잇지 않는다
function choose(g, b, list) { const l = list.filter((m) => m !== b.last); b.last = l[Math.floor(rnd(g) * l.length) % l.length]; return b.last; }

export function stepBoss(g, b) {
  b.t += DT; b.k -= DT;
  if (b.flash > 0) b.flash -= DT;
  if (b.open > 0) b.open -= DT;
  const half = b.hp < b.max / 2;
  if (half && !b.rage) { b.rage = 1; emit(g, 'rage', { x: mid(b), y: midY(b) }); }
  const ph = b.hp < b.max / 3 ? 3 : b.hp < b.max * 2 / 3 ? 2 : 1;
  if (ph > b.phase) { b.phase = ph; if (b.id === 6) { emit(g, 'phase', { n: ph }); if (ph === 3) { b.shield = 4; b.sa = 0; } } }
  BOSS[b.id](g, b, g.G.p);
  b.x = clamp(b.x, T, W - T - b.w);
}
const tellK = (b, k) => k * (b.rage ? 0.84 : 1);

const BOSS = [null,
  // 1 가시두꺼비 왕: 작은 뜀 두 번과 큰 뜀, 물방울 뱉기
  (g, b, p) => {
    const s = b.st;
    if (s === 'intro' || s === 'idle') {
      face(b, g);
      if (b.k <= 0) { b.n++; const m = b.n % 4 === 0 ? 'leap' : b.n % 4 === 2 ? 'spit' : 'hop'; b.mv = m; go(b, 'tell', tellK(b, m === 'leap' ? 0.62 : m === 'spit' ? 0.55 : 0.42)); emit(g, 'tell', { m }); }
    } else if (s === 'tell') {
      if (b.k <= 0) {
        if (b.mv === 'spit') { const n = b.rage ? 5 : 3; for (let i = 0; i < n; i++) { const t = 0.95 + i * 0.12, tx = mid(p) + (i - (n - 1) / 2) * 46; shot(g, 'glob', mid(b) + b.dir * 18, b.y + 6, clamp((tx - mid(b)) / t, -230, 230), -270 - i * 14, { grav: 640, r: 5 }); } go(b, 'spat', 0.5); emit(g, 'spit'); } else if (b.mv === 'hop') { const t = 0.66; b.vy = -360; b.vx = clamp((mid(p) - mid(b)) / t, -190, 190); go(b, 'air', 5); emit(g, 'hop', { x: mid(b), y: FLOOR }); } else { b.vy = -700; b.vx = 0; go(b, 'up', 0.7); emit(g, 'hop', { x: mid(b), y: FLOOR }); }
      }
    } else if (s === 'air') {
      b.vy += 1100 * DT; b.x += b.vx * DT; b.y += b.vy * DT;
      if (b.y + b.h >= FLOOR && b.vy > 0) { b.y = FLOOR - b.h; for (const d of [-1, 1]) shot(g, 'dirt', mid(b) + d * 22, FLOOR - 6, d * (125 + b.rage * 30), 0, { wave: true, r: 6, life: 1.0 }); emit(g, 'quake', { x: mid(b), y: FLOOR, n: 4 }); go(b, 'idle', b.rage ? 0.5 : 0.75); }
    } else if (s === 'up') { // 화면 위로 사라졌다가 그림자 자리에 떨어진다
      b.y += b.vy * DT;
      if (b.k <= 0) { b.hide = 1; b.ax = mid(p); go(b, 'mark', 1.05); }
    } else if (s === 'mark') { if (b.k > 0.36) b.ax += clamp(mid(p) - b.ax, -3, 3); b.x = b.ax - b.w / 2; b.y = -60; if (b.k <= 0) { b.hide = 0; b.vy = 620; go(b, 'drop', 5); } } else if (s === 'drop') {
      b.y += b.vy * DT;
      if (b.y + b.h >= FLOOR) { b.y = FLOOR - b.h; for (const d of [-1, 1]) for (const v of b.rage ? [120, 175] : [140]) shot(g, 'dirt', mid(b) + d * 24, FLOOR - 7, d * v, 0, { wave: true, r: 7, life: 1.7 }); emit(g, 'quake', { x: mid(b), y: FLOOR, n: 8 }); opened(g, b, b.rage ? 1.15 : 1.4); }
    } else if (b.k <= 0) go(b, 'idle', 0.35);
  },
  // 2 수정 여왕: 깃 화살, 내리꽂기, 수정 비
  (g, b, p) => {
    const s = b.st;
    const roam = () => { const tx = W / 2 + Math.sin(b.t * 0.9) * 160, ty = 74 + Math.sin(b.t * 1.8) * 20; b.x += (tx - mid(b)) * 2.6 * DT; b.y += (ty - midY(b)) * 2.6 * DT; face(b, g); };
    if (s === 'intro' || s === 'idle') { roam(); if (b.k <= 0) { b.mv = choose(g, b, ['quill', 'dive', 'rain', 'dive']); go(b, 'tell', tellK(b, b.mv === 'dive' ? 0.6 : 0.5)); b.n = 0; if (b.mv === 'dive') { b.ax = mid(p); b.ay = FLOOR; } if (b.mv === 'rain') { const gap = Math.floor(rnd(g) * 8); for (let i = 0; i < 10; i++) if (i !== gap && i !== gap + 1) shot(g, 'shard', 34 + i * 46, 18, 0, 235, { wait: tellK(b, 0.85) + (b.rage ? i * 0.05 : 0), r: 5 }); } emit(g, 'tell', { m: b.mv }); } } else if (s === 'tell') {
      if (b.mv === 'dive' && b.k > 0.22) b.ax = mid(p);
      if (b.k <= 0) {
        if (b.mv === 'quill') { fan(g, 'quill', mid(b), midY(b), 175, 0.24, b.rage ? 7 : 5, { r: 4 }); emit(g, 'spit'); b.n++; if (b.rage && b.n < 2) go(b, 'tell', 0.36); else go(b, 'idle', 0.9); } else if (b.mv === 'rain') { emit(g, 'chime'); go(b, 'idle', 1.3); } else { const dx = b.ax - mid(b), dy = FLOOR - 14 - midY(b), d = Math.hypot(dx, dy) || 1; b.vx = dx / d * 370; b.vy = dy / d * 370; go(b, 'dive', 2); emit(g, 'whoosh'); }
      }
    } else if (s === 'dive') {
      b.x += b.vx * DT; b.y += b.vy * DT;
      if (b.y + b.h >= FLOOR) { b.y = FLOOR - b.h; emit(g, 'quake', { x: mid(b), y: FLOOR, n: 5 }); if (b.rage) ringShot(g, 'shard', mid(b), midY(b), 120, 10, 0.31, 0, { r: 4, life: 2.4 }); opened(g, b, b.rage ? 1.1 : 1.35); }
    } else if (b.k <= 0) { b.vx = b.vy = 0; go(b, 'idle', 0.7); }
  },
  // 3 물뱀 무랑: 땅속 물길로 자리를 옮기고, 낮은·높은 물줄기와 거품, 물결
  (g, b, p) => {
    const s = b.st;
    if (s === 'intro') { if (b.k <= 0) go(b, 'idle', 0.3); } else if (s === 'idle') { face(b, g); if (b.k <= 0) { b.mv = choose(g, b, ['jet', 'bubble', 'wave', 'dive', 'dive']); b.low = rnd(g) < 0.5; go(b, b.mv === 'dive' ? 'sink' : 'tell', b.mv === 'dive' ? 0.45 : tellK(b, 0.66)); if (b.mv === 'jet') for (const d of b.rage ? [-1, 1] : [b.dir]) zone(g, 'jet', d > 0 ? mid(b) + 18 : T, b.low ? FLOOR - 15 : FLOOR - 46, d > 0 ? W - T - mid(b) - 18 : mid(b) - 18 - T, 15, tellK(b, 0.66), 0.75, { dmg: 2 }); emit(g, 'tell', { m: b.mv }); } } else if (s === 'tell') {
      if (b.k <= 0) {
        if (b.mv === 'jet') { emit(g, 'jet'); go(b, 'spew', 0.75); } else if (b.mv === 'bubble') { for (let i = 0; i < (b.rage ? 5 : 3); i++) shot(g, 'bubble', mid(b) + b.dir * 16, b.y + 4, b.dir * (34 + i * 22), -46 - i * 16, { r: 8, life: 6, seek: 34, pop: true }); emit(g, 'spit'); go(b, 'idle', 1.0); } else { for (let i = 0; i < (b.rage ? 2 : 1); i++) shot(g, 'wave', mid(b) + b.dir * 26, FLOOR - 11, b.dir * 168, 0, { wave: true, r: 10, hh: 11, life: 3, wait: i * 0.55, dmg: 1, hush: true }); emit(g, 'splash', { x: mid(b) + b.dir * 30, y: FLOOR - 8 }); go(b, 'idle', 0.95); }
      }
    } else if (s === 'spew') { if (b.k <= 0) opened(g, b, b.rage ? 0.95 : 1.2); } else if (s === 'sink') { b.y = FLOOR - b.h * (1 - prog(b)); if (b.k <= 0) { b.hide = 1; b.ax = clamp(mid(p), 50, W - 50); go(b, 'mark', tellK(b, 0.95)); emit(g, 'splash', { x: mid(b), y: FLOOR }); } } else if (s === 'mark') { if (b.k > 0.42) b.ax += clamp(mid(p) - b.ax, -2.4, 2.4); b.x = b.ax - b.w / 2; b.y = FLOOR + 4; if (b.k <= 0) { b.hide = 0; go(b, 'rise', 0.3); zone(g, 'burst', b.ax - 26, FLOOR - 58, 52, 58, 0, 0.24, { dmg: 2 }); emit(g, 'quake', { x: b.ax, y: FLOOR, n: 5 }); } } else if (s === 'rise') { b.y = FLOOR - b.h * prog(b); if (b.k <= 0) { b.y = FLOOR - b.h; opened(g, b, b.rage ? 0.7 : 0.9); } } else if (b.k <= 0) go(b, 'idle', b.rage ? 0.3 : 0.5);
  },
  // 4 풀무 거인: 내려치기 불기둥, 벽까지 돌진, 불 부채
  (g, b, p) => {
    const s = b.st;
    if (s === 'intro' || s === 'idle') { face(b, g); if (abs(mid(p) - mid(b)) > 60) b.x += b.dir * (30 + b.rage * 16) * DT; if (b.k <= 0) { b.mv = choose(g, b, ['slam', 'charge', 'fan', 'slam']); go(b, 'tell', tellK(b, b.mv === 'charge' ? 0.75 : 0.66)); emit(g, 'tell', { m: b.mv }); } } else if (s === 'tell') {
      if (b.k <= 0) {
        if (b.mv === 'slam') { for (const d of b.rage ? [-1, 1] : [b.dir]) for (let i = 0; i < 6; i++) zone(g, 'pillar', mid(b) + d * (52 + i * 40) - 12, FLOOR - 46, 24, 46, 0.2 + i * 0.13, 0.26, { dmg: 2 }); emit(g, 'quake', { x: mid(b) + b.dir * 30, y: FLOOR, n: 6 }); go(b, 'swing', 0.5); } else if (b.mv === 'fan') { const n = b.rage ? 7 : 5; for (let i = 0; i < n; i++) shot(g, 'fire', mid(b) + b.dir * 14, b.y + 16, b.dir * (40 + i * 42), -250 + i * 12, { grav: 420, r: 5 }); emit(g, 'flame'); go(b, 'idle', 1.1); } else { go(b, 'charge', 3); emit(g, 'whoosh'); }
      }
    } else if (s === 'swing') { if (b.k <= 0) opened(g, b, b.rage ? 0.75 : 1.0); } else if (s === 'charge') {
      b.x += b.dir * (262 + b.rage * 48) * DT;
      if (b.x <= T || b.x + b.w >= W - T) { emit(g, 'crash', { x: b.dir > 0 ? W - T : T, y: midY(b) }); emit(g, 'quake', { x: mid(b), y: FLOOR, n: 8 }); for (let i = 0; i < (b.rage ? 6 : 4); i++) shot(g, 'rock', 40 + rnd(g) * (W - 80), 18, 0, 60, { grav: 520, wait: 0.55 + i * 0.14, r: 6 }); opened(g, b, b.rage ? 1.35 : 1.7); }
    } else if (b.k <= 0) go(b, 'idle', b.rage ? 0.45 : 0.8);
  },
  // 5 회오리매 시로: 바람 밀기, 깃 부채, 낮은 급강하, 따라오는 회오리
  (g, b, p) => {
    const s = b.st;
    const hover = (ty = 78) => { const tx = W / 2 + Math.sin(b.t * 0.8) * 150; b.x += (tx - mid(b)) * 2.4 * DT; b.y += (ty + Math.sin(b.t * 2) * 8 - midY(b)) * 3 * DT; face(b, g); };
    if (s === 'intro' || s === 'idle') { hover(); if (b.k <= 0) { b.mv = choose(g, b, ['gust', 'fan', 'skim', 'twist', 'skim']); b.n = 0; if (b.mv === 'skim') { b.side = mid(p) < W / 2 ? 1 : -1; go(b, 'fly', 0.55); b.ax = b.side > 0 ? W - 44 : 44; } else go(b, 'tell', tellK(b, 0.55)); emit(g, 'tell', { m: b.mv }); } } else if (s === 'fly') { b.x += (b.ax - mid(b)) * 7 * DT; b.y += (FLOOR - b.h / 2 - 2 - midY(b)) * 7 * DT; b.dir = -b.side; if (b.k <= 0) go(b, 'tell', tellK(b, 0.5)); } else if (s === 'tell') {
      if (b.mv !== 'skim') hover();
      if (b.k <= 0) {
        if (b.mv === 'fan') { fan(g, 'feather', mid(b), midY(b), 190, 0.2, b.rage ? 9 : 6, { r: 4 }); emit(g, 'spit'); b.n++; if (b.n < (b.rage ? 3 : 2)) go(b, 'tell', 0.42); else go(b, 'idle', 0.9); } else if (b.mv === 'gust') { b.gd = mid(p) > W / 2 ? 1 : -1; go(b, 'gust', 2.3); emit(g, 'gust', { x: mid(b), y: midY(b) }); } else if (b.mv === 'twist') { for (const d of b.rage ? [-1, 1] : [b.dir]) shot(g, 'twister', mid(b) + d * 40, FLOOR - 20, d * 40, 0, { r: 9, hh: 20, life: 5, seek: 62, floor: true, wait: 0.3 }); emit(g, 'whoosh'); go(b, 'idle', 1.4); } else { b.y = FLOOR - b.h - 1; go(b, 'skim', 2.2); emit(g, 'whoosh'); }
      }
    } else if (s === 'gust') { hover(); g.G.wind = b.gd * (72 + b.rage * 26); if (Math.floor(b.k / 0.34) !== Math.floor((b.k + DT) / 0.34)) shot(g, 'feather', b.gd > 0 ? 20 : W - 20, FLOOR - 14 - Math.floor(rnd(g) * 5) * 24, b.gd * 178, 0, { r: 4 }); if (b.k <= 0) go(b, 'idle', 0.8); } else if (s === 'skim') {
      b.x += b.dir * (300 + b.rage * 40) * DT;
      if (b.dir > 0 ? b.x + b.w >= W - T - 2 : b.x <= T + 2) { b.n++; if (b.rage && b.n < 2) { b.dir = -b.dir; go(b, 'tell', 0.44); } else opened(g, b, b.rage ? 1.1 : 1.35); }
    } else if (b.k <= 0) go(b, 'idle', 0.6);
  },
  // 6 검은 별 그림자: 1 고리와 순간 이동 → 2 그림자 물결과 빛줄기 → 3 별 비와 방패 별
  (g, b, p) => {
    const s = b.st;
    const hover = () => { const tx = W / 2 + Math.sin(b.t * 0.6) * 130, ty = 92 + Math.sin(b.t * 1.3) * 18; b.x += (tx - mid(b)) * 1.7 * DT; b.y += (ty - midY(b)) * 1.7 * DT; face(b, g); };
    if (b.shield) b.sa += DT * 2.2;
    if (s === 'intro' || s === 'idle') {
      hover();
      if (b.k <= 0) {
        b.mv = choose(g, b, b.phase === 1 ? ['ring', 'step', 'ring'] : b.phase === 2 ? ['ring', 'step', 'tide', 'beam'] : ['ring', 'tide', 'beam', 'stars', 'step']); b.n = 0;
        const k = tellK(b, b.mv === 'beam' ? 0.95 : 0.6);
        if (b.mv === 'beam') zone(g, 'beam', T, clamp(midY(p) - 7, 40, FLOOR - 18), W - 2 * T, 14, k, 0.45, { dmg: 2 });
        if (b.mv === 'stars') { const gap = Math.floor(rnd(g) * 9); for (let i = 0; i < 11; i++) if (abs(i - gap) > 0.5 && i !== gap + 1) shot(g, 'star', 30 + i * 42, 18, 0, 215, { wait: 0.8 + (i % 3) * 0.16, r: 5 }); }
        if (b.mv === 'step') { b.hide = 1; b.ax = clamp(mid(p) + (rnd(g) < 0.5 ? -1 : 1) * 58, 44, W - 44); emit(g, 'fade', { x: mid(b), y: midY(b) }); }
        if (b.mv === 'tide') { b.side = mid(p) < W / 2 ? 1 : -1; b.high = rnd(g) < 0.4; }
        go(b, 'tell', k); emit(g, 'tell', { m: b.mv });
      }
    } else if (s === 'tell') {
      if (b.mv === 'ring' || b.mv === 'beam' || b.mv === 'stars' || b.mv === 'tide') hover();
      if (b.k <= 0) {
        if (b.mv === 'ring') { ringShot(g, 'star', mid(b), midY(b), 96 + b.phase * 8, 14, b.t + b.n * 0.22, 3, { r: 4, life: 5 }); emit(g, 'chime'); b.n++; if (b.n < b.phase + 1) go(b, 'tell', 0.5); else go(b, 'idle', 0.9); } else if (b.mv === 'beam') { emit(g, 'beam'); go(b, 'idle', 1.0); } else if (b.mv === 'stars') { emit(g, 'chime'); go(b, 'idle', 1.5); } else if (b.mv === 'step') { b.hide = 0; b.x = b.ax - b.w / 2; b.y = FLOOR - b.h; face(b, g); go(b, 'slash', 0.62); emit(g, 'fade', { x: b.ax, y: midY(b) }); zone(g, 'slash', b.dir > 0 ? b.ax : b.ax - 66, FLOOR - 44, 66, 44, 0.42, 0.18, { dmg: 2 }); } else { shot(g, 'tide', b.side > 0 ? W + 20 : -20, b.high ? FLOOR - 62 : FLOOR - 18, -b.side * 210, 0, { r: 22, hh: b.high ? 15 : 17, life: 4, wave: true, dmg: 2, thru: true, hush: true }); emit(g, 'whoosh'); go(b, 'idle', b.phase === 3 ? 0.9 : 1.5); }
      }
    } else if (s === 'slash') { if (b.k <= 0) opened(g, b, b.phase === 3 ? 0.9 : 1.25); } else if (b.k <= 0) go(b, 'idle', 0.5);
  },
];
// 방패 별 자리(보스 6 셋째 단계): 그림과 판정이 함께 쓴다
export function shieldStars(b) { const out = []; for (let i = 0; i < b.shield; i++) { const a = b.sa + i / b.shield * Math.PI * 2; out.push([mid(b) + Math.cos(a) * 40, midY(b) + Math.sin(a) * 34]); } return out; }
