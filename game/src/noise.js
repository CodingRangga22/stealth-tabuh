// Footstep and clatter rings: how far a sound carries, who hears it through walls, and the rings drawn on the map.
import { blocksSight } from './level-loader.js';

/** Sound kinds. radius in tiles; alert = meter points a guard at the centre gains (less at the rim). */
export const NOISE = {
  walk: { radius: 4.5, alert: 36, word: 'tap', stride: 0.5 },
  run: { radius: 7.5, alert: 64, word: 'THUD', stride: 0.75 },
  pebble: { radius: 5.0, alert: 48, word: 'CLAK' },
  hush: { radius: 0.9, alert: 0, word: '' },
  guardStep: { radius: 1.7, alert: 0, word: '', stride: 0.8 },
};

/** Each wall or cover tile between a sound and an ear takes this much off its radius. */
export const WALL_DAMPING = 1.1;

/** How many sight-blocking tiles lie on the straight line between two points. */
export function wallsBetween(level, x0, y0, x1, y1) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const samples = Math.ceil(dist * 3);
  let count = 0;
  let lastX = -1;
  let lastY = -1;
  for (let i = 1; i < samples; i += 1) {
    const tx = Math.floor(x0 + ((x1 - x0) * i) / samples);
    const ty = Math.floor(y0 + ((y1 - y0) * i) / samples);
    if (tx === lastX && ty === lastY) continue;
    lastX = tx;
    lastY = ty;
    if (blocksSight(level, tx, ty)) count += 1;
  }
  return count;
}

/** How loud a ring is where a listener stands: 0 (unheard) to 1 (at the centre). */
export function loudnessAt(level, ring, x, y, hearing = 1) {
  const kind = NOISE[ring.kind];
  if (!kind || kind.alert <= 0) return 0;
  const reach = kind.radius * hearing - wallsBetween(level, ring.x, ring.y, x, y) * WALL_DAMPING;
  const dist = Math.hypot(x - ring.x, y - ring.y);
  if (reach <= 0 || dist > reach) return 0;
  return 1 - (dist / reach) * 0.55;
}

/** Make a ring in the world: drawn, and (for heard kinds) offered to every guard's ears. */
export function emitRing(world, x, y, kind, source) {
  const def = NOISE[kind];
  const ring = { x, y, kind, source, radius: def.radius, alert: def.alert, age: 0, life: kind === 'guardStep' ? 0.9 : 1.1, word: def.word, heardBy: [] };
  world.rings.push(ring);
  return ring;
}

/** Age the rings and drop the faded ones. */
export function stepRings(world, dt) {
  for (const ring of world.rings) ring.age += dt;
  world.rings = world.rings.filter((ring) => ring.age < ring.life);
}
