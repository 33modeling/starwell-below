// 별우물 아래 — 장면을 잇고, 규칙(sim.js)이 알린 일을 그림·소리·저장으로 옮긴다.
import { T, W, H, COLS, ROWS, DT, TILE, makePlayer } from './physics.js';
import { ROOM_BY_ID, ROOMS, buildTiles, savePoint } from './world.js';
import { ZONES, BOSSES, ABILITIES, KEY_ITEM } from './worldspec.js';
import * as sim from './sim.js';
import { FOES, FLOOR, mid, midY } from './actors.js';
import { createInput } from './input.js';
import { newSave, loadSave, writeSave, clearSave, loadOptions, writeOptions, loadTrial, writeTrial } from './save.js';
import { play as sound, unlock, setSound, setMusic, music, hush } from './audio.js';
import * as art from './art.js';
import { canvas, calm, hasArt, loadArt, light, drawVignette, paintBackdrop, rockColor } from './scene.js';
import * as fx from './fx.js';
import { createUI, abilityDots, nightName, clockText } from './ui.js';

const params = new URLSearchParams(location.search), MANUAL = params.has('manual');
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const stage = $('stage'), cv = $('game'), ctx = cv.getContext('2d');
// 놀이 그림은 480×272 한 장에 점그림으로 그리고, 보이는 만큼 잘라 정수 배로 키워 옮긴다.
const world = canvas(W, H), wc = world.getContext('2d'), before = canvas(W, H), bc = before.getContext('2d');
wc.imageSmoothingEnabled = false;
const back = Object.assign(document.createElement('canvas'), { id: 'backdrop', width: 2, height: 2 });
back.setAttribute('aria-hidden', 'true'); document.body.prepend(back);

const input = createInput(window), opts = loadOptions(), rec = loadTrial();
input.bindMouse(cv); input.bindPad($('padzone'), $('ring'), $('knob')); input.bindTouch($('acts'));
setSound(opts.sound); setMusic(opts.music);
const TOTAL = { hp: ROOMS.reduce((n, r) => n + r.items.filter((i) => i.kind === 'hp').length, 0) + BOSSES.filter((b) => b && b.reward.kind === 'hp').length, shot: ROOMS.reduce((n, r) => n + r.items.filter((i) => i.kind === 'shot').length, 0), chest: ROOMS.filter((r) => r.gear?.some((q) => q.kind === 'chest')).length };
const DUST = [null, '#9a8a62', '#9c8bd6', '#8cc0d0', '#c08a64', '#c4e2da', '#b8a67c'];

let g = null;            // 규칙 상태(sim.js). 첫 화면에서는 null
let scene = 'title';     // title·play·map·stone·pause. 놀이 안의 장면은 g.scene
let clock = 0, stop = 0, shake = 0, fade = 0, slide = null, homeT = 0, hint = 0;
const pose = { foot: 0 };
const touchy = () => document.body.classList.contains('touch');

// ── 보이는 자리 ─────────────────────────────────
// 가로 화면은 방 전체, 세로 화면은 주인공을 따라가며 크게 보인다(보스와 시련은 조금 더 넓게).
const view = { w: W, h: H, x: 0, k: 1, tall: false, bw: W, bh: H };
function measure() { view.bw = stage.clientWidth || W; view.bh = stage.clientHeight || H; view.tall = view.bh / view.bw > 0.7; }
function fit() {
  const wide = g && (g.tr || g.G.def.boss), base = view.tall ? (wide ? 372 : 300) : clamp(Math.round(H * view.bw / view.bh), 300, W);
  view.w = base; view.h = view.tall ? Math.round(base * view.bh / view.bw) : H;
  const k = clamp(Math.ceil(view.bw * (window.devicePixelRatio || 1) / base - 0.02), 1, 5);
  if (view.k !== k || cv.width !== view.w * k || cv.height !== view.h * k) { view.k = k; cv.width = view.w * k; cv.height = view.h * k; }
}
function follow(snap) {
  if (!g || view.w >= W) { view.x = 0; return; }
  const { G } = g, p = G.p, b = G.boss, reach = view.w / 2 - 44; let to = mid(p) + p.facing * 24;
  if (b && !b.dead && G.locked === 'on') to = clamp((mid(p) + (b.hide && b.ax ? b.ax : mid(b))) / 2, mid(p) - reach, mid(p) + reach);
  else if (g.tr && G.foes.length) to = mid(p) + clamp((G.foes.reduce((n, e) => n + mid(e), 0) / G.foes.length - mid(p)) * 0.4, -80, 80);
  to = clamp(to - view.w / 2, 0, W - view.w); view.x = snap ? to : view.x + (to - view.x) * 0.11;
}
new ResizeObserver(() => { measure(); fit(); follow(true); if (MANUAL) draw(); }).observe(stage);

