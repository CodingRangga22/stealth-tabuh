// One run of a level: steps the gamelan, courier, tools and guards each frame; decides caught or escaped; earns stars.
import { createEnsemble, strikesCrossed, setTempo, TEMPOS } from './gamelan-beat.js';
import { stepWord } from './guard-kinds.js';
import { stepRings, emitRing } from './noise.js';
import { canSee } from './vision-cone.js';
import { ALERT, senseSight, hearRing, updateAlert, behave } from './guard-alertness.js';
import { createGuard, forecastRounds } from './guard-patrol.js';
import { createPlayer, stepPlayer, setPathTo } from './player.js';
import { prepareLamps, isLit } from './lighting.js';
import { loadLevel, zoneAt } from './level-loader.js';
import { interact, tossPebble, stepPebbles, startWaiting } from './tools.js';

export const STEP = 1 / 60;
export const CATCH_DISTANCE = 0.75;
const FORECAST_SECONDS = 8;

export function createMission(levelDefs, index) {
  const def = levelDefs[index];
  const level = loadLevel(def, index);
  prepareLamps(level);
  const world = {
    def,
    level,
    index,
    t: 0,
    frame: 0,
    player: createPlayer(level),
    guards: def.guards.map((g, i) => createGuard(g, i)),
    ensembles: level.tempos.map((tempo, i) => createEnsemble(tempo, level.zoneNames[i])),
    rings: [],
    lastStrike: [],
    pendingRings: [],
    pebbles: [],
    events: [],
    log: [],
    pebblesLeft: def.pebbles ?? 2,
    waiting: false,
    over: null,
    playerLit: false,
    nearMissLabel: 0,
    forecast: null,
    stats: { seenFrames: 0, alarms: 0, nearMisses: 0, silentSteps: 0, heardSteps: 0, snuffed: 0, pebbles: 0, hides: 0 },
  };
  world.playerLit = isLit(world, world.player.x, world.player.y);
  return world;
}

function logLine(world, text) {
  world.log.push({ t: world.t, text });
  if (world.log.length > 6) world.log.shift();
}

/**
 * Advance one frame. input: { mx, my, run, interact, pebble: {x, y} | null, wait, goto: {x, y} | null }.
 * Fills world.events with what happened this frame (strikes, steps, near misses, alarms...).
 */
export function stepMission(world, input, dt = STEP) {
  world.events = [];
  if (world.over) return world.events;
  const p = world.player;
  const tPrev = world.t;
  world.t += dt;
  world.frame += 1;
  world.ensembles.forEach((ens, zone) => {
    for (const strike of strikesCrossed(ens, tPrev, world.t)) {
      world.events.push({ type: 'strike', kind: strike.kind, zone });
      world.lastStrike[zone] = { t: world.t, kind: strike.kind };
    }
  });

  if (input.interact) interact(world);
  if (input.pebble) tossPebble(world, input.pebble.x, input.pebble.y);
  if (input.goto) {
    if (p.hidden) p.hidden = null;
    setPathTo(world, input.goto.x, input.goto.y);
  }
  if (input.wait) startWaiting(world);
  if (world.waiting && (input.mx || input.my || input.goto)) world.waiting = false;
  if ((input.mx || input.my) && p.hidden) p.hidden = null;

  stepPlayer(world, world.waiting ? { run: false } : input, dt);
  if (!p.hasKeris && Math.hypot(p.x - world.level.keris.x, p.y - world.level.keris.y) < 0.6) {
    p.hasKeris = true;
    world.events.push({ type: 'keris' });
    logLine(world, 'You hold the keris. Now the lit EXIT.');
  }
  world.playerLit = !p.hidden && isLit(world, p.x, p.y);
  stepPebbles(world, dt);

  for (const guard of world.guards) senseSight(world, guard, dt);
  for (const ring of world.pendingRings) {
    for (const guard of world.guards) if (hearRing(world, guard, ring)) logLine(world, `${guard.name} heard ${ring.kind === 'pebble' ? 'a pebble' : 'a step'}`);
  }
  world.pendingRings = [];
  for (const guard of world.guards) {
    updateAlert(world, guard, dt);
    behave(world, guard, dt);
    if (guard.cue) leadTempo(world, guard);
    const stride = guard.kind === 'dog' ? 0.6 : 0.8;
    if (guard.stepAcc >= stride) {
      guard.stepAcc -= stride;
      emitRing(world, guard.x, guard.y, 'guardStep', `guard${guard.id}`).word = stepWord(guard);
      const near = 1 - Math.hypot(guard.x - p.x, guard.y - p.y) / 9;
      if (near > 0) world.events.push({ type: 'guardStep', near, dog: guard.kind === 'dog' });
    }
  }
  stepRings(world, dt);

  for (const event of world.events) {
    if (event.type === 'nearMiss') {
      world.stats.nearMisses += 1;
      world.nearMissLabel = 1.6;
      logLine(world, `NEAR MISS - ${world.guards[event.guard].name} almost saw you`);
    }
    if (event.type === 'alarm') logLine(world, `${world.guards[event.guard].name} raised the ALARM`);
  }
  world.nearMissLabel = Math.max(0, world.nearMissLabel - dt);

  if (world.waiting) {
    const zone = zoneAt(world.level, p.x, p.y);
    const gong = world.events.some((e) => e.type === 'strike' && e.kind === 'gong' && e.zone === zone);
    if (gong || world.guards.some((g) => g.alert > ALERT.CALM)) world.waiting = false;
  }

  for (const guard of world.guards) {
    if (guard.alert >= ALERT.SEARCHING && !p.hidden && Math.hypot(guard.x - p.x, guard.y - p.y) < CATCH_DISTANCE) {
      world.over = 'caught';
      world.caughtBy = guard.id;
      world.events.push({ type: 'caught', guard: guard.id });
      logLine(world, `${guard.name} caught you`);
    }
  }
  if (!world.over && p.hasKeris && Math.hypot(p.x - world.level.exit.x, p.y - world.level.exit.y) < 0.6) {
    world.over = 'won';
    world.events.push({ type: 'won' });
  }
  if (world.frame % 12 === 1) refreshForecast(world);
  return world.events;
}

