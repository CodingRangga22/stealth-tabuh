// The carved teak-and-gold HUD: animated beat bar, rule banner, guard list with meters, visibility, noise, tools, strip.
import { VIEW, PALETTE, label, drawKeris, drawCoverPiece } from './render-map.js';
import { T } from './cover.js';
import { upcomingStrikes, strikeWindowAt, secondsToNext, TEMPOS } from './gamelan-beat.js';
import { zoneAt } from './level-loader.js';
import { kindOf } from './guard-kinds.js';
import { ALERT, ALERT_WORDS, guardStatusLine } from './guard-alertness.js';
import { ALERT_COLORS, drawGuardFigure } from './render-actors.js';
import { NOISE } from './noise.js';
import { contentLine } from './levels.js';

export const RULE = 'Move on the gong: every strike of the night gamelan hides your footsteps - between beats, every guard hears you.';
export const PANEL = { x: 1020, y: 78, w: 254, h: 672 };

function font(size, weight = 'bold', family = '"Segoe UI", Tahoma, sans-serif') {
  return `${weight} ${size}px ${family}`;
}

// Panel layout check: while the panel draws, every text line, title plate and legend icon is kept as a box;
// hudOverlaps() counts boxes that touch (the screenshot tool fails a shot on any).
let hudBoxes = null;
function track(x, y, w, h) {
  if (hudBoxes) hudBoxes.push({ x, y, w, h });
}
export function hudOverlaps() {
  return lastHudOverlaps;
}
let lastHudOverlaps = 0;

