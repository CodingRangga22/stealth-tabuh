// Light that shows what is safe: pelita lamp pools and guard lanterns, shadow-cast by walls; lit = seen faster.
import { visibilityPolygon, lineOfSight } from './vision-cone.js';
import { kindOf } from './guard-kinds.js';

/** Inside this share of a light's radius you count as LIT. */
export const LIT_SHARE = 0.8;

/** Cast every lamp's light polygon once (lamps never move). */
export function prepareLamps(level) {
  for (const lamp of level.lamps) lamp.poly = visibilityPolygon(level, lamp.x, lamp.y, lamp.radius, 200);
}

/** The lights burning now: lit lamps and every guard's lantern. */
export function activeLights(world) {
  const lights = [];
  for (const lamp of world.level.lamps) if (lamp.on) lights.push({ x: lamp.x, y: lamp.y, radius: lamp.radius, poly: lamp.poly, lamp });
  for (const guard of world.guards) {
    const r = kindOf(guard).lantern;
    if (r > 0) lights.push({ x: guard.x + Math.cos(guard.dir) * 0.35, y: guard.y + Math.sin(guard.dir) * 0.35, radius: r, poly: null, guard });
  }
  return lights;
}

/** The light that falls on a point (0 dark to 1 at a flame), or 0 when every light is blocked. */
export function lightAt(world, x, y) {
  let best = 0;
  for (const light of activeLights(world)) {
    const d = Math.hypot(x - light.x, y - light.y);
    if (d > light.radius * LIT_SHARE) continue;
    if (!lineOfSight(world.level, light.x, light.y, x, y)) continue;
    best = Math.max(best, 1 - d / light.radius);
  }
  return best;
}

/** Is a point lit (guards see you from their whole cone) or in shadow (only up close)? */
export function isLit(world, x, y) {
  return lightAt(world, x, y) > 0;
}

/** Put out a lamp: its pool goes dark. */
export function snuffLamp(world, lamp) {
  if (!lamp.on) return false;
  lamp.on = false;
  world.stats.snuffed += 1;
  world.events.push({ type: 'snuff', x: lamp.x, y: lamp.y });
  return true;
}
