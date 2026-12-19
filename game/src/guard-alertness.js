// Per-guard detection meter: CALM -> CURIOUS ? -> SEARCHING ! -> ALARM, near misses, last-seen marks and recovery.
import { kindOf } from './guard-kinds.js';
import { canSee } from './vision-cone.js';
import { loudnessAt } from './noise.js';
import { stepPatrol, routeTo, followPath, sweepLook, turnToward, resumePoint, moveToward } from './guard-patrol.js';

const DEG = Math.PI / 180;

export const ALERT = { CALM: 0, CURIOUS: 1, SEARCHING: 2, ALARM: 3 };
export const ALERT_WORDS = ['CALM', 'CURIOUS ?', 'SEARCHING !', 'ALARM'];

/** Meter thresholds (0-100), decay per second once a guard has had nothing to go on for `grace` seconds. */
export const METER = { curious: 25, searching: 60, alarm: 100, decay: 15, grace: 1.5, nearMissCap: 50, nearMissJump: 16 };

/** The rim around a cone where a guard half-notices you: a NEAR MISS. */
export const NEAR_RIM = { range: 1.1, angle: 14 * DEG };

const LINES = {
  heardStep: 'Who walks off-beat?',
  heardRun: 'Footsteps! Running!',
  heardPebble: 'What was that clatter?',
  nearMiss: "Hm? Who's there?",
  searching: 'Show yourself!',
  alarm: 'THIEF! Ring the kentongan!',
  lost: 'Where did you go...?',
  wind: 'Only the wind...',
  rounds: 'Back to rounds.',
};

function say(guard, text) {
  guard.bubble = { text, t: 2.4 };
}

function setFocus(guard, x, y, why) {
  const moved = !guard.focus || Math.hypot(guard.focus.x - x, guard.focus.y - y) > 1.2;
  guard.focus = { x, y, why };
  if (moved) guard.replan = true;
}

/** Eyes: raise the meter while the guard can make you out; a glimpse at the cone's rim is a NEAR MISS. */
export function senseSight(world, guard, dt) {
  const kind = kindOf(guard);
  const p = world.player;
  guard.sees = false;
  let near = false;
  if (!p.hidden && !world.over) {
    const seen = canSee(world.level, guard, p.x, p.y);
    const pressed = p.pressed ? 0.55 : 1;
    if (seen) {
      if (world.playerLit || seen.dist <= kind.shadowSight * pressed) {
        guard.sees = true;
        const closeness = 1.35 - 0.75 * (seen.dist / guard.range);
        guard.meter = Math.min(METER.alarm, guard.meter + kind.spot * (world.playerLit ? 1 : 0.55) * closeness * pressed * dt);
        guard.lastSeen = { x: p.x, y: p.y };
        guard.stimulusAgo = 0;
        setFocus(guard, p.x, p.y, 'sight');
      } else near = true;
    } else if (canSee(world.level, guard, p.x, p.y, NEAR_RIM.range, NEAR_RIM.angle)) near = true;
  }
  if (near) {
    if (guard.nearMiss <= 0) {
      guard.meter = Math.max(guard.meter, Math.min(guard.meter + METER.nearMissJump, METER.nearMissCap));
      guard.nearMissJump = METER.nearMissJump;
      world.events.push({ type: 'nearMiss', guard: guard.id, x: p.x, y: p.y });
      if (guard.alert === ALERT.CALM) say(guard, LINES.nearMiss);
    }
    if (guard.meter < METER.nearMissCap) guard.meter = Math.min(METER.nearMissCap, guard.meter + 7 * dt);
    guard.nearMiss = 0.9;
    world.nearMissLabel = Math.max(world.nearMissLabel, 1.2);
    guard.stimulusAgo = Math.min(guard.stimulusAgo, 0.5);
    setFocus(guard, p.x, p.y, 'glimpse');
  } else guard.nearMiss = Math.max(0, guard.nearMiss - dt);
  if (guard.sees) world.stats.seenFrames += 1;
}

/** Ears: a ring that reaches the guard raises its meter and gives it somewhere to look. */
export function hearRing(world, guard, ring) {
  const loud = loudnessAt(world.level, ring, guard.x, guard.y, kindOf(guard).hearing);
  if (loud <= 0) return false;
  const gain = ring.alertGain ?? 1;
  guard.meter = Math.min(METER.alarm - 1, guard.meter + ring.alert * loud * gain);
  // A pebble is a lure: any guard who hears one goes to look, however faint the clatter was.
  // The dog follows every sound it catches the same way.
  if (ring.kind === 'pebble' || kindOf(guard).followsNoise) guard.meter = Math.max(guard.meter, METER.curious + 12);
  guard.stimulusAgo = 0;
  setFocus(guard, ring.x, ring.y, 'noise');
  ring.heardBy.push(guard.id);
  if (guard.alert <= ALERT.CURIOUS) say(guard, ring.kind === 'pebble' ? LINES.heardPebble : ring.kind === 'run' ? LINES.heardRun : LINES.heardStep);
  return true;
}