function text(ctx, str, x, y, size, color, weight = 'bold', align = 'left', family) {
  ctx.font = font(size, weight, family);
  if (hudBoxes) {
    const w = ctx.measureText(str).width;
    track(align === 'left' ? x : align === 'right' ? x - w : x - w / 2, y - size * 0.45, w, size * 0.9);
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** A carved teak panel with a double gold rim and corner bosses; optional title plate. */
export function carvedPanel(ctx, x, y, w, h, title) {
  ctx.save();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#2e190c');
  g.addColorStop(1, '#1a0e06');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#c9963f';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = 'rgba(232,182,76,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);
  ctx.fillStyle = '#e8b64c';
  for (const [cx, cy] of [[x + 4, y + 4], [x + w - 4, y + 4], [x + 4, y + h - 4], [x + w - 4, y + h - 4]]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4);
    ctx.lineTo(cx + 4, cy);
    ctx.lineTo(cx, cy + 4);
    ctx.lineTo(cx - 4, cy);
    ctx.closePath();
    ctx.fill();
  }
  if (title) {
    ctx.font = font(13, 'bold', 'Georgia, serif');
    const tw = ctx.measureText(title).width + 18;
    ctx.fillStyle = '#4a2a12';
    ctx.fillRect(x + 10, y - 2, tw, 16);
    ctx.strokeStyle = '#c9963f';
    ctx.strokeRect(x + 10.5, y - 1.5, tw - 1, 15);
    const keep = hudBoxes;
    hudBoxes = null;
    text(ctx, title, x + 19, y + 6, 13, '#ffd98a', 'bold', 'left', 'Georgia, serif');
    hudBoxes = keep;
    track(x + 10, y - 2, tw, 16);
  }
  ctx.restore();
}

/** The beat bar: strikes sliding toward NOW, their silent windows in teal, the off-beat gaps marked HEARD. */
export function drawBeatBar(ctx, ensemble, t, x, y, w, h, opts = {}) {
  const past = 1.2;
  const future = opts.future ?? 6.4;
  const span = past + future;
  const nowX = x + (w * past) / span;
  const toX = (sec) => nowX + (sec / span) * w;
  ctx.save();
  ctx.fillStyle = 'rgba(110,26,20,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const strikes = upcomingStrikes(ensemble, t, future, past);
  for (const s of strikes) {
    const x0 = toX(s.at);
    const x1 = toX(s.at + s.length);
    ctx.fillStyle = s.strike.kind === 'gong' ? 'rgba(85,224,198,0.75)' : 'rgba(85,224,198,0.5)';
    ctx.fillRect(x0, y + 3, x1 - x0, h - 6);
  }
  ctx.font = font(11, '600');
  ctx.fillStyle = 'rgba(255,190,170,0.55)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < strikes.length - 1; i += 1) {
    const a = toX(strikes[i].at + strikes[i].length);
    const b = toX(strikes[i + 1].at);
    if (b - a > 46) ctx.fillText('HEARD', (a + b) / 2, y + h / 2);
  }
  for (const s of strikes) {
    const sx = toX(s.at);
    const r = s.strike.kind === 'gong' ? 11 : s.strike.kind === 'kenong' ? 8 : 6;
    const near = Math.abs(s.at) < 0.12;
    ctx.fillStyle = s.strike.kind === 'gong' ? '#d79a3c' : '#b98a46';
    ctx.strokeStyle = near ? '#fff4c8' : '#3a2008';
    ctx.lineWidth = near ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(sx, y + h / 2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe3a0';
    ctx.beginPath();
    ctx.arc(sx, y + h / 2, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
    if (s.strike.kind === 'gong' && sx + 14 < x + w && sx - 12 > x) text(ctx, 'GONG', sx + 14, y + h / 2, 12, '#08251f', 'bold');
  }
  ctx.restore();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(nowX, y - 3);
  ctx.lineTo(nowX, y + h + 3);
  ctx.stroke();
  ctx.strokeStyle = '#c9963f';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  return { nowX };
}

/** Top bar: title, level, the beat bar with NOW state, tempo and next gong, and the one-sentence rule. */
export function drawTopBar(ctx, world) {
  carvedPanel(ctx, 0, 0, VIEW.W, 74);
  text(ctx, 'TABUH', 18, 26, 30, '#ffd27a', 'bold', 'left', 'Georgia, serif');
  text(ctx, `${world.def.id}  ${world.def.name.toUpperCase()}`, 18, 55, 13, '#f0d9a8', 'bold');
  const p = world.player;
  const zone = zoneAt(world.level, p.x, p.y);
  const ens = world.ensembles[zone];
  const win = strikeWindowAt(ens, world.t);
  const bx = 360;
  const bw = 560;
  drawBeatBar(ctx, ens, world.t, bx, 12, bw, 30);
  const silent = win !== null;
  const badge = silent ? `SILENT - ${win.strike.label.toUpperCase()} - MOVE` : 'OFF-BEAT - STEPS HEARD';
  ctx.fillStyle = silent ? 'rgba(85,224,198,0.22)' : 'rgba(255,90,60,0.22)';
  ctx.fillRect(182, 12, 170, 30);
  ctx.strokeStyle = silent ? PALETTE.teal : PALETTE.red;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(182.5, 12.5, 169, 29);
  text(ctx, silent ? 'SILENT' : 'OFF-BEAT', 267, 22, 14, silent ? PALETTE.teal : '#ff8a6a', 'bold', 'center');
  text(ctx, silent ? `${win.strike.label} window - move` : 'your steps are heard', 267, 35, 12, '#f4e7cc', '600', 'center');
  const tempo = TEMPOS[ens.tempo];
  text(ctx, `${tempo.name} ${Math.round(ens.bpm)} BPM`, 934, 20, 14, '#ffd98a', 'bold');
  const gong = secondsToNext(ens, world.t, 'gong');
  text(ctx, `next GONG ${gong.toFixed(1)}s`, 934, 37, 13, PALETTE.teal, 'bold');
  text(ctx, ens.name, 1080, 20, 13, '#f0d9a8', '600');
  text(ctx, world.waiting ? 'WAITING FOR THE GONG...' : `time ${world.t.toFixed(1)}s  par ${world.def.par}s`, 1080, 37, 13, world.waiting ? PALETTE.teal : '#f0d9a8', '600');
  ctx.save();
  ctx.font = font(15, 'italic bold', 'Georgia, serif');
  ctx.fillStyle = '#ffe2a0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(RULE, 640 + 70, 60);
  ctx.restore();
  void badge;
}

function meterBar(ctx, x, y, w, h, value, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, (w * Math.min(100, value)) / 100, h);
  ctx.strokeStyle = 'rgba(232,182,76,0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  for (const mark of [25, 60]) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(x + (w * mark) / 100, y, 1, h);
  }
}

/** Right panel: objective, the loudest alert, every guard's state and meter, you (light, noise, safe window), tools. */
/** Fit a line into maxW by shrinking it a little, then cutting it with an ellipsis. */
function fitText(ctx, str, x, y, size, color, weight, align, maxW) {
  let s = size;
  ctx.font = font(s, weight);
  while (ctx.measureText(str).width > maxW && s > size - 2) {
    s -= 1;
    ctx.font = font(s, weight);
  }
  let out = str;
  while (ctx.measureText(out).width > maxW && out.length > 4) out = `${out.slice(0, -2)}\u2026`;
  text(ctx, out, x, y, s, color, weight, align);
}

/** The right panel, kept to what matters at a glance: the state word, each guard's meter, YOU, the goal, a short legend. */
export function drawPanel(ctx, world, spotInfo) {
  hudBoxes = [];
  drawPanelBody(ctx, world, spotInfo);
  const boxes = hudBoxes;
  hudBoxes = null;
  lastHudOverlaps = 0;
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i];
      const b = boxes[j];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) lastHudOverlaps += 1;
    }
  }
}

