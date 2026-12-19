// Draws what moves: golden vision cones cut by cover, patrol loops with timed waypoints, footstep rings, guards and courier.
import { VIEW, PALETTE, label, drawKeris, drawCoverPiece } from './render-map.js';
import { T } from './cover.js';
import { conePolygon } from './vision-cone.js';
import { kindOf } from './guard-kinds.js';
import { ALERT, ALERT_WORDS } from './guard-alertness.js';
import { PRI, reserve, queueLabel } from './labels.js';

const S = VIEW.TILE;
export const ALERT_COLORS = ['#e9d9a6', '#ffb340', '#ff7a2a', '#ff3b30'];
const CONE_RGB = ['255,206,110', '255,170,60', '255,120,40', '255,60,40'];

/** Each guard's loop: dotted route, numbered waypoints and their waits ("waits 3s"). */
export function drawRoutes(ctx, world) {
  ctx.save();
  const pl = world.player;
  const nearest = world.guards.reduce((best, g) => (!best || Math.hypot(g.x - pl.x, g.y - pl.y) < Math.hypot(best.x - pl.x, best.y - pl.y) ? g : best), null);
  for (const guard of world.guards) {
    const kind = kindOf(guard);
    const pts = guard.route;
    ctx.strokeStyle = kind.ring;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 6]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x * S, p.y * S) : ctx.moveTo(p.x * S, p.y * S)));
    if (pts.length > 2) ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    const seen = new Set();
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    pts.forEach((p, i) => {
      const key = `${p.x},${p.y}`;
      if (seen.has(key)) return;
      seen.add(key);
      ctx.fillStyle = 'rgba(20,12,6,0.9)';
      ctx.strokeStyle = kind.ring;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x * S, p.y * S, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = kind.ring;
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), p.x * S, p.y * S + 0.5);
      if (p.wait >= 1 && guard === nearest) {
        let right = p.x >= cx;
        if (p.x * S > world.level.w * S - 90) right = false;
        if (p.x * S < 90) right = true;
        const below = p.y >= cy || p.y < 2.5;
        label(ctx, `waits ${p.wait}s`, p.x * S + (right ? 11 : -11), p.y * S + (below ? 16 : -16), 13, '#ffe2a6', right ? 'left' : 'right', '600', { pri: PRI.minor });
      }
    });
  }
  ctx.restore();
}