// ── 방 그림 ─────────────────────────────────────
const rock = { G: null, ver: -1, art: false, cv: null };
function tilesNow() {
  const { G } = g;
  if (rock.G !== G || rock.ver !== G.ver || rock.art !== hasArt()) {
    const t = G.room.tiles.slice(); for (const q of G.gear) if (q.kind === 'blink') for (let i = 0; i < q.n; i++) t[q.r * COLS + q.c + i] = TILE.EMPTY; // 깜빡이 발판은 따로 그린다
    Object.assign(rock, { G, ver: G.ver, art: hasArt(), cv: art.renderTiles(G.def, t) });
  }
  return rock.cv;
}
const itemColor = (it) => (it.kind === 'ability' ? sim.ABIL[it.id].color : it.kind === 'key' ? KEY_ITEM.color : it.kind === 'heart' ? '#ffd86b' : null);
function paintWorld() {
  const { G } = g, { def, p } = G, z = def.zone, dead = g.scene === 'dead';
  art.drawBackground(wc, z, clock, def.x * 13 + def.y * 7, { rx: def.x, ry: def.y, x: p.x, y: p.y, lamps: g.S.cleared });
  light(wc, mid(p), p.y + 10, 58, '#ffe9b8', 0.14);
  wc.drawImage(tilesNow(), 0, 0);
  if (def.save) art.drawSave(wc, def.save, clock, G.here || g.S.saveRoom === def.id, z);
  for (const q of G.gear) art.drawGear(wc, q, clock);
  for (const it of G.items) art.drawItem(wc, it, clock, itemColor(it));
  for (const o of G.drops) art.drawDrop(wc, o, clock);
  art.drawWater(wc, G.room.tiles, clock, false);
  fx.drawCels(wc, art.cel, true);
  for (const e of G.foes) art.drawFoe(wc, e, clock, z);
  if (G.boss && !G.boss.dead && (G.locked === 'on' || G.boss.st === 'intro')) art.drawBoss(wc, G.boss, clock);
  for (const s of G.spawns) art.drawSpawn(wc, s, clock);
  for (const q of G.zones) art.drawZone(wc, q, clock);
  art.drawHero(wc, G, clock, sim.ABIL && ABILITIES.filter((a) => g.S.ab[a.id]).length, g.scene);
  for (const s of G.shots) art.drawShot(wc, s, clock);
  for (const s of G.eshots) art.drawEshot(wc, s, clock);
  art.drawWater(wc, G.room.tiles, clock, true);
  fx.drawCels(wc, art.cel, false); fx.drawFx(wc); fx.drawNums(wc);
  if (G.blow) wind(G.blow);
  if (!dead) doorSign();
  if (!view.tall) drawVignette(wc);
}
function wind(v) { wc.fillStyle = 'rgba(226,255,246,.5)'; for (let i = 0; i < 12; i++) { const y = 30 + i * 17 + (i * 37) % 11, x = ((clock * v * 5 * (1 + (i % 3) * 0.3) + i * 97) % (W + 60) + W + 60) % (W + 60) - 30; wc.fillRect(x | 0, y, 16 + (i % 4) * 8, 1); } }
// 다음에 갈 문 위에서 까딱이는 화살표
let way = null, wayKey = '';
function doorSign() {
  if (g.tr || !way?.side || !opts.guide || g.G.locked === 'on') return;
  const d = g.G.def.doors[way.side], b = calm ? 0 : Math.round(Math.sin(clock * 5) * 2), s = way.side; if (!d) return;
  const [x, y] = s === 'L' ? [13 - b, (d.high ? 7 : 13) * T] : s === 'R' ? [W - 14 + b, (d.high ? 7 : 13) * T] : [(d.col + 1.5) * T, s === 'T' ? 13 - b : FLOOR - 9 + b];
  for (const [c, n] of [['#3a2404', 1], ['#ffd86b', 0]]) { wc.fillStyle = c; for (let i = -n; i <= 5 + n; i++) { const w = 5 + n - i; if (w < 0) continue; if (s === 'R') wc.fillRect(x + i - 3, Math.round(y) - w, 1, w * 2 + 1); else if (s === 'L') wc.fillRect(x - i + 3, Math.round(y) - w, 1, w * 2 + 1); else if (s === 'T') wc.fillRect(Math.round(x) - w, y - i + 3, w * 2 + 1, 1); else wc.fillRect(Math.round(x) - w, y + i - 3, w * 2 + 1, 1); } }
}
let demo = null;
function paintTitle() {
  const def = ROOM_BY_ID.get('1,2');
  if (!demo || demo.art !== hasArt()) { const at = savePoint(def); demo = { art: hasArt(), G: { p: Object.assign(makePlayer(at.x - 40, at.y), { onGround: true }), hitBy: 0, cd: 0, landT: 0, stride: 0, inv: 0, gather: 0, ready: true }, tiles: art.renderTiles(def, buildTiles(def, {})) }; }
  art.drawBackground(wc, 1, clock, 31, { rx: 1, ry: 2, x: W / 2 + (calm ? 0 : Math.sin(clock * 0.1) * 260), y: H / 2 });
  wc.drawImage(demo.tiles, 0, 0); art.drawSave(wc, def.save, clock, true, 1); art.drawHero(wc, demo.G, clock, 0, 'play');
  view.x = clamp(mid(demo.G.p) - view.w / 2 + 20, 0, W - view.w); if (!view.tall) drawVignette(wc);
}
function show(src, x, dx, dy) { // 방 그림을 보이는 자리에 맞춰 옮긴다
  const k = view.k, top = Math.round((view.h - H) * 0.42), sx = Math.round(x * k) / k;
  if (view.h > H) { const c = rockColor(g ? g.G.def.zone : 1); ctx.fillStyle = c; ctx.fillRect(Math.round(dx * k), Math.round(dy * k), view.w * k, view.h * k); }
  ctx.drawImage(src, sx, 0, view.w, H, Math.round(dx * k), Math.round((dy + top) * k), view.w * k, H * k);
}
function draw() {
  fit(); if (g) paintWorld(); else paintTitle();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  const sh = calm ? 0 : shake, ox = sh ? Math.round((Math.random() - 0.5) * sh) : 0, oy = sh ? Math.round((Math.random() - 0.5) * sh) : 0;
  if (sh) { ctx.fillStyle = '#0b0a12'; ctx.fillRect(0, 0, cv.width, cv.height); }
  if (slide) { const q = 1 - (1 - Math.min(1, slide.t / 0.2)) ** 2; show(before, slide.x, -slide.dx * q * view.w, -slide.dy * q * view.h); show(world, view.x, slide.dx * (1 - q) * view.w, slide.dy * (1 - q) * view.h); } else show(world, view.x, ox, oy);
  if (!g) return;
  ctx.setTransform(view.k, 0, 0, view.k, 0, 0);
  if (view.w < W && !slide) edges();
  if (fade > 0) { ctx.fillStyle = `rgba(8,6,14,${Math.min(1, fade * 4)})`; ctx.fillRect(0, 0, view.w, view.h); }
  if (g.scene === 'dead' && g.G.deadK > 0.7) { ctx.fillStyle = `rgba(8,6,14,${Math.min(1, (g.G.deadK - 0.7) * 2.4)})`; ctx.fillRect(0, 0, view.w, view.h); }
}
// 세로 화면: 화면 밖의 적과 날아오는 것을 가장자리에 알린다
function edges() {
  const { G } = g, top = Math.round((view.h - H) * 0.42), list = G.foes.filter((e) => e.st !== 'under').map((e) => [mid(e), midY(e), '#ff6b6b', 5]);
  if (G.boss && !G.boss.dead && G.locked === 'on') list.push([G.boss.hide && G.boss.ax ? G.boss.ax : mid(G.boss), clamp(midY(G.boss), 30, FLOOR - 20), '#ffd23a', 7]);
  for (const [x, y, c, n] of list) { const q = x - view.x, s = q < -4 ? -1 : q > view.w + 4 ? 1 : 0; if (!s) continue; const ex = s < 0 ? 3 : view.w - 3, ey = Math.round(y + top); for (const [col, m] of [['#1a0c14', 2], [c, 0]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ex + s * m, ey); ctx.lineTo(ex - s * (n + m), ey - n - m); ctx.lineTo(ex - s * (n + m), ey + n + m); ctx.fill(); } }
}

