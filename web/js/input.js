// 입력: 키보드·마우스·터치·게임패드를 한 상태로 모은다. 매 걸음 poll() 로 '이번에 누름'을 꺼내 간다.
// 한 걸음 사이에 눌렀다 뗀 것도 빠지지 않게, 눌린 적이 있으면 hit 에 적어 두었다가 다음 poll() 이 한 번 눌린 것으로 친다.
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyZ: 'jump', Space: 'jump', KeyK: 'jump', KeyX: 'shoot', KeyJ: 'shoot', KeyC: 'dash', KeyL: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash',
  KeyM: 'map', Tab: 'map', Escape: 'pause', KeyP: 'pause', Enter: 'confirm',
};
const NAMES = ['left', 'right', 'up', 'down', 'jump', 'shoot', 'dash', 'map', 'pause', 'confirm'];
const DIRS = ['left', 'right', 'up', 'down'];

export function createInput(target = window) {
  const keys = {}, touch = {}, mouse = {}, pads = {}, hit = {}, prev = {}, cur = {};
  let used = 'key';
  const put = (src, n, v) => { if (v && !src[n]) hit[n] = true; src[n] = v; };
  const clear = () => { for (const s of [keys, touch, mouse]) for (const k of NAMES) s[k] = false; };
  const onKey = (down) => (e) => {
    const n = KEYMAP[e.code];
    if (!n || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    used = 'key'; put(keys, n, down);
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  };
  target.addEventListener('keydown', onKey(true));
  target.addEventListener('keyup', onKey(false));
  target.addEventListener('blur', clear);

  // 마우스: 놀이 칸에서 왼쪽 단추는 쏘기, 오른쪽 단추는 대시
  function bindMouse(el) {
    const set = (e, v) => { if (e.pointerType !== 'mouse') return; const n = { 0: 'shoot', 2: 'dash' }[e.button]; if (n) { used = 'key'; put(mouse, n, v); } };
    el.addEventListener('pointerdown', (e) => set(e, true));
    target.addEventListener('pointerup', (e) => set(e, false));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // 이동 자리: 손가락이 닿은 곳이 가운데가 되고, 멀리 끌면 가운데가 따라온다.
  function bindPad(zone, ring, knob) {
    let id = null, bx = 0, by = 0;
    const show = (dx, dy, on) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; ring.classList.toggle('on', on); };
    const set = (x, y) => {
      let dx = x - bx, dy = y - by; const d = Math.hypot(dx, dy), far = 44;
      if (d > far) { bx += dx * (1 - far / d); by += dy * (1 - far / d); dx = x - bx; dy = y - by; ring.style.left = `${bx}px`; ring.style.top = `${by}px`; }
      const ax = Math.abs(dx), ay = Math.abs(dy);
      put(touch, 'left', dx < -9 && ax > ay * 0.36); put(touch, 'right', dx > 9 && ax > ay * 0.36);
      put(touch, 'up', dy < -20 && ay > ax * 0.55); put(touch, 'down', dy > 24 && ay > ax * 1.15);
      show(Math.max(-34, Math.min(34, dx)), Math.max(-34, Math.min(34, dy)), true);
    };
    const at = (e) => { const r = zone.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      e.preventDefault(); id = e.pointerId; used = 'touch'; [bx, by] = at(e);
      ring.style.left = `${bx}px`; ring.style.top = `${by}px`; try { zone.setPointerCapture(id); } catch {} set(bx, by);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(...at(e)); });
    const end = (e) => { if (e.pointerId !== id) return; id = null; for (const k of DIRS) touch[k] = false; ring.style.left = ring.style.top = ''; show(0, 0, false); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, end);
    zone.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // 행동 단추: 조금 빗나가도 60px 안에서 가장 가까운 단추가 눌린다. 누른 채 다른 단추로 미끄러뜨려도 된다.
  function bindTouch(root) {
    const active = new Map();
    const near = (x, y) => {
      let best = null, bd = 60;
      for (const b of root.querySelectorAll('[data-key]')) { const r = b.getBoundingClientRect(); if (!r.width) continue; const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) - r.width / 2 + 26; if (d < bd) { bd = d; best = b.dataset.key; } }
      return best;
    };
    const refresh = () => {
      const on = new Set(active.values());
      for (const b of root.querySelectorAll('[data-key]')) { const k = b.dataset.key; put(touch, k, on.has(k)); b.classList.toggle('on', on.has(k)); }
    };
    root.addEventListener('pointerdown', (e) => { const k = near(e.clientX, e.clientY); if (!k) return; e.preventDefault(); used = 'touch'; active.set(e.pointerId, k); try { root.setPointerCapture(e.pointerId); } catch {} refresh(); });
    root.addEventListener('pointermove', (e) => { if (!active.has(e.pointerId)) return; const k = near(e.clientX, e.clientY); if (k && k !== active.get(e.pointerId)) { active.set(e.pointerId, k); refresh(); } });
    const end = (e) => { if (active.delete(e.pointerId)) refresh(); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(t, end);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function pad() {
    const now = {}, gps = (typeof navigator !== 'undefined' && navigator.getGamepads && navigator.getGamepads()) || [];
    for (const gp of gps) {
      if (!gp || !gp.connected) continue;
      const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed), ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      const got = { left: b(14) || ax < -0.4, right: b(15) || ax > 0.4, up: b(12) || ay < -0.5, down: b(13) || ay > 0.6, jump: b(0), shoot: b(2), dash: b(1) || b(5) || b(7), map: b(3) || b(8), pause: b(9) };
      for (const k in got) now[k] = now[k] || got[k];
    }
    for (const k of NAMES) { if (now[k]) used = 'pad'; put(pads, k, !!now[k]); }
  }

  function poll() {
    pad();
    for (const k of NAMES) {
      const v = !!(keys[k] || touch[k] || mouse[k] || pads[k]);
      cur[k + 'P'] = !!hit[k] || (v && !prev[k]);
      cur[k] = v || cur[k + 'P'];
      prev[k] = v; hit[k] = false;
    }
    return cur;
  }
  // 창을 여닫을 때 남은 누름을 버린다
  function drop() { for (const k of NAMES) { hit[k] = false; prev[k] = !!(keys[k] || touch[k] || mouse[k] || pads[k]); cur[k + 'P'] = false; } }
  // 시험용: 키를 직접 넣는다
  function force(name, v) { put(keys, name, v); }
  return { poll, drop, bindTouch, bindPad, bindMouse, force, state: cur, get used() { return used; } };
}
