// 소리: WebAudio 로 만든다(파일 없음). 효과음과 지역마다 다른 짧은 배경 가락.
let ctx = null, out = null, noise = null;
let on = true, tune = true;
export function setSound(v) { on = v; if (!v) stopMusic(); else if (want) music(want); }
export function setMusic(v) { tune = v; if (!v) stopMusic(); else if (want) music(want); }
export function unlock() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const c = ctx.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 6; c.connect(ctx.destination);
      out = ctx.createGain(); out.gain.value = 0.9; out.connect(c);
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}
function env(vol, t, dur, a = 0.004) { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); g.connect(out); return g; }
function tone(type, f0, f1, dur, vol = 0.1, delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  o.connect(env(vol, t, dur)); o.start(t); o.stop(t + dur + 0.02);
}
// 바람·물·바위 소리: 잡음을 걸러 낸다
function hiss(f0, f1, dur, vol = 0.1, q = 1, delay = 0, type = 'bandpass') {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  s.connect(f); f.connect(env(vol, t, dur)); s.start(t, Math.random() * 0.1); s.stop(t + dur + 0.02);
}
const run = (type, notes, gap, len, vol) => notes.forEach((f, i) => tone(type, f, f * 1.005, len, vol, i * gap));
const LIST = {
  jump: () => tone('square', 300, 520, 0.1, 0.035), djump: () => { tone('triangle', 520, 920, 0.13, 0.07); hiss(2400, 5200, 0.12, 0.02); }, land: () => hiss(420, 160, 0.07, 0.05),
  shoot: () => tone('square', 980, 560, 0.06, 0.026), fire: () => { tone('sawtooth', 620, 240, 0.09, 0.03); hiss(1800, 500, 0.08, 0.02); }, shootBig: () => { tone('sawtooth', 320, 1180, 0.16, 0.05); tone('triangle', 640, 1760, 0.22, 0.07); hiss(900, 4200, 0.2, 0.04); }, ready: () => tone('sine', 1180, 1760, 0.12, 0.028),
  hit: () => { tone('square', 340, 150, 0.06, 0.045); hiss(2600, 900, 0.04, 0.05); }, hitBig: () => { tone('square', 260, 70, 0.14, 0.08); hiss(1800, 300, 0.12, 0.1); }, block: () => { tone('square', 1500, 1420, 0.05, 0.03); tone('triangle', 2100, 2050, 0.09, 0.04); }, tink: () => tone('triangle', 1700, 1900, 0.05, 0.03),
  crack: () => { hiss(3200, 700, 0.18, 0.12); tone('triangle', 900, 300, 0.12, 0.06); }, kill: () => { tone('triangle', 420, 880, 0.12, 0.06); hiss(1500, 300, 0.16, 0.08); }, boom: () => { hiss(700, 60, 0.42, 0.24, 0.6, 0, 'lowpass'); tone('sine', 130, 38, 0.34, 0.16); },
  hurt: () => { tone('sawtooth', 300, 90, 0.2, 0.09); hiss(900, 200, 0.12, 0.07); }, dead: () => run('triangle', [523, 440, 349, 262], 0.13, 0.26, 0.08), heal: () => run('sine', [660, 880, 1100], 0.06, 0.16, 0.06),
  item: () => run('triangle', [660, 880, 1320], 0.08, 0.2, 0.08), big: () => run('triangle', [523, 659, 784, 1046, 1318], 0.1, 0.34, 0.08), stone: () => run('sine', [440, 660, 880, 1320], 0.11, 0.4, 0.07), chest: () => { hiss(500, 1500, 0.12, 0.06); run('square', [784, 988, 1175, 1568], 0.06, 0.14, 0.03); }, dust: () => tone('sine', 1500 + Math.random() * 500, 2300, 0.05, 0.022), pot: () => { hiss(2600, 900, 0.09, 0.1); tone('triangle', 700, 260, 0.08, 0.05); },
  dash: () => { hiss(900, 3600, 0.17, 0.09); tone('triangle', 240, 720, 0.13, 0.04); }, pound: () => hiss(2600, 500, 0.2, 0.07), slam: () => { hiss(420, 60, 0.26, 0.22, 0.6, 0, 'lowpass'); tone('sine', 150, 44, 0.24, 0.16); }, stomp: () => { tone('square', 210, 540, 0.11, 0.05); hiss(700, 240, 0.07, 0.08); }, spring: () => { tone('sine', 220, 900, 0.22, 0.09); tone('triangle', 330, 1200, 0.18, 0.03); },
  splash: () => hiss(1500, 420, 0.24, 0.11, 0.8), pillar: () => { hiss(500, 2200, 0.32, 0.12, 0.7); tone('sawtooth', 90, 160, 0.26, 0.05); }, break: () => { hiss(900, 120, 0.3, 0.2, 0.6); tone('sawtooth', 160, 46, 0.24, 0.08); }, shatter: () => { hiss(4200, 1400, 0.2, 0.11, 2); run('triangle', [2093, 1568, 1245], 0.03, 0.08, 0.03); }, crackle: () => hiss(3600, 2400, 0.09, 0.05, 3), pop: () => tone('sine', 720, 1400, 0.05, 0.05), fizz: () => hiss(3000, 1200, 0.05, 0.03),
  hop: () => tone('square', 180, 330, 0.09, 0.025), thud: () => { hiss(300, 90, 0.12, 0.13, 0.6, 0, 'lowpass'); tone('sine', 110, 50, 0.12, 0.08); }, whoosh: () => hiss(500, 2400, 0.26, 0.08, 1.4), bite: () => { tone('square', 500, 160, 0.06, 0.05); hiss(2200, 900, 0.05, 0.05); }, spit: () => tone('sawtooth', 260, 620, 0.09, 0.035), puff: () => hiss(700, 260, 0.16, 0.07), fuse: () => run('square', [880, 880, 1046, 1175], 0.12, 0.06, 0.03), crash: () => { hiss(600, 70, 0.36, 0.22, 0.6, 0, 'lowpass'); hiss(2400, 600, 0.2, 0.08); },
  flame: () => hiss(900, 420, 0.4, 0.13, 0.7), gust: () => hiss(380, 1300, 0.8, 0.09, 1.2), slash: () => hiss(5200, 1500, 0.14, 0.1, 1.6), fade: () => tone('sine', 900, 240, 0.24, 0.05), chime: () => run('sine', [1046, 1318, 1568], 0.05, 0.3, 0.035), quake: () => { hiss(260, 45, 0.42, 0.26, 0.5, 0, 'lowpass'); tone('sine', 92, 34, 0.36, 0.16); }, jet: () => hiss(1300, 2600, 0.7, 0.13, 0.8), beam: () => { tone('sawtooth', 1100, 300, 0.4, 0.05); hiss(3000, 900, 0.36, 0.08); },
  tell: () => tone('triangle', 330, 392, 0.16, 0.05), open: () => run('triangle', [784, 1046], 0.07, 0.16, 0.05), rage: () => { tone('sawtooth', 110, 220, 0.5, 0.09); hiss(400, 1400, 0.45, 0.1); }, regrow: () => run('triangle', [523, 784, 1046], 0.05, 0.12, 0.04), choke: () => tone('sine', 340, 150, 0.22, 0.07),
  bossIn: () => { tone('sawtooth', 98, 92, 0.7, 0.09); tone('square', 147, 139, 0.7, 0.05); hiss(240, 80, 0.6, 0.14, 0.6, 0, 'lowpass'); }, bossDown: () => { hiss(900, 60, 0.9, 0.24, 0.5, 0, 'lowpass'); run('triangle', [392, 523, 659, 784, 1046, 1318], 0.12, 0.5, 0.08); }, stars: () => run('sine', [1046, 1318, 1568, 2093], 0.14, 0.36, 0.06),
  night: () => run('triangle', [392, 587, 784], 0.12, 0.32, 0.06), wave: () => run('square', [587, 784], 0.08, 0.1, 0.03), spawn: () => tone('sine', 300, 760, 0.16, 0.035), pick: () => run('sine', [784, 988, 1175], 0.07, 0.22, 0.05), menu: () => tone('triangle', 660, 880, 0.06, 0.04), door: () => hiss(420, 900, 0.14, 0.035), no: () => tone('square', 220, 180, 0.12, 0.04), over: () => run('triangle', [523, 494, 440, 392], 0.16, 0.36, 0.06),
};
const last = {};
export function play(name, gap = 0.04) {
  if (!on || !ctx || ctx.state !== 'running' || !LIST[name]) return;
  const t = ctx.currentTime; if (t - (last[name] ?? -9) < gap) return;
  last[name] = t; LIST[name]();
}

