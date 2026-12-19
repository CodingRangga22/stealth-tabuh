// The courier: walking and running with wall collision, click-to-move paths, and footsteps that obey the gamelan.
import { isSolid } from './level-loader.js';
import { emitRing, NOISE } from './noise.js';
import { strikeWindowAt } from './gamelan-beat.js';
import { zoneAt } from './level-loader.js';
import { findPath } from './pathfind.js';

export const PLAYER = { walk: 4, run: 6.6, radius: 0.3 };

export function createPlayer(level) {
  return {
    x: level.start.x,
    y: level.start.y,
    dir: -Math.PI / 2,
    moving: false,
    running: false,
    stepAcc: 0,
    path: null,
    hidden: null,
    pressed: null,
    hasKeris: false,
    still: 0,
    lastStep: null,
  };
}

function blocked(level, x, y, r) {
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r);
  const y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty += 1) for (let tx = x0; tx <= x1; tx += 1) if (isSolid(level, tx, ty)) return true;
  return false;
}

/** Plan a walk to a tile (mouse click). */
export function setPathTo(world, tx, ty) {
  const p = world.player;
  const path = findPath(world.level, p.x, p.y, tx, ty);
  p.path = path ? path.map((n) => ({ x: n.x + 0.5, y: n.y + 0.5 })) : null;
  return p.path !== null;
}

/** Move by (dx, dy) tiles, sliding along walls one axis at a time; returns the distance actually moved. */
function slide(world, dx, dy) {
  const p = world.player;
  const ox = p.x;
  const oy = p.y;
  if (!blocked(world.level, p.x + dx, p.y, PLAYER.radius)) p.x += dx;
  if (!blocked(world.level, p.x, p.y + dy, PLAYER.radius)) p.y += dy;
  return Math.hypot(p.x - ox, p.y - oy);
}

/** A footstep: hidden by a strike window, or a ring every guard inside it may hear. */
function footstep(world) {
  const p = world.player;
  const ens = world.ensembles[zoneAt(world.level, p.x, p.y)];
  const window = strikeWindowAt(ens, world.t);
  const silent = window !== null;
  if (silent) {
    emitRing(world, p.x, p.y, 'hush', 'player').word = `SILENT ON THE ${window.strike.label.toUpperCase()}`;
    world.stats.silentSteps += 1;
  } else {
    const ring = emitRing(world, p.x, p.y, p.running ? 'run' : 'walk', 'player');
    ring.word = `YOUR ${p.running ? 'RUN' : 'STEP'} - HEARD ${ring.radius} tiles`;
    world.stats.heardSteps += 1;
    world.pendingRings.push(ring);
  }
  p.lastStep = { silent, t: world.t };
  world.events.push({ type: 'step', silent, run: p.running });
}

/**
 * One frame of the courier. input: { mx, my } keyboard direction (-1..1), run (bool).
 * Keyboard cancels a click path; with no keys held the courier follows the path, if any.
 */
export function stepPlayer(world, input, dt) {
  const p = world.player;
  p.running = !!input.run;
  const speed = p.running ? PLAYER.run : PLAYER.walk;
  let moved = 0;
  if (p.hidden) {
    p.moving = false;
    p.still += dt;
    return;
  }
  if (input.mx || input.my) {
    p.path = null;
    const len = Math.hypot(input.mx, input.my);
    const dx = (input.mx / len) * speed * dt;
    const dy = (input.my / len) * speed * dt;
    p.dir = Math.atan2(dy, dx);
    moved = slide(world, dx, dy);
  } else if (p.path && p.path.length > 0) {
    let budget = speed * dt;
    while (budget > 1e-9 && p.path.length > 0) {
      const next = p.path[0];
      const dx = next.x - p.x;
      const dy = next.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= budget + 1e-9) {
        p.x = next.x;
        p.y = next.y;
        moved += dist;
        budget -= dist;
        p.path.shift();
        if (dist > 1e-9) p.dir = Math.atan2(dy, dx);
        if (budget < 1e-6) break;
      } else {
        p.x += (dx / dist) * budget;
        p.y += (dy / dist) * budget;
        p.dir = Math.atan2(dy, dx);
        moved += budget;
        budget = 0;
      }
    }
    if (p.path.length === 0) p.path = null;
  }
  p.moving = moved > 1e-6;
  if (p.moving) {
    p.still = 0;
    p.pressed = null;
    p.stepAcc += moved;
    const stride = p.running ? NOISE.run.stride : NOISE.walk.stride;
    while (p.stepAcc >= stride) {
      p.stepAcc -= stride;
      footstep(world);
    }
  } else p.still += dt;
}
