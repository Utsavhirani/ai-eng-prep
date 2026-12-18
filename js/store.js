// Per-visitor state, kept in this browser's localStorage.
const KEY = 'ai-eng-prep.v1';

const blank = () => ({
  theme: null,        // 'light' | 'dark' | null (follow the device)
  last: null,         // { hash, label, sub, at } last interview page
  lastLearn: null,    // { hash, label, sub, at } last learning page
  cleared: {},        // { topicId: ['L1', 'L2'] }
  seen: {},           // { itemId: timestamp }
  checks: {},         // { itemId: [checklist indexes ticked] }
  mcq: {},            // { itemId: picked option index }
});

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...blank(), ...JSON.parse(raw) } : blank();
  } catch {
    return blank();
  }
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
}

export const store = {
  get: () => state,
  update(fn) { fn(state); save(); },
  reset() { state = blank(); save(); },
};

// Theme
export function effectiveTheme() {
  if (state.theme) return state.theme;
  return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
export function applyTheme() {
  const t = effectiveTheme();
  document.documentElement.classList.toggle('t-dark', t === 'dark');
  document.documentElement.classList.toggle('t-light', t !== 'dark');
}

// Levels
export const LEVELS = ['L1', 'L2', 'L3'];
export const isCleared = (topicId, lv) => (state.cleared[topicId] || []).includes(lv);
export function highestCleared(topicId) {
  let best = null;
  for (const lv of LEVELS) if (isCleared(topicId, lv)) best = lv;
  return best;
}
export const atTarget = (topic) => isCleared(topic.id, topic.target);