/** Raycast cones: warm translucent fill, bright edge; the parts cut short by walls and cover end where the ray stopped. */
export function drawCones(ctx, world) {
  ctx.save();
  for (const guard of world.guards) {
    const poly = conePolygon(world.level, guard);
    const rgb = CONE_RGB[guard.alert];
    const g = ctx.createRadialGradient(guard.x * S, guard.y * S, 4, guard.x * S, guard.y * S, guard.range * S);
    g.addColorStop(0, `rgba(${rgb},0.42)`);
    g.addColorStop(0.7, `rgba(${rgb},0.22)`);
    g.addColorStop(1, `rgba(${rgb},0.12)`);
    ctx.beginPath();
    poly.forEach((p, i) => (i ? ctx.lineTo(p.x * S, p.y * S) : ctx.moveTo(p.x * S, p.y * S)));
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = `rgba(${rgb},0.95)`;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.restore();
}

/** Footstep, clatter and gong-hidden rings; guard footsteps show through walls. */
export function drawRings(ctx, world) {
  ctx.save();
  const newest = new Map();
  for (const ring of world.rings) if (ring.word) newest.set(ring.source, ring);
  // The courier's rings follow the step being taken now: stepping on a strike, the older red (heard) rings are not shown.
  const own = world.rings.filter((ring) => ring.kind === 'walk' || ring.kind === 'run' || ring.kind === 'hush');
  const silentNow = own.length > 0 && own[own.length - 1].kind === 'hush';
  for (const ring of world.rings) {
    if (silentNow && (ring.kind === 'walk' || ring.kind === 'run')) continue;
    const k = ring.age / ring.life;
    const r = Math.max(2, ring.radius * S * Math.min(1, 0.25 + k * 1.1));
    let color;
    let width = 2;
    if (ring.kind === 'hush') {
      color = `rgba(85,224,198,${0.95 * (1 - k * 0.8)})`;
      ctx.setLineDash([5, 4]);
      width = 2.4;
    } else if (ring.kind === 'guardStep') {
      // A guard's footfall: a bold warm ring that shows through walls, a dot where the foot landed.
      color = `rgba(255,214,130,${1 - k * 0.8})`;
      width = 2.8 - k * 1.2;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(ring.x * S, ring.y * S, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (ring.kind === 'pebble') color = `rgba(240,240,255,${0.9 * (1 - k)})`;
    else {
      color = `rgba(255,90,60,${0.95 * (1 - k)})`;
      width = ring.kind === 'run' ? 3 : 2.2;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(ring.x * S, ring.y * S, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (!ring.word || newest.get(ring.source) !== ring || ring.age > 0.7) continue;
    if (ring.source === 'player') {
      // Your own step says what it cost: "YOUR STEP - HEARD 4.5 tiles" or "SILENT ON THE GONG", beside its ring.
      const off = Math.max(r, 24) + 6;
      const right = ring.x * S + off + 230 < world.level.w * S;
      label(ctx, ring.word, ring.x * S + (right ? off : -off), ring.y * S, 13, ring.kind === 'hush' ? '#7ff0dc' : '#ff8a6a', right ? 'left' : 'right', '800', { pri: PRI.info });
    } else if (ring.kind === 'guardStep') label(ctx, ring.word, ring.x * S - 30, ring.y * S - 22, 13, '#ffd98a', 'center', '700', { pri: PRI.minor });
    else label(ctx, ring.word, ring.x * S, ring.y * S - r - 8, 15, '#ffffff', 'center', 'bold', { pri: PRI.info });
  }
  for (const pebble of world.pebbles) {
    const k = Math.min(1, pebble.t / pebble.dur);
    const x = pebble.x0 + (pebble.x1 - pebble.x0) * k;
    const y = pebble.y0 + (pebble.y1 - pebble.y0) * k - Math.sin(k * Math.PI) * 0.8;
    if (!pebble.landed) {
      // The whole throw: a dotted arc from hand to landing spot, and the spot ringed.
      ctx.strokeStyle = 'rgba(235,240,255,0.7)';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      for (let i = 0; i <= 16; i += 1) {
        const q = i / 16;
        const ax = (pebble.x0 + (pebble.x1 - pebble.x0) * q) * S;
        const ay = (pebble.y0 + (pebble.y1 - pebble.y0) * q - Math.sin(q * Math.PI) * 0.8) * S;
        if (i === 0) ctx.moveTo(ax, ay);
        else ctx.lineTo(ax, ay);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(pebble.x1 * S, pebble.y1 * S, 9, 0, Math.PI * 2);
      ctx.stroke();
      label(ctx, 'PEBBLE', x * S, y * S - 14, 13, '#ffffff', 'center', 'bold', { pri: PRI.actor });
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x * S, y * S, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Last-seen marks and the spot a curious guard is going to check. */
export function drawMarkers(ctx, world) {
  ctx.save();
  for (const guard of world.guards) {
    if (guard.alert === ALERT.CALM || !guard.focus) continue;
    const px = world.player.hidden ? world.player.hidden.tx + 0.5 : world.player.x;
    const py = world.player.hidden ? world.player.hidden.ty + 0.5 : world.player.y;
    if (Math.hypot(guard.focus.x - px, guard.focus.y - py) < (world.player.hidden ? 0.8 : 1.3)) continue;
    const f = guard.focus;
    const x = f.x * S;
    const y = f.y * S;
    const color = ALERT_COLORS[guard.alert];
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(guard.x * S, guard.y * S);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (f.why === 'sight' || f.why === 'glimpse' || f.why === 'alarm') {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 7);
      ctx.lineTo(x + 7, y + 7);
      ctx.moveTo(x + 7, y - 7);
      ctx.lineTo(x - 7, y + 7);
      ctx.stroke();
      label(ctx, 'LAST SEEN', x, y + 17, 13, color, 'center', 'bold', { pri: PRI.actor });
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.stroke();
      label(ctx, 'NOISE?', x, y + 17, 13, color, 'center', 'bold', { pri: PRI.actor });
    }
  }
  ctx.restore();
}

const RIM = '#fff4d6';

/** Every part of a figure, drawn twice: first a thick cream stroke under a dark drop shadow (the rim), then the fills. */
function figure(ctx, parts, rimWidth) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 3;
  ctx.strokeStyle = RIM;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const p of parts) {
    ctx.lineWidth = rimWidth + (p.w ?? 0);
    p.path(ctx);
    ctx.stroke();
  }
  ctx.restore();
  for (const p of parts) {
    if (p.stroke) {
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = p.w;
      ctx.lineCap = 'round';
      p.path(ctx);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.fill;
      p.path(ctx);
      ctx.fill();
    }
  }
}

const ell = (x, y, rx, ry) => (c) => {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
};
const poly = (pts) => (c) => {
  c.beginPath();
  pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
  c.closePath();
};
const line = (pts) => (c) => {
  c.beginPath();
  pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
};
const box = (x, y, w, h, r) => (c) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
};

/** A standing guard (feet at 0,0, facing side f = +1 right / -1 left): robe, jacket, head and what the kind carries. */
function personParts(kind, f, bob) {
  const parts = [];
  if (kind.key === 'captain') parts.push({ path: line([[-f * 12, 4], [-f * 12, -60]]), stroke: '#c9a26a', w: 2.6 }, { path: poly([[-f * 12, -70], [-f * 15.5, -58], [-f * 8.5, -58]]), fill: '#eef3f8' });
  parts.push(
    { path: poly([[-9.5, 0], [9.5, 0], [7, -20], [-7, -20]]), fill: kind.body },
    { path: box(-8.5, -33 + bob, 17, 15, 5), fill: kind.trim },
    { path: line([[-8, -29 + bob], [-11, -15]]), stroke: kind.trim, w: 4.2 },
    { path: line([[8, -29 + bob], [11, -15]]), stroke: kind.trim, w: 4.2 },
    { path: ell(0, -39 + bob, 6.4, 6.6), fill: '#9a6a44' },
  );
  if (kind.key === 'captain') {
    // The tall headdress: a gold crown rising in points, a red tip.
    parts.push({ path: poly([[-7, -42 + bob], [-6, -54 + bob], [-3, -48 + bob], [0, -60 + bob], [3, -48 + bob], [6, -54 + bob], [7, -42 + bob]]), fill: '#f2c14e' }, { path: ell(0, -61 + bob, 2.4, 2.4), fill: '#d8402f' });
  } else parts.push({ path: (c) => { c.beginPath(); c.ellipse(0, -41 + bob, 7, 5, 0, Math.PI, 0); c.closePath(); }, fill: kind.key === 'drummer' ? '#5b2a86' : '#2a1608' });
  if (kind.key === 'drummer') {
    // The kendang slung at the waist: a barrel drum, two pale heads.
    parts.push({ path: box(-12, -24 + bob, 24, 9, 4.5), fill: '#8a4b22' }, { path: ell(-12, -19.5 + bob, 2.2, 4.4), fill: '#f1e1b8' }, { path: ell(12, -19.5 + bob, 2.2, 4.4), fill: '#f1e1b8' });
  }
  return parts;
}

/** A dog side-on (feet at 0,0, facing f): four legs, body, head with a pricked ear, snout and a raised tail. */
function dogParts(kind, f, step) {
  const leg = (x, s) => ({ path: line([[x, -9], [x + s * step, 0]]), stroke: kind.trim, w: 3.4 });
  return [
    { path: (c) => { c.beginPath(); c.moveTo(-f * 12, -13); c.quadraticCurveTo(-f * 19, -15, -f * 19, -25); }, stroke: kind.body, w: 3.2 },
    leg(-9, 1), leg(-5, -1), leg(6, 1), leg(10, -1),
    { path: ell(0, -12, 13.5, 6.2), fill: kind.body },
    { path: ell(f * 14.5, -19, 6, 5.4), fill: kind.body },
    { path: ell(f * 20, -17, 4.2, 2.8), fill: '#e8c69a' },
    { path: poly([[f * 11, -22], [f * 10, -30], [f * 16, -23]]), fill: kind.trim },
    { path: ell(f * 24, -17.6, 1.4, 1.4), fill: '#1a0d05' },
    { path: line([[f * 9, -21], [f * 10, -14]]), stroke: '#c0392b', w: 2 },
  ];
}

/** A guard of a kind standing at (x, y) and facing dir; the panel and menus reuse it small. Lantern glow first. */
export function drawGuardFigure(ctx, kindKey, x, y, dir, time = 0, moving = false, scale = 1) {
  const kind = kindOf({ kind: kindKey });
  const f = Math.cos(dir) >= -0.05 ? 1 : -1;
  ctx.save();
  ctx.translate(x, y + 9 * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.ellipse(1, 1, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Facing marker on the ground: a gold chevron pointing where the guard looks.
  const cx = Math.cos(dir) * 19;
  const cy = Math.sin(dir) * 8;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.atan2(Math.sin(dir) * 8, Math.cos(dir) * 19));
  ctx.fillStyle = '#ffe39a';
  ctx.strokeStyle = '#1a0d05';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-3, -5);
  ctx.lineTo(-3, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  const bob = moving ? Math.sin(time * 12) * 1 : 0;
  if (kind.key === 'dog') figure(ctx, dogParts(kind, f, moving ? Math.sin(time * 16) * 3 : 0), 3.4);
  else {
    figure(ctx, personParts(kind, f, bob), 3.4);
    if (kind.lantern > 0) {
      // The oil lantern held out on the facing side, with its warm glow ring.
      const lx = f * 14;
      const ly = -13;
      const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 17);
      glow.addColorStop(0, 'rgba(255,244,190,1)');
      glow.addColorStop(0.45, 'rgba(255,190,80,0.55)');
      glow.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe9a6';
      ctx.strokeStyle = '#6a3d12';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(lx - 3.5, ly - 4.5, 7, 9, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,214,120,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(lx, ly, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** How tall a standing figure is, for placing labels and bubbles above it. */
export const FIGURE_HEIGHT = 64;

/** The courier standing: a teal hooded cloak and head, a soft teal rim light (feet at y + 9). */
export function drawCourierFigure(ctx, x, y, dir, scale = 1) {
  const f = Math.cos(dir) >= -0.05 ? 1 : -1;
  ctx.save();
  ctx.translate(x, y + 9 * scale);
  ctx.scale(scale, scale);
  ctx.save();
  ctx.shadowColor = 'rgba(85,224,198,0.95)';
  ctx.shadowBlur = 10;
  const parts = [
    { path: poly([[-12, 0], [12, 0], [8, -27], [0, -31], [-8, -27]]), fill: '#145a58' },
    { path: poly([[f * 2, -2], [f * 10, 0], [f * 6, -24]]), fill: '#0d3f3e' },
    { path: ell(0, -35, 8, 8.4), fill: '#0f4746' },
    { path: ell(f * 2.4, -34, 4.6, 5), fill: '#04100f' },
  ];
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.ellipse(1, 1, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = 'rgba(85,224,198,0.9)';
  ctx.shadowBlur = 12;
  ctx.strokeStyle = '#8ff5e2';
  ctx.lineJoin = 'round';
  for (const p of parts.slice(0, 1).concat(parts.slice(2, 3))) {
    ctx.lineWidth = 3.4;
    p.path(ctx);
    ctx.stroke();
  }
  ctx.restore();
  for (const p of parts) {
    ctx.fillStyle = p.fill;
    p.path(ctx);
    ctx.fill();
  }
  ctx.fillStyle = '#7ff0dc';
  ctx.beginPath();
  ctx.arc(f * 4.5, -35, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Guards: a meter ring on the ground, the standing figure with its lantern, a ? / ! badge over the head, the name. */
export function drawGuards(ctx, world, time) {
  for (const guard of world.guards) {
    const x = guard.x * S;
    const y = guard.y * S;
    const color = ALERT_COLORS[guard.alert];
    const feet = y + 9;
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, feet, 21, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (guard.meter > 0.5) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(x, feet, 21, 9, 0, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * guard.meter) / 100);
      ctx.stroke();
    }
    ctx.restore();
    drawGuardFigure(ctx, guard.kind, x, y, guard.dir, time, guard.moving);
    const top = guard.kind === 'dog' ? feet - 34 : guard.kind === 'captain' ? feet - 64 : feet - 50;
    reserve(x - 16, top, 32, feet - top + 4);
    if (guard.alert > ALERT.CALM) {
      const bx = x + 15;
      const by = top + 2;
      reserve(bx - 11, by - 11, 22, 22);
      ctx.save();
      ctx.fillStyle = color;
      ctx.strokeStyle = '#1a0d05';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1a0d05';
      ctx.font = 'bold 15px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(guard.alert === ALERT.CURIOUS ? '?' : '!', bx, by + 1);
      ctx.restore();
    }
    guard.labelTop = top;
    label(ctx, guard.name, x, feet + 17, 14, ALERT_COLORS[guard.alert] === ALERT_COLORS[0] ? '#fff1cf' : color, 'center', 'bold', { pri: PRI.actor });
  }
}

/** Speech bubbles over guards ("Who walks off-beat?"): laid out with the labels so none covers another. */
export function drawBubbles(ctx, world) {
  for (const guard of world.guards) {
    if (!guard.bubble) continue;
    const text = guard.bubble.text.replace(/([a-z])([?!])/g, '$1\u2009$2');
    ctx.save();
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    const w = ctx.measureText(text).width + 20;
    ctx.restore();
    const h = 28;
    const gx = guard.x * S;
    const gy = guard.y * S;
    const top = guard.labelTop ?? gy - 40;
    const cx = Math.max(w / 2 + 4, Math.min(world.level.w * S - w / 2 - 4, gx));
    let cy = top - h / 2 - 10;
    if (cy - h / 2 < 4) cy = gy + 52;
    const alpha = Math.min(1, guard.bubble.t * 3);
    const edge = ALERT_COLORS[Math.max(1, guard.alert)];
    queueLabel(ctx, {
      pri: PRI.bubble,
      x: cx,
      y: cy,
      w,
      h,
      draw: (c, bx, by, bw, bh) => {
        c.save();
        c.globalAlpha = alpha;
        c.fillStyle = '#f7ecd2';
        c.strokeStyle = edge;
        c.lineWidth = 2.5;
        c.beginPath();
        c.roundRect(bx, by, bw, bh, 9);
        c.fill();
        c.stroke();
        const tailUp = by > gy;
        const tx = Math.max(bx + 12, Math.min(bx + bw - 12, gx));
        c.beginPath();
        if (tailUp) {
          c.moveTo(tx - 6, by);
          c.lineTo(gx, gy + 20);
          c.lineTo(tx + 6, by);
        } else {
          c.moveTo(tx - 6, by + bh);
          c.lineTo(gx, top + 4);
          c.lineTo(tx + 6, by + bh);
        }
        c.fill();
        c.fillStyle = '#2a160a';
        c.font = 'bold 15px "Segoe UI", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, bx + bw / 2, by + bh / 2 + 0.5);
        c.restore();
      },
    });
  }
}

/** The courier: dark figure with a teal rim; a tag says IN SHADOW - HIDDEN or LIT - SEEN FASTER. */
export function drawPlayer(ctx, world, time) {
  const p = world.player;
  let x = p.x * S;
  let y = p.y * S;
  if (p.hidden) {
    x = (p.hidden.tx + 0.5) * S;
    y = (p.hidden.ty + 0.5) * S;
  }
  ctx.save();
  // Teal ground ring and soft rim light: the courier reads at any size, lit or dark.
  const aura = ctx.createRadialGradient(x, y, 6, x, y, 30);
  aura.addColorStop(0, world.playerLit ? 'rgba(255,190,80,0.4)' : 'rgba(85,224,198,0.42)');
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(85,224,198,0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y + 9, 20, 8.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = p.hidden ? 0.6 : 1;
  drawCourierFigure(ctx, x, y, p.dir);
  ctx.restore();
  // Hidden in a batik screen: the screen stands in front of the dimmed courier.
  if (p.hidden) drawCoverPiece(ctx, T.SCREEN, p.hidden.tx, p.hidden.ty);
  if (p.hasKeris) drawKeris(ctx, x - 14, y - 6, 0.8);
  reserve(x - 15, y - 40, 30, 52);
  let tag;
  let color;
  if (p.hidden) {
    tag = 'IN THE SCREEN - HIDDEN';
    color = PALETTE.teal;
  } else if (world.playerLit) {
    tag = 'LIT - SEEN FASTER';
    color = PALETTE.amber;
  } else {
    tag = 'IN SHADOW - HIDDEN';
    color = PALETTE.teal;
  }
  const ty = p.hidden || y - 50 < 10 ? y + 30 : y - 50;
  label(ctx, tag, x, ty, 15, color, 'center', '800', { pri: PRI.must });
  if (world.nearMissLabel > 0) {
    const a = Math.min(1, world.nearMissLabel * 2);
    ctx.save();
    ctx.globalAlpha = a;
    label(ctx, 'NEAR MISS!', x, ty === y + 30 ? y + 52 : y + 32, 20, '#ff6a3d', 'center', '900', { pri: PRI.must });
    ctx.restore();
  }
}

/** A hovered or targeted tile with its forecast: "clear in 2.4s" / "safe for 3.1s". */
export function drawSpotForecast(ctx, world, spot, forecast) {
  if (!spot || !forecast) return;
  const x = spot.x * S;
  const y = spot.y * S;
  const watched = forecast.watched;
  const color = watched ? '#ffb340' : PALETTE.teal;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(x - S / 2 + 1, y - S / 2 + 1, S - 2, S - 2);
  ctx.restore();
  const secs = forecast.seconds === null ? '' : forecast.seconds === Infinity ? '8s+' : `${forecast.seconds.toFixed(1)}s`;
  const text = forecast.seconds === null ? `in ${forecast.by}'s cone now` : watched ? `watched - clear in ${secs}` : `clear - safe for ${secs}`;
  label(ctx, text, x, y + 26, 13, color, 'center', 'bold', { pri: PRI.info });
}

export { ALERT_WORDS };
