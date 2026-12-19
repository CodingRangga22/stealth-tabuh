// Boots TABUH: one canvas, a fixed 60 Hz step, screens (title, levels, how to play, play, pause, results) and shots.
import { createMission, stepMission, starsFor, spotWindow, STEP } from './mission.js';
import { LEVELS } from './levels.js';
import { zoneAt, tileAt } from './level-loader.js';
import { T, isCover } from './cover.js';
import { VIEW, buildMapLayer, drawLighting, drawMapOverlay, drawGamelanPulse, drawLabelText } from './render-map.js';
import { drawRoutes, drawCones, drawRings, drawMarkers, drawGuards, drawPlayer, drawBubbles, drawSpotForecast } from './render-actors.js';
import { drawTopBar, drawPanel, drawStrip, hudOverlaps } from './render-hud.js';
import { drawTitle, drawSelect, drawHowTo, drawPause, drawResult } from './screens.js';
import { createInput, moveAxes, drain, mapTileAt } from './input.js';
import { createAudio } from './audio.js';
import { loadSave, recordResult, totalStars, writeSave } from './save.js';
import { stageShot } from './shots.js';
import { beginLabels, flushLabels, setLabelBounds } from './labels.js';
import { findPath } from './pathfind.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.W;
canvas.height = VIEW.H;
const ctx = canvas.getContext('2d');
const makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const params = new URLSearchParams(location.search);
const audio = createAudio();
const save = loadSave();
audio.setMuted(!!save.muted);

const game = {
  screen: 'title',
  world: null,
  mapLayer: null,
  darkCanvas: makeCanvas(VIEW.MAP_W, VIEW.MAP_H),
  focus: 0,
  hits: [],
  levelIndex: 0,
  overFor: 0,
  stars: null,
  spot: null,
  spotFrame: -99,
  runPath: false,
  pendingUse: null,
  time: 0,
  save,
};

function startLevel(index) {
  game.levelIndex = index;
  game.world = createMission(LEVELS, index);
  game.mapLayer = buildMapLayer(game.world.level, makeCanvas);
  game.screen = 'play';
  game.overFor = 0;
  game.stars = null;
  game.focus = 0;
  game.pendingUse = null;
  game.runPath = false;
}

function nextUnfinished() {
  const i = LEVELS.findIndex((l) => !save.levels[l.id]);
  return i < 0 ? 0 : i;
}

function act(action) {
  audio.play('click');
  if (action === 'play') startLevel(nextUnfinished());
  else if (action === 'select' || action === 'title' || action === 'howto') {
    game.screen = action;
    game.focus = action === 'select' ? game.levelIndex : 0;
  } else if (action === 'resume') game.screen = 'play';
  else if (action === 'restart') startLevel(game.levelIndex);
  else if (action === 'next') startLevel(Math.min(LEVELS.length - 1, game.levelIndex + 1));
  else if (action.startsWith('level:')) startLevel(Number(action.slice(6)));
}

/** Turn this frame's keys and clicks into the mission's input. */
function playInput(presses, clicks) {
  const w = game.world;
  const axes = moveAxes(input);
  const out = { mx: axes.mx, my: axes.my, run: axes.run, interact: false, pebble: null, wait: false, goto: null };
  for (const code of presses) {
    if (code === 'KeyE' || code === 'Enter') out.interact = true;
    else if (code === 'Space') out.wait = true;
    else if (code === 'KeyQ') {
      const tile = mapTileAt(input.mouse);
      const p = w.player;
      out.pebble = tile ? { x: tile.fx, y: tile.fy } : { x: p.x + Math.cos(p.dir) * 5, y: p.y + Math.sin(p.dir) * 5 };
    }
  }
  if (axes.mx || axes.my) {
    game.runPath = false;
    game.pendingUse = null;
  }
  for (const click of clicks) {
    if (click.y < 74 && click.x > 1222) {
      if (click.y < 37) game.screen = 'pause';
      else toggleMute();
      continue;
    }
    if (click.y < 74 && click.x > 360 && click.x < 920) {
      out.wait = true;
      continue;
    }
    const tile = mapTileAt(click);
    if (!tile) continue;
    if (click.button === 2) {
      out.pebble = { x: tile.fx, y: tile.fy };
      continue;
    }
    const code = tileAt(w.level, tile.x, tile.y);
    const usable = code === T.SCREEN || code === T.LAMP || code === T.PILLAR;
    if (usable) {
      const p = w.player;
      let best = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const path = findPath(w.level, p.x, p.y, tile.x + dx, tile.y + dy);
        if (path && (!best || path.length < best.len)) best = { x: tile.x + dx, y: tile.y + dy, len: path.length };
      }
      if (best) {
        out.goto = { x: best.x, y: best.y };
        game.pendingUse = { x: tile.x, y: tile.y };
      }
    } else {
      out.goto = { x: tile.x, y: tile.y };
      game.pendingUse = null;
    }
    game.runPath = click.double;
  }
  if (game.runPath && w.player.path) out.run = true;
  if (game.pendingUse && !w.player.path && !out.goto) {
    const p = w.player;
    if (Math.abs(Math.floor(p.x) - game.pendingUse.x) + Math.abs(Math.floor(p.y) - game.pendingUse.y) === 1) out.interact = true;
    game.pendingUse = null;
  }
  return out;
}

