// Autopilot check: plans every level with the space-time pilot, replays it through the real rules, and
// fails unless every level is won UNSEEN with NO ALARM. Usage: node tools/autopilot-check.mjs [levelIndex]
import { LEVELS } from '../game/src/levels.js';
import { planLevel, playPlan } from '../game/src/autopilot.js';
import { starsFor } from '../game/src/mission.js';

const only = process.argv[2] === undefined ? null : Number(process.argv[2]);
let failures = 0;
for (let i = 0; i < LEVELS.length; i += 1) {
  if (only !== null && i !== only) continue;
  const started = Date.now();
  const plan = planLevel(LEVELS, i);
  if (!plan) {
    console.log(`${LEVELS[i].id} ${LEVELS[i].name}: NO PLAN FOUND`);
    failures += 1;
    continue;
  }
  const world = playPlan(LEVELS, i, plan);
  const stars = starsFor(world);
  const ok = world.over === 'won' && stars.unseen && stars.noAlarm;
  if (!ok) failures += 1;
  const peak = Math.max(...world.guards.map((g) => g.peakAlert));
  console.log(
    `${LEVELS[i].id} ${LEVELS[i].name.padEnd(22)} ${ok ? 'OK ' : 'FAIL'} result=${world.over} time=${world.t.toFixed(1)}s par=${LEVELS[i].def?.par ?? LEVELS[i].par}` +
      ` stars=${stars.count} unseen=${stars.unseen} noAlarm=${stars.noAlarm} nearMisses=${world.stats.nearMisses} peakAlert=${peak}` +
      ` silentSteps=${world.stats.silentSteps} heardSteps=${world.stats.heardSteps} plan=${Date.now() - started}ms`,
  );
}
if (failures > 0) {
  console.log(`${failures} level(s) failed`);
  process.exitCode = 1;
} else console.log('every level winnable unseen');
