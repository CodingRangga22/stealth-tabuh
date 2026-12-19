// The guard kinds: how wide and far each one sees, how fast it walks, how well it hears and what its lantern lights.

const DEG = Math.PI / 180;

/**
 * fov/range: the vision cone. spot: meter points per second when it sees you lit and close.
 * shadowSight: how close you must be, in shadow, before it can make you out. hearing: multiplies noise radii.
 * lantern: radius of the light it carries (0 = none).
 */
export const GUARD_KINDS = {
  watchman: {
    key: 'watchman', label: 'WATCHMAN', fov: 66 * DEG, range: 6.4, walk: 1.9, run: 3.7, turn: 3.2,
    spot: 82, shadowSight: 2.6, hearing: 1, lantern: 2.3,
    body: '#efe2c4', trim: '#8a2b1c', ring: '#ffd27a',
  },
  captain: {
    key: 'captain', label: 'CAPTAIN', fov: 40 * DEG, range: 9.6, walk: 1.6, run: 3.5, turn: 2.4,
    spot: 96, shadowSight: 3.2, hearing: 0.85, lantern: 2.6,
    body: '#b8322a', trim: '#f2c14e', ring: '#ffb04a',
  },
};

export function kindOf(guard) {
  return GUARD_KINDS[guard.kind] ?? GUARD_KINDS.watchman;
}

/** The kinds a list of levels actually uses (what the content strip may claim). */
export function kindsUsed(levels) {
  const used = new Set();
  for (const level of levels) for (const guard of level.guards) used.add(guard.kind);
  return [...used].filter((key) => GUARD_KINDS[key]);
}
