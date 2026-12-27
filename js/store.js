// Everything the user creates lives in localStorage under one key.
const KEY = 'cube-trainer:v1';

const DEFAULTS = {
  status: {}, // itemKey -> 'learning' | 'learned'
  custom: {}, // itemKey -> user's own algorithm
  times: {}, // itemKey -> [ms, ...] (most recent last, capped)
  selection: { f2l: [], oll: [], pll: [] }, // itemKeys chosen for training
  presets: { f2l: {}, oll: {}, pll: {} }, // name -> itemKeys
  settings: { randomAuf: true, holdMs: 300, mode: 'random' },
};

const MAX_TIMES = 50;

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      ...structuredClone(DEFAULTS),
      ...raw,
      selection: { ...DEFAULTS.selection, ...raw.selection },
      presets: { ...DEFAULTS.presets, ...raw.presets },
      settings: { ...DEFAULTS.settings, ...raw.settings },
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export const data = load();

export function save() {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export const statusOf = (key) => data.status[key] ?? 'new';

export function setStatus(key, status) {
  if (status === 'new') delete data.status[key];
  else data.status[key] = status;
  save();
}

export function setCustom(key, alg) {
  if (alg) data.custom[key] = alg;
  else delete data.custom[key];
  save();
}

export function addTime(key, ms) {
  const list = (data.times[key] ??= []);
  list.push(Math.round(ms));
  if (list.length > MAX_TIMES) list.splice(0, list.length - MAX_TIMES);
  save();
}

export function statsFor(key) {
  const list = data.times[key] ?? [];
  if (!list.length) return null;
  const recent = list.slice(-5);
  return {
    count: list.length,
    best: Math.min(...list),
    avg: recent.reduce((a, b) => a + b, 0) / recent.length,
  };
}

export function exportData() {
  return JSON.stringify(data, null, 2);
}

export function importData(text) {
  const parsed = JSON.parse(text);
  if (typeof parsed !== 'object' || !parsed) throw new Error('Not a backup file');
  for (const k of Object.keys(DEFAULTS)) if (k in parsed) data[k] = parsed[k];
  save();
}

export function resetAll() {
  localStorage.removeItem(KEY);
  Object.assign(data, structuredClone(DEFAULTS));
}
