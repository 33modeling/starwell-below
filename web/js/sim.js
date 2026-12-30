// 놀이 규칙(화면·소리·저장 없음). step(g, inp) 한 번이 1/60초다.
// 일어난 일은 g.ev 에 쌓이고 main.js 가 소리·효과·저장으로 옮긴다. 봇과 시험도 같은 코드를 쓴다.
// g: { mode 'story'|'trial', S 저장, G 지금 방, scene 'play'|'msg'|'dead'|'pick'|'over'|'ending', tr 시련 상태 }
import { T, W, H, COLS, ROWS, DT, TILE, P, step as move, makePlayer, exitSide, tileAt, isSolid, breakFlood, rectsOverlap } from './physics.js';
import { ROOM_BY_ID, ROOMS, buildTiles, spawnPoint, savePoint, pickRect, neighborId, OPP } from './world.js';
import { ABILITIES, KEY_ITEM, BOSSES, GATE_NEED } from './worldspec.js';
import { FLOOR, FOES, makeFoe, stepFoe, makeBoss, stepBoss, shieldStars, rnd, emit, shot, zone, mid, midY } from './actors.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sign = Math.sign;
export const ABIL = Object.fromEntries(ABILITIES.map((a) => [a.id, a]));

// ── 별자리 힘 ─────────────────────────────────
// story: 별돌에서 별가루로 배워 끼운다. trial: 밤마다 하나씩 고르고 겹치면 세진다.
export const POWERS = [
  { id: 'fork', name: '세 갈래 별', desc: '별빛이 위아래로 하나씩 더 나간다', cost: 60, max: 3, color: '#ffd86b' },
  { id: 'seek', name: '따라가는 별', desc: '별빛이 가까운 적 쪽으로 휜다', cost: 60, max: 3, color: '#9fe0d0' },
  { id: 'bounce', name: '튕기는 별', desc: '별빛이 벽에 맞으면 튕긴다', cost: 40, max: 3, color: '#a98bf0' },
  { id: 'quick', name: '빠른 모으기', desc: '큰 별빛이 더 빨리 모인다', cost: 80, max: 3, color: '#7fd8ff' },
  { id: 'comet', name: '돌진 별똥별', desc: '돌진으로 지나간 적이 다친다', cost: 80, max: 3, color: '#ff9a4a' },
  { id: 'clay', name: '두꺼운 흙', desc: '체력이 두 칸 늘어난다', cost: 100, max: 2, color: '#c98a5a' },
  { id: 'dew', name: '이슬 숨', desc: '적을 여럿 물리칠 때마다 체력이 한 칸 찬다', cost: 100, max: 3, color: '#ff8da0' },
  { id: 'magnet', name: '자석 새싹', desc: '별가루가 멀리서도 끌려오고 절반 더 들어온다', cost: 40, max: 1, story: true, color: '#8fd16a' },
  { id: 'power', name: '밝은 별빛', desc: '별빛의 피해가 커진다', max: 5, trial: true, color: '#fff3a0' },
  { id: 'swift', name: '빠른 손', desc: '별빛을 더 자주 쏜다', max: 3, trial: true, color: '#e6f2ff' },
  { id: 'heal', name: '별빛 이슬', desc: '체력을 모두 채운다', max: 9, trial: true, color: '#ff5d7a' },
];
export const POWER = Object.fromEntries(POWERS.map((p) => [p.id, p]));
export const slotsOf = (S) => 2 + (S.bosses.includes(3) ? 1 : 0) + (S.bosses.includes(5) ? 1 : 0);
export const pw = (g, id) => (g.mode === 'trial' ? g.tr.pw[id] || 0 : g.S.worn.includes(id) ? 1 : 0);
export const maxHp = (g) => g.S.maxHp + pw(g, 'clay') * 2;
export const baseDmg = (g) => (g.mode === 'trial' ? 1 + 0.35 * pw(g, 'power') : 1 + 0.3 * g.S.shot);
export const gatherTime = (g) => 0.7 * 0.68 ** pw(g, 'quick');

export function newGame(S, seed = 1) { return { mode: 'story', S, G: null, scene: 'play', ev: [], rs: (seed >>> 0) % 2147483647 || 1, tr: null, msg: null, t: 0 }; }

// ── 방 불러오기 ───────────────────────────────
export function doorCells(def, side) {
  const d = def.doors[side], out = [];
  if (!d) return out;
  if (side === 'L' || side === 'R') { const c = side === 'L' ? 0 : COLS - 1; for (const r of d.high ? [5, 6, 7, 8] : [11, 12, 13, 14]) out.push([c, r]); } else if (side === 'T') for (let c = d.col; c <= d.col + 2; c++) out.push([c, 0]); else for (let c = d.col; c <= d.col + 2; c++) { out.push([c, 15]); out.push([c, 16]); }
  return out;
}
const tilesOf = (g, def) => buildTiles(def, { bossDone: (b) => g.S.bosses.includes(b), key: g.S.key, broken: new Set(g.S.broken[def.id] || []) });
function freshRoom(def, tiles, sp) {
  return {
    def, room: { tiles }, p: Object.assign(makePlayer(sp.x, sp.y), { vy: sp.vy || 0 }), items: [], foes: [], boss: null, shots: [], eshots: [], zones: [], drops: [], spawns: [],
    gear: [], inv: 0, hp: 0, cd: 0, gather: 0, ready: false, dashCd: 0, bufS: 0, bufD: 0, hitBy: 0, landT: 0, shotUp: false, stride: 0,
    safe: { x: sp.x, y: sp.y }, dashHit: null, deadK: 0, here: false, locked: null, wind: 0, calm: 0.5, slow: 1, kills: 0, t: 0, hurts: 0, ver: 0, nid: 0, pushed: 0,
  };
}
const makeGear = (list, S, id) => (list || []).map((q) => ({ ...q, x: q.c * T + 8, y: (q.r + 1) * T, y0: q.r * T, t: ((q.c * 37 + q.r * 11) % 30) / 10, st: 'on', k: 0 })).filter((q) => !(q.kind === 'chest' && S.got.includes(`chest:${id}`)));

export function loadRoom(g, id, side, keep = {}) {
  const { S } = g, def = ROOM_BY_ID.get(id), broken = new Set(S.broken[id] || []);
  // 문으로 들어오면 그 문을 막던 금 간 벽·얼음·금 간 바닥은 이미 지나온 것이니 지운다
  if (side && def.doors[side]) {
    for (const [c, r] of doorCells(def, side)) if ('CIP'.includes(def.tiles[r * COLS + c])) broken.add(`${c},${r}`);
    S.broken[id] = [...broken];
  }
  const sp = side === 'S' || !side ? (def.save ? savePoint(def) : def.bossSpawn || { x: 14 * T + 3, y: FLOOR - P.h - 0.01 }) : spawnPoint(def, side);
  const old = g.G, G = freshRoom(def, tilesOf(g, def), sp);
  G.t0 = S.time; G.zoneNew = !old || old.def.zone !== def.zone;
  if (keep.p) { G.p.facing = keep.p.facing; if (side === 'L' || side === 'R') G.p.vx = keep.p.vx; }
  if (side === 'R') G.p.facing = -1; else if (side === 'L') G.p.facing = 1;
  g.G = G;
  G.items = def.items.filter((i) => !S.got.includes(i.id)).map((i) => ({ ...i }));
  G.gear = makeGear(def.gear, S, id);
  if (def.boss) {
    if (!S.bosses.includes(def.boss) || keep.rematch) {
      const f = Math.min(5, S.fails[def.boss] || 0); // 거듭 지면 보스가 조금씩 순해진다
      G.slow = 1 - 0.04 * f; G.rematch = !!keep.rematch;
      G.boss = makeBoss(g, def.boss, BOSSES[def.boss], Math.round(BOSSES[def.boss].hp * (1 - 0.08 * f)));
      S.retry = { id, side: side === 'S' ? null : side, rematch: !!keep.rematch };
    } else addReward(g, def);
  } else { S.retry = null; for (const e of def.enemies) G.foes.push(makeFoe(g, e.type, e.c * T + 8, FOES[e.type].kind === 'ground' || FOES[e.type].kind === 'fixed' ? (e.r + 1) * T : e.r * T + 8, 1 + (def.zone - 1) * 0.12)); }
  G.hp = Math.min(maxHp(g), keep.hp ?? maxHp(g)); G.inv = keep.inv || 0; G.here = side === 'S'; G.ready = !!keep.ready; G.gather = keep.ready ? 9 : 0;
  if (keep.kills) G.kills = keep.kills;
  if (!S.visited.includes(id)) S.visited.push(id);
  S.room = id;
  g.scene = 'play';
  emit(g, 'room', { id, zone: def.zone, fresh: G.zoneNew }); emit(g, 'save');
}
function addReward(g, def) {
  const r = BOSSES[def.boss].reward, id = r.item ? r.item : r.kind === 'hp' ? `hp:boss${def.boss}` : 'heart';
  if (g.S.got.includes(id)) return;
  g.G.items.push({ id, kind: r.item === 'key' ? 'key' : r.item ? 'ability' : r.kind === 'hp' ? 'hp' : 'heart', c: def.reward.c, r: def.reward.r, reward: true });
}
const redraw = (g) => { g.G.ver++; };
function markBroken(g, c, r) { if (g.mode !== 'story') return; const k = `${c},${r}`, a = g.S.broken[g.G.def.id] || (g.S.broken[g.G.def.id] = []); if (!a.includes(k)) a.push(k); }