/** Turn the meter into a state, with the line the guard says when its state changes. */
export function updateAlert(world, guard, dt) {
  guard.stimulusAgo += dt;
  if (!guard.sees && guard.stimulusAgo > METER.grace) guard.meter = Math.max(0, guard.meter - METER.decay * dt);
  const before = guard.alert;
  let after;
  if (guard.meter >= METER.alarm) after = ALERT.ALARM;
  else if (before === ALERT.ALARM && guard.meter >= METER.searching) after = ALERT.ALARM;
  else if (guard.meter >= METER.searching) after = ALERT.SEARCHING;
  else if (guard.meter >= METER.curious) after = ALERT.CURIOUS;
  else after = ALERT.CALM;
  if (after !== before) {
    guard.alert = after;
    guard.peakAlert = Math.max(guard.peakAlert, after);
    if (after === ALERT.ALARM) {
      say(guard, LINES.alarm);
      world.events.push({ type: 'alarm', guard: guard.id });
      world.stats.alarms += 1;
      for (const other of world.guards) {
        if (other === guard || Math.hypot(other.x - guard.x, other.y - guard.y) > 12) continue;
        other.meter = Math.max(other.meter, METER.searching + 8);
        other.stimulusAgo = 0;
        if (guard.lastSeen) setFocus(other, guard.lastSeen.x, guard.lastSeen.y, 'alarm');
      }
    } else if (after === ALERT.SEARCHING && before < after) say(guard, LINES.searching);
    else if (after === ALERT.SEARCHING) say(guard, LINES.lost);
    else if (after === ALERT.CURIOUS && before > after) say(guard, LINES.wind);
    else if (after === ALERT.CALM) say(guard, LINES.rounds);
    if (after > before) world.events.push({ type: 'alert', guard: guard.id, level: after, kind: guard.kind });
  }
  if (guard.bubble) {
    guard.bubble.t -= dt;
    if (guard.bubble.t <= 0) guard.bubble = null;
  }
}

/** Seconds until this guard gives up and returns to its rounds, if nothing new happens. */
export function secondsToRounds(guard) {
  if (guard.alert === ALERT.CALM) return 0;
  return Math.max(0, METER.grace - guard.stimulusAgo) + Math.max(0, guard.meter - METER.curious + 0.01) / METER.decay;
}

/** The one-line status the panel shows for a guard. */
export function guardStatusLine(guard) {
  if (guard.alert === ALERT.CALM) {
    if (guard.mode === 'return') return 'returning to rounds';
    const wpNumber = guard.wp + 1;
    for (let i = 0; i < guard.route.length; i += 1) {
      const k = (guard.wp + i) % guard.route.length;
      if (guard.route[k].tempo) return `drums ${guard.route[k].tempo.toUpperCase()} at waypoint ${k + 1}`;
    }
    if (guard.waitLeft > 0) return `on rounds - waits ${guard.waitLeft.toFixed(1)}s`;
    return `on rounds - to waypoint ${wpNumber}`;
  }
  if (guard.sees) return guard.alert === ALERT.ALARM ? 'SEES YOU - chasing' : 'sees something...';
  const back = Math.ceil(secondsToRounds(guard));
  if (guard.alert === ALERT.ALARM) return 'lost you - hunting the last mark';
  if (guard.focus?.why === 'noise' && guard.alert === ALERT.CURIOUS && guard.stimulusAgo < 2.5) return 'checking a noise';
  return `lost you - back to rounds in ${back}s`;
}

/** Legs: patrol when calm, go look when curious, hurry when searching, run you down on alarm. */
export function behave(world, guard, dt) {
  const kind = kindOf(guard);
  if (guard.alert === ALERT.CALM) {
    if (guard.mode === 'patrol') {
      stepPatrol(guard, dt);
      return;
    }
    if (guard.mode !== 'return') {
      guard.mode = 'return';
      const back = resumePoint(guard);
      routeTo(guard, world.level, back.x, back.y);
      guard.focus = null;
    }
    if (followPath(guard, kind.walk, dt)) {
      guard.mode = 'patrol';
      guard.waitLeft = 0;
    }
    return;
  }
  if (!guard.focus) return;
  if (guard.mode === 'patrol' || guard.mode === 'return') {
    guard.mode = 'investigate';
    guard.hold = guard.alert === ALERT.CURIOUS ? 1.0 : 0.3;
    guard.replan = true;
  }
  const focusAngle = Math.atan2(guard.focus.y - guard.y, guard.focus.x - guard.x);
  if (guard.hold > 0) {
    guard.hold -= dt;
    guard.moving = false;
    turnToward(guard, focusAngle, dt);
    return;
  }
  const speed = guard.alert === ALERT.ALARM ? kind.run : guard.alert === ALERT.SEARCHING ? kind.run * 0.72 : kind.walk * 0.85;
  if (guard.alert === ALERT.ALARM && guard.sees) {
    moveToward(guard, world.player.x, world.player.y, speed, dt);
    guard.mode = 'chase';
    guard.replan = true;
    return;
  }
  if (guard.replan) {
    guard.replan = false;
    routeTo(guard, world.level, guard.focus.x, guard.focus.y);
    guard.mode = 'investigate';
  }
  if (guard.mode === 'investigate') {
    if (followPath(guard, speed, dt)) {
      guard.mode = 'search';
      guard.lookBase = guard.dir;
      guard.lookT = 0;
    }
  } else if (guard.mode === 'search') {
    guard.moving = false;
    sweepLook(guard, dt);
  } else {
    guard.mode = 'investigate';
    guard.replan = true;
  }
}
