// 글자와 창(DOM): 체력·길잡이·보스 막대·지도·별돌·시련 카드·결과.
// main.js 가 준 값만 보여 주고, 누르면 on.* 을 부른다. 값이 바뀔 때만 다시 쓴다.
import { ZONES, ABILITIES, KEY_ITEM, BOSSES, MAP_W, MAP_H } from './worldspec.js';
import { ROOMS, ROOM_BY_ID, POWERS, POWER, slotsOf, stonesOf, NIGHTS } from './sim.js';

const $ = (id) => document.getElementById(id);
function h(tag, o = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(o)) if (k === 'data') Object.assign(e.dataset, v); else if (k in e) e[k] = v; else e.setAttribute(k, v);
  e.append(...kids.filter((k) => k != null && k !== false)); return e;
}
export const clockText = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}시간 ` : '') + `${Math.floor((s % 3600) / 60)}분 ${String(Math.floor(s % 60)).padStart(2, '0')}초`;
const NUM = ['첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두', '열세', '열네', '열다섯', '열여섯', '열일곱', '열여덟'];
export const nightName = (n) => `${NUM[n - 1]} 번째 밤`;
const ARROW = { L: '←', R: '→', T: '↑', B: '↓' };
const stoneName = (r) => ZONES[r.zone].name + ({ '2,3': ' · 우물 바닥', '1,2': ' · 등잔 마당' }[r.id] || '');

// ── 체력과 능력 점 ───────────────────────────────
const HEART = ['.111.111.', '1rrr1rrr1', '1rwrrrrr1', '1rrrrrdr1', '.1rrrdr1.', '..1rdr1..', '...1r1...', '....1....'];
function paintHearts(cv, v) {
  const per = v.max > 16 ? 10 : 8, rows = Math.ceil(v.max / per), dots = v.abs.length || v.key ? 8 : 0, w = Math.max(Math.min(per, v.max) * 10, v.abs.length * 8 + (v.key ? 8 : 0));
  cv.width = w; cv.height = rows * 9 + dots; cv.style.width = `${w * 2}px`; cv.style.height = `${cv.height * 2}px`;
  const c = cv.getContext('2d');
  for (let i = 0; i < v.max; i++) {
    const ink = i < v.hp ? { 1: '#2a0c18', r: '#ff4d6a', w: '#ffe3ea', d: '#c42a4c' } : { 1: 'rgba(10,6,16,.75)', r: 'rgba(120,104,140,.45)', w: 'rgba(120,104,140,.45)', d: 'rgba(120,104,140,.45)' };
    HEART.forEach((row, y) => [...row].forEach((p, x) => { if (p !== '.') { c.fillStyle = ink[p]; c.fillRect((i % per) * 10 + x, Math.floor(i / per) * 9 + y, 1, 1); } }));
  }
  let x = 1; const y = rows * 9 + 1;
  for (const a of v.abs) { c.fillStyle = '#0d0916'; c.fillRect(x - 1, y - 1, 7, 7); c.fillStyle = a.color; if (a.spent) { c.fillRect(x, y, 5, 1); c.fillRect(x, y + 4, 5, 1); c.fillRect(x, y, 1, 5); c.fillRect(x + 4, y, 1, 5); } else c.fillRect(x, y, 5, 5); x += 8; }
  if (v.key) { c.fillStyle = '#0d0916'; c.fillRect(x - 1, y - 1, 5, 8); c.fillStyle = KEY_ITEM.color; c.fillRect(x, y, 3, 3); c.fillRect(x + 1, y + 3, 1, 3); c.fillRect(x + 2, y + 4, 1, 1); }
}

// ── 힘의 그림(11×11점). c 는 힘의 색, w 는 밝은 점, d 는 어두운 점 ───────
const GLYPH = {
  fork: '........www/......ccw.w/.....c..www/...cc....../.cc.....www/wwccccccw.w/.cc.....www/...cc....../.....c..www/......ccw.w/........www',
  seek: '....ccc..../..cc...cc../.c...w...c./.c.......c./c....w....c/c.w.www.w.c/c....w....c/.c.......c./.c...w...c./..cc...cc../....ccc....',
  bounce: 'ddddddddddd/.........../..c......../.c.c......w/c...c....ww/.....c..cww/.....c.c.ww/......c..../.........../ddddddddddd/...........',
  quick: 'c....c....c/.c...c...c./..c.....c../....www..../...wwwww.../cc.wwwww.cc/...wwwww.../....www..../..c.....c../.c...c...c./c....c....c',
  comet: 'c........../.cc.....w../...cc...w../d....ccwww./.dd..cwwwww/....ccwwwww/.dd..cwwwww/d....ccwww./...cc...w../.cc.....w../c..........',
  clay: '..ccc.ccc../.cwwccccccc/.cwcccccccc/.cccccwcccc/.cccccwcccc/.cccwwwwwcc/..ccccwccc./...cccwcc../....ccccc../.....ccc.../......c....',
  dew: '.....c...../.....c...../....ccc..../....ccc..../...ccccc.../..cccccccc./..cwcccccc./..cwcccccc./..cwwccccc./...cccccc../....cccc...',
  magnet: '.www...www./.www...www./.ccc...ccc./.ccc...ccc./.ccc...ccc./.ccc...ccc./.cccc.cccc./..ccccccc../...ccccc.../.........../...........',
  power: '.....c...../.....c...../....ccc..../....cwc..../.cccwwwccc./cccwwwwwccc/.cccwwwccc./....cwc..../....ccc..../.....c...../.....c.....',
  swift: 'w...c...d../.w...c...d./..w...c...d/...w...c.../....w...c../....w...c../...w...c.../..w...c...d/.w...c...d./w...c...d../...........',
  heal: '.ccc...ccc./cwwcc.ccccc/cwccccccccc/ccccccccccc/ccccwcwcccc/.cccwwwccc./..ccwwwcc../...ccwcc.../....ccc..../.....c...../...........',
  climb: 'dd........./dd....w..../dd...www.../dd..wwwww../dd....w..../dd....c..../dd....c..../dd....c..../dd....c..../dd....c..../dd.........',
  dash: '.........../cccc...w.../........w../dddd.ccccw./......ccccw/cccccccccww/......ccccw/dddd.ccccw./........w../cccc...w.../...........',
  double: '.....w...../....www..../...wwwww.../.....w...../.....w...../.........../.....c...../....ccc..../...ccccc.../.....c...../.....c.....',
  swim: '......w..../.....w.w.../......w..w./........w.w/.........w./.cc...cc.../c..c.c..c.c/....c....c./.cc...cc.../c..c.c..c.c/....c....c.',
  pound: '....ccc..../....ccc..../....ccc..../..ccccccc../...ccccc.../....ccc..../.....c...../.w.......w./w..w...w..w/ddddddddddd/...........',
  fire: '.....c...../.....cc..../....ccc..../..c.cccc.../..ccccccc../.ccccwcccc./.cccwwwccc./.ccwwwwwcc./.ccwwwwwcc./..ccwwwcc../...ccccc...',
  key: '...ccccc.../..cc...cc../..c..w..c../..cc...cc../...ccccc.../.....c...../.....c...../.....ccc.../.....c...../.....ccc.../.....c.....',
  stone: '.....c...../.....c...../....cwc..../....cwc..../.cccwwwccc./cwwwwwwwwwc/.cccwwwccc./....cwc..../....cwc..../.....c...../.....c.....',
};
function glyph(id, color, z = 4) { const cv = h('canvas', { className: 'glyph', width: 11, height: 11 }), c = cv.getContext('2d'); cv.style.width = cv.style.height = `${11 * z}px`; (GLYPH[id] || GLYPH.stone).split('/').forEach((row, y) => [...row].forEach((p, x) => { if (p !== '.') { c.fillStyle = p === 'w' ? '#ffffff' : p === 'd' ? '#8d7fb0' : color; c.fillRect(x, y, 1, 1); } })); return cv; }

// ── 지도 ────────────────────────────────────────
const GATE = { w: '#8fd16a', d: '#ffffff', a: '#e6f2ff', s: '#7fd8ff', p: '#c9c9d6', f: '#ff9a4a', b: '#e0466a', k: '#ffd86b' };
function paintMap(cv, S, here, goal, wide, high) {
  const cw = Math.max(24, Math.min(62, Math.floor(wide / MAP_W), Math.floor(high / MAP_H / 0.68))), ch = Math.round(cw * 0.68), d = Math.min(3, window.devicePixelRatio || 1), c = cv.getContext('2d'), u = Math.max(1, Math.round(cw / 16));
  cv.width = MAP_W * cw * d; cv.height = MAP_H * ch * d; cv.style.width = `${MAP_W * cw}px`; cv.style.height = `${MAP_H * ch}px`; c.scale(d, d);
  const box = (x, y, w, q, col) => { c.fillStyle = col; c.fillRect(x, y, w, q); };
  for (const r of ROOMS) {
    const x = r.x * cw, y = r.y * ch, z = ZONES[r.zone];
    if (!S.visited.includes(r.id)) { if (r.id === goal) { c.setLineDash([3, 3]); c.strokeStyle = 'rgba(255,255,255,.4)'; c.strokeRect(x + 2.5, y + 2.5, cw - 5, ch - 5); c.setLineDash([]); } } else {
      box(x + 1, y + 1, cw - 2, ch - 2, z.color); box(x + 2, y + 2, cw - 4, ch - 4, z.dark);
      for (const [s, q] of Object.entries(r.doors)) { const col = q.type === '-' || (q.type === 'b' && S.bosses.includes(q.boss)) || (q.type === 'k' && S.key) ? z.color : GATE[q.type] || '#fff', n = 3 * u; if (s === 'L') box(x, y + ch / 2 - n / 2, 3, n, col); if (s === 'R') box(x + cw - 3, y + ch / 2 - n / 2, 3, n, col); if (s === 'T') box(x + cw / 2 - n / 2, y, n, 3, col); if (s === 'B') box(x + cw / 2 - n / 2, y + ch - 3, n, 3, col); }
      const mx = x + cw / 2, my = y + ch / 2;
      if (r.save) { box(mx - 2 * u, my - 2 * u, 4 * u, 4 * u, '#0c2030'); box(mx - u, my - 2 * u, 2 * u, 4 * u, '#9ff0ff'); }
      if (r.boss) { const col = S.bosses.includes(r.boss) ? '#6b6478' : '#ff4b6a'; box(mx - 2 * u, my - u, 4 * u, 2 * u, col); box(mx - u, my - 2 * u, 2 * u, 4 * u, col); }
      if (r.items.some((i) => !S.got.includes(i.id))) box(x + cw - 4 - 2 * u, y + 4, 2 * u, 2 * u, '#ffe36b');
      if (r.gear?.some((q) => q.kind === 'chest') && !S.got.includes(`chest:${r.id}`)) box(x + 4, y + ch - 4 - 1.5 * u, 2 * u, 1.5 * u, '#d99a4a');
    }
    if (r.id === goal) { const mx = x + cw / 2, my = y + ch / 2; c.fillStyle = '#ffd86b'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = (i % 2 ? 0.42 : 1) * ch * 0.36; c.lineTo(mx + Math.cos(a) * q, my + Math.sin(a) * q); } c.closePath(); c.strokeStyle = '#241804'; c.lineWidth = 2.5; c.stroke(); c.fill(); }
    if (r.id === here) { c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.strokeRect(x + 1.5, y + 1.5, cw - 3, ch - 3); }
  }
}

export function createUI(on) {
  const stage = $('stage'), was = {};
  const set = (k, v, f) => { if (was[k] !== v) { was[k] = v; f(v); } };
  // 놀이 위에 얹는 글자
  const hearts = h('canvas', { id: 'hearts', 'aria-hidden': 'true' }), purse = h('span', { id: 'purse' });
  const hud = h('div', { id: 'hud' }, hearts, purse), guide = h('p', { id: 'guide', hidden: true }), say = h('p', { id: 'say', hidden: true, role: 'status' }), banner = h('div', { id: 'banner', hidden: true }), gain = h('div', { id: 'gain', hidden: true });
  const bossName = h('b'), bossFill = h('i'), bossBox = h('div', { id: 'bossbar', hidden: true }, bossName, h('span', {}, bossFill));
  stage.prepend(hud, guide, bossBox, say, banner, gain, h('button', { id: 'btn-stone', type: 'button' }, '별돌 열기')); stage.prepend($('game'));

  // 새 창들
  const panel = (id, ...kids) => { const p = h('section', { id, className: 'panel', hidden: true }, ...kids); stage.append(p); return p; };
  const btn = (text, f, o = {}) => h('button', { type: 'button', onclick: f, ...o }, text);
  const mapCv = h('canvas', { id: 'mapcv', role: 'img', 'aria-label': '지금까지 다닌 방의 지도' }), mapText = h('p', { className: 'small' });
  panel('mapbox', h('h2', {}, '별우물 지도'), mapCv, mapText, h('p', { className: 'small key' }, '★ 다음에 갈 곳 · 흰 테두리 지금 방 · 노란 점 못 주운 것'), h('div', { className: 'menu' }, btn('닫기', () => on.close())));
  const stoneTabs = h('div', { className: 'tabs' }), stoneBody = h('div', { className: 'rows' }), stoneHead = h('p', { className: 'small' });
  panel('stone', h('h2', {}, '별돌'), stoneTabs, stoneHead, stoneBody, h('div', { className: 'menu' }, btn('닫기', () => on.close(), { id: 'btn-stone-close' })));
  const pickTitle = h('h2'), pickText = h('p', { className: 'small' }), pickRow = h('div', { className: 'cards' });
  panel('pick', pickTitle, pickText, pickRow);
  const trialText = h('p', { className: 'small' }), trialMenu = h('div', { className: 'menu' });
  panel('trial', h('h2', {}, '별우물 시련'), h('p', { className: 'small' }, `열여덟 밤을 버틴다. 밤을 넘길 때마다 힘을 하나 고르고, 세 번째 밤마다 보스가 온다.`), trialText, trialMenu);
  const overTitle = h('h2'), overText = h('div', { className: 'stats' }), overNote = h('p', { className: 'small' }), overMenu = h('div', { className: 'menu' });
  panel('over', overTitle, overText, overNote, overMenu);

  // 창 여닫기와 방향키 이동
  let open = null;
  const ui = {
    get open() { return open; },
    show(id) {
      for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== id;
      open = id; document.body.dataset.panel = id || '';
      if (id) { const p = $(id); p.scrollTop = 0; const b = p.querySelector('[data-first]:not([hidden])') || [...p.querySelectorAll('button')].find((x) => x.offsetParent); b?.focus({ preventScroll: true }); } else $('game').focus({ preventScroll: true });
    },
    nav(dx, dy) { // 창 안에서 가까운 단추로
      if (!open) return; const list = [...$(open).querySelectorAll('button:not(:disabled)')].filter((b) => b.offsetParent), a = document.activeElement; if (!list.length) return;
      if (!list.includes(a)) { list[0].focus(); return; }
      const q = a.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2; let best = null, bd = 1e9;
      for (const b of list) { if (b === a) continue; const r = b.getBoundingClientRect(), ex = r.left + r.width / 2 - x, ey = r.top + r.height / 2 - y, along = ex * dx + ey * dy, off = Math.abs(ex * dy) + Math.abs(ey * dx); if (along < 6) continue; const d = along + off * 2.2; if (d < bd) { bd = d; best = b; } }
      best ||= list[(list.indexOf(a) + (dx + dy > 0 ? 1 : list.length - 1)) % list.length]; best.focus(); best.scrollIntoView({ block: 'nearest' });
    },
    click() { if (open && $(open).contains(document.activeElement)) document.activeElement.click(); },

    hud(v) {
      set('hearts', JSON.stringify([v.hp, v.max, v.abs, v.key]), () => paintHearts(hearts, v));
      set('purse', v.purse, (t) => { purse.textContent = t; });
      set('guide', v.guide ? `${v.guide.side ? ARROW[v.guide.side] + ' ' : ''}${v.guide.text}` : '', (t) => { guide.hidden = !t; guide.textContent = t; });
      const b = v.boss; set('boss', b ? b.name : '', (t) => { bossBox.hidden = !t; bossName.textContent = t; }); if (b) set('bosshp', Math.round(Math.max(0, b.hp / b.max) * 400), (n) => { bossFill.style.transform = `scaleX(${n / 400})`; bossFill.style.background = b.color; });
    },
    say(text, sec = 2.4) { say.textContent = text; say.hidden = !text; ui.sayT = sec; },
    banner(title, sub = '', color = '#ffd86b', sec = 2.2) { banner.replaceChildren(h('b', { style: `color:color-mix(in srgb, ${color} 62%, white)` }, title), sub ? h('span', {}, sub) : ''); banner.hidden = false; ui.banT = sec; },
    tick(dt) { if (ui.sayT > 0 && (ui.sayT -= dt) <= 0) say.hidden = true; if (ui.banT > 0) { ui.banT -= dt; banner.classList.toggle('out', ui.banT < 0.3); if (ui.banT <= 0) banner.hidden = true; } },
    clear() { say.hidden = banner.hidden = bossBox.hidden = guide.hidden = true; ui.sayT = ui.banT = 0; for (const k in was) delete was[k]; },

    map(S, here, goal, totals) {
      ui.show('mapbox'); paintMap(mapCv, S, here, goal, Math.min(760, $('mapbox').clientWidth - 24), $('mapbox').clientHeight - 190);
      const n = (k) => S.got.filter((g) => g.startsWith(k)).length;
      mapText.textContent = `방 ${S.visited.length}/${ROOMS.length} · 체력 조각 ${n('hp:')}/${totals.hp} · 탄 강화 ${n('shot:')}/${totals.shot} · 상자 ${n('chest:')}/${totals.chest}`;
    },

    stone(S, tab = 'stars', note = '') {
      const tabs = [['stars', '별자리 힘'], ['go', '이동'], ['boss', '다시 겨루기']];
      stoneTabs.replaceChildren(...tabs.map(([id, t]) => btn(t, () => ui.stone(S, id), { className: id === tab ? 'on' : '', 'aria-pressed': id === tab })));
      const row = (o) => h('button', { type: 'button', className: `row ${o.cls || ''}`, disabled: !!o.off, onclick: o.f }, glyph(o.icon, o.color, 3), h('span', {}, h('b', {}, o.name), h('small', {}, o.desc)), h('em', {}, o.tag));
      if (tab === 'stars') {
        stoneHead.textContent = note || `별가루 ${S.dust} · 끼운 힘 ${S.worn.length}/${slotsOf(S)}${slotsOf(S) < 4 ? ' (물뱀과 회오리매를 이기면 한 칸씩 는다)' : ''}`;
        stoneBody.replaceChildren(...POWERS.filter((p) => !p.trial).map((p) => { const own = S.own.includes(p.id), worn = S.worn.includes(p.id); return row({ name: p.name, desc: p.desc, icon: p.id, color: p.color, cls: worn ? 'on' : own ? '' : S.dust < p.cost ? 'poor' : 'buy', tag: worn ? '끼움' : own ? '끼우기' : `별가루 ${p.cost}`, f: () => on.star(p.id, own) }); }));
      } else if (tab === 'go') {
        const list = stonesOf(S); stoneHead.textContent = list.length > 1 ? '찾은 별돌로 바로 간다.' : '다른 별돌을 찾으면 여기서 바로 갈 수 있다.';
        stoneBody.replaceChildren(...list.map((r) => row({ name: stoneName(r), desc: r.id === S.room ? '지금 여기' : `기록하고 쉴 수 있는 곳`, color: ZONES[r.zone].color, tag: r.id === S.room ? '' : '가기', off: r.id === S.room, f: () => on.go(r.id) })));
      } else {
        const list = BOSSES.filter((b) => b && S.bosses.includes(b.id)); stoneHead.textContent = list.length ? '이김 · 시간 안에 이김 · 한 번도 안 다침, 별 셋을 모은다.' : '보스를 이기면 여기서 다시 겨룰 수 있다.';
        stoneBody.replaceChildren(...list.map((b) => row({ name: b.name, desc: '★'.repeat(S.stars[b.id] || 1) + '☆'.repeat(3 - (S.stars[b.id] || 1)), color: b.color, tag: '겨루기', f: () => on.fight(b.id) })));
      }
      if (open !== 'stone') ui.show('stone');
    },

    pick(tr, hp, max) {
      pickTitle.textContent = `${nightName(tr.night + 1)}을 넘겼다`;
      pickText.textContent = `${tr.clean ? '한 번도 안 다침! ' : ''}점수 +${tr.bonus} · 체력 ${hp}/${max} · 힘을 하나 고른다`;
      pickRow.replaceChildren(...tr.cards.map((id, i) => { const p = POWER[id], n = tr.pw[id] || 0; return h('button', { type: 'button', className: 'card', style: `--c:${p.color}`, onclick: () => on.pick(i) }, glyph(id, p.color), h('b', {}, p.name), h('span', {}, p.desc), h('em', {}, id === 'heal' ? '바로 쓴다' : n ? `${n + 1}단계로` : '새 힘')); }));
      ui.show('pick');
    },
    trial(rec, day, note) {
      const b = rec.best, d = rec.daily[day];
      trialText.textContent = b ? `가장 멀리 간 밤 ${b.won ? '모두 넘김' : nightName(b.night)} · 가장 높은 점수 ${b.score.toLocaleString()}` : '아직 기록이 없다.';
      trialMenu.replaceChildren(...[rec.run && btn(`이어하기 · ${nightName(rec.run.night + 1)}`, () => on.trial('run'), { data: { first: '1' }, id: 'btn-trial-run' }), btn('새 시련', () => on.trial('new'), { id: 'btn-trial-new', ...(rec.run ? {} : { data: { first: '1' } }) }), btn(`오늘의 시련 (${note})${d ? ` · ${d.score.toLocaleString()}점` : ''}`, () => on.trial('daily'), { id: 'btn-trial-daily' }), btn('뒤로', () => on.title())].filter(Boolean));
      ui.show('trial');
    },
    over(r) {
      overTitle.textContent = r.won ? '열여덟 밤을 모두 넘겼다!' : `${nightName(r.night)}까지 버텼다`;
      overText.replaceChildren(...[[r.score.toLocaleString(), '점수'], [r.kills, '물리친 적'], [r.combo, '가장 긴 연속'], [clockText(r.time), '버틴 시간']].map(([v, t]) => h('span', {}, h('b', {}, String(v)), t)));
      overNote.textContent = r.fresh ? '새 기록!' : `가장 높은 점수 ${r.best.toLocaleString()} · ${r.tip}`;
      overMenu.replaceChildren(btn('다시 하기', () => on.trial(r.daily ? 'daily' : 'new'), { id: 'btn-over-again', data: { first: '1' } }), btn('처음 화면으로', () => on.title(), { id: 'btn-over-title' }));
      ui.show('over');
    },
    title(s, trialBest) {
      $('btn-continue').hidden = !s; $('btn-new').textContent = '새 여행'; if (s) $('btn-continue').dataset.first = '1'; else delete $('btn-continue').dataset.first;
      $('save-info').textContent = [s && `여행: ${ZONES[ROOM_BY_ID.get(s.saveRoom)?.zone || 1].name} · 방 ${s.visited.length}/${ROOMS.length} · 보스 ${s.bosses.length}/6${s.cleared ? ' · 엔딩 봄' : ''}`, trialBest && `시련: ${trialBest.won ? '모두 넘김' : nightName(trialBest.night)} · ${trialBest.score.toLocaleString()}점`].filter(Boolean).join('\n');
      ui.show('title');
    },
    gained: null,
    // 새 힘을 얻었을 때의 카드
    gain(m, go) { gain.hidden = !m; if (!m) return; gain.onclick = go; gain.style.setProperty('--c', m.color); gain.replaceChildren(glyph(m.icon || m.id, m.color, 6), h('b', {}, m.title), h('span', {}, m.desc), h('small', {}, '점프나 쏘기로 계속')); },
    stoneHint(on2) { set('atStone', on2, (v) => document.body.classList.toggle('at-stone', v)); },
    NIGHTS,
  };
  return ui;
}
export const abilityDots = (S, p) => ABILITIES.filter((a) => S.ab[a.id]).map((a) => ({ color: a.color, spent: (a.id === 'dash' && p.dashUsed) || (a.id === 'double' && p.doubleUsed) }));
