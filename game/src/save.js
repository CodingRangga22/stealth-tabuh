// Saved progress: best stars and time per level, kept in localStorage (quietly skipped where storage is blocked).
const KEY = 'tabuh-save-v1';

export function loadSave() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) return { levels: {}, muted: false, ...JSON.parse(raw) };
  } catch {
    // storage blocked: play on without saving
  }
  return { levels: {}, muted: false };
}

export function writeSave(save) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(save));
  } catch {
    // storage blocked
  }
}

/** Keep the better of the old and new result for a level: stars star by star, time by minimum. */
export function recordResult(save, levelId, stars, time) {
  const old = save.levels[levelId];
  const got = [stars.unseen, stars.noAlarm, stars.par];
  save.levels[levelId] = {
    stars: got.map((g, i) => g || !!old?.stars?.[i]),
    time: old ? Math.min(old.time, time) : time,
  };
  writeSave(save);
}

export function totalStars(save) {
  return Object.values(save.levels).reduce((sum, l) => sum + l.stars.filter(Boolean).length, 0);
}
