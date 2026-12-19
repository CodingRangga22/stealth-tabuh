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
      label(ctx, ring.word, ring.x * S + (right ? off : -off), ring.y * S, 13, ring.kind === 'hush' ? '#7ff0dc' : '#ff8a6a', right ? 'left' : 'right', '800');
    } else if (ring.kind === 'guardStep') label(ctx, ring.word, ring.x * S - 30, ring.y * S - 22, 12, '#ffd98a', 'center', '700');
    else label(ctx, ring.word, ring.x * S, ring.y * S - r - 8, 15, '#ffffff');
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

const OUTLINE = '#fff8e0';
const GUARD_SCALE = 1.4;

function blob(ctx, x, y, rx, ry, fill, stroke = OUTLINE, width = 2 / GUARD_SCALE) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

/** A person seen from above: robe and shoulders, arms, head in a blangkon, and what the kind carries. */
function drawPerson(ctx, kind, bob) {
  const w = 2 / GUARD_SCALE;
  blob(ctx, -1.5, 0, 7.5, 11 + bob * 0.3, kind.body);
  blob(ctx, 3, -10, 3.2, 3.2, kind.body);
  blob(ctx, 3, 10, 3.2, 3.2, kind.body);
  if (kind.key === 'drummer') {
    // The kendang slung across the chest: a barrel drum with two pale heads.
    ctx.fillStyle = '#8a4b22';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.roundRect(5, -9, 6.5, 18, 3);
    ctx.fill();
    ctx.stroke();
    blob(ctx, 8.25, -9, 3.2, 1.7, '#f1e1b8', '#5a3418', 1);
    blob(ctx, 8.25, 9, 3.2, 1.7, '#f1e1b8', '#5a3418', 1);
  }
  if (kind.key === 'captain') {
    // A spear held upright along the right side, blade forward.
    ctx.strokeStyle = '#c9a26a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-15, -11);
    ctx.lineTo(19, -11);
    ctx.stroke();
    ctx.fillStyle = '#eef3f8';
    ctx.strokeStyle = '#1a0d05';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(26, -11);
    ctx.lineTo(19, -14);
    ctx.lineTo(19, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  blob(ctx, 0.5, 0, 5.6, 5.6, '#6b3f22');
  if (kind.key === 'captain') {
    // The tall headdress seen from above: a gold crown with points and a red tip.
    ctx.fillStyle = '#f2c14e';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const a = (i * Math.PI) / 8;
      const r = i % 2 ? 5.2 : 8;
      ctx.lineTo(0.5 + Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    blob(ctx, 0.5, 0, 2.6, 2.6, '#c0392b', null);
  } else {
    blob(ctx, 0.5, 0, 5.6, 5.6, kind.trim, null);
    blob(ctx, -5.2, 0, 2, 2.4, kind.trim, null);
  }
}

/** A dog seen from above: four legs, a long body, head, ears and snout, a wagging tail. */
function drawDog(ctx, kind, time, moving) {
  const step = moving ? Math.sin(time * 16) * 2 : 0;
  ctx.fillStyle = '#5a3418';
  for (const [lx, ly, s] of [[6, -6, 1], [6, 6, -1], [-8, -6, -1], [-8, 6, 1]]) {
    ctx.beginPath();
    ctx.ellipse(lx + step * s, ly, 2.8, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = kind.body;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.quadraticCurveTo(-17, Math.sin(time * 10) * 4, -19, -3);
  ctx.stroke();
  blob(ctx, -2, 0, 11, 5.6, kind.body);
  blob(ctx, 9.5, 0, 4.8, 4.6, kind.body);
  ctx.fillStyle = kind.trim;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(7.5, s * 3);
    ctx.lineTo(5, s * 7.5);
    ctx.lineTo(10.5, s * 4);
    ctx.closePath();
    ctx.fill();
  }
  blob(ctx, 14.5, 0, 3, 2.4, '#e2b988', OUTLINE, 1);
  blob(ctx, 16.8, 0, 1.2, 1.2, '#1a0d05', null);
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(9.5, 0, 4.6, Math.PI * 0.6, Math.PI * 1.4);
  ctx.stroke();
}

/** A guard figure of a kind at (x, y) facing dir; the panel reuses it small. Lantern glow first, then the body. */
export function drawGuardFigure(ctx, kindKey, x, y, dir, time = 0, moving = false, scale = GUARD_SCALE) {
  const kind = kindOf({ kind: kindKey });
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(2.5, 4, 13 * scale * 0.8, 11 * scale * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (kind.lantern > 0) {
    // The oil lantern in the left hand, with its warm glow ring.
    const lx = (Math.cos(dir) * 10 - Math.sin(dir) * 11) * scale;
    const ly = (Math.sin(dir) * 10 + Math.cos(dir) * 11) * scale;
    const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 15 * scale);
    glow.addColorStop(0, 'rgba(255,240,180,0.95)');
    glow.addColorStop(0.5, 'rgba(255,190,80,0.45)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 15 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,120,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(lx, ly, 6.5 * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.rotate(dir);
  ctx.scale(scale, scale);
  const bob = moving ? Math.sin(time * 12) * 1.2 : 0;
  if (kind.key === 'dog') drawDog(ctx, kind, time, moving);
  else {
    drawPerson(ctx, kind, bob);
    if (kind.lantern > 0) {
      ctx.strokeStyle = '#3a2410';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(3, 10);
      ctx.lineTo(10, 11);
      ctx.stroke();
      ctx.fillStyle = '#ffe39a';
      ctx.strokeStyle = '#7a4a1a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(8, 8.5, 5, 5, 1.2);
      ctx.fill();
      ctx.stroke();
    }
    // Facing marker: a bright chevron ahead of the head.
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(12.5, 0);
    ctx.lineTo(8, -3.2);
    ctx.lineTo(8, 3.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Guards: lantern glow, high-contrast figure, meter ring with ? / !, name. */
export function drawGuards(ctx, world, time) {
  for (const guard of world.guards) {
    const x = guard.x * S;
    const y = guard.y * S;
    const color = ALERT_COLORS[guard.alert];
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.stroke();
    if (guard.meter > 0.5) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, 22, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * guard.meter) / 100);
      ctx.stroke();
    }
    ctx.restore();
    drawGuardFigure(ctx, guard.kind, x, y, guard.dir, time, guard.moving);
    if (guard.alert > ALERT.CALM) {
      ctx.save();
      ctx.fillStyle = color;
      ctx.strokeStyle = '#1a0d05';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 20, y - 22, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1a0d05';
      ctx.font = 'bold 15px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(guard.alert === ALERT.CURIOUS ? '?' : '!', x + 20, y - 21);
      ctx.restore();
    }
    label(ctx, guard.name, x, y + 31, 13, ALERT_COLORS[guard.alert] === ALERT_COLORS[0] ? '#fff1cf' : color);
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

/** The courier seen from above: a dark teal hooded cloak with a soft teal rim light. */
export function drawCourierFigure(ctx, x, y, dir, scale = 1.3) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(dir);
  ctx.scale(scale, scale);
  ctx.shadowColor = 'rgba(85,224,198,0.9)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#0f3a3c';
  ctx.strokeStyle = '#7ff0dc';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.quadraticCurveTo(5, -10, -1, -10);
  ctx.quadraticCurveTo(-10, -9, -14, 0);
  ctx.quadraticCurveTo(-10, 9, -1, 10);
  ctx.quadraticCurveTo(5, 10, 8, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(127,240,220,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-3, -8);
  ctx.quadraticCurveTo(-8, 0, -3, 8);
  ctx.stroke();
  ctx.fillStyle = '#071c1e';
  ctx.strokeStyle = '#7ff0dc';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(2, 0, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7ff0dc';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(8.5, -2.6);
  ctx.lineTo(8.5, 2.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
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
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 19, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = p.hidden ? 0.6 : 1;
  drawCourierFigure(ctx, x, y, p.dir);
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
  const ty = p.hidden || y - 32 < 10 ? y + 34 : y - 32;
  label(ctx, tag, x, ty, 14, color, 'center', '800');
  if (world.nearMissLabel > 0) {
    const a = Math.min(1, world.nearMissLabel * 2);
    ctx.save();
    ctx.globalAlpha = a;
    label(ctx, 'NEAR MISS!', x, ty === y + 34 ? y + 54 : y + 34, 19, '#ff6a3d', 'center', '900');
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
