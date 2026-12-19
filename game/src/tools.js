// The courier's four tools: toss a pebble (a lure), snuff a pelita, hide (batik screen / pillar), wait for the gong.
import { T } from './cover.js';
import { tileAt } from './level-loader.js';
import { castRay } from './vision-cone.js';
import { emitRing } from './noise.js';
import { snuffLamp } from './lighting.js';

export const TOOLS = [
  { key: 'pebble', name: 'PEBBLE', keys: 'Q / right-click', does: 'clatters where it lands: guards go to look' },
  { key: 'snuff', name: 'SNUFF', keys: 'E at a pelita', does: 'puts out a lamp: its pool goes dark' },
  { key: 'hide', name: 'HIDE', keys: 'E at a screen / pillar', does: 'step into a batik screen or press to a pillar' },
  { key: 'wait', name: 'WAIT', keys: 'Space', does: 'hold still until the next gong' },
];

export const PEBBLE_RANGE = 6.5;
const PEBBLE_FLIGHT = 0.45;

/** Throw a pebble toward a point; it lands short of walls and clatters there. */
export function tossPebble(world, tx, ty) {
  const p = world.player;
  if (world.pebblesLeft <= 0 || p.hidden || world.over) return false;
  const angle = Math.atan2(ty - p.y, tx - p.x);
  const want = Math.min(PEBBLE_RANGE, Math.hypot(tx - p.x, ty - p.y));
  const free = castRay(world.level, p.x, p.y, angle, want + 0.3);
  const d = Math.max(0.6, Math.min(want, free - 0.35));
  world.pebblesLeft -= 1;
  world.stats.pebbles += 1;
  world.pebbles.push({ x0: p.x, y0: p.y, x1: p.x + Math.cos(angle) * d, y1: p.y + Math.sin(angle) * d, t: 0, dur: PEBBLE_FLIGHT });
  world.events.push({ type: 'toss' });
  return true;
}

/** Fly pebbles; a landing pebble makes a clatter ring guards hear. */
export function stepPebbles(world, dt) {
  for (const pebble of world.pebbles) {
    pebble.t += dt;
    if (pebble.t >= pebble.dur && !pebble.landed) {
      pebble.landed = true;
      world.pendingRings.push(emitRing(world, pebble.x1, pebble.y1, 'pebble', 'pebble'));
      world.events.push({ type: 'clatter', x: pebble.x1, y: pebble.y1 });
    }
  }
  world.pebbles = world.pebbles.filter((pebble) => pebble.t < pebble.dur + 0.6);
}

/** What E would do here: the nearest screen, lamp or pillar next to the courier. */
export function nearbyInteraction(world) {
  const p = world.player;
  if (p.hidden) return { kind: 'leave', label: 'E - step out of the screen' };
  const tx = Math.floor(p.x);
  const ty = Math.floor(p.y);
  let best = null;
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const code = tileAt(world.level, tx + dx, ty + dy);
      const dist = Math.hypot(tx + dx + 0.5 - p.x, ty + dy + 0.5 - p.y);
      if (dist > 1.25) continue;
      let option = null;
      if (code === T.SCREEN) option = { kind: 'hide', label: 'E - hide in the batik screen', rank: 0 };
      else if (code === T.LAMP) {
        const lamp = world.level.lamps.find((l) => l.tx === tx + dx && l.ty === ty + dy);
        if (lamp?.on) option = { kind: 'snuff', label: 'E - snuff the pelita', rank: 1, lamp };
      } else if (code === T.PILLAR && !p.pressed) option = { kind: 'press', label: 'E - press to the pillar', rank: 2 };
      if (option && (!best || option.rank < best.rank || (option.rank === best.rank && dist < best.dist))) best = { ...option, tx: tx + dx, ty: ty + dy, dist };
    }
  }
  return best;
}

/** Use whatever is at hand (E). Returns what happened, or null. */
export function interact(world) {
  const p = world.player;
  const option = nearbyInteraction(world);
  if (!option || world.over) return null;
  if (option.kind === 'leave') {
    p.hidden = null;
    world.events.push({ type: 'unhide' });
  } else if (option.kind === 'hide') {
    p.hidden = { tx: option.tx, ty: option.ty, kind: 'screen' };
    p.path = null;
    world.stats.hides += 1;
    world.events.push({ type: 'hide' });
  } else if (option.kind === 'snuff') snuffLamp(world, option.lamp);
  else if (option.kind === 'press') {
    p.pressed = { tx: option.tx, ty: option.ty };
    p.path = null;
    world.events.push({ type: 'press' });
  }
  return option.kind;
}

/** Hold still until the next gong (Space): the game runs fast until it strikes, or until a guard grows suspicious. */
export function startWaiting(world) {
  if (world.over) return false;
  world.waiting = true;
  world.player.path = null;
  return true;
}
