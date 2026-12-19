// Guard movement: learnable waypoint loops with waits and looks, walking to a noise, searching, and returning to rounds.
import { kindOf } from './guard-kinds.js';
import { angleDiff } from './vision-cone.js';
import { findPath } from './pathfind.js';

const DEG = Math.PI / 180;

/** A guard as the level places it, standing at its first waypoint and facing the second. */
export function createGuard(def, index) {
  const kind = kindOf(def);
  const route = def.route.map(([x, y, wait = 0, look, tempo]) => ({ x: x + 0.5, y: y + 0.5, wait, look: look === undefined || look === null ? null : look * DEG, tempo: tempo ?? null }));
  const first = route[0];
  const next = route[1 % route.length];
  return {
    id: index,
    name: def.name,
    kind: kind.key,
    x: first.x,
    y: first.y,
    dir: next === first ? 0 : Math.atan2(next.y - first.y, next.x - first.x),
    fov: kind.fov,
    range: kind.range,
    route,
    wp: 1 % route.length,
    waitLeft: 0,
    mode: 'patrol',
    path: null,
    meter: 0,
    alert: 0,
    peakAlert: 0,
    lastSeen: null,
    noiseAt: null,
    searchLeft: 0,
    lookBase: 0,
    lookT: 0,
    calmFor: 0,
    stimulusAgo: 99,
    sees: false,
    nearMiss: 0,
    bubble: null,
    stepAcc: 0,
    moving: false,
  };
}

/** Rotate the guard toward an angle at its kind's turn speed. */
export function turnToward(guard, angle, dt, rate = kindOf(guard).turn) {
  const d = angleDiff(angle, guard.dir);
  const max = rate * dt;
  guard.dir += Math.abs(d) <= max ? d : Math.sign(d) * max;
}

/** Step toward a point; true once there. Snaps exactly, so patrol timing is the same every run. */
export function moveToward(guard, tx, ty, speed, dt) {
  const dx = tx - guard.x;
  const dy = ty - guard.y;
  const dist = Math.hypot(dx, dy);
  const step = speed * dt;
  if (dist <= step + 1e-9) {
    guard.x = tx;
    guard.y = ty;
    guard.moving = dist > 1e-9;
    guard.stepAcc += dist;
    return true;
  }
  guard.x += (dx / dist) * step;
  guard.y += (dy / dist) * step;
  guard.moving = true;
  guard.stepAcc += step;
  turnToward(guard, Math.atan2(dy, dx), dt);
  return false;
}

/** One frame of rounds: walk to the next waypoint, then wait there (facing its look) before moving on. */
export function stepPatrol(guard, dt) {
  const kind = kindOf(guard);
  if (guard.waitLeft > 0) {
    guard.moving = false;
    const here = guard.route[(guard.wp - 1 + guard.route.length) % guard.route.length];
    if (here.look !== null) turnToward(guard, here.look, dt);
    guard.waitLeft -= dt;
    return;
  }
  const target = guard.route[guard.wp];
  if (moveToward(guard, target.x, target.y, kind.walk, dt)) {
    guard.wp = (guard.wp + 1) % guard.route.length;
    guard.waitLeft = target.wait;
    // A drummer's tempo waypoint: the mission hears the kendang and changes the gamelan's speed.
    if (target.tempo) guard.cue = target.tempo;
  }
}

/** Plan a walk along the grid to a point (a noise, a last-seen mark, the route). */
export function routeTo(guard, level, x, y) {
  const path = findPath(level, guard.x, guard.y, x, y);
  guard.path = path ? path.map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 })) : [];
  return path !== null;
}

/** Follow the planned path; true when it is walked to its end. */
export function followPath(guard, speed, dt) {
  if (!guard.path || guard.path.length === 0) {
    guard.moving = false;
    return true;
  }
  const next = guard.path[0];
  if (moveToward(guard, next.x, next.y, speed, dt)) guard.path.shift();
  return guard.path.length === 0;
}

/** Look left and right around a base angle (searching a spot). */
export function sweepLook(guard, dt, width = 70 * DEG, period = 2.4) {
  guard.lookT += dt;
  turnToward(guard, guard.lookBase + Math.sin((guard.lookT / period) * Math.PI * 2) * width, dt);
}

/** The waypoint a guard resumes its rounds from. */
export function resumePoint(guard) {
  return guard.route[guard.wp];
}

/** Where this guard (on rounds) will stand and face over the next `seconds`: the forecast behind "clear in 2.4s". */
export function forecastRounds(guard, seconds, dt = 0.1) {
  const ghost = { ...guard, route: guard.route, path: null };
  const poses = [];
  for (let t = dt; t <= seconds + 1e-9; t += dt) {
    stepPatrol(ghost, dt);
    poses.push({ t, x: ghost.x, y: ghost.y, dir: ghost.dir, fov: ghost.fov, range: ghost.range });
  }
  return poses;
}