// 저장한 별돌로 돌아간다. 보스에게 졌으면 그 방 문 앞에서 바로 다시 한다.
export function respawn(g, counted) {
  const { S } = g, r = S.retry;
  if (counted) { S.deaths++; if (r && r.id) { const b = ROOM_BY_ID.get(r.id).boss; S.fails[b] = (S.fails[b] || 0) + 1; loadRoom(g, r.id, r.side, { rematch: r.rematch }); return; } }
  loadRoom(g, S.saveRoom, 'S');
}

// ── 별돌에서 하는 일 ─────────────────────────────
export function learn(S, id) { const p = POWER[id]; if (!p || p.trial || S.own.includes(id) || S.dust < p.cost) return false; S.dust -= p.cost; S.own.push(id); if (S.worn.length < slotsOf(S)) S.worn.push(id); return true; }
export function wear(S, id) { const i = S.worn.indexOf(id); if (i >= 0) { S.worn.splice(i, 1); return true; } if (!S.own.includes(id) || S.worn.length >= slotsOf(S)) return false; S.worn.push(id); return true; }
export const stonesOf = (S) => ROOMS.filter((r) => r.save && S.visited.includes(r.id));
export function rematch(g, id) { const def = ROOMS.find((r) => r.boss === id); if (!def || !g.S.bosses.includes(id)) return false; loadRoom(g, def.id, Object.keys(def.doors)[0], { rematch: true }); return true; }

// ── 다치기 ────────────────────────────────────
function hurt(g, n, o = {}) {
  const { G } = g, p = G.p;
  if (G.inv > 0 || g.scene !== 'play' || (p.dashT > 0 && !o.hard)) return false;
  if (g.tr && g.tr.night >= 9 && !o.still) n += 1; // 시련 열째 밤부터는 한 번 다치면 두 칸
  else if (!g.tr && G.boss && G.boss.id >= 4 && !o.still) n += 1; // 뒤쪽 보스는 더 아프다
  G.hp -= n; G.inv = 1.15; G.hurts++; G.hitBy = 0.28;
  if (!o.still) { p.vy = -210; p.vx = -(o.dir ? -o.dir : p.facing) * 130; p.dashT = 0; p.pounding = false; }
  if (g.tr) { g.tr.combo = 0; g.tr.hurts++; }
  emit(g, 'hurt', { x: mid(p), y: midY(p), n });
  if (G.hp <= 0) { G.hp = 0; g.scene = 'dead'; g.k = 1.15; emit(g, 'dead', { x: mid(p), y: midY(p) }); }
  return true;
}
function heal(g, n) { const m = maxHp(g); if (g.G.hp < m) { g.G.hp = Math.min(m, g.G.hp + n); emit(g, 'heal', { x: mid(g.G.p), y: g.G.p.y }); } }

// ── 때리기 ────────────────────────────────────
// a: { dmg, big, vx, how }  how: shot stomp pound dash gear
function hitFoe(g, e, a) {
  const { G } = g, x = a.x ?? mid(e), y = a.y ?? midY(e);
  if (e.dead || e.st === 'under' || e.st === 'fade') return false;
  const d = sign(a.vx || 0);
  if (!a.big && a.how === 'shot') {
    if ((e.type === 'crab' && e.shield && d && d === -e.dir) || (e.type === 'snail' && d && d === e.dir && e.st !== 'hide') || (e.type === 'keeper' && e.st === 'closed')) { emit(g, 'block', { x, y }); return 'block'; }
  }
  if ((a.big || a.how === 'pound' || a.how === 'gear') && e.shield) { e.shield = 0; e.bare = 3.6; emit(g, 'crack', { x: mid(e), y: midY(e) }); }
  if (a.big && e.type === 'keeper' && e.st === 'closed') { e.st = 'open'; e.k = e.k0 = 1.3; }
  const weak = e.stun > 0 || e.st === 'stuck' || e.st === 'hide', n = a.dmg * (weak ? 1.5 : 1);
  e.hp -= n; e.flash = 0.1;
  emit(g, 'hit', { x, y, n, big: a.big || weak });
  if (e.hp <= 0) { kill(g, e, a); return true; }
  if (a.how === 'pound') { e.stun = 1.3; e.vy = -150; e.onGround = false; }
  if (FOES[e.type].kind === 'ground' && a.how === 'shot' && e.type !== 'lizard' && e.st !== 'jump') e.x = clamp(e.x + d * 2, 4, W - 4 - e.w);
  if (e.type === 'octo' && e.cd <= 0) { e.cd = 1; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) shot(g, 'ink', mid(e), midY(e), i * 74, j * 60, { life: 1.1, r: 5 }); emit(g, 'puff', { x: mid(e), y: midY(e) }); }
  if (e.type === 'shade' && e.cd <= 0 && a.how === 'shot') { e.cd = 2.6; e.st = 'fade'; e.k = e.k0 = 0.32; emit(g, 'fade', { x: mid(e), y: midY(e) }); }
  if (e.type === 'mine' && e.st !== 'fuse') { e.st = 'fuse'; e.k = e.k0 = 0.2; }
  return true;
}
function kill(g, e, a = {}) {
  const { G, S } = g, f = FOES[e.type], x = mid(e), y = midY(e);
  if (e.dead) return;
  e.dead = true; G.kills++; if (S.kills != null) S.kills++;
  emit(g, 'kill', { x, y, type: e.type, dir: e.dir, feet: e.y + e.h, big: a.big });
  if (e.type === 'mine') { zone(g, 'boom', x - 38, y - 38, 76, 76, 0, 0.2); emit(g, 'boom', { x, y }); for (const o of G.foes) if (o !== e && !o.dead && Math.hypot(mid(o) - x, midY(o) - y) < 52) hitFoe(g, o, { dmg: 7, big: true, how: 'gear' }); if (G.boss && !G.boss.hide && Math.hypot(mid(G.boss) - x, midY(G.boss) - y) < 62) hitBoss(g, { dmg: 6, big: true }); }
  if (e.type === 'ember') for (const i of [-1, 0, 1]) shot(g, 'fire', x, y, i * 62, -120, { grav: 460, r: 4, life: 3 });
  if (g.tr) { const t = g.tr; t.kills++; t.combo++; t.comboT = 3.2; t.best = Math.max(t.best, t.combo); t.score += f.dust * 10 * Math.min(8, 1 + Math.floor(t.combo / 4)) * (t.twist === 'gold' ? 2 : 1); }
  const dew = pw(g, 'dew'); if (dew && G.kills % (12 - dew * 2) === 0) heal(g, 1);
  if (g.mode === 'story') { let n = f.dust; while (n > 0) { const v = n >= 5 ? 5 : 1; n -= v; G.drops.push({ kind: 'dust', x, y, vx: (rnd(g) - 0.5) * 130, vy: -90 - rnd(g) * 90, t: 0, n: v }); } }
  if (rnd(g) < (G.hp <= 2 ? 0.3 : 0.12)) G.drops.push({ kind: 'orb', x, y, vx: 0, vy: -120, t: 0, n: 1 });
}
function hitBoss(g, a) {
  const { G } = g, b = G.boss, x = a.x ?? mid(b), y = a.y ?? midY(b);
  if (!b || b.dead || b.hide || !G.locked) return false;
  if (b.shield > 0) { emit(g, 'block', { x, y }); return 'block'; }
  const n = a.dmg * (b.open > 0 ? 1.5 : 1);
  b.hp -= n; b.flash = 0.08; emit(g, 'hit', { x, y, n, big: a.big || b.open > 0, boss: true });
  if (b.hp <= 0) bossDown(g, b);
  return true;
}
function bossDown(g, b) {
  const { G, S } = g;
  b.dead = true; b.hp = 0; G.eshots = []; G.zones = []; G.wind = 0;
  for (const e of G.foes) e.dead = true;
  emit(g, 'bossDown', { x: mid(b), y: midY(b), id: b.id, dir: b.dir, feet: b.y + b.h, name: b.name });
  if (g.tr) { g.tr.score += 300 + 100 * b.id; return; }
  const k = G.fightT, stars = 1 + (k < 45 + b.id * 10 ? 1 : 0) + (G.hurts === 0 ? 1 : 0);
  S.stars[b.id] = Math.max(S.stars[b.id] || 0, stars); S.fails[b.id] = 0; S.retry = null;
  for (let i = 0; i < 8; i++) G.drops.push({ kind: 'dust', x: mid(b), y: midY(b), vx: (rnd(g) - 0.5) * 260, vy: -120 - rnd(g) * 140, t: 0, n: 5 });
  if (!S.bosses.includes(b.id)) S.bosses.push(b.id);
  lock(g, false); G.room.tiles = tilesOf(g, G.def); redraw(g);
  if (!G.rematch) addReward(g, G.def);
  emit(g, 'stars', { n: stars, time: k, hurts: G.hurts }); emit(g, 'save');
}
function lock(g, on) {
  const { G } = g;
  if (!on) { G.locked = 'done'; return; }
  G.locked = 'on'; G.fightT = 0; G.hurts = 0;
  for (const side of Object.keys(G.def.doors)) for (const [c, r] of doorCells(G.def, side)) if (side !== 'B' || !isSolid(G.room.tiles[r * COLS + c])) G.room.tiles[r * COLS + c] = TILE.BOSSDOOR;
  redraw(g); emit(g, 'bossIn', { id: G.boss.id, name: G.boss.name });
}

