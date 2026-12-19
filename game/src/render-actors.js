// Draws what moves: golden vision cones cut by cover, patrol loops with timed waypoints, footstep rings, guards and courier.
import { VIEW, PALETTE, label, drawKeris } from './render-map.js';
import { conePolygon } from './vision-cone.js';
import { kindOf } from './guard-kinds.js';
import { ALERT, ALERT_WORDS } from './guard-alertness.js';

const S = VIEW.TILE;
export const ALERT_COLORS = ['#e9d9a6', '#ffb340', '#ff7a2a', '#ff3b30'];
const CONE_RGB = ['255,206,110', '255,170,60', '255,120,40', '255,60,40'];

/** Each guard's loop: dotted route, numbered waypoints and their waits ("waits 3s"). */
export function drawRoutes(ctx, world) {
  ctx.save();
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
      if (p.wait >= 1) {
        let right = p.x >= cx;
        if (p.x * S > world.level.w * S - 90) right = false;
        if (p.x * S < 90) right = true;
        const below = p.y >= cy || p.y < 2.5;
        label(ctx, `waits ${p.wait}s`, p.x * S + (right ? 11 : -11), p.y * S + (below ? 16 : -16), 13, '#ffe2a6', right ? 'left' : 'right', '600');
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
  for (const ring of world.rings) {
    const k = ring.age / ring.life;
    const r = Math.max(2, ring.radius * S * Math.min(1, 0.25 + k * 1.1));
    let color;
    let width = 2;
    if (ring.kind === 'hush') {
      color = `rgba(85,224,198,${0.7 * (1 - k)})`;
      ctx.setLineDash([3, 4]);
      width = 1.5;
    } else if (ring.kind === 'guardStep') {
      color = `rgba(255,226,150,${0.95 * (1 - k)})`;
      width = 1.6;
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
    if (ring.word && ring.age < 0.5 && newest.get(ring.source) === ring) label(ctx, ring.word, ring.x * S, ring.y * S - r - 8, ring.kind === 'run' ? 15 : 13, ring.kind === 'pebble' ? '#ffffff' : '#ff8a6a');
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
      label(ctx, 'PEBBLE', x * S, y * S - 14, 13, '#ffffff');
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
      label(ctx, 'LAST SEEN', x, y + 17, 13, color);
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.stroke();
      label(ctx, 'NOISE?', x, y + 17, 13, color);
    }
  }
  ctx.restore();
}

function drawGuardFigure(ctx, guard, time) {
  const kind = kindOf(guard);
  const x = guard.x * S;
  const y = guard.y * S;
  ctx.save();
  ctx.translate(x, y);
  const lx = Math.cos(guard.dir) * 11;
  const ly = Math.sin(guard.dir) * 11;
  const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 16);
  glow.addColorStop(0, 'rgba(255,240,180,0.95)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(guard.dir);
  const bob = guard.moving ? Math.sin(time * 12) * 1.2 : 0;
  ctx.fillStyle = kind.body;
  ctx.strokeStyle = '#fff6dc';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8.5, 11.5 + bob * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = kind.trim;
  ctx.beginPath();
  ctx.arc(1, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1608';
  ctx.beginPath();
  ctx.arc(1, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  if (guard.kind === 'captain') {
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -10);
    ctx.lineTo(-6, 10);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffe6a0';
  ctx.beginPath();
  ctx.arc(11, 6, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Guards: lantern glow, high-contrast figure, meter ring with ? / !, name. */
export function drawGuards(ctx, world, time) {
  for (const guard of world.guards) {
    drawGuardFigure(ctx, guard, time);
    const x = guard.x * S;
    const y = guard.y * S;
    const color = ALERT_COLORS[guard.alert];
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.stroke();
    if (guard.meter > 0.5) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, 16, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * guard.meter) / 100);
      ctx.stroke();
    }
    ctx.restore();
    if (guard.alert > ALERT.CALM) {
      ctx.save();
      ctx.fillStyle = color;
      ctx.strokeStyle = '#1a0d05';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 15, y - 17, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1a0d05';
      ctx.font = 'bold 15px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(guard.alert === ALERT.CURIOUS ? '?' : '!', x + 15, y - 16);
      ctx.restore();
    }
    label(ctx, guard.name, x, y + 25, 13, ALERT_COLORS[guard.alert] === ALERT_COLORS[0] ? '#fff1cf' : color);
  }
}

/** Speech bubbles over guards ("Who walks off-beat?"), kept inside the map. */
export function drawBubbles(ctx, world) {
  for (const guard of world.guards) {
    if (!guard.bubble) continue;
    const text = guard.bubble.text.replace(/([a-z])([?!])/g, '$1\u2009$2');
    ctx.save();
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.letterSpacing = '0.6px';
    const w = ctx.measureText(text).width + 18;
    const h = 26;
    const gx = guard.x * S;
    const gy = guard.y * S;
    let bx = gx - w / 2;
    bx = Math.max(4, Math.min(world.level.w * S - w - 4, bx));
    let by = gy - 62;
    if (by < 4) by = gy + 34;
    const tailUp = by > gy;
    ctx.globalAlpha = Math.min(1, guard.bubble.t * 3);
    ctx.fillStyle = '#f7ecd2';
    ctx.strokeStyle = ALERT_COLORS[Math.max(1, guard.alert)];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    const tx = Math.max(bx + 10, Math.min(bx + w - 10, gx));
    if (tailUp) {
      ctx.moveTo(tx - 6, by);
      ctx.lineTo(gx, gy + 18);
      ctx.lineTo(tx + 6, by);
    } else {
      ctx.moveTo(tx - 6, by + h);
      ctx.lineTo(gx, gy - 20);
      ctx.lineTo(tx + 6, by + h);
    }
    ctx.fillStyle = '#f7ecd2';
    ctx.fill();
    ctx.fillStyle = '#2a160a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + w / 2, by + h / 2 + 0.5);
    ctx.restore();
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
  const aura = ctx.createRadialGradient(x, y, 4, x, y, 24);
  aura.addColorStop(0, world.playerLit ? 'rgba(255,190,80,0.35)' : 'rgba(85,224,198,0.35)');
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(x, y, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = p.hidden ? 0.55 : 1;
  ctx.translate(x, y);
  ctx.rotate(p.dir);
  ctx.fillStyle = '#18223a';
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0d1424';
  ctx.beginPath();
  ctx.arc(1.5, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(85,224,198,0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  if (p.hasKeris) drawKeris(ctx, x - 12, y + 4, 0.8);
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
  const ty = p.hidden || y - 26 < 10 ? y + 30 : y - 26;
  label(ctx, tag, x, ty, 13, color);
  if (world.nearMissLabel > 0) {
    const a = Math.min(1, world.nearMissLabel * 2);
    ctx.save();
    ctx.globalAlpha = a;
    label(ctx, 'NEAR MISS!', x, ty === y + 30 ? y + 50 : y + 30, 19, '#ff6a3d', 'center', '900');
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
  label(ctx, text, x, y + 26, 13, color);
}

export { ALERT_WORDS };
