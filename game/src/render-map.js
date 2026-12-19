// Draws the palace plan: teak, stone and grass floors, carved walls, outlined cover, ponds, lamp pools in the dark.
import { T, TILE_INFO, isCover } from './cover.js';
import { tileAt, isSolid, zoneAt } from './level-loader.js';
import { TEMPOS } from './gamelan-beat.js';
import { activeLights } from './lighting.js';
import { visibilityPolygon } from './vision-cone.js';

/** Screen layout: the map sits left, under the top bar. Tiles are 28 px. */
export const VIEW = { W: 1280, H: 800, TILE: 28, MAP_X: 8, MAP_Y: 78, MAP_W: 34 * 28, MAP_H: 24 * 28 };
const S = VIEW.TILE;

export const PALETTE = {
  dark: 'rgba(5,4,12,0.74)',
  gold: '#e8b64c',
  goldBright: '#ffd98a',
  teal: '#55e0c6',
  red: '#ff5a3c',
  amber: '#ffb340',
  cream: '#f4e7cc',
};

function hash(x, y, k = 0) {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function shade(base, amount) {
  const n = parseInt(base.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + amount * 255)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function drawTeak(ctx, x, y) {
  const px = x * S;
  const py = y * S;
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = shade('#3e2614', (hash(x, y, i) - 0.5) * 0.06);
    ctx.fillRect(px, py + i * 7, S, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px, py + i * 7 + 6, S, 1);
    const seam = Math.floor(hash(x, y, i + 9) * S);
    ctx.fillRect(px + seam, py + i * 7, 1, 6);
  }
  if (hash(x, y, 77) < 0.08) {
    ctx.strokeStyle = 'rgba(20,10,4,0.6)';
    ctx.beginPath();
    ctx.ellipse(px + 14, py + 10, 3, 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawStone(ctx, x, y) {
  const px = x * S;
  const py = y * S;
  for (let j = 0; j < 2; j += 1) {
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = shade('#352c26', (hash(x * 2 + i, y * 2 + j, 3) - 0.5) * 0.06);
      ctx.fillRect(px + i * 14 + 1, py + j * 14 + 1, 13, 13);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.0)';
}

function drawGrass(ctx, x, y) {
  const px = x * S;
  const py = y * S;
  ctx.fillStyle = shade('#1f3a22', (hash(x, y, 5) - 0.5) * 0.05);
  ctx.fillRect(px, py, S, S);
  ctx.strokeStyle = 'rgba(120,170,90,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i += 1) {
    const gx = px + hash(x, y, i + 20) * S;
    const gy = py + hash(x, y, i + 40) * S;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 1.5, gy - 4);
    ctx.stroke();
  }
}

function drawPond(ctx, x, y) {
  const px = x * S;
  const py = y * S;
  ctx.fillStyle = '#123c46';
  ctx.fillRect(px, py, S, S);
  ctx.strokeStyle = 'rgba(150,225,235,0.35)';
  ctx.beginPath();
  ctx.arc(px + 8 + hash(x, y, 1) * 12, py + 8 + hash(x, y, 2) * 12, 5, 0.2, 2.4);
  ctx.stroke();
  if (hash(x, y, 3) < 0.55) {
    const lx = px + 6 + hash(x, y, 4) * 16;
    const ly = py + 6 + hash(x, y, 6) * 16;
    ctx.fillStyle = '#2f6a3c';
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.arc(lx, ly, 6, 0.4, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    if (hash(x, y, 8) < 0.5) {
      ctx.fillStyle = '#f39ac0';
      ctx.beginPath();
      ctx.arc(lx + 2, ly - 1, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWall(ctx, level, x, y) {
  const px = x * S;
  const py = y * S;
  ctx.fillStyle = shade('#4a2d18', (hash(x, y, 31) - 0.5) * 0.03);
  ctx.fillRect(px, py, S, S);
  ctx.strokeStyle = 'rgba(214,160,80,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 4.5, py + 4.5, S - 9, S - 9);
  const open = (dx, dy) => {
    const c = tileAt(level, x + dx, y + dy);
    return c !== T.WALL && c !== T.EXIT && x + dx >= 0 && y + dy >= 0 && x + dx < level.w && y + dy < level.h;
  };
  ctx.fillStyle = 'rgba(240,190,110,0.55)';
  if (open(0, -1)) ctx.fillRect(px, py, S, 2);
  if (open(-1, 0)) ctx.fillRect(px, py, 2, S);
  if (open(1, 0)) ctx.fillRect(px + S - 2, py, 2, S);
  if (open(0, 1)) {
    ctx.fillStyle = '#1c1008';
    ctx.fillRect(px, py + S - 6, S, 6);
    ctx.fillStyle = 'rgba(240,190,110,0.55)';
    ctx.fillRect(px, py + S - 7, S, 1.5);
  }
}

/** The darkness, with walls left out so the plan's outline always reads. Built once per level. */
function darkMask(level, canvas) {
  if (level.darkMask) return level.darkMask;
  const mask = document.createElement('canvas');
  mask.width = canvas.width;
  mask.height = canvas.height;
  const m = mask.getContext('2d');
  m.fillStyle = PALETTE.dark;
  m.fillRect(0, 0, mask.width, mask.height);
  m.globalCompositeOperation = 'destination-out';
  m.fillStyle = 'rgba(0,0,0,0.6)';
  for (let y = 0; y < level.h; y += 1) for (let x = 0; x < level.w; x += 1) if (tileAt(level, x, y) === T.WALL) m.fillRect(x * S, y * S, S, S - (tileAt(level, x, y + 1) === T.WALL ? 0 : 6));
  level.darkMask = mask;
  return mask;
}

function coverShadow(ctx, x, y, draw) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;
  draw();
  ctx.restore();
}

/** One piece of cover (or a lamp stand) on its tile. */
export function drawCoverPiece(ctx, code, x, y, seed = 0) {
  const px = x * S;
  const py = y * S;
  const cx = px + S / 2;
  const cy = py + S / 2;
  if (code === T.PILLAR) {
    // A round stone column: its long cast shadow on the floor, the shaft, a carved capital ring.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx + 7, cy + 8, 13, 7, 0.75, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 11);
    g.addColorStop(0, '#e4dccb');
    g.addColorStop(0.6, '#a59c8b');
    g.addColorStop(1, '#5f584d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b352d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.stroke();
  } else if (code === T.SCREEN) {
    // A folding batik screen: three hinged panels in a zigzag, soga brown with a cream parang pattern.
    const pts = screenZigzag(px, cy);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 4;
    ctx.strokeStyle = '#3a1c10';
    ctx.lineWidth = 9;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
    ctx.restore();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#8a3c1e';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
    ctx.fillStyle = '#f3dfb0';
    for (let i = 0; i < 3; i += 1) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      for (let k = 1; k <= 3; k += 1) {
        const t = k / 4;
        ctx.beginPath();
        ctx.arc(ax + (bx - ax) * t, ay + (by - ay) * t, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#e8b85a';
    for (const [hx, hy] of pts) {
      ctx.beginPath();
      ctx.arc(hx, hy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (code === T.GAMELAN) {
    coverShadow(ctx, x, y, () => {
      ctx.fillStyle = '#4a2814';
      ctx.fillRect(px + 1, py + 3, S - 2, S - 6);
    });
    ctx.strokeStyle = '#c8903f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 1.5, py + 3.5, S - 3, S - 7);
    if (seed === 'gong') {
      // The gong on its frame: two carved posts, a crossbar, the bronze gong with its boss.
      ctx.fillStyle = '#7a4a22';
      ctx.fillRect(px + 2, py + 4, 3, S - 8);
      ctx.fillRect(px + S - 5, py + 4, 3, S - 8);
      ctx.fillRect(px + 2, py + 6, S - 4, 2.5);
      const gg = ctx.createRadialGradient(cx - 2, cy - 1, 1, cx, cy + 1, 9);
      gg.addColorStop(0, '#ffe39a');
      gg.addColorStop(0.5, '#c98a2c');
      gg.addColorStop(1, '#6a3d12');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(cx, cy + 1.5, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffeab0';
      ctx.beginPath();
      ctx.arc(cx, cy + 1.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // A bonang row: two lines of small bronze kettles on cords.
      for (let r = 0; r < 2; r += 1) {
        for (let i = 0; i < 3; i += 1) {
          const kx = px + 6 + i * 8;
          const ky = py + 10 + r * 9;
          ctx.fillStyle = '#b97a2c';
          ctx.beginPath();
          ctx.arc(kx, ky, 3.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffd98a';
          ctx.beginPath();
          ctx.arc(kx - 0.6, ky - 0.6, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (code === T.PLANTER) {
    coverShadow(ctx, x, y, () => {
      ctx.fillStyle = '#5b5552';
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#2f5a2e';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + seed;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, 5, 2.6, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff2d0';
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2 + seed * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f7c04a';
    ctx.beginPath();
    ctx.arc(cx, cy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (code === T.CHEST) {
    coverShadow(ctx, x, y, () => {
      ctx.fillStyle = '#5a3418';
      ctx.fillRect(px + 3, py + 6, S - 6, S - 12);
    });
    ctx.strokeStyle = '#c9963f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 3.5, py + 6.5, S - 7, S - 13);
    ctx.beginPath();
    ctx.moveTo(px + 4, cy);
    ctx.lineTo(px + S - 4, cy);
    ctx.stroke();
  } else if (code === T.TABLE) {
    coverShadow(ctx, x, y, () => {
      ctx.fillStyle = '#6b3d1d';
      ctx.fillRect(px + 2, py + 5, S - 4, S - 10);
    });
    ctx.fillStyle = '#3f7a3a';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcf5a';
    ctx.fillRect(cx - 3, cy - 3, 2, 2);
    ctx.fillStyle = '#f06a8a';
    ctx.fillRect(cx + 1, cy - 1, 2, 2);
    ctx.fillStyle = '#f4ead2';
    ctx.fillRect(cx - 1, cy + 2, 2, 2);
  } else if (code === T.LAMP) {
    ctx.fillStyle = '#3a2410';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d6a24c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** The hinge points of a folding screen drawn across a tile. */
function screenZigzag(px, cy) {
  return [[px + 3, cy + 5], [px + 10, cy - 6], [px + 18, cy + 6], [px + 25, cy - 5]];
}

/** The first rack of a gamelan cluster (none to its left or above) holds the gong; the rest are bonang rows. */
function gamelanVariant(level, x, y) {
  return tileAt(level, x - 1, y) !== T.GAMELAN && tileAt(level, x, y - 1) !== T.GAMELAN ? 'gong' : 'bonang';
}

/** Every gong in the level with the gamelan (zone) it belongs to and the room it plays in. */
export function gongsOf(level) {
  if (level.gongs) return level.gongs;
  level.gongs = [];
  for (let y = 0; y < level.h; y += 1) {
    for (let x = 0; x < level.w; x += 1) {
      if (tileAt(level, x, y) !== T.GAMELAN || gamelanVariant(level, x, y) !== 'gong') continue;
      const room = level.rooms.find((r) => x >= r.r[0] && y >= r.r[1] && x < r.r[0] + r.r[2] && y < r.r[1] + r.r[3]);
      let run = 1;
      const across = tileAt(level, x + 1, y) === T.GAMELAN;
      while (tileAt(level, x + (across ? run : 0), y + (across ? 0 : run)) === T.GAMELAN) run += 1;
      level.gongs.push({ x, y, zone: zoneAt(level, x, y), room, across, run });
    }
  }
  return level.gongs;
}

/** THE RULE ON THE BOARD: each gamelan's strike sends a teal ripple across its room; the set shows its tempo. */
export function drawGamelanPulse(ctx, world, time) {
  const level = world.level;
  const plated = new Set();
  for (const gong of gongsOf(level)) {
    const ens = world.ensembles[gong.zone];
    if (!ens || !gong.room) continue;
    const gx = (gong.x + 0.5) * S;
    const gy = (gong.y + 0.5) * S;
    const [rx, ry, rw, rh] = gong.room.r;
    const hit = world.lastStrike[gong.zone];
    const age = hit ? world.t - hit.t : 99;
    if (age < 1.3) {
      const k = age / 1.3;
      const big = hit.kind === 'gong';
      const maxR = Math.hypot(rw, rh) * S * (big ? 1 : 0.6);
      ctx.save();
      ctx.beginPath();
      ctx.rect(rx * S, ry * S, rw * S, rh * S);
      ctx.clip();
      for (const lag of big ? [0, 0.12] : [0]) {
        const kk = Math.max(0, k - lag);
        ctx.strokeStyle = `rgba(85,224,198,${(big ? 0.55 : 0.32) * (1 - kk)})`;
        ctx.lineWidth = (big ? 14 : 8) * (1 - kk) + 2;
        ctx.beginPath();
        ctx.arc(gx, gy, 10 + kk * maxR, 0, Math.PI * 2);
        ctx.stroke();
      }
      const flash = ctx.createRadialGradient(gx, gy, 0, gx, gy, 34);
      flash.addColorStop(0, `rgba(140,255,230,${0.7 * (1 - k)})`);
      flash.addColorStop(1, 'rgba(85,224,198,0)');
      ctx.fillStyle = flash;
      ctx.fillRect(gx - 34, gy - 34, 68, 68);
      ctx.restore();
    }
    // The tempo plate beside the set: where the gamelan is and how fast it plays now.
    const mid = gong.across ? [(gong.x + gong.run / 2) * S, (gong.y + 0.5) * S] : [(gong.x + 0.5) * S, (gong.y + gong.run / 2) * S];
    let lx = mid[0];
    let ly = mid[1];
    let align = 'center';
    if (gong.across) ly += isSolid(level, gong.x, gong.y + 1) ? -24 : 26;
    else {
      // A rack standing along a wall: the plate goes on the row below it (or above), against that wall.
      const below = !isSolid(level, gong.x, gong.y + gong.run);
      ly = below ? (gong.y + gong.run) * S + 12 : gong.y * S - 12;
      align = isSolid(level, gong.x + 1, gong.y) ? 'right' : 'left';
      lx = align === 'right' ? (gong.x + 1) * S - 2 : gong.x * S + 2;
    }
    if (plated.has(gong.zone)) continue;
    plated.add(gong.zone);
    if (align === 'center') lx = Math.max(90, Math.min(level.w * S - 90, lx));
    const tempo = TEMPOS[ens.tempo];
    label(ctx, `\u266A ${tempo.name} ${ens.bpm} BPM`, lx, ly, 14, '#7ff0dc', align, '800');
  }
}

function drawExit(ctx, x, y) {
  const px = x * S;
  const py = y * S;
  ctx.fillStyle = '#2b1a0c';
  ctx.fillRect(px, py, S, S);
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(px + 2, py + 2, S - 4, S - 4);
  ctx.strokeStyle = '#f0c45a';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 3, py + 3, S - 6, S - 6);
}

/** Paint the static plan once per level onto its own canvas. */
export function buildMapLayer(level, makeCanvas) {
  const canvas = makeCanvas(level.w * S, level.h * S);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b0705';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < level.h; y += 1) {
    for (let x = 0; x < level.w; x += 1) {
      const code = tileAt(level, x, y);
      if (code === T.WALL) continue;
      const floorCode = code === T.STONE || code === T.GRASS || code === T.TEAK ? code : floorUnder(level, x, y);
      if (floorCode === T.STONE) {
        ctx.fillStyle = '#1b1a1f';
        ctx.fillRect(x * S, y * S, S, S);
        drawStone(ctx, x, y);
      } else if (floorCode === T.GRASS) drawGrass(ctx, x, y);
      else drawTeak(ctx, x, y);
      if (code === T.POND) drawPond(ctx, x, y);
    }
  }
  for (let y = 0; y < level.h; y += 1) for (let x = 0; x < level.w; x += 1) if (tileAt(level, x, y) === T.WALL) drawWall(ctx, level, x, y);
  for (let y = 0; y < level.h; y += 1) {
    for (let x = 0; x < level.w; x += 1) {
      const code = tileAt(level, x, y);
      if (code === T.EXIT) drawExit(ctx, x, y);
      else if (isCover(code) || code === T.LAMP) drawCoverPiece(ctx, code, x, y, code === T.GAMELAN ? gamelanVariant(level, x, y) : hash(x, y, 11) * 6);
    }
  }
  return canvas;
}

function floorUnder(level, x, y) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
    const c = tileAt(level, x + dx, y + dy);
    if (c === T.TEAK || c === T.STONE || c === T.GRASS) return c;
  }
  return T.TEAK;
}

function polyPath(ctx, poly) {
  ctx.beginPath();
  poly.forEach((p, i) => (i ? ctx.lineTo(p.x * S, p.y * S) : ctx.moveTo(p.x * S, p.y * S)));
  ctx.closePath();
}

/** Darkness over the plan with warm pools cut out where lamps and lanterns reach (shadows cast by walls and cover). */
export function drawLighting(ctx, world, darkCanvas, time) {
  const dctx = darkCanvas.getContext('2d');
  dctx.globalCompositeOperation = 'source-over';
  dctx.clearRect(0, 0, darkCanvas.width, darkCanvas.height);
  dctx.drawImage(darkMask(world.level, darkCanvas), 0, 0);
  dctx.globalCompositeOperation = 'destination-out';
  const lights = activeLights(world);
  for (const light of lights) {
    const poly = light.poly ?? visibilityPolygon(world.level, light.x, light.y, light.radius, 72);
    light.drawPoly = poly;
    const flicker = 1 + Math.sin(time * 9 + light.x * 3) * 0.025;
    const r = light.radius * S * flicker;
    const g = dctx.createRadialGradient(light.x * S, light.y * S, 0, light.x * S, light.y * S, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.88)');
    g.addColorStop(0.8, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.save();
    polyPath(dctx, poly);
    dctx.clip();
    dctx.fillStyle = g;
    dctx.fillRect(light.x * S - r, light.y * S - r, r * 2, r * 2);
    dctx.restore();
  }
  ctx.drawImage(darkCanvas, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const light of lights) {
    const r = light.radius * S;
    const g = ctx.createRadialGradient(light.x * S, light.y * S, 0, light.x * S, light.y * S, r);
    const a = light.guard ? 0.16 : 0.24;
    g.addColorStop(0, `rgba(255,170,70,${a})`);
    g.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.save();
    polyPath(ctx, light.drawPoly);
    ctx.clip();
    ctx.fillStyle = g;
    ctx.fillRect(light.x * S - r, light.y * S - r, r * 2, r * 2);
    ctx.restore();
  }
  ctx.restore();
}

/** Drawn over the darkness: cover outlines, lamp flames, the keris, the lit EXIT and the room names. */
export function drawMapOverlay(ctx, world, time) {
  const level = world.level;
  ctx.save();
  ctx.lineWidth = 1.5;
  for (let y = 0; y < level.h; y += 1) {
    for (let x = 0; x < level.w; x += 1) {
      const code = tileAt(level, x, y);
      if (!isCover(code)) continue;
      // Cover is drawn again above the darkness, so every piece reads at a glance, lit or not.
      if (code === T.SCREEN) {
        ctx.strokeStyle = 'rgba(255,214,150,0.95)';
        ctx.lineWidth = 9;
        ctx.globalAlpha = 0.35;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        screenZigzag(x * S, y * S + S / 2).forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.stroke();
      }
      ctx.globalAlpha = code === T.SCREEN || code === T.GAMELAN ? 1 : 0.85;
      drawCoverPiece(ctx, code, x, y, code === T.GAMELAN ? gamelanVariant(level, x, y) : hash(x, y, 11) * 6);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = code === T.PILLAR ? 'rgba(240,232,214,0.95)' : 'rgba(255,222,160,0.9)';
      ctx.lineWidth = 2;
      if (code === T.SCREEN) continue;
      if (code === T.PILLAR || code === T.PLANTER) {
        ctx.beginPath();
        ctx.arc(x * S + S / 2, y * S + S / 2, code === T.PILLAR ? 10.5 : 11, 0, Math.PI * 2);
        ctx.stroke();
      } else ctx.strokeRect(x * S + 2, y * S + 4, S - 4, S - 8);
    }
  }
  for (const lamp of level.lamps) {
    const cx = lamp.x * S;
    const cy = lamp.y * S;
    if (lamp.on) {
      const f = 1 + Math.sin(time * 13 + lamp.x) * 0.15;
      const g = ctx.createRadialGradient(cx, cy - 2, 0, cx, cy - 2, 9 * f);
      g.addColorStop(0, 'rgba(255,250,210,1)');
      g.addColorStop(0.4, 'rgba(255,190,80,0.9)');
      g.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 9 * f, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(200,200,220,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3);
      ctx.quadraticCurveTo(cx + 4, cy - 9, cx - 1, cy - 14);
      ctx.stroke();
    }
  }
  if (!world.player.hasKeris) {
    const kx = level.keris.x * S;
    const ky = level.keris.y * S;
    drawKerisAltar(ctx, kx, ky, time);
  }
  const ex = level.exit.x * S;
  const ey = level.exit.y * S;
  const open = world.player.hasKeris;
  const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 46);
  eg.addColorStop(0, open ? 'rgba(255,236,160,0.95)' : 'rgba(255,214,120,0.7)');
  eg.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = eg;
  ctx.beginPath();
  ctx.arc(ex, ey, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffe39a';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(level.exit.tx * S + 2, level.exit.ty * S + 2, S - 4, S - 4);
  const lx = Math.min(level.w * S - 30, Math.max(30, ex));
  const ly = level.exit.ty === 0 ? ey + 30 : level.exit.ty === level.h - 1 ? ey - 26 : ey - 24;
  const lxx = level.exit.tx === level.w - 1 ? ex - 34 : level.exit.tx === 0 ? ex + 34 : lx;
  label(ctx, 'EXIT', lxx, ly, 15, '#fff0bf', 'center');
  for (const room of level.rooms) {
    const [rx, ry, rw] = room.r;
    const at = room.label ?? roomLabelSpot(level, room);
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    const text = spaced(room.name);
    ctx.fillText(text, at[0] * S + 1, at[1] * S + 1);
    ctx.fillStyle = 'rgba(232,190,110,0.92)';
    ctx.fillText(text, at[0] * S, at[1] * S);
  }
  ctx.restore();
}

/** A room's name sits on its top row, moved down a row at a time while cover, the keris or the EXIT would sit under it. */
function roomLabelSpot(level, room) {
  const [rx, ry, rw, rh] = room.r;
  const half = (room.name.length * 11) / S / 2 + 0.5;
  const cx = rx + rw / 2;
  for (let row = ry; row < ry + Math.min(rh, 4); row += 1) {
    let busy = false;
    for (let x = Math.floor(cx - half); x <= Math.floor(cx + half); x += 1) {
      if (isCover(tileAt(level, x, row)) || tileAt(level, x, row - 1) === T.GAMELAN) busy = true;
    }
    if (Math.abs(level.keris.y - 0.5 - row) < 1 && Math.abs(level.keris.x - cx) < half + 1) busy = true;
    if (Math.abs(level.exit.ty - row) < 2 && Math.abs(level.exit.x - cx) < half + 2.5) busy = true;
    if (!busy) return [cx, row + 0.62];
  }
  return [cx, ry + 0.62];
}

function spaced(text) {
  return text.split('').join('\u200A');
}

/** The stolen keris back on a small altar: a stepped stone dais, the glowing wavy blade and a gold glint. */
export function drawKerisAltar(ctx, kx, ky, time) {
  const pulse = 0.65 + Math.sin(time * 4) * 0.2;
  const g = ctx.createRadialGradient(kx, ky, 0, kx, ky, 30);
  g.addColorStop(0, `rgba(255,226,130,${pulse})`);
  g.addColorStop(1, 'rgba(255,190,70,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(kx, ky, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3a2c';
  ctx.strokeStyle = '#e8b64c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(kx - 12, ky - 7, 24, 15, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6b5640';
  ctx.fillRect(kx - 8, ky - 4, 16, 9);
  drawKeris(ctx, kx + 1, ky + 1, 1.35);
  const tw = 0.6 + 0.4 * Math.abs(Math.sin(time * 3));
  const sx = kx + 7;
  const sy = ky - 9;
  ctx.fillStyle = `rgba(255,248,200,${tw})`;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 ? 1.6 : 6 * tw;
    const a = (i * Math.PI) / 4;
    ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
  }
  ctx.fill();
}

/** A keris (wavy dagger) glyph, gold. */
export function drawKeris(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.7);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#ffe7a0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  for (let i = 1; i <= 5; i += 1) ctx.lineTo((i % 2 ? 2 : -2), 4 - i * 3.2);
  ctx.stroke();
  ctx.fillStyle = '#8a4b1f';
  ctx.fillRect(-4, 4, 8, 3);
  ctx.fillRect(-1.5, 7, 3, 6);
  ctx.restore();
}

/** Bold text with a dark outline, readable over any floor. */
export function label(ctx, text, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.save();
  ctx.font = `${weight} ${size}px "Segoe UI", Tahoma, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(8,5,3,0.92)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export { TILE_INFO };
