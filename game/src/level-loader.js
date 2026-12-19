// Builds a playable grid from a level's room plan (rooms, doors, cover, lamps, ponds, zones) and answers tile queries.
import { T, TILE_INFO, COVER_BY_KEY, FLOOR_BY_NAME } from './cover.js';

export const LAMP_RADIUS = 3.6;

function fillRect(level, r, code) {
  const [x0, y0, w, h] = r;
  for (let y = y0; y < y0 + h; y += 1) for (let x = x0; x < x0 + w; x += 1) setTile(level, x, y, code);
}

export function inBounds(level, x, y) {
  return x >= 0 && y >= 0 && x < level.w && y < level.h;
}

export function tileAt(level, x, y) {
  if (!inBounds(level, x, y)) return T.WALL;
  return level.grid[y * level.w + x];
}

export function setTile(level, x, y, code) {
  if (inBounds(level, x, y)) level.grid[y * level.w + x] = code;
}

/** Can nobody walk through tile (x, y)? */
export function isSolid(level, x, y) {
  return TILE_INFO[tileAt(level, x, y)].solid === true;
}

/** Does tile (x, y) stop eyes and lamp light? */
export function blocksSight(level, x, y) {
  return TILE_INFO[tileAt(level, x, y)].sight === true;
}

/** Which gamelan (ensemble index) a tile hears. */
export function zoneAt(level, x, y) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (!inBounds(level, tx, ty)) return 0;
  return level.zoneGrid[ty * level.w + tx];
}

/** The room a point stands in (by name), for logs and labels. */
export function roomAt(level, x, y) {
  for (const room of level.rooms) {
    const [rx, ry, rw, rh] = room.r;
    if (x >= rx && y >= ry && x < rx + rw && y < ry + rh) return room.name;
  }
  return 'the passage';
}

function floorNear(level, x, y) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const code = tileAt(level, x + dx, y + dy);
    if (code === T.TEAK || code === T.STONE || code === T.GRASS) return code;
  }
  return T.TEAK;
}

/** Turn a level definition (see levels.js) into the grid the game plays on. */
export function loadLevel(def, index = 0) {
  const w = def.size?.[0] ?? 34;
  const h = def.size?.[1] ?? 24;
  const level = {
    def,
    index,
    w,
    h,
    grid: new Uint8Array(w * h).fill(T.WALL),
    zoneGrid: new Uint8Array(w * h),
    rooms: def.rooms.map((room) => ({ ...room })),
    lamps: [],
    start: { x: def.start[0] + 0.5, y: def.start[1] + 0.5 },
    keris: { x: def.keris[0] + 0.5, y: def.keris[1] + 0.5 },
    exit: { x: def.exit[0] + 0.5, y: def.exit[1] + 0.5, tx: def.exit[0], ty: def.exit[1] },
    tempos: [def.tempo, ...(def.zones ?? []).map((zone) => zone.tempo)],
    zoneNames: [def.gamelan ?? 'gamelan', ...(def.zones ?? []).map((zone) => zone.name)],
  };
  for (const room of def.rooms) fillRect(level, room.r, FLOOR_BY_NAME[room.floor] ?? T.TEAK);
  for (const patch of def.patches ?? []) fillRect(level, patch.r, FLOOR_BY_NAME[patch.floor] ?? T.GRASS);
  for (const door of def.doors ?? []) setTile(level, door[0], door[1], floorNear(level, door[0], door[1]));
  for (const pond of def.ponds ?? []) fillRect(level, pond, T.POND);
  for (const [key, spots] of Object.entries(def.cover ?? {})) {
    const code = COVER_BY_KEY[key];
    if (code === undefined) throw new Error(`level ${def.id}: unknown cover kind ${key}`);
    for (const [x, y] of spots) setTile(level, x, y, code);
  }
  for (const [x, y] of def.lamps ?? []) {
    setTile(level, x, y, T.LAMP);
    level.lamps.push({ x: x + 0.5, y: y + 0.5, tx: x, ty: y, on: true, radius: LAMP_RADIUS, poly: null });
  }
  setTile(level, def.exit[0], def.exit[1], T.EXIT);
  (def.zones ?? []).forEach((zone, i) => {
    const [x0, y0, zw, zh] = zone.r;
    for (let y = y0; y < y0 + zh; y += 1) for (let x = x0; x < x0 + zw; x += 1) if (inBounds(level, x, y)) level.zoneGrid[y * w + x] = i + 1;
  });
  for (const [label, p] of [['start', def.start], ['keris', def.keris]]) {
    if (isSolid(level, p[0], p[1])) throw new Error(`level ${def.id}: ${label} at ${p} is inside a solid tile`);
  }
  return level;
}

/** Walkable 4-neighbours of a tile. */
export function neighbours(level, x, y) {
  const out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!isSolid(level, x + dx, y + dy)) out.push([x + dx, y + dy]);
  return out;
}
