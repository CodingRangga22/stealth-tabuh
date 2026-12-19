// Screenshot scenes (?shot=cover|patrol|recover|select): real levels played by the autopilot to a chosen, repeatable frame.
import { LEVELS } from './levels.js';
import { planLevel, playPlan, planInput } from './autopilot.js';
import { createMission, stepMission, starsFor } from './mission.js';
import { ALERT } from './guard-alertness.js';
import { isCover } from './cover.js';
import { tileAt } from './level-loader.js';

/** How good a frame is for the cover: a near miss, a curious guard talking, the courier in shadow, rings about. */
export function coverScore(world) {
  if (world.over) return -1;
  let score = 0;
  const curious = world.guards.filter((g) => g.alert === ALERT.CURIOUS);
  if (curious.length) score += 4;
  if (world.guards.some((g) => g.alert >= ALERT.SEARCHING)) score -= 3;
  if (world.nearMissLabel > 0.6) score += 4;
  if (curious.some((g) => g.bubble)) score += 3;
  if (!world.playerLit && !world.player.hidden) score += 2;
  if (world.rings.some((r) => r.kind === 'guardStep')) score += 1;
  // The rule on the board: a strike's ripple crossing the room in the same frame.
  if (world.lastStrike.some((hit) => hit && world.t - hit.t < 0.6)) score += 2;
  if (world.rings.some((r) => r.source === 'player' && r.kind !== 'hush')) score += 1;
  const p = world.player;
  if (p.x < 4 || p.y < 4 || p.x > world.level.w - 4 || p.y > world.level.h - 4) score -= 4;
  for (const g of curious) {
    const d = Math.hypot(g.x - p.x, g.y - p.y);
    if (d >= 3 && d <= 7) score += 2;
    if (d < 2.5) score -= 4;
  }
  let nearCover = false;
  for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) if (isCover(tileAt(world.level, Math.floor(p.x) + dx, Math.floor(p.y) + dy))) nearCover = true;
  if (nearCover) score += 2;
  const noisy = world.rings.filter((r) => r.source === 'player' && r.kind !== 'hush').length;
  if (noisy > 4) score -= 2;
  if (world.guards.some((g) => g.alert === ALERT.CALM && Math.hypot(g.x - p.x, g.y - p.y) < 9)) score += 1;
  return score;
}

/** Replay a plan with any extra scripted inputs (frame -> input) and stop at `frame`. */
function replay(index, plan, frame, script = {}) {
  const world = createMission(LEVELS, index);
  for (let f = 1; f <= frame && !world.over; f += 1) stepMission(world, { ...planInput(plan, f), ...(script[f] ?? {}) });
  return world;
}

/** Find the frame of a bold run that best shows a near miss (or take the given frame), then rebuild exactly that frame. */
export function directCover(index, opts = {}) {
  const plan = planLevel(LEVELS, index, { margin: opts.margin ?? 0.05, angleMargin: opts.angleMargin ?? 0.02, earMargin: opts.earMargin ?? -1.2 });
  if (!plan) return null;
  let best = { score: -Infinity, frame: opts.frame ?? 1 };
  if (opts.frame === undefined) {
    playPlan(LEVELS, index, plan, Infinity, (world, frame) => {
      const s = coverScore(world);
      if (s > best.score) best = { score: s, frame };
    });
  }
  return { world: replay(index, plan, best.frame), score: best.score, frame: best.frame, plan };
}

function scriptInput(step) {
  const out = {};
  if (step.goto) out.goto = { x: step.goto[0], y: step.goto[1] };
  if (step.pebble) out.pebble = { x: step.pebble[0], y: step.pebble[1] };
  if (step.interact) out.interact = true;
  if (step.wait) out.wait = true;
  if (step.run) out.run = true;
  return out;
}

/**
 * A scripted scene: the autopilot walks the courier unseen to `goal`, then the script's inputs take over
 * (steps, pebbles, hiding) at their frames; the rules play everything else. Stops at `frame`.
 */
export function playScene(opts, onFrame = null) {
  const index = opts.level ?? 0;
  const plan = opts.goal ? planLevel(LEVELS, index, { goal: opts.goal }) : null;
  const script = new Map((opts.script ?? []).map(([f, step]) => [f, scriptInput(step)]));
  const firstScripted = Math.min(...script.keys(), Infinity);
  const world = createMission(LEVELS, index);
  let running = null;
  for (let f = 1; f <= opts.frame && !world.over; f += 1) {
    let input = {};
    if (script.has(f)) {
      input = script.get(f);
      running = input.run ? true : running === true && !input.goto ? true : input.run ?? null;
    } else if (f < firstScripted && plan) input = planInput(plan, f);
    if (running && world.player.path) input = { ...input, run: true };
    stepMission(world, input);
    if (onFrame) onFrame(world, f);
  }
  return world;
}

/**
 * Build a scene. Returns { screen, world, hover, save } for main.js to draw.
 * Scenes use only the game's own rules and levels; the same name and seed always give the same frame.
 */
export function stageShot(name, seed = 1, opts = {}) {
  if (name === 'cover') {
    const index = opts.level ?? 0;
    const staged = directCover(index, opts);
    return { screen: 'play', world: staged.world, hover: opts.hover ?? null, view: opts.view ?? null, note: `cover frame ${staged.frame} score ${staged.score}` };
  }
  if (name === 'scene') {
    const world = playScene(opts);
    return { screen: 'play', world, hover: opts.hover ? { x: opts.hover[0], y: opts.hover[1] } : null, view: opts.view ?? null };
  }
  if (name === 'patrol') {
    const index = opts.level ?? 1;
    const plan = planLevel(LEVELS, index);
    const frame = opts.frame ?? 600;
    const script = {};
    if (opts.pebbleAt) script[frame - 20] = { pebble: opts.pebbleAt };
    const world = replay(index, plan, frame, script);
    return { screen: 'play', world, hover: opts.hover ?? null, view: opts.view ?? null };
  }
  if (name === 'recover') {
    const index = opts.level ?? 2;
    const plan = planLevel(LEVELS, index);
    const world = createMission(LEVELS, index);
    const until = opts.frame ?? 900;
    for (let f = 1; f <= until && !world.over; f += 1) {
      const scripted = opts.script?.[f];
      stepMission(world, scripted ?? planInput(plan, f));
    }
    return { screen: 'play', world, hover: null, view: opts.view ?? null };
  }
  if (name === 'select') {
    const save = { levels: {}, muted: false, showcase: true };
    LEVELS.forEach((level, i) => {
      const plan = planLevel(LEVELS, i);
      if (!plan) return;
      const world = playPlan(LEVELS, i, plan);
      if (world.over !== 'won') return;
      const stars = starsFor(world);
      save.levels[level.id] = { stars: [stars.unseen, stars.noAlarm, stars.par], time: world.t };
    });
    return { screen: 'select', world: null, save };
  }
  if (name === 'howto') return { screen: 'howto', world: null, time: 3.1 + seed * 0.37 };
  return { screen: 'title', world: null, time: 2.2 + seed * 0.37 };
}