// ── 규칙이 알린 일 ────────────────────────────────
const zoneColor = () => ZONES[g.G.def.zone].color, dust = () => DUST[g.G.def.zone];
const big = (n) => { if (!calm) shake = Math.max(shake, n); }, hold = (n) => { stop = Math.max(stop, n); };
const BITS = { frog: ['#8fc23a', '#4f8a2a'], snail: ['#d98a5a', '#8a4a3a'], bee: ['#ffcf3a', '#3a2a20'], plant: ['#d8405a', '#4f9a4a'], crab: ['#6fd0ff', '#3a6fb0'], jumper: ['#e06a5a', '#8a2f3a'], octo: ['#a06ae0', '#5a3a98'], ant: ['#e0502a', '#7a2418'], hopper: ['#8fd06a', '#3f7a4a'], fish: ['#f06a4a', '#a83a3a'], dart: ['#8fd8f0', '#3f7fa0'], mine: ['#8a90a8', '#4a5068'] };
const ON = {
  room(e) { enter(e); },
  save() { if (!g.tr) writeSave(g.S); },
  hurt(e) { sound('hurt'); hold(6); big(5); fx.ring(e.x, e.y, 22, '#ff8aa4'); fx.spark(e.x, e.y, '#ff8aa4', 8, 150); fx.num(e.x, e.y - 10, `-${e.n}`, '#ff8aa4'); if (navigator.vibrate && touchy()) navigator.vibrate(30); },
  dead(e) { sound('dead'); hold(10); fx.ring(e.x, e.y, 40, '#ffffff', 0.5); music(null); },
  heal(e) { sound('heal'); fx.ring(e.x, e.y + 8, 18, '#ff9ab0', 0.4); },
  hit(e) { sound(e.big ? 'hitBig' : 'hit'); fx.spark(e.x, e.y, '#ffffff', e.big ? 9 : 5, e.big ? 190 : 120); fx.num(e.x, e.y - 6, Math.round(e.n * 10), e.big ? '#ffd23a' : '#ffffff', e.big); if (e.big) { fx.play('hitblue', e.x, e.y + 12, { n: 6, fps: 30 }); hold(e.boss ? 4 : 3); big(2); } else hold(1); },
  block(e) { sound('block'); fx.spark(e.x, e.y, '#bfe6ff', 5, 140); tipOnce('block', '막혔다! 뒤로 돌거나, 잠깐 쉬어 모은 큰 별빛으로 깬다.'); },
  crack(e) { sound('crack'); fx.chunks(e.x, e.y, ['#8fe0ff', '#ffffff', '#4a90c8'], 9); hold(4); big(3); },
  kill(e) {
    const own = art.framesOf(e.type, 'die'); sound('kill'); hold(3);
    if (own) fx.play(e.type, e.x, e.feet + (FOES[e.type].kind === 'air' && e.type !== 'keeper' ? 6 : 0), { an: 'die', n: own, fps: 16, flip: e.dir < 0, back: true, hold: 2 }); else fx.play('puff', e.x, e.y + 14, { n: 5, fps: 15 });
    fx.chunks(e.x, e.y, BITS[e.type] || [zoneColor(), '#ffffff'], e.big ? 12 : 8); fx.ring(e.x, e.y, 18, '#ffffff', 0.2);
  },
  boom(e) { sound('boom'); big(6); hold(3); fx.play('boom', e.x, e.y + 26, { n: 6, fps: 16 }); fx.ring(e.x, e.y, 42, '#ffb03a', 0.35); },
  regrow(e) { sound('regrow'); fx.ring(e.x, e.y, 16, '#8fe0ff', 0.3); },
  stomp(e) { sound('stomp'); hold(4); fx.dust(e.x, e.y + 4, 8, '#ffffff', 70); fx.ring(e.x, e.y + 2, 14, '#fff3a0', 0.22); tipOnce('stomp', '', true); },
  shoot(e) { sound(e.fire ? 'fire' : 'shoot', 0.03); fx.spark(e.x, e.y, e.fire ? '#ffb070' : '#fff6c0', 2, 60); done('shoot'); },
  shootBig(e) { sound('shootBig'); big(2); fx.ring(e.x, e.y, 16, '#ffe27a', 0.22); fx.spark(e.x, e.y, '#fff6c0', 8, 160); done('shoot'); done('big'); },
  ready() { sound('ready'); fx.spark(mid(g.G.p), g.G.p.y - 6, '#fff3a0', 5, 70); },
  break(e) { sound('break'); big(e.ice ? 2 : 4); if (e.ice) fx.chunks(e.x, e.y, ['#d6f6ff', '#8fd8f0', '#ffffff'], 14); hold(2); },
  chunk(e) { fx.chunks(e.x, e.y, [ZONES[g.G.def.zone].rock2, ZONES[g.G.def.zone].rock, dust()], 6); },
  tink(e) { sound('tink'); fx.spark(e.x, e.y, '#fff6c0', 3, 90); },
  fizz(e) { sound('fizz', 0.08); fx.spark(e.x, e.y, e.fire ? '#ffb070' : '#fff6c0', e.big ? 9 : 4, e.big ? 170 : 100); if (e.big) fx.play('burst', e.x, e.y + 10, { n: 6, fps: 26 }); },
  fizzE(e) { fx.spark(e.x, e.y, e.kind === 'fire' ? '#ff9a3a' : '#cfd8ff', 3, 70); },
  pop(e) { sound('pop'); fx.ring(e.x, e.y, 9, '#ffffff', 0.18); },
  crackle(e) { sound('crackle'); fx.chunks(e.x, e.y + 2, ['#b9a8ff', '#ffffff'], 3, 40); }, shatter(e) { sound('shatter'); big(3); fx.chunks(e.x, e.y, ['#b9a8ff', '#ece6ff', '#7f8cff'], 12); },
  pot(e) { sound('pot'); fx.chunks(e.x, e.y, ['#c98a5a', '#8f5638', '#ffd86b'], 9, 90); }, chest(e) { sound('chest'); fx.ring(e.x, e.y, 24, '#ffd86b', 0.45); fx.spark(e.x, e.y, '#ffe9a0', 12, 170); ui.say('보물 상자! 별가루가 쏟아진다'); },
  dust() { sound('dust', 0.03); },
  item(e) { fx.play('got', e.x, e.y + 14, { n: 4, fps: 12 }); fx.ring(e.x, e.y, 30, '#fff3b0', 0.5); fx.spark(e.x, e.y, '#fff3b0', 14, 170); hold(5); sound(['ability', 'key', 'heart'].includes(e.kind) ? 'big' : 'item'); if (e.kind === 'hp') ui.say(`체력 조각! 체력이 ${sim.maxHp(g)}칸이 되었다`); if (e.kind === 'shot') ui.say(`별빛이 세졌다! 이제 ${g.S.shot + 1}단계`); if (e.kind === 'heart') ending(); },
  stone(e) { sound('stone'); fx.ring(e.x, e.y + 4, 36, '#9ff0ff', 0.5); fx.spark(e.x, e.y, '#bff4ff', 10, 120); ui.say(touchy() ? '별돌에 기록했다. 체력이 가득 찼다.' : '별돌에 기록했다. ↑ 를 누르면 별돌을 연다.'); },
  land(e) { if (e.v > 150) { sound('land'); fx.dust(e.x, e.y, e.v > 330 ? 9 : 5, dust()); } }, jump(e) { sound('jump'); fx.dust(e.x, e.y, 4, dust(), 24); done('jump'); }, djump(e) { sound('djump'); fx.ring(e.x, e.y, 13, '#ffffff', 0.22); fx.dust(e.x, e.y, 5, '#ffffff', 40); },
  dash(e) { sound('dash'); fx.dust(e.x - e.dir * 8, e.y + 10, 6, '#e6f2ff', 40); }, pound() { sound('pound'); }, slam(e) { sound('slam'); big(4); hold(2); fx.dust(e.x, e.y, 14, dust(), 110); fx.ring(e.x, e.y - 2, 40, '#fff3a0', 0.28); },
  splash(e) { sound('splash'); fx.splash(e.x, e.y, e.me ? 12 : 9); }, choke() { sound('choke', 0.4); ui.say('숨이 막힌다! 깊은 물은 아직 못 들어간다.'); }, spring(e) { sound('spring'); fx.dust(e.x, e.y - 12, 8, '#ff9a8a', 60); }, pillar(e) { if (Math.abs(e.x - mid(g.G.p)) < 230) sound('pillar', 0.2); },
  hop(e) { sound('hop', 0.12); fx.dust(e.x, e.y, 3, dust()); }, thud(e) { sound('thud', 0.1); fx.dust(e.x, e.y, 6, dust(), 50); }, whoosh() { sound('whoosh', 0.12); }, bite() { sound('bite'); }, spit() { sound('spit', 0.08); }, puff(e) { sound('puff', 0.12); fx.dust(e.x, e.y, 6, '#b89ae8', 50); }, fuse() { sound('fuse', 0.3); }, crash(e) { sound('crash'); big(5); fx.chunks(e.x, e.y, [dust(), ZONES[g.G.def.zone].rock2], 10); },
  flame() { sound('flame', 0.12); }, gust(e) { sound('gust', 0.3); fx.dust(e.x, e.y, 10, '#e6fff6', 120); }, slash() { sound('slash', 0.08); }, fade(e) { sound('fade', 0.1); fx.play('void', e.x, e.y + 16, { n: 7, fps: 22 }); }, chime() { sound('chime', 0.1); }, jet() { sound('jet', 0.2); big(2); }, beam() { sound('beam', 0.2); big(3); },
  quake(e) { sound('quake', 0.12); big(e.n); fx.dust(e.x, e.y, 14, dust(), 130); fx.play('smoke', e.x, e.y + 4, { n: 8, fps: 18 }); },
  tell() { sound('tell', 0.1); }, open(e) { sound('open', 0.1); fx.ring(e.x, e.y + 10, 24, '#ffe14a', 0.3); tipOnce('open', '빈틈이다! 지금 맞히면 더 아프고, 밟아도 된다.'); }, rage(e) { sound('rage'); big(5); fx.ring(e.x, e.y, 60, '#ff6b6b', 0.6); ui.say('보스가 거세졌다!'); }, phase() { sound('rage'); },
  bossIn(e) { sound('bossIn'); music('boss'); big(4); ui.banner(e.name, bossTip(e.id), BOSSES[e.id].color, 2.4); },
  bossDown(e) { sound('bossDown'); hold(26); big(9); music(null); fx.play(`boss${e.id}`, e.x, e.feet + 2, { an: 'die', n: art.framesOf(`boss${e.id}`, 'die') || 1, fps: 11, flip: e.dir < 0, back: true, hold: 6 }); for (const r of [60, 42, 26]) fx.ring(e.x, e.y, r, r > 50 ? '#ffffff' : BOSSES[e.id].color, 0.7); fx.chunks(e.x, e.y, [BOSSES[e.id].color, '#ffffff', '#ffe27a'], 24, 190); },
  stars(e) { sound('stars'); ui.banner('★'.repeat(e.n) + '☆'.repeat(3 - e.n), `${clockText(e.time)} · ${e.hurts ? `${e.hurts}번 다침` : '한 번도 안 다침!'}`, '#ffd86b', 3.4); if (g.G.rematch) homeT = 4; else setTimeout(() => g && !g.tr && g.G.locked === 'done' && music(String(g.G.def.zone)), 1500); },
  night(e) { sound('night'); ui.banner(nightName(e.n), e.boss || (e.twist ? sim.TWISTS[e.twist] : ZONES[g.G.def.zone].name), zoneColor(), 1.8); music(e.boss ? 'boss' : String(g.G.def.zone)); rec.run = sim.runOf(g); writeTrial(rec); },
  wave() { sound('wave'); }, spawn(e) { sound('spawn', 0.1); fx.ring(e.x, e.y, 16, '#ffe27a', 0.25); }, late() { ui.say('밤이 길어진다. 별똥별이 떨어진다!'); },
  nightDone(e) { sound('stars'); if (e.clean) ui.say('한 번도 안 다쳤다!'); }, pick() { ui.pick(g.tr, g.G.hp, sim.maxHp(g)); input.drop(); }, over(e) { trialOver(e); },
};
const bossTip = (id) => ['', '크게 뛰어 떨어진 뒤가 빈틈이다', '내리꽂은 뒤 바닥에 있을 때 노린다', '물줄기는 뛰거나 낮게 피한다', '돌진을 벽까지 유인한다', '낮게 스치면 뛰어넘는다', '방패 별부터 깨뜨린다'][id];
function drain() { for (const e of g.ev.splice(0)) ON[e.t]?.(e); }