// ── 쏘기 ──────────────────────────────────────
function fire(g, inp) {
  const { G } = g, p = G.p, up = inp.up && !inp.left && !inp.right, big = G.ready;
  G.cd = 0.2 * 0.82 ** pw(g, 'swift'); G.gather = 0; G.ready = false; G.bufS = 0; G.shotUp = up;
  const x = mid(p) + (up ? 0 : p.facing * 6), y = p.y + (up ? 2 : 10), sp = big ? 380 : 340, hot = !!g.S.ab.fire, dmg = baseDmg(g) * (big ? 4 : 1);
  const add = (a, k, small) => G.shots.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: big ? 1.1 : 0.72, dmg: dmg * k, big: big && !small, fire: hot, n: pw(g, 'bounce'), hits: [] });
  const a0 = up ? -Math.PI / 2 : p.facing > 0 ? 0 : Math.PI, f = pw(g, 'fork');
  add(a0, 1);
  if (f) for (const s of [-1, 1]) add(a0 + s * 0.22, 0.25 + f * 0.15, true);
  if (big && !up && p.onGround) p.vx -= p.facing * 40;
  emit(g, big ? 'shootBig' : 'shoot', { x: x + (up ? 0 : p.facing * 6), y, fire: hot, up });
}
function stepShots(g) {
  const { G } = g, room = G.room, seek = pw(g, 'seek'), b = G.boss;
  for (const s of G.shots) {
    if (seek && !s.big) {
      let best = null, bd = 120;
      for (const e of G.foes) { const d = Math.hypot(mid(e) - s.x, midY(e) - s.y); if (!e.dead && e.st !== 'under' && d < bd) { bd = d; best = e; } }
      if (b && !b.dead && !b.hide && G.locked === 'on') { const d = Math.hypot(mid(b) - s.x, midY(b) - s.y); if (d < bd + 40) best = b; }
      if (best) { const a = Math.atan2(s.vy, s.vx), w = Math.atan2(midY(best) - s.y, mid(best) - s.x), v = Math.hypot(s.vx, s.vy); let q = w - a; q = Math.atan2(Math.sin(q), Math.cos(q)); const m = (1.5 + seek * 2) * DT, n = a + clamp(q, -m, m); s.vx = Math.cos(n) * v; s.vy = Math.sin(n) * v; }
    }
    s.x += s.vx * DT; s.y += s.vy * DT; s.life -= DT;
    const c = Math.floor(s.x / T), r = Math.floor(s.y / T), t = tileAt(room, c, r);
    if (s.x < -8 || s.x > W + 8 || s.y < -8 || s.y > H + 8) s.life = 0;
    else if (isSolid(t)) {
      if (t === TILE.ICE && s.fire) { const evs = []; breakFlood(room, c, r, TILE.ICE, evs); for (const e of evs) markBroken(g, e.c, e.r); redraw(g); emit(g, 'break', { x: s.x, y: s.y, ice: true }); emit(g, 'save'); s.life = 0; } else if (s.n > 0) { // 튕기기: 온 쪽을 되짚어 막힌 축만 뒤집는다
        const px = s.x - s.vx * DT, py = s.y - s.vy * DT, hx = isSolid(tileAt(room, c, Math.floor(py / T))), hy = isSolid(tileAt(room, Math.floor(px / T), r));
        s.x = px; s.y = py; if (hx || !hy) s.vx = -s.vx; if (hy || !hx) s.vy = -s.vy; s.n--; s.life = Math.max(s.life, 0.45); s.hits = []; emit(g, 'tink', { x: s.x, y: s.y });
      } else { s.life = 0; emit(g, 'fizz', { x: s.x - s.vx * DT, y: s.y - s.vy * DT, fire: s.fire, big: s.big }); }
    }
    if (s.life <= 0) continue;
    const m = s.big ? 8 : 3;
    for (const q of G.gear) if ((q.kind === 'icicle' && q.st === 'on' && Math.abs(s.x - q.x) < 8 + m && s.y > q.y0 && s.y < q.y0 + 26) || (q.kind === 'pot' && q.st === 'on' && Math.abs(s.x - q.x) < 8 + m && s.y > q.y - 18 && s.y < q.y)) { if (q.kind === 'pot') smash(g, q); else { q.st = 'fall'; q.v = 0; q.hit = []; emit(g, 'crackle', { x: q.x, y: q.y0 }); } if (!s.big) s.life = 0; }
    if (s.life <= 0) continue;
    if (s.big || pw(g, 'fork') > 5) for (const o of G.eshots) if (!o.hush && Math.abs(o.x - s.x) < o.r + 9 && Math.abs(o.y - s.y) < (o.hh || o.r) + 9) { o.life = 0; emit(g, 'pop', { x: o.x, y: o.y }); }
    if (!s.big) for (const o of G.eshots) if (o.pop && o.life > 0 && Math.abs(o.x - s.x) < o.r + 4 && Math.abs(o.y - s.y) < o.r + 4) { o.life = 0; s.life = 0; emit(g, 'pop', { x: o.x, y: o.y }); break; }
    if (s.life <= 0) continue;
    for (const e of G.foes) {
      if (e.dead || s.hits.includes(e.id) || s.x + m < e.x || s.x - m > e.x + e.w || s.y + m < e.y || s.y - m > e.y + e.h) continue;
      const res = hitFoe(g, e, { dmg: s.dmg, big: s.big, vx: s.vx, how: 'shot', x: s.x, y: s.y });
      if (!res) continue;
      s.hits.push(e.id);
      if (!s.big || res === 'block') { s.life = 0; break; }
    }
    if (s.life > 0 && b && !b.dead && !b.hide && G.locked === 'on' && !s.hits.includes('b')) {
      if (b.shield > 0) for (const [i, [x, y]] of shieldStars(b).entries()) if (Math.hypot(s.x - x, s.y - y) < 9 + m) { b.shield--; b.sa += i * 0; s.life = 0; emit(g, 'crack', { x, y }); if (!b.shield) { b.open = 2.4; b.st = 'rest'; b.k = b.k0 = 2.4; b.shT = 11; emit(g, 'open', { x: mid(b), y: b.y - 6 }); } break; }
      if (s.life > 0 && s.x + m > b.x && s.x - m < b.x + b.w && s.y + m > b.y && s.y - m < b.y + b.h) { const res = hitBoss(g, { dmg: s.dmg, big: s.big, x: s.x, y: s.y }); if (res) { s.hits.push('b'); if (!s.big || res === 'block') s.life = 0; } }
    }
  }
  G.shots = G.shots.filter((s) => s.life > 0);
}
function stepEshots(g, inp) {
  const { G } = g, p = G.p, px = mid(p), py = midY(p);
  for (const s of G.eshots) {
    if (s.wait > 0) { s.wait -= DT; continue; }
    if (s.grav) s.vy += s.grav * DT;
    if (s.seek) { if (s.floor) s.vx += sign(px - s.x) * s.seek * DT; else { const d = Math.hypot(px - s.x, py - s.y) || 1; s.vx += ((px - s.x) / d * s.seek - s.vx) * 0.02; s.vy += ((py - s.y) / d * s.seek - s.vy) * 0.02; } }
    s.x += s.vx * DT; s.y += s.vy * DT; s.life -= DT;
    if (s.wave && !s.thru) { // 땅을 타는 물결: 벽이나 낭떠러지에서 끝난다
      const c = Math.floor((s.x + sign(s.vx) * 4) / T); if (isSolid(tileAt(G.room, c, Math.floor(s.y / T))) || !isSolid(tileAt(G.room, c, Math.floor((s.y + 14) / T)))) s.life = 0;
    } else if (!s.thru && !s.floor && !s.seek && isSolid(tileAt(G.room, Math.floor(s.x / T), Math.floor(s.y / T)))) { s.life = 0; if (!s.hush) emit(g, 'fizzE', { x: s.x, y: s.y, kind: s.kind }); }
    if (s.x < -40 || s.x > W + 40 || s.y > H + 20) s.life = 0;
    if (s.floor && (s.x < 26 || s.x > W - 26)) s.vx = -s.vx;
    if (s.life > 0 && Math.abs(s.x - px) < s.r + 3 && Math.abs(s.y - py) < (s.hh || s.r) + 8 && hurt(g, s.dmg, { dir: sign(px - s.x) || 1 }) && !s.thru && !s.wave) s.life = 0;
  }
  G.eshots = G.eshots.filter((s) => s.life > 0);
  for (const z of G.zones) {
    z.t += DT;
    if (z.t >= z.warn && z.t < z.warn + z.on) { if (!z.hot) { z.hot = 1; if (z.kind === 'pillar') emit(g, 'pillar', { x: z.x + z.w / 2, y: z.y + z.h }); } if (rectsOverlap(z, p)) hurt(g, z.dmg, { dir: sign(px - z.x - z.w / 2) || 1 }); }
  }
  G.zones = G.zones.filter((z) => z.t < z.warn + z.on + 0.12);
}