function toggleMute() {
  audio.setMuted(!audio.muted);
  save.muted = audio.muted;
  writeSave(save);
}

function menuKeys(presses, count, columns = 1) {
  for (const code of presses) {
    if (code === 'ArrowRight' || code === 'ArrowDown' || code === 'KeyD' || code === 'KeyS') game.focus = (game.focus + 1) % count;
    if (code === 'ArrowLeft' || code === 'ArrowUp' || code === 'KeyA' || code === 'KeyW') game.focus = (game.focus - 1 + count) % count;
    if ((code === 'Enter' || code === 'Space' || code === 'KeyE') && game.hits[game.focus]) act(game.hits[game.focus].action);
    if (code === 'Escape' && game.screen !== 'title') act('title');
  }
  void columns;
}

function update(dt) {
  game.time += dt;
  const { presses, clicks } = drain(input);
  if (presses.length || clicks.length) audio.unlock();
  if (presses.includes('KeyM')) toggleMute();
  if (game.screen === 'play') {
    const w = game.world;
    if (presses.includes('KeyP') || presses.includes('Escape')) {
      game.screen = 'pause';
      game.focus = 0;
      return;
    }
    if (presses.includes('KeyR')) {
      startLevel(game.levelIndex);
      return;
    }
    if (w.over) {
      game.overFor += dt;
      if (game.overFor > 0.9) {
        game.screen = 'result';
        game.focus = 0;
        if (w.over === 'won') {
          game.stars = starsFor(w);
          recordResult(save, w.def.id, game.stars, w.t);
        }
      }
      return;
    }
    const inputNow = playInput(presses, clicks);
    const steps = w.waiting ? 4 : 1;
    for (let i = 0; i < steps && !w.over; i += 1) {
      const events = stepMission(w, i === 0 ? inputNow : { run: false });
      audio.events(events, zoneAt(w.level, w.player.x, w.player.y));
    }
    return;
  }
  for (const click of clicks) {
    const hit = game.hits.find((h) => click.x >= h.x && click.x <= h.x + h.w && click.y >= h.y && click.y <= h.y + h.h);
    if (hit) act(hit.action);
  }
  if (game.screen === 'pause' && (presses.includes('KeyP') || presses.includes('Escape'))) {
    game.screen = 'play';
    return;
  }
  if (game.screen === 'select') {
    for (const code of presses) {
      if (code === 'ArrowDown' || code === 'KeyS') game.focus = Math.min(LEVELS.length - 1, game.focus + 1);
      if (code === 'ArrowUp' || code === 'KeyW') game.focus = Math.max(0, game.focus - 1);
      if (code === 'ArrowRight' || code === 'KeyD') game.focus = Math.min(LEVELS.length - 1, game.focus + 4);
      if (code === 'ArrowLeft' || code === 'KeyA') game.focus = Math.max(0, game.focus - 4);
      if (code === 'Enter' || code === 'Space' || code === 'KeyE') act(`level:${game.focus}`);
      if (code === 'Escape' || code === 'Backspace') act('title');
    }
    return;
  }
  menuKeys(presses, Math.max(1, game.hits.length));
}