// 처음 만난 적은 한 번만 알려 준다
function seen(k) { const s = g.S.seen; if (s.includes(k)) return true; s.push(k); return false; }
function tipOnce(k, text, quiet) { if (g.tr || seen(`t:${k}`) || quiet) return; ui.say(text, 4); }
function meet() { if (g.tr) return; const e = g.G.foes.find((x) => !g.S.seen.includes(x.type)); if (e) { seen(e.type); ui.say(`${FOES[e.type].name} — ${FOES[e.type].tip}`, 5); } }

// ── 길잡이 한 줄 ─────────────────────────────────
// 첫 방에서는 조작을 하나씩, 그다음에는 갈 곳을 보여 준다.
const LESSON = [['walk', '← → 로 걷는다', '왼쪽을 누른 채 옆으로 밀면 걷는다'], ['jump', 'Z 나 스페이스로 뛴다', '점프를 눌러 뛴다'], ['shoot', 'X 로 별빛을 쏜다', '쏘기를 눌러 별빛을 쏜다'], ['big', '잠깐 쉬면 새싹이 빛난다. 그때 쏘면 큰 별빛!', '잠깐 쉬면 새싹이 빛난다. 그때 쏘면 큰 별빛!']];
function done(k) { if (g && !g.tr && LESSON[hint]?.[0] === k) { g.S.seen.push(`h:${k}`); while (hint < LESSON.length && g.S.seen.includes(`h:${LESSON[hint][0]}`)) hint++; } }
function guideNow() {
  if (g.tr) { const n = sim.WAVES[g.tr.night]; return { text: n === 'boss' ? nightName(g.tr.night + 1) : `${nightName(g.tr.night + 1)} · 물결 ${Math.min(n.length, Math.max(1, g.tr.wave))}/${n.length}${g.G.foes.length ? ` · 남은 적 ${g.G.foes.length}` : ''}` }; }
  if (g.G.locked === 'on') return null;
  if (hint < LESSON.length) return { text: LESSON[hint][touchy() ? 2 : 1] };
  const key = `${g.G.def.id}|${g.S.got.length}|${g.S.bosses.length}`; if (key !== wayKey) { wayKey = key; way = sim.guide(g.S, g.G.def.id); }
  return opts.guide && way ? way : null;
}
function hud() {
  const { G, S, tr } = g, b = G.boss;
  ui.hud({ hp: G.hp, max: sim.maxHp(g), abs: tr ? [] : abilityDots(S, G.p), key: S.key, purse: tr ? `${tr.score.toLocaleString()}점${tr.combo > 1 ? ` · ${tr.combo}연속 ×${Math.min(8, 1 + Math.floor(tr.combo / 4))}` : ''}` : `별가루 ${S.dust}`, guide: guideNow(), boss: b && !b.dead && G.locked === 'on' ? { name: b.name, hp: b.hp, max: b.max, color: b.color } : null });
  ui.stoneHint(!tr && !!G.atStone && scene === 'play');
  const m = g.scene === 'msg' ? g.msg : null; if (m !== ui.gained) { ui.gained = m; ui.gain(m, () => { if (g?.msg === m && m.t > 0.3) { g.scene = 'play'; input.drop(); } }); }
}