// ── 지형 장치 ─────────────────────────────────
function smash(g, q) { q.st = 'gone'; emit(g, 'pot', { x: q.x, y: q.y - 8 }); if (g.mode === 'story') { const n = 1 + Math.floor(rnd(g) * 4); for (let i = 0; i < n; i++) g.G.drops.push({ kind: 'dust', x: q.x, y: q.y - 8, vx: (rnd(g) - 0.5) * 110, vy: -110 - rnd(g) * 60, t: 0, n: 1 }); } if (rnd(g) < 0.12) g.G.drops.push({ kind: 'orb', x: q.x, y: q.y - 8, vx: 0, vy: -120, t: 0, n: 1 }); }
export const CYCLE = { geyser: [2.0, 0.8, 1.1], vent: [1.8, 0.75, 0.9], blink: [1.7, 0.45, 1.0] }; // 쉼·예고·켜짐(깜빡이 발판은 켜짐·예고·꺼짐)
export function phaseOf(q) { const [a, b, c] = CYCLE[q.kind], t = q.t % (a + b + c); return t < a ? 0 : t < a + b ? 1 : 2; }
function stepGear(g, inp) {
  const { G } = g, p = G.p, px = mid(p), feet = p.y + p.h, foesIn = (x0, y0, x1, y1, f) => { for (const e of G.foes) if (!e.dead && e.x < x1 && e.x + e.w > x0 && e.y < y1 && e.y + e.h > y0) f(e); };
  for (const q of G.gear) {
    q.t += DT;
    if (q.kind === 'mush') {
      if (q.k > 0) q.k -= DT;
      if (p.vy > 30 && Math.abs(px - q.x) < 14 && feet > q.y - 13 && feet < q.y + 2) { p.vy = -595; p.onGround = false; p.pounding = false; p.doubleUsed = false; p.dashUsed = false; q.k = 0.3; G.spring = 0.4; emit(g, 'spring', { x: q.x, y: q.y }); }
      foesIn(q.x - 8, q.y - 12, q.x + 8, q.y, (e) => { if (FOES[e.type].kind === 'ground' && e.vy >= 0 && e.type !== 'lizard') { e.vy = -400; e.onGround = false; q.k = 0.3; } });
    } else if (q.kind === 'icicle') {
      if (q.st === 'on') { if (Math.abs(px - q.x) < 20 && p.y > q.y0) { q.st = 'shake'; q.k = 0.45; emit(g, 'crackle', { x: q.x, y: q.y0 }); } } else if (q.st === 'shake') { q.k -= DT; if (q.k <= 0) { q.st = 'fall'; q.v = 0; q.hit = []; } } else if (q.st === 'fall') {
        q.v = Math.min(420, q.v + 1000 * DT); q.dy = (q.dy || 0) + q.v * DT; const y = q.y0 + q.dy, box = { x: q.x - 6, y, w: 12, h: 24 };
        if (rectsOverlap(box, p)) hurt(g, 1);
        foesIn(box.x - 3, y, box.x + 15, y + 26, (e) => { if (!q.hit.includes(e.id)) { q.hit.push(e.id); hitFoe(g, e, { dmg: 8, big: true, how: 'gear' }); } });
        if (G.boss && rectsOverlap(box, G.boss) && !q.bh) { q.bh = 1; hitBoss(g, { dmg: 6, big: true }); }
        if (isSolid(tileAt(G.room, Math.floor(q.x / T), Math.floor((y + 24) / T)))) { q.st = 'gone'; q.k = 4.5; q.dy = 0; q.bh = 0; emit(g, 'shatter', { x: q.x, y: y + 20 }); }
      } else if (q.st === 'gone') { q.k -= DT; if (q.k <= 0) q.st = 'on'; }
    } else if (q.kind === 'geyser' || q.kind === 'vent') {
      const ph = phaseOf(q), h = q.kind === 'geyser' ? 104 : 66, on = ph === 2;
      if (on && q.ph !== 2) { q.hit = []; emit(g, q.kind === 'geyser' ? 'splash' : 'pillar', { x: q.x, y: q.y }); }
      q.ph = ph;
      if (on) {
        const box = { x: q.x - 9, y: q.y - h, w: 18, h };
        if (rectsOverlap(box, p)) { if (q.kind === 'vent') hurt(g, 1); else if (!p.pounding && p.dashT <= 0) { p.vy += (-265 - p.vy) * 0.25; p.onGround = false; p.doubleUsed = false; p.dashUsed = false; } }
        foesIn(box.x, box.y, box.x + 18, q.y, (e) => { if (!q.hit.includes(e.id)) { q.hit.push(e.id); hitFoe(g, e, { dmg: q.kind === 'vent' ? 5 : 3, big: true, how: 'gear' }); if (!e.dead && FOES[e.type].kind === 'ground') { e.vy = -340; e.onGround = false; } } });
      }
    } else if (q.kind === 'updraft') {
      if (Math.abs(px - q.x) < 20 && feet > q.y - 176 && !p.pounding && p.dashT <= 0 && !p.onGround) { if (inp.jump || inp.up) p.vy = Math.max(-190, p.vy - 2300 * DT); else p.vy = Math.min(p.vy, 70); p.dashUsed = false; }
    } else if (q.kind === 'blink') {
      const ph = phaseOf(q); if (ph !== q.ph) { if (q.ph === undefined || (ph === 2) !== (q.ph === 2)) { for (let i = 0; i < q.n; i++) G.room.tiles[q.r * COLS + q.c + i] = ph === 2 ? TILE.EMPTY : TILE.PLAT; } q.ph = ph; }
    } else if (q.kind === 'pot') { if (q.st === 'on' && Math.abs(px - q.x) < 13 && feet > q.y - 14 && p.y < q.y && (p.dashT > 0 || p.pounding || p.vy > 160)) smash(g, q); } else if (q.kind === 'chest' && q.st === 'on' && Math.abs(px - q.x) < 16 && feet > q.y - 16 && p.y < q.y) { q.st = 'open'; g.S.got.push(`chest:${G.def.id}`); emit(g, 'chest', { x: q.x, y: q.y - 8 }); for (let i = 0; i < 6; i++) G.drops.push({ kind: 'dust', x: q.x, y: q.y - 12, vx: (rnd(g) - 0.5) * 160, vy: -150 - rnd(g) * 80, t: 0, n: 5 }); emit(g, 'save'); }
  }
}
function stepDrops(g) {
  const { G, S } = g, p = G.p, reach = pw(g, 'magnet') ? 190 : 54;
  for (const o of G.drops) {
    o.t += DT;
    const dx = mid(p) - o.x, dy = midY(p) - o.y, d = Math.hypot(dx, dy);
    if (o.t > 0.4 && d < reach) { const v = 210 + o.t * 40; o.vx = dx / (d || 1) * v; o.vy = dy / (d || 1) * v; o.x += o.vx * DT; o.y += o.vy * DT; } else {
      o.vy = Math.min(300, o.vy + 520 * DT); const nx = o.x + o.vx * DT, ny = o.y + o.vy * DT;
      if (isSolid(tileAt(G.room, Math.floor(nx / T), Math.floor(o.y / T)))) o.vx = -o.vx * 0.5; else o.x = nx;
      const t = tileAt(G.room, Math.floor(o.x / T), Math.floor((ny + 3) / T)); if (o.vy > 0 && (isSolid(t) || t === TILE.PLAT)) { o.vy = o.vy > 60 ? -o.vy * 0.4 : 0; o.vx *= 0.8; } else o.y = ny;
    }
    if (o.t > 0.25 && d < 15) { o.t = 99; if (o.kind === 'orb') heal(g, 1); else { const n = Math.round(o.n * (pw(g, 'magnet') ? 1.5 : 1)); S.dust += n; emit(g, 'dust', { n }); } }
  }
  G.drops = G.drops.filter((o) => o.t < 14);
}

