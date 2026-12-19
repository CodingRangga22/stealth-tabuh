// Raycast vision: guards' cones and lamps' light, clipped by walls and cover tile by tile (DDA grid traversal).
import { blocksSight } from './level-loader.js';

/** Distance from (ox, oy) along `angle` to the first sight-blocking tile, at most maxDist. */
export function castRay(level, ox, oy, angle, maxDist) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let mx = Math.floor(ox);
  let my = Math.floor(oy);
  const ddx = dx === 0 ? 1e30 : Math.abs(1 / dx);
  const ddy = dy === 0 ? 1e30 : Math.abs(1 / dy);
  const stepX = dx < 0 ? -1 : 1;
  const stepY = dy < 0 ? -1 : 1;
  let sideX = dx < 0 ? (ox - mx) * ddx : (mx + 1 - ox) * ddx;
  let sideY = dy < 0 ? (oy - my) * ddy : (my + 1 - oy) * ddy;
  for (let guard = 0; guard < 256; guard += 1) {
    let dist;
    if (sideX < sideY) {
      dist = sideX;
      sideX += ddx;
      mx += stepX;
    } else {
      dist = sideY;
      sideY += ddy;
      my += stepY;
    }
    if (dist >= maxDist) return maxDist;
    if (blocksSight(level, mx, my)) return dist;
  }
  return maxDist;
}

/** Is there a clear line from (x0, y0) to (x1, y1)? */
export function lineOfSight(level, x0, y0, x1, y1) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (dist < 1e-6) return true;
  return castRay(level, x0, y0, Math.atan2(y1 - y0, x1 - x0), dist) >= dist - 1e-6;
}

/** Smallest signed difference between two angles, in (-PI, PI]. */
export function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Where a point stands relative to a cone: inside (in range and angle), or how far outside.
 * extraRange / extraAngle widen the test (the near-miss rim around a cone).
 */
export function inCone(eye, px, py, extraRange = 0, extraAngle = 0) {
  const dist = Math.hypot(px - eye.x, py - eye.y);
  const off = Math.abs(angleDiff(Math.atan2(py - eye.y, px - eye.x), eye.dir));
  const inside = dist <= eye.range + extraRange && off <= eye.fov / 2 + extraAngle;
  return { dist, off, inside };
}

/** Half-width, in rays, of the narrowest wedge a cone keeps (2 = 5 rays, about 7 degrees). */
const MIN_WEDGE = 2;
const RAYS_PER_RADIAN = 40;
const coneCache = new WeakMap();

/**
 * The cone as ray lengths across its fov, cut by walls and cover, then "opened" (min then max over a window of
 * rays) so no sliver narrower than the minimum wedge survives. The guard sees exactly the wedge that is drawn.
 */
export function coneRays(level, eye) {
  const hit = coneCache.get(eye);
  if (hit && hit.level === level && hit.x === eye.x && hit.y === eye.y && hit.dir === eye.dir && hit.fov === eye.fov && hit.range === eye.range) return hit;
  const rays = Math.max(8, Math.ceil(eye.fov * RAYS_PER_RADIAN));
  const raw = [];
  for (let i = 0; i <= rays; i += 1) raw.push(castRay(level, eye.x, eye.y, eye.dir - eye.fov / 2 + (eye.fov * i) / rays, eye.range));
  const at = (arr, i) => arr[Math.max(0, Math.min(rays, i))];
  const sweep = (arr, pick, start) => arr.map((_, i) => {
    let v = start;
    for (let j = i - MIN_WEDGE; j <= i + MIN_WEDGE; j += 1) v = pick(v, at(arr, j));
    return v;
  });
  const dist = sweep(sweep(raw, Math.min, Infinity), Math.max, 0);
  const out = { level, x: eye.x, y: eye.y, dir: eye.dir, fov: eye.fov, range: eye.range, rays, dist };
  coneCache.set(eye, out);
  return out;
}

/** Can this eye (x, y, dir, fov, range) see the point, walls and cover considered? The rim test (extras) uses bare sight lines. */
export function canSee(level, eye, px, py, extraRange = 0, extraAngle = 0) {
  const c = inCone(eye, px, py, extraRange, extraAngle);
  if (!c.inside) return null;
  if (!lineOfSight(level, eye.x, eye.y, px, py)) return null;
  if (extraRange === 0 && extraAngle === 0) {
    const cone = coneRays(level, eye);
    const i = Math.round(((angleDiff(Math.atan2(py - eye.y, px - eye.x), eye.dir) + eye.fov / 2) / eye.fov) * cone.rays);
    if (c.dist > cone.dist[Math.max(0, Math.min(cone.rays, i))] + 0.05) return null;
  }
  return c;
}

/** The wedge a cone reaches, as a fan of points (clipped by walls and cover, no slivers). */
export function conePolygon(level, eye) {
  const cone = coneRays(level, eye);
  const points = [{ x: eye.x, y: eye.y }];
  // The drawn edge is smoothed where walls or cover cut it (a short moving average), so no crown of teeth shows.
  const n = cone.dist.length;
  const smooth = cone.dist.map((d, i) => {
    if (d >= eye.range - 1e-3) return d;
    let sum = 0;
    let count = 0;
    for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j += 1) {
      sum += Math.min(cone.dist[j], eye.range);
      count += 1;
    }
    return Math.min(eye.range, (sum / count + d) / 2);
  });
  smooth.forEach((d, i) => {
    const a = eye.dir - eye.fov / 2 + (eye.fov * i) / cone.rays;
    points.push({ x: eye.x + Math.cos(a) * d, y: eye.y + Math.sin(a) * d, cut: d < eye.range - 1e-3 });
  });
  return points;
}

/** All-round visibility polygon (a lamp's light), `rays` rays out to `radius`. */
export function visibilityPolygon(level, x, y, radius, rays = 160) {
  const points = [];
  for (let i = 0; i < rays; i += 1) {
    const a = (Math.PI * 2 * i) / rays;
    const d = castRay(level, x, y, a, radius);
    points.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d });
  }
  return points;
}