// ── 방에 들어섬 ─────────────────────────────────
let from = null;
function enter(e) {
  const { G } = g, def = G.def, a = from; from = def; fx.clearFx(); shake = 0;
  const dx = a ? def.x - a.x : 9, dy = a ? def.y - a.y : 9;
  if (a && !g.tr && !calm && Math.abs(dx) + Math.abs(dy) === 1) { bc.drawImage(world, 0, 0); slide = { t: 0, dx, dy, x: view.x }; fade = 0; sound('door'); } else { slide = null; fade = 0.25; }
  fit(); follow(true); paintBackdrop(back, def.zone);
  if (!g.tr) { music(String(def.zone)); if (e.fresh) ui.banner(ZONES[def.zone].name, '', ZONES[def.zone].color, 2.4); meet(); }
}

// ── 한 걸음 ─────────────────────────────────────
function tick() {
  clock += DT; ui.tick(DT);
  if (shake > 0) shake = Math.max(0, shake - DT * 24); if (fade > 0) fade -= DT; if (slide && (slide.t += DT) >= 0.2) slide = null;
  if (scene === 'play' && stop > 0) { stop--; fx.stepFx(DT * 0.35); return; } // 맞는 순간의 짧은 멈춤. 그동안 누른 것은 남는다
  const inp = input.poll();
  if (ui.open) { menu(inp); return; }
  if (scene !== 'play' || !g) return;
  if (inp.pauseP) { pause(); return; }
  if (inp.mapP && !g.tr && g.scene === 'play') { openMap(); return; }
  if (g.G.atStone && inp.upP && !g.tr && g.scene === 'play') { openStone(); return; }
  const G0 = g.G, s0 = G0.stride;
  sim.step(g, inp); drain();
  if (!g) return;
  const { G } = g, p = G.p;
  if (G === G0) { // 발을 디딜 때마다 먼지, 물속에서는 거품
    if (G.stride > 60) done('walk');
    const foot = Math.floor(G.stride / 33); if (foot !== Math.floor(s0 / 33) && p.onGround && !p.inWater) fx.dust(mid(p) - p.facing * 3, p.y + p.h, 2, dust(), 16);
    if (p.dashT > 0) fx.dust(mid(p) - p.facing * 8, p.y + 6 + Math.random() * 12, 1, '#e6f2ff', 20);
    if (p.inWater && Math.random() < 0.05) fx.bubble(mid(p) + p.facing * 4, p.y + 4);
  }
  if (homeT > 0 && (homeT -= DT) <= 0) { homeT = 0; sim.loadRoom(g, g.S.saveRoom, 'S'); drain(); }
  fx.stepFx(DT); follow(false); hud();
}
function menu(inp) { // 창이 열려 있을 때: 방향키·게임패드로 고르고 점프로 누른다
  const dx = (inp.rightP ? 1 : 0) - (inp.leftP ? 1 : 0), dy = (inp.downP ? 1 : 0) - (inp.upP ? 1 : 0);
  if (dx || dy) ui.nav(dx, dy);
  if (inp.jumpP) { ui.click(); return; }
  if (inp.pauseP || (scene === 'map' && inp.mapP)) { if (ui.open === 'help') help(false); else if (['pause', 'map', 'stone'].includes(scene)) resume(); else if (ui.open === 'trial') toTitle(); }
}
let acc = 0, last = 0;
function frame(ts) {
  const dt = Math.min(0.1, (ts - last) / 1000 || 0); last = ts; acc += dt;
  let n = 0; while (acc >= DT && n < 6) { tick(); acc -= DT; n++; } if (n === 6) acc = 0;
  if (n) draw(); requestAnimationFrame(frame);
}