// ── 줍기 ──────────────────────────────────────
function pickup(g, it) {
  const { S, G } = g;
  S.got.push(it.id);
  if (it.kind === 'ability') { S.ab[it.id] = true; const a = ABIL[it.id]; g.scene = 'msg'; g.msg = { title: `${a.name}, 새 힘을 얻었다`, desc: a.desc, color: a.color, id: it.id, t: 0 }; } else if (it.kind === 'key') { S.key = true; g.scene = 'msg'; g.msg = { title: `${KEY_ITEM.name}를 찾았다`, desc: KEY_ITEM.desc, color: KEY_ITEM.color, id: 'key', t: 0 }; } else if (it.kind === 'hp') { S.maxHp++; G.hp = maxHp(g); } else if (it.kind === 'shot') S.shot++; else if (it.kind === 'heart') { S.cleared = true; g.scene = 'ending'; }
  emit(g, 'item', { kind: it.kind, x: it.c * T + 8, y: it.r * T + 8 }); emit(g, 'save');
}

// ── 한 걸음 ───────────────────────────────────
const NONE = {};
export function step(g, inp = NONE) {
  const { G } = g;
  g.t += DT;
  if (g.scene === 'msg') { g.msg.t += DT; if (g.msg.t > 0.45 && (inp.jumpP || inp.shootP || inp.confirmP)) { g.scene = 'play'; G.p.buf = 0; G.bufS = 0; } return; }
  if (g.scene === 'dead') { g.k -= DT; G.deadK += DT; if (g.k <= 0) { if (g.tr) endTrial(g); else respawn(g, true); } return; }
  if (g.scene !== 'play') return;
  const p = G.p, def = G.def, ab = g.S.ab;
  G.t += DT; g.S.time += DT;
  for (const k of ['inv', 'cd', 'dashCd', 'calm', 'hitBy', 'spring']) if (G[k] > 0) G[k] -= DT;
  G.landT = Math.max(0, G.landT - DT);
  // 누름을 0.12초 기억한다
  if (inp.shootP) G.bufS = 0.12; else if (G.bufS > 0) G.bufS -= DT;
  if (inp.dashP) G.bufD = 0.12; else if (G.bufD > 0) G.bufD -= DT;
  const dash = G.bufD > 0 && G.dashCd <= 0 && ab.dash && !p.dashUsed && !p.pounding;
  const ev = [], ground0 = p.onGround, dbl0 = p.doubleUsed, wet0 = p.inWater, cling0 = p.cling, vy0 = p.vy, x0 = p.x, y0 = p.y, bottom0 = p.y + p.h;
  // 튐버섯이나 밟기로 높이 뛰는 동안은 점프를 떼도 끊기지 않는다
  const hold = G.spring > 0 && p.vy < 0;
  move(G.room, p, { left: inp.left, right: inp.right, up: inp.up, down: inp.down, jump: inp.jump || hold, jumpP: inp.jumpP, dashP: dash, downP: inp.downP }, ab, DT, ev);
  const run = p.cling ? Math.abs(p.y - y0) : p.onGround ? Math.abs(p.x - x0) : 0;
  G.stride += run;
  if (!ground0 && p.onGround) { G.landT = 0.13; emit(g, 'land', { x: mid(p), y: p.y + p.h, v: vy0 }); }
  if (inp.jumpP && !p.inWater) { if ((ground0 || p.vy <= -P.jumpV + 40) && !p.onGround && p.vy < -380 && !cling0 && !(p.doubleUsed && !dbl0)) emit(g, 'jump', { x: mid(p), y: bottom0 }); else if (!dbl0 && p.doubleUsed) emit(g, 'djump', { x: mid(p), y: p.y + p.h }); else if (cling0 && p.vy < -300) emit(g, 'jump', { x: mid(p), y: bottom0, wall: true }); }
  if (p.inWater !== wet0) emit(g, 'splash', { x: mid(p), y: waterTop(g, mid(p), p.y + p.h), me: true });
  let broke = false;
  for (const e of ev) {
    if (e.type === 'break') { markBroken(g, e.c, e.r); broke = true; emit(g, 'chunk', { x: e.c * T + 8, y: e.r * T + 8 }); } else if (e.type === 'dash') { G.bufD = 0; G.dashCd = P.dashT + 0.3; G.dashHit = []; emit(g, 'dash', { x: mid(p), y: midY(p), dir: p.facing }); } else if (e.type === 'pound') emit(g, 'pound'); else if (e.type === 'slam') slam(g);
  }
  if (broke) { redraw(g); emit(g, 'break', { x: mid(p), y: midY(p) }); emit(g, 'save'); }
  if (ev.some((e) => e.type === 'spike' || e.type === 'choke')) {
    if (ev.some((e) => e.type === 'choke')) emit(g, 'choke');
    if (hurt(g, 1, { still: true, hard: true }) && g.scene === 'play') { Object.assign(p, { x: G.safe.x, y: G.safe.y, vx: 0, vy: 0, dashT: 0, pounding: false }); G.eshots = G.eshots.filter((s) => Math.abs(s.x - p.x) > 60); }
  } else if (p.onGround && !p.inWater && !p.pounding) {
    const c = Math.floor(mid(p) / T), r = Math.round((p.y + p.h) / T), t = tileAt(G.room, c, r);
    if (isSolid(t) && t !== TILE.FLOORCRACK) G.safe = { x: p.x, y: p.y };
  }
  if (G.wind) { const nx = p.x + G.wind * DT, c = Math.floor((G.wind > 0 ? nx + p.w : nx) / T); let free = nx > 0 && nx + p.w < W; for (let r = Math.floor(p.y / T); r <= Math.floor((p.y + p.h - 1) / T); r++) if (isSolid(tileAt(G.room, c, r))) free = false; if (free && p.dashT <= 0) p.x = nx; }
  G.blow = G.wind; G.wind = 0;
  // 쏘기: 누르고 있으면 이어 나가고, 쉬면 큰 별빛이 모인다
  if ((G.bufS > 0 || inp.shoot) && G.cd <= 0) fire(g, inp); else if (!inp.shoot || G.ready) { G.gather += DT; if (!G.ready && G.gather >= gatherTime(g)) { G.ready = true; emit(g, 'ready'); } }
  stepShots(g);
  // 적
  if (G.calm <= 0) for (const e of G.foes) if (!e.dead) stepFoe(g, e);
  for (const e of G.foes) {
    if (e.dead) continue;
    if (e.boom) { kill(g, e); continue; }
    if (e.y > H + 30) { e.dead = true; continue; }
    if (e.stT > 0) { e.stT -= DT; continue; } // 방금 밟은 적은 잠깐 지나친다. 밟고 바로 찍어도 거듭 맞지 않는다
    if (e.st === 'under' || e.st === 'fade' || e.st === 'show') continue;
    if (!rectsOverlap(e, p)) continue;
    const f = FOES[e.type], hot = f.spiky || (e.type === 'ant' && e.hot > 0);
    if (p.dashT > 0) { const n = pw(g, 'comet'); if (n && G.dashHit && !G.dashHit.includes(e.id)) { G.dashHit.push(e.id); hitFoe(g, e, { dmg: baseDmg(g) * (1 + 2 * n), big: true, how: 'dash' }); } continue; }
    if (p.vy > 30 && bottom0 <= e.y + Math.max(7, e.h * 0.5) && !hot && G.inv < 0.9) { stomp(g, e); continue; }
    if (e.stun > 0 || e.st === 'stuck') continue;
    hurt(g, 1, { dir: sign(mid(p) - mid(e)) || 1 });
  }
  if (G.foes.some((e) => e.dead)) G.foes = G.foes.filter((e) => !e.dead);
  // 보스
  const b = G.boss;
  if (b && !b.dead) {
    if (!G.locked && p.x > 2.6 * T && p.x < W - 3.6 * T && p.y > 1.5 * T) lock(g, true);
    if (G.locked === 'on') {
      G.fightT += DT; if (b.stT > 0) b.stT -= DT; stepBoss(g, b);
      if (b.shT > 0) { b.shT -= DT; if (b.shT <= 0 && b.phase === 3) { b.shield = 4; emit(g, 'regrow', { x: mid(b), y: midY(b) }); } }
      if (!b.hide && !b.dead && rectsOverlap({ x: b.x + 4, y: b.y + 4, w: b.w - 8, h: b.h - 5 }, p)) {
        if (p.dashT > 0) { const n = pw(g, 'comet'); if (n && G.dashHit && !G.dashHit.includes('b')) { G.dashHit.push('b'); hitBoss(g, { dmg: baseDmg(g) * (1 + 2 * n), big: true }); } } else if (b.open > 0) { if (p.vy > 30 && bottom0 <= b.y + 16 && !(b.stT > 0)) { b.stT = 0.45; hitBoss(g, { dmg: baseDmg(g) * 4, big: true, x: mid(p), y: b.y + 4 }); bounceUp(g, 330); emit(g, 'stomp', { x: mid(p), y: b.y }); } } else if (b.st !== 'intro') hurt(g, 1, { dir: sign(mid(p) - mid(b)) || 1 });
      }
    }
  }
  if (g.scene === 'play' || g.scene === 'dead') { stepEshots(g, inp); stepGear(g, inp); stepDrops(g); }
  if (g.scene !== 'play') return;
  for (const it of G.items) if (rectsOverlap(pickRect(it), p)) { it.gone = true; pickup(g, it); }
  G.items = G.items.filter((i) => !i.gone);
  if (def.save) {
    const on = rectsOverlap({ x: def.save.c * T - 4, y: def.save.r * T - 8, w: 24, h: 24 }, p);
    if (on && !G.here) { G.here = true; g.S.saveRoom = def.id; G.hp = maxHp(g); emit(g, 'stone', { x: def.save.c * T + 8, y: def.save.r * T }); emit(g, 'save'); }
    if (!on && G.here && Math.abs(p.x - def.save.c * T) > 60) G.here = false;
    G.atStone = on;
  }
  if (g.tr) { stepTrial(g, inp); p.x = clamp(p.x, T, W - T - p.w); return; }
  const side = exitSide(p);
  if (side && g.scene === 'play') {
    if (def.doors[side]) loadRoom(g, neighborId(def, side), OPP[side], { p, hp: G.hp, inv: Math.max(G.inv, 0.5), ready: G.ready, kills: G.kills });
    else { p.x = clamp(p.x, 0, W - p.w); p.y = clamp(p.y, 0, H - p.h); }
  }
}
export function waterTop(g, x, y) { const c = Math.floor(x / T); let r = Math.floor(y / T); while (r > 0 && tileAt(g.G.room, c, r - 1) === TILE.WATER) r--; return tileAt(g.G.room, c, r) === TILE.WATER ? r * T + 3 : y; }
function bounceUp(g, v) { const p = g.G.p; p.vy = -v; p.onGround = false; p.doubleUsed = false; p.dashUsed = false; p.pounding = false; g.G.spring = 0.16; }
function stomp(g, e) {
  const { G } = g, p = G.p, was = p.pounding;
  emit(g, 'stomp', { x: mid(p), y: e.y }); e.stT = 0.25;
  bounceUp(g, e.type === 'snail' || e.type === 'crane' ? 460 : 320);
  G.inv = Math.max(G.inv, 0.12);
  if (e.type === 'snail' && !was && e.hp > 3) { e.st = 'hide'; e.k = e.k0 = 1.5; }
  hitFoe(g, e, { dmg: baseDmg(g) * (was ? 5 : 2.5), big: was, how: was ? 'pound' : 'stomp' });
}
function slam(g) { // 내려찍기: 옆으로 충격이 퍼져 땅의 적을 뒤집는다
  const { G } = g, p = G.p, y = p.y + p.h;
  emit(g, 'slam', { x: mid(p), y });
  for (const e of G.foes) if (!e.dead && Math.abs(mid(e) - mid(p)) < 50 + e.w / 2 && Math.abs(e.y + e.h - y) < 14) hitFoe(g, e, { dmg: baseDmg(g) * 3, big: true, how: 'pound' });
}