function drawPlay(time, hover) {
  const w = game.world;
  drawTopBar(ctx, w);
  // A screenshot may frame part of the map (game.view, in tiles): it is zoomed to fill the space left of the panel.
  const frame = game.view ? { x: 8, y: VIEW.MAP_Y, w: 1004, h: VIEW.MAP_H } : { x: VIEW.MAP_X, y: VIEW.MAP_Y, w: VIEW.MAP_W, h: VIEW.MAP_H };
  ctx.save();
  ctx.beginPath();
  ctx.rect(frame.x, frame.y, frame.w, frame.h);
  ctx.clip();
  if (game.view) {
    const [x0, y0, x1, y1] = game.view;
    const sc = Math.min(frame.w / ((x1 - x0) * VIEW.TILE), frame.h / ((y1 - y0) * VIEW.TILE));
    // Centre on the asked rectangle, then slide so the frame never shows past the map's edge.
    const lw = w.level.w;
    const lh = w.level.h;
    const sw = frame.w / (sc * VIEW.TILE);
    const sh = frame.h / (sc * VIEW.TILE);
    const left = sw >= lw ? (lw - sw) / 2 : Math.max(0, Math.min(lw - sw, (x0 + x1) / 2 - sw / 2));
    const top = sh >= lh ? (lh - sh) / 2 : Math.max(0, Math.min(lh - sh, (y0 + y1) / 2 - sh / 2));
    // Shot check: an actor is either wholly in the frame or wholly out of it, never cut by the edge.
    const boxes = [...w.guards.map((g) => [g.x, g.y]), w.player.hidden ? [w.player.hidden.tx + 0.5, w.player.hidden.ty + 0.5] : [w.player.x, w.player.y]];
    game.actorsCut = boxes.filter(([ax, ay]) => {
      const b = [ax - 0.7, ay - 2.4, ax + 0.7, ay + 0.9];
      const inside = b[0] >= left && b[1] >= top && b[2] <= left + sw && b[3] <= top + sh;
      const outside = b[2] <= left || b[0] >= left + sw || b[3] <= top || b[1] >= top + sh;
      return !inside && !outside;
    }).length;
    game.actorsOnCover = actorsOnCover(w, { x0: left * VIEW.TILE, y0: top * VIEW.TILE, x1: (left + sw) * VIEW.TILE, y1: (top + sh) * VIEW.TILE });
    ctx.translate(frame.x, frame.y);
    ctx.scale(sc, sc);
    ctx.translate(-left * VIEW.TILE, -top * VIEW.TILE);
    setLabelBounds(left * VIEW.TILE, top * VIEW.TILE, (left + sw) * VIEW.TILE, (top + sh) * VIEW.TILE);
  } else {
    ctx.translate(VIEW.MAP_X, VIEW.MAP_Y);
    setLabelBounds(0, 0, VIEW.MAP_W, VIEW.MAP_H);
  }
  ctx.drawImage(game.mapLayer, 0, 0);
  drawLighting(ctx, w, game.darkCanvas, time);
  beginLabels();
  drawGamelanPulse(ctx, w, time);
  drawRoutes(ctx, w);
  drawCones(ctx, w);
  drawMapOverlay(ctx, w, time);
  drawRings(ctx, w);
  drawMarkers(ctx, w);
  drawGuards(ctx, w, time);
  drawPlayer(ctx, w, time);
  let spotInfo = null;
  const target = hover ?? (w.player.path?.length ? w.player.path[w.player.path.length - 1] : null);
  if (target) {
    const tx = Math.floor(target.x);
    const ty = Math.floor(target.y);
    if (!game.spot || game.spot.x !== tx || game.spot.y !== ty || w.frame - game.spotFrame > 6) {
      game.spot = { x: tx, y: ty, forecast: spotWindow(w, tx + 0.5, ty + 0.5) };
      game.spotFrame = w.frame;
    }
    if (Math.hypot(tx + 0.5 - w.player.x, ty + 0.5 - w.player.y) > 1.5) drawSpotForecast(ctx, w, { x: tx + 0.5, y: ty + 0.5 }, game.spot.forecast);
    spotInfo = { name: 'TARGET', forecast: game.spot.forecast };
  } else {
    if (w.frame - game.spotFrame > 6 || !game.spot || game.spot.here !== true) {
      game.spot = { here: true, forecast: spotWindow(w, w.player.x, w.player.y) };
      game.spotFrame = w.frame;
    }
    spotInfo = { name: 'HERE', forecast: game.spot.forecast };
  }
  drawBubbles(ctx, w);
  game.labelReport = flushLabels(ctx, drawLabelText);
  ctx.restore();
  ctx.strokeStyle = '#c9963f';
  ctx.lineWidth = 2;
  ctx.strokeRect(frame.x - 1, frame.y - 1, frame.w + 2, frame.h + 2);
  drawPanel(ctx, w, spotInfo);
  drawStrip(ctx);
  drawCornerButtons();
}