// ── 창 ─────────────────────────────────────────
const ui = createUI({
  close: () => resume(), title: () => toTitle(),
  star(id, own) { const S = g.S, p = sim.POWER[id]; let note = ''; if (own) { if (sim.wear(S, id)) sound('pick'); else { sound('no'); note = '칸이 다 찼다. 끼운 힘을 하나 빼면 끼울 수 있다.'; } } else if (sim.learn(S, id)) sound('item'); else { sound('no'); note = `별가루가 ${p.cost - S.dust} 모자란다. 적과 항아리, 상자에서 모은다.`; } g.G.hp = Math.min(g.G.hp, sim.maxHp(g)); if (id === 'clay' && S.worn.includes(id)) g.G.hp = sim.maxHp(g); writeSave(S); ui.stone(S, 'stars', note); hud(); },
  go(id) { sim.loadRoom(g, id, 'S'); g.S.saveRoom = id; from = null; resume(); drain(); },
  fight(id) { from = null; if (sim.rematch(g, id)) { resume(); drain(); } },
  pick(i) { if (g?.tr && sim.pickCard(g, i)) { sound('pick'); ui.show(null); input.drop(); from = null; drain(); hud(); } },
  trial: (kind) => startTrial(kind),
});
function enterPlay() { scene = 'play'; ui.show(null); document.body.classList.add('playing'); document.body.classList.toggle('trial', !!g.tr); measure(); fit(); input.drop(); stop = 0; homeT = 0; from = null; drain(); hud(); }
function startGame(fresh) {
  unlock(); ui.clear(); const S = (!fresh && loadSave()) || newSave(); if (fresh) writeSave(S);
  g = sim.newGame(S, (Date.now() >>> 0) || 1); wayKey = ''; hint = S.visited.length > 3 ? LESSON.length : 0; while (hint < LESSON.length && S.seen.includes(`h:${LESSON[hint][0]}`)) hint++;
  sim.loadRoom(g, S.saveRoom, 'S'); enterPlay();
}
const pad2 = (n) => String(n).padStart(2, '0');
function today() { const d = new Date(); return { key: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`, text: `${d.getMonth() + 1}월 ${d.getDate()}일` }; }
const seedOf = (s) => { let n = 7; for (const c of s) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0; return n % 1e9 + 1; };
function startTrial(kind) {
  unlock(); ui.clear(); const day = today().key, r = kind === 'run' ? rec.run : null;
  g = sim.startTrial(r ? r.seed : kind === 'daily' ? seedOf(day) : Math.floor(Math.random() * 1e9) + 1, r ? { daily: r.daily, day: r.day, run: r } : { daily: kind === 'daily', day: kind === 'daily' ? day : '' });
  if (!r) { rec.plays++; writeTrial(rec); } enterPlay();
}
function trialOver(e) {
  const tr = g.tr, was = rec.best, fresh = !was || tr.score > was.score; sound(e.won ? 'bossDown' : 'over'); music(null);
  if (fresh) rec.best = { night: Math.max(e.night, was?.night || 0), score: tr.score, won: e.won || !!was?.won }; else if (e.night > was.night || (e.won && !was.won)) { was.night = Math.max(was.night, e.night); was.won ||= e.won; }
  if (tr.daily) { const d = rec.daily[tr.day]; if (!d || tr.score > d.score) rec.daily[tr.day] = { score: tr.score, night: e.night }; }
  rec.run = null; writeTrial(rec);
  const tips = ['적을 이어서 물리치면 점수가 최고 여덟 배까지 오른다', '별빛을 쉬었다 쏘면 네 배로 세다', '위에서 밟으면 다시 뛸 수 있다', '돌진하는 동안은 다치지 않는다'];
  ui.over({ won: e.won, night: e.night, score: tr.score, kills: tr.kills, combo: tr.best, time: g.S.time, best: rec.best.score, fresh, daily: tr.daily, tip: tips[rec.plays % tips.length] }); document.body.classList.remove('playing');
}
function pause() {
  scene = 'pause'; if (!g.tr) writeSave(g.S); labels(); const tr = !!g.tr;
  $('btn-map').hidden = tr; $('btn-warp').hidden = tr; $('btn-guide').hidden = tr; $('btn-title').textContent = tr ? '그만두고 처음 화면으로' : '처음 화면으로'; ui.show('pause');
}
function resume() { scene = 'play'; ui.show(null); input.drop(); }
function openMap() { scene = 'map'; const goal = sim.goalOf(g.S); ui.map(g.S, g.G.def.id, goal && goal[1], TOTAL); }
function openStone() { scene = 'stone'; sound('menu'); ui.stone(g.S); }
function toTitle() { if (g && !g.tr) writeSave(g.S); g = null; scene = 'title'; from = null; ui.clear(); fx.clearFx(); document.body.classList.remove('playing', 'at-stone'); paintBackdrop(back, 1); ui.title(loadSave(), rec.best); music('title'); if (MANUAL) draw(); }
let helpFrom = 'title';
function help(v) { if (v) { helpFrom = ui.open; ui.show('help'); } else ui.show(helpFrom); }
function labels() { $('btn-sound').textContent = `소리 ${opts.sound ? '켬' : '끔'}`; $('btn-music').textContent = `배경음 ${opts.music ? '켬' : '끔'}`; $('btn-guide').textContent = `길잡이 ${opts.guide ? '켬' : '끔'}`; }
function ending() {
  const n = (k) => g.S.got.filter((x) => x.startsWith(k)).length, stars = Object.values(g.S.stars).reduce((a, b) => a + b, 0); writeSave(g.S); music('6');
  $('ending-stats').textContent = `걸린 시간 ${clockText(g.S.time)} · 쓰러짐 ${g.S.deaths}번 · 방 ${g.S.visited.length}/${ROOMS.length} · 체력 조각 ${n('hp:')}/${TOTAL.hp} · 탄 강화 ${n('shot:')}/${TOTAL.shot} · 보스 별 ${stars}/18`;
  ui.show('ending'); document.body.classList.remove('playing');
}

const press = (id, f) => $(id).addEventListener('click', () => { unlock(); sound('menu'); f(); });
let sure = 0;
press('btn-new', () => { if (loadSave() && Date.now() - sure > 4000) { sure = Date.now(); $('btn-new').textContent = '저장을 지우고 새로 시작?'; return; } sure = 0; clearSave(); startGame(true); });
press('btn-continue', () => startGame(false)); press('btn-trial', () => ui.trial(rec, today().key, today().text));
for (const b of document.querySelectorAll('[data-help]')) b.addEventListener('click', () => help(true));
press('btn-help-close', () => help(false)); press('btn-resume', resume); press('btn-map', () => { resume(); openMap(); });
press('btn-warp', () => { resume(); g.S.retry = null; from = null; sim.respawn(g, false); drain(); hud(); });
press('btn-sound', () => { opts.sound = !opts.sound; setSound(opts.sound); writeOptions(opts); labels(); }); press('btn-music', () => { opts.music = !opts.music; setMusic(opts.music); writeOptions(opts); labels(); }); press('btn-guide', () => { opts.guide = !opts.guide; wayKey = ''; writeOptions(opts); labels(); });
press('btn-title', toTitle); press('btn-end-title', toTitle);
$('btn-pause-touch').addEventListener('click', () => { if (scene === 'play' && g && g.scene !== 'over') pause(); else if (scene === 'pause') resume(); });
$('btn-map-touch').addEventListener('click', () => { if (scene === 'play' && g && !g.tr && g.scene === 'play') openMap(); else if (scene === 'map') resume(); });
$('btn-stone').addEventListener('click', () => { if (scene === 'play' && g?.G.atStone) openStone(); });
window.addEventListener('pointerdown', () => { unlock(); if (scene === 'title') music('title'); }, { once: true });
window.addEventListener('keydown', unlock, { once: true });
window.addEventListener('keydown', (e) => { if (ui.open === 'pick' && /^(Digit|Numpad)[123]$/.test(e.code)) $('pick').querySelectorAll('.card')[Number(e.code.slice(-1)) - 1]?.click(); });
window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.body.classList.add('touch'); }, { passive: true });
document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden) { if (scene === 'play' && g && ['play', 'msg'].includes(g.scene) && !MANUAL) pause(); else if (g && !g.tr) writeSave(g.S); } });
if (params.has('touch') || matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
measure(); fit(); ui.title(loadSave(), rec.best);

// ── 시험용 손잡이 ───────────────────────────────
window.__STARWELL__ = {
  get scene() { return scene === 'play' && g ? g.scene : scene; }, get room() { return g && g.G.def.id; },
  state: () => JSON.parse(JSON.stringify(g ? g.S : loadSave())), game: () => g && g.G, sim: () => g, view, input,
  peek: () => g && { x: g.G.p.x, y: g.G.p.y, vx: g.G.p.vx, vy: g.G.p.vy, onGround: g.G.p.onGround, hp: g.G.hp, room: g.G.def.id, boss: g.G.boss && { hp: g.G.boss.hp, dead: g.G.boss.dead, locked: !!g.G.locked } },
  start: (fresh = true) => startGame(fresh), trial: (kind = 'new') => startTrial(kind), advance(n = 1) { for (let i = 0; i < n; i++) tick(); draw(); },
  teleport(id, side = 'S') { from = null; ui.show(null); sim.loadRoom(g, id, side); scene = 'play'; drain(); hud(); }, give(...ids) { for (const id of ids) { if (id === 'key') g.S.key = true; else g.S.ab[id] = true; } writeSave(g.S); },
};
if (MANUAL) draw(); else requestAnimationFrame(frame);
// 그림은 첫 화면이 뜬 뒤에 읽는다. 오면 그 자리에서 갈아 끼운다.
loadArt(() => { paintBackdrop(back, g ? g.G.def.zone : 1); if (MANUAL) draw(); });