// ── 길잡이: 지금 능력으로 다음 목표까지 가는 문 ────────────
const GOALS = [['climb', '0,3', '이끼 장갑을 찾자'], ['b1', '4,2', '가시두꺼비 왕을 만나자'], ['dash', '1,7', '바람 신을 찾자'], ['b2', '3,6', '수정박쥐 여왕을 만나자'], ['swim', '6,5', '물방울 숨을 찾자'], ['b3', '8,6', '물뱀 무랑을 만나자'], ['fire', '7,4', '불씨 구슬을 찾자'], ['b4', '9,3', '풀무 거인을 만나자'], ['b5', '10,0', '회오리매를 만나자'], ['b6', '4,1', '별 심장으로 가자']];
export function goalOf(S) { return GOALS.find(([k]) => (k[0] === 'b' ? !S.bosses.includes(Number(k[1])) || (k !== 'b6' && BOSSES[Number(k[1])].reward.item && !S.got.includes(BOSSES[Number(k[1])].reward.item)) : !S.ab[k])) || null; }
export function route(S, from, to) {
  const pass = (side, d) => { if (d.type === '-') return true; if (d.type === 'b') return S.bosses.includes(d.boss); const n = GATE_NEED[d.type]; if ((d.type === 'w' || d.type === 'd') && side === 'B') return true; return n === 'key' ? S.key : !!S.ab[n]; };
  const prev = new Map([[from, null]]), q = [from];
  while (q.length) {
    const id = q.shift(); if (id === to) break;
    const def = ROOM_BY_ID.get(id);
    for (const [side, d] of Object.entries(def.doors)) { const n = neighborId(def, side); if (!prev.has(n) && ROOM_BY_ID.has(n) && pass(side, d)) { prev.set(n, [id, side]); q.push(n); } }
  }
  if (!prev.has(to)) return null;
  let at = to, side = null, far = 0; while (prev.get(at)) { [at, side] = prev.get(at); far++; }
  return { side, far };
}
export function guide(S, room) { const goal = goalOf(S); if (!goal) return null; const r = route(S, room, goal[1]); return { text: goal[2], room: goal[1], side: r && r.side, far: r ? r.far : -1 }; }

