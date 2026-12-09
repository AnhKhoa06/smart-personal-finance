const KEY = "sf-cal-levels";
export const DEFAULT_LEVELS: [number, number] = [100_000, 500_000];

export function loadLevels(): [number, number] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "");
    if (Array.isArray(v) && v[0] > 0 && v[1] > v[0]) return [v[0], v[1]];
  } catch {
    /* dùng mặc định */
  }
  return DEFAULT_LEVELS;
}

export const saveLevels = (v: [number, number]) =>
  localStorage.setItem(KEY, JSON.stringify(v));

export const resetLevels = () => localStorage.removeItem(KEY);
