// Level lint: patrol legs must run over open floor, doors must join two floors, start, keris and exit must connect,
// every gamelan must have a rack in its zone. Usage: node tools/level-lint.mjs [levelIndex] [--map]
import { LEVELS } from '../game/src/levels.js';
import { loadLevel, isSolid, tileAt, zoneAt } from '../game/src/level-loader.js';
import { T } from '../game/src/cover.js';

const only = process.argv[2] !== undefined && !process.argv[2].startsWith('--') ? Number(process.argv[2]) : null;
const showMap = process.argv.includes('--map');
const CHARS = { [T.WALL]: '#', [T.TEAK]: '.', [T.STONE]: ',', [T.GRASS]: '"', [T.POND]: '~', [T.EXIT]: 'X', [T.LAMP]: '*', [T.PILLAR]: 'P', [T.SCREEN]: 'B', [T.GAMELAN]: 'G', [T.PLANTER]: 'F', [T.CHEST]: 'K', [T.TABLE]: 'T' };

function reachable(level, from) {
  const seen = new Set([`${from[0]},${from[1]}`]);
  const queue = [from];
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key) || isSolid(level, nx, ny)) continue;
      seen.add(key);
      queue.push([nx, ny]);
    }
  }
  return seen;
}

let problems = 0;
LEVELS.forEach((def, i) => {
  if (only !== null && i !== only) return;
  const out = [];
  let level;
  try {
    level = loadLevel(def, i);
  } catch (err) {
    console.log(`${def.id}: ${err.message}`);
    problems += 1;
    return;
  }
  for (const g of def.guards) {
    const pts = g.route;
    for (let k = 0; k < pts.length; k += 1) {
      const a = pts[k];
      const b = pts[(k + 1) % pts.length];
      const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 4) || 1;
      for (let s = 0; s <= steps; s += 1) {
        const x = Math.floor(a[0] + 0.5 + ((b[0] - a[0]) * s) / steps);
        const y = Math.floor(a[1] + 0.5 + ((b[1] - a[1]) * s) / steps);
        if (isSolid(level, x, y)) {
          out.push(`${g.name}: leg ${k + 1} crosses solid tile ${x},${y}`);
          break;
        }
      }
    }
  }
  for (const [x, y] of def.doors) {
    const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !isSolid(level, x + dx, y + dy)).length;
    if (open < 2) out.push(`door ${x},${y} joins ${open} floor`);
  }
  const from = reachable(level, def.start);
  if (!from.has(`${def.keris[0]},${def.keris[1]}`)) out.push('keris not reachable');
  if (!from.has(`${def.exit[0]},${def.exit[1]}`)) out.push('exit not reachable');
  const racks = new Set();
  for (let y = 0; y < level.h; y += 1) for (let x = 0; x < level.w; x += 1) if (tileAt(level, x, y) === T.GAMELAN) racks.add(zoneAt(level, x, y));
  level.tempos.forEach((tempo, z) => { if (!racks.has(z)) out.push(`gamelan ${z} (${level.zoneNames[z]}) has no rack in its zone`); });
  for (const g of def.guards) if (!isSolid(level, g.route[0][0], g.route[0][1]) && Math.hypot(g.route[0][0] - def.start[0], g.route[0][1] - def.start[1]) < 4) out.push(`${g.name} starts within 4 tiles of the courier`);
  console.log(`${def.id} ${def.name}: ${out.length ? out.join('; ') : 'ok'}`);
  problems += out.length;
  if (showMap) {
    for (let y = 0; y < level.h; y += 1) {
      let row = '';
      for (let x = 0; x < level.w; x += 1) {
        let c = CHARS[tileAt(level, x, y)] ?? '?';
        if (x === def.start[0] && y === def.start[1]) c = 'S';
        if (x === def.keris[0] && y === def.keris[1]) c = 'k';
        def.guards.forEach((g, gi) => g.route.forEach(([rx, ry]) => { if (rx === x && ry === y) c = String(gi); }));
        row += c;
      }
      console.log(row);
    }
  }
});
if (problems) {
  console.log(`${problems} problem(s)`);
  process.exitCode = 1;
} else console.log('every level lints clean');