// ── 별우물 시련 ─────────────────────────────────
// 열여덟 밤. 지역마다 세 밤이고 셋째 밤은 보스다. 밤을 넘기면 힘 셋 가운데 하나를 고른다.
export const NIGHTS = 18;
const LAYOUT = [
  [[11, 4, 8], [11, 21, 25], [8, 12, 17]], [[11, 10, 19], [8, 3, 7], [8, 22, 26]], [[12, 3, 6], [10, 8, 11], [8, 13, 16], [10, 18, 21], [12, 23, 26]], [[11, 3, 7], [11, 12, 17], [11, 22, 26]],
];
// 밤마다 물결(파도) 목록. 처음 나오는 적은 혼자 나온다.
export const WAVES = [
  [['snail'], ['frog', 'snail'], ['bee', 'snail']], [['plant', 'frog'], ['bee', 'bee', 'snail'], ['plant', 'frog', 'bee', 'frog']], 'boss',
  [['crab'], ['jumper', 'crab'], ['jumper', 'jumper', 'bee']], [['crystal', 'crab'], ['jumper', 'crystal', 'bee'], ['crab', 'crab', 'crystal', 'jumper']], 'boss',
  [['dart', 'dart'], ['octo', 'dart'], ['octo', 'octo', 'mine']], [['mine', 'crab', 'mine', 'dart'], ['octo', 'octo', 'jumper'], ['octo', 'jumper', 'mine', 'dart', 'crab']], 'boss',
  [['ant', 'ant'], ['ember', 'ant', 'ant'], ['ember', 'ember', 'ant', 'crab']], [['lizard'], ['ember', 'ember', 'crystal', 'ant'], ['lizard', 'ember', 'ant', 'ant']], 'boss',
  [['eagle', 'eagle'], ['hopper', 'hopper', 'eagle'], ['crane', 'hopper', 'eagle']], [['crane', 'crane', 'crab'], ['hopper', 'hopper', 'eagle', 'crystal'], ['crane', 'eagle', 'lizard', 'hopper']], 'boss',
  [['shade', 'shade'], ['keeper', 'ant', 'shade'], ['shade', 'eagle', 'keeper', 'hopper']], [['keeper', 'lizard', 'shade'], ['shade', 'shade', 'crane', 'ember', 'keeper'], ['lizard', 'lizard', 'shade', 'eagle', 'keeper']], 'boss',
];
export const TWISTS = { meteor: '별똥별이 떨어지는 밤', gale: '바람이 센 밤', swarm: '벌 떼가 끼어드는 밤', gold: '점수가 두 배인 밤' };
const BOSS_HP = [0, 80, 125, 175, 250, 330, 460];
function arena(zoneNo, night, boss, pick) {
  const g = Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (_, c) => (r === 0 || r >= 15 || c === 0 || c === COLS - 1 ? '#' : '.')));
  const gear = [], add = (kind, c, r, o) => gear.push({ kind, c, r, ...o }), plats = boss ? [[11, 4, 8], [11, 21, 25]] : LAYOUT[pick % LAYOUT.length];
  for (const [r, a, b] of plats) for (let c = a; c <= b; c++) g[r][c] = '-';
  if (!boss) {
    if (zoneNo === 1) { add('mush', 2, 14); add('mush', 27, 14); } else if (zoneNo === 2) for (const c of [6, 14, 23]) { add('icicle', c, 1); } else if (zoneNo === 3) { for (let r = 13; r <= 14; r++) for (let c = 1; c < COLS - 1; c++) g[r][c] = c >= 11 && c <= 18 ? '~' : '#'; for (let c = 11; c <= 18; c++) { g[15][c] = '~'; for (let r = 11; r <= 12; r++) if (g[r][c] === '-') g[r][c] = '.'; } } else if (zoneNo === 4) { add('vent', 9, 14); add('vent', 20, 14); } else if (zoneNo === 5) { add('updraft', 2, 14); add('updraft', 27, 14); } else { for (const row of g) for (let c = 0; c < COLS; c++) if (row[c] === '-') row[c] = '.'; for (const [r, a, b] of plats) add('blink', a, r, { n: b - a + 1 }); }
    if (zoneNo !== 3) for (const c of [12, 17]) add('pot', c, 14);
  }
  return { id: `trial${night}`, x: pick, y: night, zone: zoneNo, doors: {}, save: null, items: [], enemies: [], gear, tiles: g.map((r) => r.join('')).join('') };
}
export function startTrial(seed, opt = {}) {
  const S = { ab: { climb: true, dash: true, double: true, swim: true, pound: true, fire: true }, key: false, bosses: [], got: [], maxHp: 6, shot: 0, worn: [], broken: {}, visited: [], time: 0, deaths: 0, fails: {}, stars: {}, dust: 0 };
  const g = newGame(S, seed);
  g.mode = 'trial'; g.tr = { night: 0, wave: 0, pw: {}, score: 0, combo: 0, comboT: 0, best: 0, kills: 0, hurts: 0, rest: 0, twist: null, cards: [], seed, daily: !!opt.daily, day: opt.day || '', won: false };
  const r = opt.run; // 저장해 둔 밤의 첫머리에서 잇는다
  if (r) { Object.assign(g.tr, { pw: { ...r.pw }, score: r.score, kills: r.kills, best: r.best, time: r.time }); g.rs = r.rs; startNight(g, r.night); g.G.hp = Math.min(maxHp(g), r.hp); g.S.time = r.time || 0; return g; }
  startNight(g, opt.from || 0);
  return g;
}
export const runOf = (g) => ({ seed: g.tr.seed, daily: g.tr.daily, day: g.tr.day, night: g.tr.night, pw: { ...g.tr.pw }, score: g.tr.score, kills: g.tr.kills, best: g.tr.best, hp: g.G.hp, rs: g.tr.rs0, time: g.S.time });
function startNight(g, n) {
  g.tr.rs0 = g.rs;
  const tr = g.tr, zoneNo = Math.floor(n / 3) + 1, boss = WAVES[n] === 'boss', keep = g.G, def = arena(zoneNo, n, boss, Math.floor(rnd(g) * 99));
  const G = freshRoom(def, buildTiles(def, {}), { x: 14 * T + 3, y: (zoneNo === 3 && !boss ? 11 : 15) * T - P.h - 0.01 });
  if (zoneNo === 3 && !boss) { G.p.x = 5 * T; G.p.y = 13 * T - P.h - 0.01; G.safe = { x: G.p.x, y: G.p.y }; }
  G.gear = makeGear(def.gear, g.S, def.id); G.zoneNew = !keep || keep.def.zone !== zoneNo;
  g.G = G; G.hp = keep ? Math.min(maxHp(g), keep.hp + 1) : maxHp(g); G.kills = keep ? keep.kills : 0; if (keep) G.p.facing = keep.p.facing;
  G.slow = 0.88 + n * 0.012;
  tr.night = n; tr.wave = 0; tr.rest = 1.1; tr.hurts = 0; tr.k = 0; tr.late = 0;
  const T4 = Object.keys(TWISTS); tr.twist = n >= 4 && n % 3 === 1 ? T4[Math.floor(rnd(g) * T4.length) % T4.length] : null;
  if (boss) { G.boss = makeBoss(g, zoneNo, BOSSES[zoneNo], BOSS_HP[zoneNo]); G.p.x = 90; G.p.facing = 1; G.locked = 'on'; G.fightT = 0; }
  g.scene = 'play';
  emit(g, 'room', { id: def.id, zone: zoneNo, fresh: G.zoneNew }); emit(g, 'night', { n: n + 1, boss: boss ? BOSSES[zoneNo].name : '', twist: tr.twist });
}
function spots(g, type) { // 주인공에게서 떨어진 자리
  const { G } = g, p = G.p, kind = FOES[type].kind, room = G.room;
  for (let i = 0; i < 40; i++) {
    const c = 2 + Math.floor(rnd(g) * (COLS - 4)), x = c * T + 8;
    if (Math.abs(x - mid(p)) < 90) continue;
    if (kind === 'wet') { if (tileAt(room, c, 14) === TILE.WATER) return [x, 14 * T + 8]; continue; }
    if (kind === 'air') return [x, (type === 'crane' ? 6 : 4) * T + 8 + rnd(g) * 24];
    for (let r = 6; r < 16; r++) if (isSolid(tileAt(room, c, r)) && !isSolid(tileAt(room, c, r - 1)) && tileAt(room, c, r) === TILE.ROCK && tileAt(room, c, r - 1) !== TILE.WATER) return [x, r * T];
  }
  return kind === 'wet' ? [15 * T, 14 * T + 8] : [mid(p) < W / 2 ? W - 60 : 60, kind === 'air' ? 80 : (tileAt(room, 4, 13) === TILE.ROCK ? 13 : 15) * T];
}
function stepTrial(g) {
  const { G, tr } = g, w = WAVES[tr.night];
  tr.k += DT;
  if (tr.comboT > 0) { tr.comboT -= DT; if (tr.comboT <= 0) tr.combo = 0; }
  for (const s of G.spawns) { s.t -= DT; if (s.t <= 0) { s.done = true; G.foes.push(makeFoe(g, s.type, s.x, s.y, 1 + tr.night * 0.13)); emit(g, 'spawn', { x: s.x, y: s.y - 8 }); } }
  G.spawns = G.spawns.filter((s) => !s.done);
  if (tr.twist === 'gale' && Math.floor(tr.k / 4) % 2) G.wind = Math.floor(tr.k / 8) % 2 ? 46 : -46;
  if (tr.twist === 'meteor' && Math.floor(tr.k / 2.6) !== Math.floor((tr.k - DT) / 2.6)) for (let i = 0; i < 2; i++) shot(g, 'star', 30 + rnd(g) * (W - 60), 18, 0, 200, { wait: 0.8, r: 5 });
  // 한 밤을 오래 끌면 별똥별이 주인공을 따라 떨어진다
  const late = tr.k - (w === 'boss' ? 75 : 38); if (late > 0 && Math.floor(tr.k / 1.5) !== Math.floor((tr.k - DT) / 1.5)) { if (!tr.late) emit(g, 'late'); tr.late = 1; for (let i = 0; i <= Math.min(5, Math.floor(late / 14)); i++) shot(g, 'star', clamp(mid(G.p) + (i ? (i % 2 ? 1 : -1) * 34 * Math.ceil(i / 2) : 0), 20, W - 20), 18, 0, 230, { wait: 0.7, r: 5 }); }
  const clear = !G.foes.length && !G.spawns.length;
  if (w === 'boss') { if (G.boss.dead) { tr.rest -= DT; if (tr.rest < -0.9) nightDone(g); } return; }
  if (!clear) return;
  tr.rest -= DT;
  if (tr.rest > 0) return;
  if (tr.wave >= w.length) { nightDone(g); return; }
  const list = [...w[tr.wave]]; if (tr.twist === 'swarm') list.push('bee');
  for (const [i, type] of list.entries()) { const [x, y] = spots(g, type); G.spawns.push({ type, x, y, t: 0.75 + i * 0.3 }); }
  tr.wave++; tr.rest = 0.55; emit(g, 'wave', { n: tr.wave, of: w.length });
}
function nightDone(g) {
  const { tr } = g;
  const bonus = 100 + tr.night * 20 + (tr.hurts ? 0 : 150) + Math.max(0, Math.round(60 - tr.k) * 2);
  tr.score += bonus; tr.bonus = bonus; tr.clean = !tr.hurts;
  emit(g, 'nightDone', { bonus, clean: tr.clean });
  if (tr.night + 1 >= NIGHTS) { tr.won = true; endTrial(g); return; }
  const pool = POWERS.filter((p) => !p.story && (tr.pw[p.id] || 0) < p.max && (p.id !== 'heal' || g.G.hp <= maxHp(g) * 0.6)); tr.cards = [];
  while (tr.cards.length < 3 && pool.length) tr.cards.push(pool.splice(Math.floor(rnd(g) * pool.length), 1)[0].id);
  g.scene = 'pick'; emit(g, 'pick');
}
export function pickCard(g, i) {
  const { tr } = g, id = tr.cards[i];
  if (g.scene !== 'pick' || !id) return false;
  if (id === 'heal') g.G.hp = maxHp(g); else tr.pw[id] = (tr.pw[id] || 0) + 1;
  if (id === 'clay') g.G.hp += 2;
  tr.cards = []; startNight(g, tr.night + 1);
  return true;
}
function endTrial(g) { g.scene = 'over'; emit(g, 'over', { won: g.tr.won, night: g.tr.night + 1, score: g.tr.score }); }

// 앞일을 미리 돌려 볼 수 있게 상태를 베낀다(봇·시험용)
export function fork(g) {
  const c = (o) => ({ ...o }), { G, S, tr } = g;
  return { ...g, ev: [], S: { ...S, got: [...S.got], visited: S.visited, bosses: [...S.bosses], stars: { ...S.stars }, fails: { ...S.fails }, ab: { ...S.ab }, broken: { ...S.broken } }, tr: tr && { ...tr, pw: { ...tr.pw } },
    G: { ...G, room: { tiles: G.room.tiles.slice() }, p: c(G.p), items: G.items.map(c), foes: G.foes.map(c), boss: G.boss && c(G.boss), shots: G.shots.map((s) => ({ ...s, hits: [...s.hits] })), eshots: G.eshots.map(c), zones: G.zones.map(c), drops: G.drops.map(c), gear: G.gear.map((q) => (q.hit ? { ...q, hit: [...q.hit] } : { ...q })), spawns: G.spawns.map(c), dashHit: G.dashHit ? [...G.dashHit] : null } };
}
export { ROOMS, ROOM_BY_ID, FOES };
