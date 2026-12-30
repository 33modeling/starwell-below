// 저장: localStorage(실패해도 게임은 돈다)
export const SAVE_KEY = 'starwell-below-save-v1';
export const OPT_KEY = 'starwell-below-options-v1';
export const TRIAL_KEY = 'starwell-below-trial-v1';

export function newSave() {
  return {
    version: 1, room: '2,3', saveRoom: '2,3', ab: {}, key: false, bosses: [], got: [], maxHp: 4, shot: 0,
    visited: ['2,3'], broken: {}, time: 0, deaths: 0, cleared: false, seenGates: [],
    dust: 0, own: [], worn: [], fails: {}, stars: {}, retry: null, kills: 0, seen: [],
  };
}
export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || s.version !== 1) return null;
    return tidy(newSave(), s);
  } catch { return null; }
}
// 예전 저장에 없던 칸은 기본값으로 채우고, 종류가 다른(깨진) 값은 버린다. 그 밖의 값은 그대로 옮긴다
const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'list' : typeof v);
export function tidy(base, s) {
  for (const k of Object.keys(s)) if (!(k in base) || base[k] === null || kind(base[k]) === kind(s[k])) base[k] = s[k];
  return base;
}
export function writeSave(s) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch {} }
export function loadOptions() {
  const base = { sound: true, music: true, guide: true };
  try { return tidy(base, JSON.parse(localStorage.getItem(OPT_KEY) || '{}') || {}); } catch { return base; }
}
export function writeOptions(o) { try { localStorage.setItem(OPT_KEY, JSON.stringify(o)); } catch {} }

// 별우물 시련 기록. best 가장 좋은 판, daily 날짜별 오늘의 시련, run 하던 판(밤의 첫머리)
export function loadTrial() {
  const base = { best: null, daily: {}, run: null, plays: 0 };
  try { return tidy(base, JSON.parse(localStorage.getItem(TRIAL_KEY) || '{}') || {}); } catch { return base; }
}
export function writeTrial(r) {
  const days = Object.keys(r.daily).sort(); while (days.length > 30) delete r.daily[days.shift()];
  try { localStorage.setItem(TRIAL_KEY, JSON.stringify(r)); } catch {}
}
