// Proves every level can be won with keyboard input alone: steer the courier with arrow-key axes
// (-1, 0, 1 only, like held keys) along the autopilot's unseen route, then check the result.
import { LEVELS } from '../game/src/levels.js';
import { planLevel } from '../game/src/autopilot.js';
import { createMission, stepMission, starsFor } from '../game/src/mission.js';

const SLOT_FRAMES = 15;
const DEAD = 0.05;
let failed = 0;

LEVELS.forEach((level, index) => {
  const plan = planLevel(LEVELS, index);
  if (!plan) {
    console.log(`${level.id} no plan`);
    failed += 1;
    return;
  }
  const world = createMission(LEVELS, index);
  const limit = plan.tiles.length * SLOT_FRAMES + 600;
  let keyFrames = 0;
  for (let frame = 1; frame <= limit && !world.over; frame += 1) {
    const s = Math.min(plan.tiles.length - 1, Math.floor((frame - 1) / SLOT_FRAMES) + 1);
    const target = plan.tiles[s];
    const dx = target.x + 0.5 - world.player.x;
    const dy = target.y + 0.5 - world.player.y;
    const input = { mx: Math.abs(dx) > DEAD ? Math.sign(dx) : 0, my: Math.abs(dy) > DEAD ? Math.sign(dy) : 0 };
    if (input.mx || input.my) keyFrames += 1;
    stepMission(world, input);
  }
  const stars = world.over === 'won' ? starsFor(world) : null;
  const ok = world.over === 'won' && stars.unseen && stars.noAlarm;
  if (!ok) failed += 1;
  console.log(`${level.id} ${level.name.padEnd(22)} ${ok ? 'OK ' : 'FAIL'} result=${world.over || 'running'} time=${world.t.toFixed(1)}s keys-held=${keyFrames} frames unseen=${stars?.unseen} noAlarm=${stars?.noAlarm}`);
});
console.log(failed ? `${failed} level(s) not won by keyboard` : 'every level won by keyboard alone');
process.exit(failed ? 1 : 0);