function drawPanelBody(ctx, world, spotInfo) {
  const { x, w } = PANEL;
  let y = PANEL.y;
  const p = world.player;
  const top = world.guards.reduce((m, g) => Math.max(m, g.alert), 0);
  carvedPanel(ctx, x, y, w, 52);
  text(ctx, ALERT_WORDS[top], x + w / 2, y + 27, 28, ALERT_COLORS[top], 'bold', 'center', 'Georgia, serif');
  y += 60;

  const rows = world.guards.length;
  const rowH = 50;
  carvedPanel(ctx, x, y, w, 30 + rows * rowH, 'GUARDS');
  world.guards.forEach((g, i) => {
    const ry = y + 32 + i * rowH;
    const color = ALERT_COLORS[g.alert];
    track(x + 10, ry - 16, 20, 36);
    drawGuardFigure(ctx, g.kind, x + 20, ry + 14, 0, 0, false, 0.5);
    text(ctx, g.name, x + 38, ry + 6, 16, '#fff1cf');
    text(ctx, `${ALERT_WORDS[g.alert].replace(' ?', '').replace(' !', '')} ${Math.round(g.meter)}%`, x + w - 12, ry + 6, 15, color, 'bold', 'right');
    meterBar(ctx, x + 38, ry + 17, w - 50, 9, g.meter, color);
    fitText(ctx, guardStatusLine(g), x + 38, ry + 36, 14, g.alert === ALERT.CALM ? '#d9c8a6' : color, '600', 'left', w - 50);
  });
  y += 38 + rows * rowH;

  carvedPanel(ctx, x, y, w, 96, 'YOU');
  const lit = world.playerLit;
  const vis = p.hidden ? 'IN A SCREEN - HIDDEN' : lit ? 'LIT - SEEN FASTER' : 'IN SHADOW - HIDDEN';
  fitText(ctx, vis, x + 14, y + 24, 18, lit && !p.hidden ? PALETTE.amber : PALETTE.teal, 'bold', 'left', w - 28);
  const ens = world.ensembles[zoneAt(world.level, p.x, p.y)];
  const silentNow = strikeWindowAt(ens, world.t) !== null;
  const noise = !p.moving ? 'still - no sound' : silentNow ? 'steps SILENT on the gong' : p.running ? `RUN - heard ${NOISE.run.radius} tiles` : `WALK - heard ${NOISE.walk.radius} tiles`;
  fitText(ctx, noise, x + 14, y + 48, 15, p.moving && !silentNow ? '#ff8a6a' : '#e9dcc0', 'bold', 'left', w - 28);
  const hunter = p.hidden ? world.guards.find((g) => g.alert !== ALERT.CALM) : null;
  if (hunter) {
    const tiles = Math.hypot(hunter.x - p.hidden.tx - 0.5, hunter.y - p.hidden.ty - 0.5);
    fitText(ctx, `${hunter.name} ${tiles.toFixed(0)} tiles off - stay still`, x + 14, y + 72, 15, PALETTE.amber, 'bold', 'left', w - 28);
  } else if (spotInfo) {
    const f = spotInfo.forecast;
    const secs = f.seconds === null ? '' : f.seconds === Infinity ? '8s+' : `${f.seconds.toFixed(1)}s`;
    const line = f.seconds === null ? `${spotInfo.name}: in ${f.by}'s cone` : f.watched ? `${spotInfo.name}: clear in ${secs}` : `${spotInfo.name}: safe for ${secs}`;
    fitText(ctx, line, x + 14, y + 72, 15, f.watched ? PALETTE.amber : PALETTE.teal, 'bold', 'left', w - 28);
  }
  y += 104;

  carvedPanel(ctx, x, y, w, 42, 'GOAL');
  drawKeris(ctx, x + 26, y + 24, 0.8);
  fitText(ctx, `${p.hasKeris ? '\u2714 keris taken - ' : 'keris, then '}lit EXIT unseen`, x + 46, y + 24, 15, p.hasKeris ? '#ffe39a' : '#f4e7cc', 'bold', 'left', w - 58);
  y += 50;

  const left = PANEL.y + PANEL.h - y;
  const legendItems = [
    ['pillar / screen = hide', '#efe6d2', (ix, iy) => { icon(ctx, T.PILLAR, ix - 12, iy); icon(ctx, T.SCREEN, ix + 13, iy); }],
    ['warm pool = LIT', '#ffcf7a', (ix, iy) => swatch(ctx, ix, iy, 'rgba(255,190,90,0.85)')],
    ['gold wedge = guard sees', '#ffd98a', (ix, iy) => wedge(ctx, ix, iy)],
    ['teal ring = step hidden', PALETTE.teal, (ix, iy) => ring(ctx, ix, iy, PALETTE.teal)],
    ['red ring = step heard', '#ff8a6a', (ix, iy) => ring(ctx, ix, iy, '#ff6a4a')],
  ];
  const LEG_ROW = 23;
  const legendH = 30 + legendItems.length * LEG_ROW;
  // What is left under the legend becomes the GUARD KINDS box (4 rows, or a 2x2 grid when short); the panel
  // always ends at the same bottom edge, whichever box takes the last of the height.
  const rest = left - legendH - 8;
  const kindsLayout = rest >= 30 + 4 * 21 ? 'rows' : rest >= 30 + 2 * 40 ? 'grid' : null;
  if (left > 60) {
    const h = kindsLayout ? legendH : left;
    carvedPanel(ctx, x, y, w, h, 'LEGEND');
    legendItems.slice(0, Math.floor((h - 26) / LEG_ROW)).forEach(([s, c, draw], i) => {
      // A fixed icon column (two icons wide); the words start after it on every row.
      draw(x + 30, y + 34 + i * LEG_ROW);
      text(ctx, s, x + 64, y + 34 + i * LEG_ROW, 15, c, '600');
    });
    if (kindsLayout) drawGuardKinds(ctx, x, y + legendH + 8, w, rest, kindsLayout);
  }
}