/** Shot check: how many actors (figure boxes, map pixels) overlap a drawn piece of cover. A hidden courier's own screen is exempt. */
function actorsOnCover(w, frame) {
  const S = VIEW.TILE;
  const actors = w.guards.map((g) => {
    const feet = g.y * S + 9;
    const tall = g.kind === 'dog' ? 34 : g.kind === 'captain' ? 64 : 50;
    return { name: g.name, x: g.x * S - 15, y: feet - tall, w: 30, h: tall + 8 };
  });
  if (!w.player.hidden) actors.push({ name: 'courier', x: w.player.x * S - 14, y: w.player.y * S - 38, w: 28, h: 55 });
  const names = [];
  for (const a of actors) {
    if (a.x + a.w <= frame.x0 || a.x >= frame.x1 || a.y + a.h <= frame.y0 || a.y >= frame.y1) continue;
    let hit = false;
    for (let ty = Math.floor(a.y / S) - 1; ty <= Math.floor((a.y + a.h) / S) + 1 && !hit; ty += 1) {
      for (let tx = Math.floor(a.x / S) - 1; tx <= Math.floor((a.x + a.w) / S) + 1 && !hit; tx += 1) {
        const code = tileAt(w.level, tx, ty);
        if (!isCover(code)) continue;
        const px = tx * S;
        const py = ty * S;
        const b = code === T.SCREEN ? { x: px - 6, y: py - 14, w: S + 12, h: S + 14 } : code === T.PILLAR ? { x: px + 0.4, y: py + 0.4, w: S - 0.8, h: S - 0.8 } : { x: px + 2, y: py + 3, w: S - 4, h: S - 6 };
        hit = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      }
    }
    if (hit) names.push(a.name);
  }
  return names;
}

function drawCornerButtons() {
  for (const [y, caption] of [[8, 'II'], [40, audio.muted ? 'x' : '\u266A']]) {
    ctx.fillStyle = '#3a2010';
    ctx.fillRect(1226, y, 44, 26);
    ctx.strokeStyle = '#c9963f';
    ctx.strokeRect(1226.5, y + 0.5, 43, 25);
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, 1248, y + 13);
  }
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#070407';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  const time = game.time;
  if (game.screen === 'title') game.hits = drawTitle(ctx, time, game.focus, { stars: totalStars(save), max: LEVELS.length * 3 });
  else if (game.screen === 'select') game.hits = drawSelect(ctx, time, game.focus, save);
  else if (game.screen === 'howto') game.hits = drawHowTo(ctx, time, game.focus);
  else {
    const hoverTile = game.screen === 'play' ? mapTileAt(input.mouse) : null;
    drawPlay(game.world ? game.world.t : time, hoverTile ? { x: hoverTile.x, y: hoverTile.y } : game.shotHover ?? null);
    if (game.screen === 'pause') game.hits = drawPause(ctx, game.focus);
    if (game.screen === 'result') game.hits = drawResult(ctx, game.world, game.stars, game.focus, game.levelIndex === LEVELS.length - 1);
  }
}

const input = createInput(canvas);

if (params.has('shot')) {
  const seed = Number(params.get('seed') ?? 1);
  const opts = params.has('opts') ? JSON.parse(params.get('opts')) : {};
  const staged = stageShot(params.get('shot'), seed, opts);
  if (staged.world) {
    game.world = staged.world;
    game.mapLayer = buildMapLayer(staged.world.level, makeCanvas);
    game.levelIndex = staged.world.index;
  }
  if (staged.save) Object.assign(save, staged.save);
  game.screen = staged.screen;
  game.shotHover = staged.hover ?? null;
  game.view = staged.view ?? null;
  game.time = staged.time ?? 0;
  game.focus = staged.screen === 'select' ? -2 : 0;
  render();
  window.__shotNote = staged.note ?? '';
  window.__labelReport = game.labelReport ? { ...game.labelReport, actorsCut: game.actorsCut ?? 0, actorsOnCover: (game.actorsOnCover ?? []).length, onCoverNames: game.actorsOnCover ?? [], hudOverlaps: hudOverlaps() } : null;
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    acc = Math.min(0.25, acc + (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
    }
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