// ── 배경 가락 ───────────────────────────────────
// 여덟 마디를 되풀이한다. 지역마다 음계·빠르기·음색이 다르고, 보스와 만나면 낮고 빠르게 바뀐다.
const SCALE = { major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10], dream: [0, 2, 4, 6, 9], old: [0, 2, 3, 7, 8] };
const SONG = {
  title: ['major', 220, 0.36, 'sine', [0, 2, 4, 5, 4, 2, 1, -1]], 1: ['major', 196, 0.3, 'triangle', [0, 2, 4, -1, 5, 4, 2, 1]], 2: ['dream', 220, 0.34, 'sine', [0, 4, -1, 7, 5, -1, 2, 4]], 3: ['minor', 174.6, 0.38, 'sine', [0, -1, 3, 5, -1, 4, 2, -1]],
  4: ['old', 146.8, 0.26, 'triangle', [0, 0, 3, 2, 5, 3, 2, 0]], 5: ['major', 261.6, 0.28, 'triangle', [4, 5, 7, -1, 5, 4, 2, -1]], 6: ['dream', 196, 0.36, 'sine', [0, 3, 5, 7, 8, 7, 5, 3]], boss: ['old', 110, 0.19, 'square', [0, 0, 3, 0, 5, 3, 0, 2]],
};
const BASS = [0, 0, 3, 3, 1, 1, 4, 0];
let want = null, timer = 0, at = 0, beat = 0, bus = null;
const note = (sc, base, n) => { const s = SCALE[sc], o = Math.floor(n / 5); return base * 2 ** ((s[((n % 5) + 5) % 5] + 12 * o) / 12); };
function voice(type, f, t, len, vol) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.03); }
function fill() {
  const [sc, base, sp, type, line] = SONG[want], soft = type === 'square' ? 0.35 : 1;
  while (at < ctx.currentTime + 0.5) {
    const bar = Math.floor(beat / 8) % 8, i = beat % 8, n = line[(i + (bar % 2 ? 3 : 0)) % 8], root = BASS[bar];
    if (n >= 0 && !(bar === 7 && i > 4)) voice(type, note(sc, base * 2, n + (bar >= 4 ? root % 3 : 0)), at, sp * 1.7, 0.05 * soft);
    if (i % 4 === 0) voice('sine', note(sc, base / 2, root), at, sp * 3.6, 0.075); else if (want === 'boss' && i % 2 === 0) voice('triangle', note(sc, base, root), at, sp * 0.9, 0.05);
    if (i === 2 && bar % 2 === 0) voice('sine', note(sc, base * 4, root + 2), at, sp * 5, 0.012);
    at += sp; beat++;
  }
}
export function stopMusic() { clearInterval(timer); timer = 0; if (bus && ctx) { const b = bus; b.gain.cancelScheduledValues(ctx.currentTime); b.gain.setTargetAtTime(0, ctx.currentTime, 0.12); setTimeout(() => b.disconnect(), 700); } bus = null; }
export function music(name) {
  if (name === want && timer) return;
  want = name; stopMusic();
  if (!name || !on || !tune || !ctx) return;
  bus = ctx.createGain(); bus.gain.value = 0.62; bus.connect(out); at = ctx.currentTime + 0.08; beat = 0; fill(); timer = setInterval(() => { if (ctx.state === 'running') { if (at < ctx.currentTime) at = ctx.currentTime + 0.05; fill(); } }, 180);
}
export function hush(v) { if (!ctx) return; if (v) { clearInterval(timer); timer = 0; ctx.suspend().catch(() => {}); } else ctx.resume().then(() => { const w = want; want = null; if (w) music(w); }).catch(() => {}); }