const KIND_NOTES = [
  ['watchman', 'Watchman', 'walks his loop', 'walks a loop'],
  ['captain', 'Captain', 'long cone, slow turn', 'long cone'],
  ['drummer', 'Drummer', 'changes the tempo', 'sets tempo'],
  ['dog', 'Dog', 'follows noise, sees little', 'hunts noise'],
];

/** The four guard kinds, each as its figure, its name and what it does. */
function drawGuardKinds(ctx, x, y, w, h, layout) {
  carvedPanel(ctx, x, y, w, h, 'GUARD KINDS');
  if (layout === 'rows') {
    const rowH = Math.min(30, Math.floor((h - 30) / 4));
    KIND_NOTES.forEach(([key, name, note], i) => {
      const iy = y + 30 + rowH / 2 - 4 + i * rowH;
      track(x + 9, iy - 9, 14, 17);
      drawGuardFigure(ctx, key, x + 16, iy + 5, 0, 0, false, 0.3);
      const ring = kindOf({ kind: key }).ring;
      text(ctx, name, x + 28, iy, 15, ring, 'bold');
      ctx.font = font(15);
      const nw = ctx.measureText(name).width;
      fitText(ctx, note, x + 33 + nw, iy, 15, '#e9dcc0', '600', 'left', w - 41 - nw);
    });
  } else {
    const cw = (w - 20) / 2;
    KIND_NOTES.forEach(([key, name, , gist], i) => {
      const cx = x + 10 + (i % 2) * cw;
      const cy = y + 30 + Math.floor(i / 2) * 40;
      track(cx + 2, cy - 2, 16, 22);
      drawGuardFigure(ctx, key, cx + 10, cy + 12, 0, 0, false, 0.32);
      text(ctx, name, cx + 24, cy + 6, 15, kindOf({ kind: key }).ring, 'bold');
      text(ctx, gist, cx + 24, cy + 24, 15, '#e9dcc0', '600');
    });
  }
}

function icon(ctx, code, ix, iy) {
  track(ix - 12, iy - 15, 24, 23);
  ctx.save();
  ctx.translate(ix - 8.4, iy - 8.4);
  ctx.scale(0.6, 0.6);
  drawCoverPiece(ctx, code, 0, 0);
  ctx.restore();
}

function swatch(ctx, ix, iy, color) {
  const g = ctx.createRadialGradient(ix, iy, 0, ix, iy, 9);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(ix - 9, iy - 9, 18, 18);
}

function wedge(ctx, ix, iy) {
  ctx.fillStyle = 'rgba(255,206,110,0.5)';
  ctx.strokeStyle = 'rgba(255,206,110,1)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(ix - 8, iy);
  ctx.lineTo(ix + 8, iy - 7);
  ctx.lineTo(ix + 8, iy + 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function ring(ctx, ix, iy, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ix, iy, 6.5, 0, Math.PI * 2);
  ctx.stroke();
}

/** Bottom strip: the content counts (from the level data) and the controls. */
export function drawStrip(ctx) {
  carvedPanel(ctx, 0, VIEW.H - 50, VIEW.W, 50);
  text(ctx, contentLine(), 640, VIEW.H - 34, 14, '#ffd98a', 'bold', 'center');
  text(ctx, 'WASD/arrows move  ·  Shift run  ·  Space wait for the gong  ·  E hide / snuff  ·  Q or right-click pebble  ·  click to move (double-click run)  ·  P pause  R restart  M mute', 640, VIEW.H - 15, 13, '#e9dcc0', '600', 'center');
}
