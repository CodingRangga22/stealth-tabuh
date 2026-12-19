// Shortest walkable routes on the tile grid (breadth-first), for click-to-move and for guards walking to a noise.
import { isSolid, inBounds } from './level-loader.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Tiles from start to goal (start excluded, goal included), or null when the goal cannot be reached. */
export function findPath(level, sx, sy, gx, gy, maxNodes = 4000) {
  sx = Math.floor(sx); sy = Math.floor(sy); gx = Math.floor(gx); gy = Math.floor(gy);
  if (!inBounds(level, gx, gy) || isSolid(level, gx, gy)) return null;
  if (sx === gx && sy === gy) return [];
  const w = level.w;
  const prev = new Int32Array(level.w * level.h).fill(-1);
  const start = sy * w + sx;
  prev[start] = start;
  const queue = [start];
  for (let head = 0; head < queue.length && head < maxNodes; head += 1) {
    const cur = queue[head];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!inBounds(level, nx, ny) || isSolid(level, nx, ny)) continue;
      const id = ny * w + nx;
      if (prev[id] !== -1) continue;
      prev[id] = cur;
      if (nx === gx && ny === gy) {
        const path = [];
        for (let at = id; at !== start; at = prev[at]) path.push({ x: at % w, y: Math.floor(at / w) });
        return path.reverse();
      }
      queue.push(id);
    }
  }
  return null;
}

/** The walkable tile nearest to (x, y), searching outward ring by ring. */
export function nearestWalkable(level, x, y) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  for (let r = 0; r < 6; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (inBounds(level, tx + dx, ty + dy) && !isSolid(level, tx + dx, ty + dy)) return { x: tx + dx, y: ty + dy };
      }
    }
  }
  return null;
}
