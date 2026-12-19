// Cover director: tries bold autopilot runs on each level and lists the frames that best show a near miss.
// Usage: node tools/director.mjs [levels=0,1,2]   (prints the opts to put in shots.json)
import { LEVELS } from '../game/src/levels.js';
import { planLevel, playPlan } from '../game/src/autopilot.js';
import { coverScore } from '../game/src/shots.js';

const levels = (process.argv[2] ?? '0,1,2').split(',').map(Number);
const found = [];
for (const level of levels) {
  for (const margin of [0.05, 0.25, 0.45]) {
    for (const earMargin of [-1.6, -1.0, -0.4]) {
      const opts = { margin, angleMargin: margin * 0.3, earMargin };
      const plan = planLevel(LEVELS, level, opts);
      if (!plan) continue;
      let best = { score: -Infinity };
      playPlan(LEVELS, level, plan, Infinity, (world, frame) => {
        const s = coverScore(world);
        if (s > best.score) best = { score: s, frame };
      });
      found.push({ score: best.score, opts: { level, ...opts, frame: best.frame } });
    }
  }
}
found.sort((a, b) => b.score - a.score);
for (const f of found.slice(0, 12)) console.log(f.score, JSON.stringify(f.opts));
