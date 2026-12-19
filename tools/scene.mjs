// Prints a timeline of a scripted shot scene, to tune its frames. Usage: node tools/scene.mjs '<opts json>' [every=15]
import { playScene } from '../game/src/shots.js';
import { ALERT_WORDS } from '../game/src/guard-alertness.js';

const opts = JSON.parse(process.argv[2]);
const every = Number(process.argv[3] ?? 15);
playScene(opts, (w, f) => {
  if (f % every !== 0 && !w.events.some((e) => e.type === 'nearMiss' || e.type === 'alert')) return;
  const p = w.player;
  const guards = w.guards.map((g) => `${g.name}:${ALERT_WORDS[g.alert]}${Math.round(g.meter)}@${g.x.toFixed(1)},${g.y.toFixed(1)}${g.bubble ? `"${g.bubble.text}"` : ''}`).join(' ');
  const ev = w.events.filter((e) => ['nearMiss', 'alert', 'caught', 'keris'].includes(e.type)).map((e) => e.type).join(',');
  console.log(`f${f} t${w.t.toFixed(2)} P${p.x.toFixed(1)},${p.y.toFixed(1)}${w.playerLit ? ' LIT' : ''}${p.hidden ? ' HID' : ''} nm=${w.nearMissLabel.toFixed(1)} ${guards} ${ev}${w.over ? ` OVER:${w.over}` : ''}`);
});