/** The drummer reached a tempo waypoint: the gamelan he stands in follows his kendang to a new speed. */
function leadTempo(world, guard) {
  const zone = zoneAt(world.level, guard.x, guard.y);
  const ens = world.ensembles[zone];
  if (setTempo(ens, world.t, guard.cue)) {
    world.events.push({ type: 'tempo', zone, tempo: guard.cue, guard: guard.id });
    guard.bubble = { text: `Kendang! ${TEMPOS[guard.cue].name}!`, t: 2.4 };
    logLine(world, `${guard.name} drums the ${ens.name} to ${TEMPOS[guard.cue].name} ${TEMPOS[guard.cue].bpm} BPM`);
  }
  guard.cue = null;
}

/** Re-forecast where each guard on rounds will look over the next seconds. */
export function refreshForecast(world) {
  world.forecast = world.guards.map((guard) => (guard.alert === ALERT.CALM && guard.mode === 'patrol' ? forecastRounds(guard, FORECAST_SECONDS) : null));
}

/** For a spot: is a cone on it now, how long until it clears, and how long it stays safe ("clear in 2.4s"). */
export function spotWindow(world, x, y) {
  if (!world.forecast) refreshForecast(world);
  const watcher = world.guards.find((guard) => canSee(world.level, guard, x, y) !== null);
  if (watcher && !world.forecast[watcher.id]) return { watched: true, seconds: null, by: watcher.name };
  const watchedAt = (i) => world.guards.some((guard, g) => {
    const poses = world.forecast[g];
    if (!poses) return false;
    return canSee(world.level, poses[Math.min(i, poses.length - 1)], x, y) !== null;
  });
  const now = !!watcher;
  const samples = world.forecast.find((f) => f)?.length ?? 0;
  for (let i = 0; i < samples; i += 1) {
    if (watchedAt(i) !== now) return { watched: now, seconds: (i + 1) * 0.1, by: watcher?.name };
  }
  return { watched: now, seconds: Infinity, by: watcher?.name };
}

/** Stars for a finished run: UNSEEN (no guard ever saw you), NO ALARM, PAR TIME. */
export function starsFor(world) {
  const unseen = world.stats.seenFrames === 0;
  const noAlarm = world.stats.alarms === 0;
  const par = world.t <= world.def.par;
  return { unseen, noAlarm, par, count: (unseen ? 1 : 0) + (noAlarm ? 1 : 0) + (par ? 1 : 0) };
}
