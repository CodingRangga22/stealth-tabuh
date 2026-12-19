// Menu screens: title with a live beat bar, level select with stars, How to Play in three pictures, pause, results.
import { VIEW, PALETTE, label, drawCoverPiece } from './render-map.js';
import { carvedPanel, drawBeatBar, RULE } from './render-hud.js';
import { createEnsemble, isSilent, strikeWindowAt } from './gamelan-beat.js';
import { LEVELS, WINGS, contentLine } from './levels.js';
import { T } from './cover.js';
import { loadLevel, tileAt } from './level-loader.js';
import { totalStars } from './save.js';
import { drawGuardFigure, drawCourierFigure } from './render-actors.js';
import { GUARD_KINDS } from './guard-kinds.js';
import { NOISE } from './noise.js';

const titleEnsemble = createEnsemble('sedang', 'title gamelan');

function text(ctx, str, x, y, size, color, weight = 'bold', align = 'center', family = '"Segoe UI", Tahoma, sans-serif') {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** A clickable carved button; returns its hit box. */
function button(ctx, x, y, w, h, caption, focused, action) {
  carvedPanel(ctx, x, y, w, h);
  if (focused) {
    ctx.strokeStyle = PALETTE.teal;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
  }
  text(ctx, caption, x + w / 2, y + h / 2, 17, focused ? '#ffffff' : '#ffd98a');
  return { x, y, w, h, action };
}

function backdrop(ctx, time) {
  const g = ctx.createRadialGradient(640, 330, 40, 640, 400, 760);
  g.addColorStop(0, '#2a170b');
  g.addColorStop(1, '#070407');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = '#c9963f';
  ctx.lineWidth = 1;
  for (let i = 0; i < 18; i += 1) {
    const x = 40 + i * 70;
    ctx.beginPath();
    ctx.arc(x, 770, 30, Math.PI, 0);
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 4; i += 1) {
    const x = 210 + i * 287;
    const f = 1 + Math.sin(time * 7 + i) * 0.08;
    const lg = ctx.createRadialGradient(x, 640, 0, x, 640, 140 * f);
    lg.addColorStop(0, 'rgba(255,190,90,0.35)');
    lg.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(x - 150, 490, 300, 300);
    ctx.fillStyle = '#fff0b0';
    ctx.beginPath();
    ctx.arc(x, 640, 4 * f, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A gong on its carved frame; each strike of the title gamelan sends teal ripples out from it. */
function titleGong(ctx, time, x, y) {
  const win = strikeWindowAt(titleEnsemble, time);
  if (win) {
    const big = win.strike.kind === 'gong';
    for (const lag of [0, 0.15]) {
      const k = Math.max(0, win.since - lag) / 1.1;
      if (k >= 1) continue;
      ctx.strokeStyle = `rgba(85,224,198,${(big ? 0.6 : 0.35) * (1 - k)})`;
      ctx.lineWidth = (big ? 10 : 6) * (1 - k) + 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 44 + k * (big ? 260 : 150), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#5a3418';
  ctx.fillRect(x - 58, y - 66, 10, 120);
  ctx.fillRect(x + 48, y - 66, 10, 120);
  ctx.fillRect(x - 64, y - 70, 128, 12);
  const g = ctx.createRadialGradient(x - 12, y - 10, 4, x, y, 44);
  g.addColorStop(0, '#ffe7a6');
  g.addColorStop(0.55, '#c88a2c');
  g.addColorStop(1, '#5e3410');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = win ? '#d9fff6' : '#ffe9b0';
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.fill();
}

/** Title: the name, the rule, a beat bar playing in real time, and the way in. */
export function drawTitle(ctx, time, focus, progress) {
  backdrop(ctx, time);
  const pulse = isSilent(titleEnsemble, time) ? 1 : 0;
  titleGong(ctx, time, 250, 140);
  titleGong(ctx, time, 1030, 140);
  // A little night below the menu: a watchman's lantern cone, and the courier just outside it in the dark.
  const cone = ctx.createRadialGradient(420, 650, 6, 420, 650, 230);
  cone.addColorStop(0, 'rgba(255,206,110,0.42)');
  cone.addColorStop(1, 'rgba(255,206,110,0.08)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(420, 650);
  ctx.arc(420, 650, 230, -0.38, 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,130,0.9)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawGuardFigure(ctx, 'watchman', 420, 650, 0, time, false);
  drawCourierFigure(ctx, 720, 610, Math.PI * 0.8);
  label(ctx, 'IN SHADOW - HIDDEN', 720, 578, 14, PALETTE.teal, 'center', '800');
  text(ctx, 'TABUH', 640, 150, 104, '#ffd27a', 'bold', 'center', 'Georgia, serif');
  text(ctx, 'a stealth game for the night gamelan', 640, 222, 20, '#f0d9a8', 'italic 600', 'center', 'Georgia, serif');
  carvedPanel(ctx, 50, 252, 1180, 120);
  text(ctx, RULE, 640, 282, 19, '#ffe2a0', 'italic bold', 'center', 'Georgia, serif');
  drawBeatBar(ctx, titleEnsemble, time, 290, 312, 700, 36);
  text(ctx, pulse ? 'SILENT - MOVE NOW' : 'OFF-BEAT - EVERY GUARD HEARS YOU', 640, 360, 13, pulse ? PALETTE.teal : '#ff8a6a');
  text(ctx, 'You are a quiet courier: return the stolen keris to its shrine, then slip out through the lit gate.', 640, 404, 16, '#f4e7cc', '600');
  const hits = [];
  const labels = [['PLAY', 'play'], ['LEVELS', 'select'], ['HOW TO PLAY', 'howto']];
  labels.forEach(([caption, action], i) => hits.push(button(ctx, 640 - 330 + i * 230, 450, 200, 54, caption, focus === i, action)));
  text(ctx, `${progress.stars} of ${progress.max} stars earned`, 640, 540, 15, '#d9c8a6', '600');
  carvedPanel(ctx, 0, VIEW.H - 50, VIEW.W, 50);
  text(ctx, contentLine(), 640, VIEW.H - 33, 15, '#ffd98a');
  text(ctx, 'Enter / click to choose  ·  arrows to move  ·  M mute', 640, VIEW.H - 14, 13, '#e9dcc0', '600');
  return hits;
}

/** Level select: every level by wing with its stars (UNSEEN / NO ALARM / PAR TIME) and best time. */
/** A small plan of a level for its card: floors, walls, cover, lamps, the keris and the lit exit. */
const thumbs = new Map();
function thumbnail(index) {
  if (thumbs.has(index)) return thumbs.get(index);
  const level = loadLevel(LEVELS[index], index);
  const c = document.createElement('canvas');
  const px = 4;
  c.width = level.w * px;
  c.height = level.h * px;
  const g = c.getContext('2d');
  const colors = { [T.WALL]: '#6b4423', [T.TEAK]: '#3a2616', [T.STONE]: '#2f2721', [T.GRASS]: '#1f2a18', [T.POND]: '#123c46', [T.EXIT]: '#ffe9a8', [T.LAMP]: '#ffcf7a' };
  for (let y = 0; y < level.h; y += 1) {
    for (let x = 0; x < level.w; x += 1) {
      const code = tileAt(level, x, y);
      g.fillStyle = colors[code] ?? '#c9a873';
      g.fillRect(x * px, y * px, px, px);
    }
  }
  const [kx, ky] = LEVELS[index].keris;
  g.fillStyle = '#ffd27a';
  g.fillRect(kx * px - 1, ky * px - 1, px + 2, px + 2);
  g.fillStyle = '#ff8a5a';
  for (const guard of LEVELS[index].guards) g.fillRect(guard.route[0][0] * px, guard.route[0][1] * px, px, px);
  thumbs.set(index, c);
  return c;
}

export function drawSelect(ctx, time, focus, save) {
  backdrop(ctx, time);
  text(ctx, 'CHOOSE A NIGHT', 640, 50, 34, '#ffd27a', 'bold', 'center', 'Georgia, serif');
  const total = LEVELS.length * 3;
  text(ctx, `stars: UNSEEN  ·  NO ALARM  ·  PAR TIME      ${totalStars(save)} of ${total} stars${save.showcase ? " (autopilot save)" : ""}`, 640, 86, 15, '#f0d9a8', '600');
  const hits = [];
  const cardW = 404;
  const cardH = 116;
  const gap = 16;
  const left = (VIEW.W - (WINGS.length * cardW + (WINGS.length - 1) * gap)) / 2;
  WINGS.forEach((wing, wi) => {
    const levels = LEVELS.map((l, i) => ({ l, i })).filter(({ l }) => l.wing === wi);
    const wx = left + wi * (cardW + gap);
    text(ctx, `WING ${wi + 1} - ${wing.name}`, wx + cardW / 2, 116, 16, '#ffd98a');
    text(ctx, wing.note, wx + cardW / 2, 134, 13, '#bfa57a', 'italic 600');
    levels.forEach(({ l, i }, row) => {
      const y = 144 + row * (cardH + 8);
      carvedPanel(ctx, wx, y, cardW, cardH);
      if (focus === i) {
        ctx.strokeStyle = PALETTE.teal;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(wx - 3, y - 3, cardW + 6, cardH + 6);
      }
      const thumb = thumbnail(i);
      const tw = 150;
      const th = (thumb.height / thumb.width) * tw;
      ctx.drawImage(thumb, wx + 12, y + (cardH - th) / 2, tw, th);
      const tx = wx + tw + 22;
      const best = save.levels[l.id];
      text(ctx, `${l.id}  ${l.name}`, tx, y + 22, 16, '#fff1cf', 'bold', 'left');
      // The guards as their figures, one per kind, then the tempos this night plays.
      text(ctx, `${l.guards.length} guards`, tx, y + 48, 13, '#d9c8a6', '600', 'left');
      const kinds = [...new Set(l.guards.map((gd) => gd.kind))];
      // Small figures standing on the "N guards" line, short enough to stay clear of the title above.
      kinds.forEach((k, n) => drawGuardFigure(ctx, k, tx + 78 + n * 20, y + 54, -Math.PI / 2, 0, false, 0.3));
      const tempos = [l.tempo, ...(l.zones ?? []).map((z) => z.tempo)];
      const drums = l.guards.some((gd) => gd.kind === 'drummer');
      // Third line: the tempos (teal) then par and pebbles, and the best time only where it still fits the card.
      const tempoText = `${tempos.join(' + ')}${drums ? ', drummed' : ''}`;
      text(ctx, tempoText, tx, y + 72, 13, PALETTE.teal, '600', 'left');
      ctx.font = '600 13px "Segoe UI", Tahoma, sans-serif';
      let rest = ` · par ${l.par}s · ${l.pebbles} pebbles`;
      const room = wx + cardW - 12 - tx - ctx.measureText(tempoText).width;
      if (best && ctx.measureText(`${rest} · best ${best.time.toFixed(1)}s`).width <= room) rest += ` · best ${best.time.toFixed(1)}s`;
      else if (ctx.measureText(rest).width > room) rest = ` · par ${l.par}s`;
      text(ctx, rest, tx + ctx.measureText(tempoText).width, y + 72, 13, '#bfa57a', '600', 'left');
      ['UNSEEN', 'NO ALARM', 'PAR'].forEach((n, k) => {
        const got = best?.stars?.[k];
        const sx = tx + [0, 78, 168][k];
        ctx.fillStyle = got ? '#ffd27a' : 'rgba(255,255,255,0.15)';
        star(ctx, sx + 7, y + 98, 7);
        text(ctx, n, sx + 18, y + 98, 13, got ? '#ffd98a' : '#8a7a62', 'bold', 'left');
      });
      hits.push({ x: wx, y, w: cardW, h: cardH, action: `level:${i}` });
    });
  });
  carvedPanel(ctx, 250, 648, 780, 40);
  text(ctx, contentLine(), 640, 668, 15, '#f0d9a8', 'bold');
  hits.push(button(ctx, 540, 704, 200, 46, 'BACK', focus === -1, 'title'));
  return hits;
}

export function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function picture(ctx, x, y, w, h, title, caption, draw) {
  carvedPanel(ctx, x, y, w, h, title);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 8, y + 18, w - 16, h - 80);
  ctx.clip();
  ctx.fillStyle = '#120a05';
  ctx.fillRect(x + 8, y + 18, w - 16, h - 80);
  draw(x + 8, y + 18, w - 16, h - 80);
  ctx.restore();
  caption.forEach((line, i) => text(ctx, line, x + w / 2, y + h - 52 + i * 20, 14, i === 0 ? '#ffe2a0' : '#e9dcc0', i === 0 ? 'bold' : '600'));
}

/** How to Play in three pictures: the beat, the ears, the eyes. */
export function drawHowTo(ctx, time, focus) {
  backdrop(ctx, time);
  text(ctx, 'HOW TO PLAY', 640, 46, 34, '#ffd27a', 'bold', 'center', 'Georgia, serif');
  text(ctx, RULE, 640, 84, 16, '#ffe2a0', 'italic bold', 'center', 'Georgia, serif');
  const w = 380;
  const h = 420;
  picture(ctx, 30, 110, w, h, '1  MOVE ON THE GONG', ['Teal on the beat bar = silent.', 'Walk or run while it passes the NOW line.', 'Space: wait for the next gong.'], (x, y, pw) => {
    drawBeatBar(ctx, titleEnsemble, time, x + 16, y + 60, pw - 32, 34, { future: 5 });
    text(ctx, 'NOW', x + 16 + (pw - 32) * 0.19, y + 44, 13, '#ffffff');
    const silent = isSilent(titleEnsemble, time);
    const px = x + 60 + ((time * 40) % (pw - 120));
    drawCourierFigure(ctx, px, y + 220, 0);
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = silent ? 'rgba(85,224,198,0.8)' : 'rgba(255,90,60,0.9)';
    ctx.beginPath();
    ctx.arc(px, y + 220, silent ? 20 : 60, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, silent ? 'SILENT ON THE GONG' : `YOUR STEP - HEARD ${NOISE.walk.radius} tiles`, x + pw / 2, y + 296, 15, silent ? PALETTE.teal : '#ff8a6a');
  });
  picture(ctx, 450, 110, w, h, '2  BETWEEN BEATS, THEY HEAR', ['An off-beat step makes a ring.', 'A guard inside it turns CURIOUS ? and comes.', 'Walls muffle; running carries twice as far.'], (x, y, pw) => {
    ctx.fillStyle = '#3a2414';
    ctx.fillRect(x + pw / 2 - 8, y + 40, 16, 240);
    ctx.strokeStyle = 'rgba(255,90,60,0.9)';
    ctx.lineWidth = 2.5;
    const r = 40 + ((time * 50) % 90);
    ctx.beginPath();
    ctx.arc(x + 90, y + 170, r, 0, Math.PI * 2);
    ctx.stroke();
    drawCourierFigure(ctx, x + 90, y + 170, 0);
    drawGuardFigure(ctx, 'watchman', x + pw - 90, y + 170, Math.PI, time);
    ctx.fillStyle = '#ffb340';
    ctx.beginPath();
    ctx.arc(x + pw - 74, y + 150, 10, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '?', x + pw - 74, y + 151, 15, '#1a0d05');
    label(ctx, 'Who walks off-beat?', x + pw - 110, y + 110, 14, '#f7ecd2');
    label(ctx, `YOUR STEP - HEARD ${NOISE.walk.radius} tiles`, x + 92, y + 262, 13, '#ff8a6a');
  });
  picture(ctx, 870, 110, w, h, '3  STAY OUT OF THE LIGHT', ['Gold cones are eyes; cover cuts them.', 'In shadow they see you only up close.', 'Take the keris, reach the lit EXIT unseen.'], (x, y, pw) => {
    const gx = x + 60;
    const gy = y + 160;
    const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 240);
    g.addColorStop(0, 'rgba(255,206,110,0.45)');
    g.addColorStop(1, 'rgba(255,206,110,0.12)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 240, gy - 90);
    ctx.lineTo(gx + 240, gy + 20);
    ctx.lineTo(gx + 150, gy + 20);
    ctx.lineTo(gx + 132, gy + 40);
    ctx.lineTo(gx + 230, gy + 110);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,130,0.95)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.save();
    ctx.translate(x + 175 - 3.5 * 28 + 28, y + 191 - 28);
    drawCoverPiece(ctx, T.PILLAR, 3, 1, 0);
    ctx.restore();
    drawGuardFigure(ctx, 'captain', gx, gy, -0.2, time);
    drawCourierFigure(ctx, x + 230, y + 200, Math.PI);
    label(ctx, 'IN SHADOW - HIDDEN', x + 230, y + 232, 13, PALETTE.teal);
    label(ctx, 'cover cuts the cone', x + 175, y + 270, 13, '#ffd98a');
  });
  // The four guard kinds, drawn as they appear on the board, each with what makes it different.
  carvedPanel(ctx, 30, 544, 1220, 84, 'THE FOUR GUARDS');
  const notes = { watchman: 'walks loops, sees 6 tiles', captain: 'narrow cone, sees far', drummer: 'beats the kendang: tempo changes', dog: 'short sight, sharp ears, follows noise' };
  Object.values(GUARD_KINDS).forEach((k, i) => {
    const kx = 70 + i * 305;
    drawGuardFigure(ctx, k.key, kx, 590, -Math.PI / 2, time);
    text(ctx, k.label, kx + 30, 578, 15, '#ffe2a0', 'bold', 'left');
    text(ctx, notes[k.key], kx + 30, 600, 13, '#e9dcc0', '600', 'left');
  });
  return [button(ctx, 540, 650, 200, 50, 'BACK', true, 'title')];
}

/** A dim veil with a carved card (pause, caught, escaped). */
function veil(ctx) {
  ctx.fillStyle = 'rgba(5,3,8,0.62)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
}

export function drawPause(ctx, focus) {
  veil(ctx);
  carvedPanel(ctx, 440, 240, 400, 300, 'PAUSED');
  text(ctx, 'The gamelan holds its breath.', 640, 290, 16, '#f0d9a8', 'italic 600', 'center', 'Georgia, serif');
  return [
    button(ctx, 540, 320, 200, 50, 'RESUME', focus === 0, 'resume'),
    button(ctx, 540, 385, 200, 50, 'RESTART', focus === 1, 'restart'),
    button(ctx, 540, 450, 200, 50, 'LEVELS', focus === 2, 'select'),
  ];
}

/** After a run: escaped with stars, or caught. */
export function drawResult(ctx, world, stars, focus, isLast) {
  veil(ctx);
  const won = world.over === 'won';
  carvedPanel(ctx, 380, 170, 520, 420, won ? 'ESCAPED' : 'CAUGHT');
  text(ctx, won ? 'The keris is home. You slipped out.' : `${world.guards[world.caughtBy].name} caught you.`, 640, 220, 22, won ? '#ffd27a' : '#ff7a5a', 'bold', 'center', 'Georgia, serif');
  const hits = [];
  if (won) {
    [['UNSEEN', stars.unseen], ['NO ALARM', stars.noAlarm], [`PAR ${world.def.par}s`, stars.par]].forEach(([name, got], k) => {
      const sx = 470 + k * 120;
      ctx.fillStyle = got ? '#ffd27a' : 'rgba(255,255,255,0.15)';
      star(ctx, sx + 20, 285, 24);
      text(ctx, name, sx + 20, 325, 14, got ? '#ffd98a' : '#8a7a62');
    });
  } else text(ctx, 'Every step between beats is heard. Wait for the gong.', 640, 300, 16, '#f0d9a8', '600');
  const s = world.stats;
  text(ctx, `time ${world.t.toFixed(1)}s  ·  silent steps ${s.silentSteps}  ·  heard steps ${s.heardSteps}  ·  near misses ${s.nearMisses}`, 640, 370, 14, '#e9dcc0', '600');
  const buttons = won && !isLast ? [['NEXT', 'next'], ['RETRY', 'restart'], ['LEVELS', 'select']] : [['RETRY', 'restart'], ['LEVELS', 'select']];
  buttons.forEach(([caption, action], i) => hits.push(button(ctx, 640 - (buttons.length * 150) / 2 + i * 150 + 5, 430, 140, 50, caption, focus === i, action)));
  return hits;
}
