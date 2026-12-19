// Autopilot: plans an unseen route in space-time (tile x quarter-second) around forecast cones and off-beat ears, then plays it.
import { createMission, stepMission } from './mission.js';
import { inCone, lineOfSight } from './vision-cone.js';
import { isSilent } from './gamelan-beat.js';
import { loudnessAt } from './noise.js';
import { kindOf } from './guard-kinds.js';
import { isSolid, zoneAt } from './level-loader.js';

/** Frames per planning slot: the courier walks exactly one tile per slot (4 tiles/s at 60 fps). */
export const SLOT_FRAMES = 15;
const SAMPLES = [1, 5, 10, 15];

/** Run the level with nobody to find and record every guard pose and gamelan window, frame by frame. */
function recordNight(levelDefs, index, frames) {
  const world = createMission(levelDefs, index);
  world.player.hidden = { ghost: true };
  const poses = [];
  const silent = [];
  for (let f = 1; f <= frames; f += 1) {
    stepMission(world, {});
    poses.push(world.guards.map((g) => ({ x: g.x, y: g.y, dir: g.dir, fov: g.fov, range: g.range, hearing: kindOf(g).hearing })));
    silent.push(world.ensembles.map((ens) => isSilent(ens, world.t)));
  }
  return { world, poses, silent };
}

/**
 * Find an unseen route: keris first, then the exit. margin widens every cone (tiles), angle (radians) too;
 * a bold pilot uses small margins and brushes past cones (near misses), a careful one keeps well clear.
 */
export function planLevel(levelDefs, index, opts = {}) {
  const margin = opts.margin ?? 0.9;
  const angleMargin = opts.angleMargin ?? 0.26;
  const ear = opts.earMargin ?? 0.7;
  const seconds = opts.seconds ?? 180;
  const slots = Math.floor((seconds * 60) / SLOT_FRAMES);
  const night = recordNight(levelDefs, index, slots * SLOT_FRAMES + SLOT_FRAMES);
  const level = night.world.level;
  const n = level.w * level.h;

  const walkable = new Uint8Array(n);
  for (let y = 0; y < level.h; y += 1) for (let x = 0; x < level.w; x += 1) walkable[y * level.w + x] = isSolid(level, x, y) ? 0 : 1;

  const danger = new Uint8Array(slots * n);
  const noisy = new Uint8Array(slots * n);
  for (let s = 0; s < slots; s += 1) {
    for (const k of SAMPLES) {
      const frame = s * SLOT_FRAMES + k - 1;
      const posesNow = night.poses[frame];
      for (const pose of posesNow) {
        const reach = pose.range + margin;
        const x0 = Math.max(0, Math.floor(pose.x - reach));
        const x1 = Math.min(level.w - 1, Math.floor(pose.x + reach));
        const y0 = Math.max(0, Math.floor(pose.y - reach));
        const y1 = Math.min(level.h - 1, Math.floor(pose.y + reach));
        for (let ty = y0; ty <= y1; ty += 1) {
          for (let tx = x0; tx <= x1; tx += 1) {
            const id = ty * level.w + tx;
            if (!walkable[id] || danger[s * n + id]) continue;
            const cx = tx + 0.5;
            const cy = ty + 0.5;
            const c = inCone(pose, cx, cy, margin, angleMargin);
            const close = c.dist < 1.7;
            if ((c.inside && lineOfSight(level, pose.x, pose.y, cx, cy)) || close) danger[s * n + id] = 1;
          }
        }
      }
      for (let id = 0; id < n; id += 1) {
        if (!walkable[id] || noisy[s * n + id]) continue;
        const cx = (id % level.w) + 0.5;
        const cy = Math.floor(id / level.w) + 0.5;
        if (night.silent[frame][zoneAt(level, cx, cy)]) continue;
        for (const pose of posesNow) {
          if (Math.hypot(pose.x - cx, pose.y - cy) > 9) continue;
          const ring = { kind: 'walk', x: cx, y: cy };
          if (loudnessAt(level, ring, pose.x, pose.y, pose.hearing + ear / 4.5) > 0) {
            noisy[s * n + id] = 1;
            break;
          }
        }
      }
    }
  }

  const start = Math.floor(level.start.y) * level.w + Math.floor(level.start.x);
  const keris = Math.floor(level.keris.y) * level.w + Math.floor(level.keris.x);
  const exit = opts.goal ? opts.goal[1] * level.w + opts.goal[0] : level.exit.ty * level.w + level.exit.tx;
  const state = (s, id, k) => (s * n + id) * 2 + k;
  const parent = new Int32Array(slots * n * 2).fill(-1);
  let frontier = [[start, 0]];
  parent[state(0, start, 0)] = state(0, start, 0);
  let found = -1;
  const DIRS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let s = 0; s < slots - 1 && found < 0; s += 1) {
    const next = [];
    for (const [id, k] of frontier) {
      if (danger[s * n + id]) continue;
      const x = id % level.w;
      const y = (id - x) / level.w;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= level.w || ny >= level.h) continue;
        const nid = ny * level.w + nx;
        if (!walkable[nid] || danger[s * n + nid]) continue;
        if ((dx || dy) && (noisy[s * n + id] || noisy[s * n + nid])) continue;
        const nk = opts.goal || k === 1 || nid === keris ? 1 : 0;
        const st = state(s + 1, nid, nk);
        if (parent[st] !== -1) continue;
        parent[st] = state(s, id, k);
        if (nk === 1 && nid === exit) {
          found = st;
          break;
        }
        next.push([nid, nk]);
      }
      if (found >= 0) break;
    }
    frontier = next;
  }
  if (found < 0) return null;
  const tiles = [];
  for (let st = found; ; st = parent[st]) {
    const id = (st >> 1) % n;
    const s = Math.floor((st >> 1) / n);
    tiles.push({ s, x: id % level.w, y: Math.floor(id / level.w) });
    if (parent[st] === st) break;
  }
  tiles.reverse();
  return { tiles, seconds: (tiles.length - 1) * SLOT_FRAMES / 60 };
}

/** The input for frame `frame` (1-based) of a plan: a step to the next tile at the start of each slot. */
export function planInput(plan, frame) {
  if ((frame - 1) % SLOT_FRAMES !== 0) return {};
  const s = (frame - 1) / SLOT_FRAMES;
  const here = plan.tiles[s];
  const next = plan.tiles[s + 1];
  if (!here || !next || (here.x === next.x && here.y === next.y)) return {};
  return { goto: { x: next.x, y: next.y } };
}

/** Play a plan through the real rules. Stops at the end, or early at `untilFrame`. */
export function playPlan(levelDefs, index, plan, untilFrame = Infinity, onFrame = null) {
  const world = createMission(levelDefs, index);
  for (let frame = 1; frame <= untilFrame && !world.over; frame += 1) {
    stepMission(world, planInput(plan, frame));
    if (onFrame) onFrame(world, frame);
    if (frame > plan.tiles.length * SLOT_FRAMES + 120) break;
  }
  return world;
}
