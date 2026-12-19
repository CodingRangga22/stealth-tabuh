// Keyboard and mouse: held keys, key presses, and clicks mapped from the scaled canvas to game pixels.
import { VIEW } from './render-map.js';

export function createInput(canvas) {
  const input = { held: new Set(), presses: [], clicks: [], mouse: null };
  const toGame = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * VIEW.W) / r.width, y: ((e.clientY - r.top) * VIEW.H) / r.height };
  };
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.presses.push(e.code);
    input.held.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.held.delete(e.code));
  window.addEventListener('blur', () => input.held.clear());
  canvas.addEventListener('mousemove', (e) => {
    input.mouse = toGame(e);
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouse = null;
  });
  canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const at = toGame(e);
    input.mouse = at;
    input.clicks.push({ ...at, button: e.button, double: e.detail >= 2 });
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

/** Keyboard direction from WASD / arrows. */
export function moveAxes(input) {
  const h = input.held;
  const mx = (h.has('KeyD') || h.has('ArrowRight') ? 1 : 0) - (h.has('KeyA') || h.has('ArrowLeft') ? 1 : 0);
  const my = (h.has('KeyS') || h.has('ArrowDown') ? 1 : 0) - (h.has('KeyW') || h.has('ArrowUp') ? 1 : 0);
  return { mx, my, run: h.has('ShiftLeft') || h.has('ShiftRight') };
}

/** Take this frame's presses and clicks. */
export function drain(input) {
  const presses = input.presses;
  const clicks = input.clicks;
  input.presses = [];
  input.clicks = [];
  return { presses, clicks };
}

/** Which tile of the map a game-pixel point is over, or null. */
export function mapTileAt(point) {
  if (!point) return null;
  const x = (point.x - VIEW.MAP_X) / VIEW.TILE;
  const y = (point.y - VIEW.MAP_Y) / VIEW.TILE;
  if (x < 0 || y < 0 || x >= VIEW.MAP_W / VIEW.TILE || y >= VIEW.MAP_H / VIEW.TILE) return null;
  return { x: Math.floor(x), y: Math.floor(y), fx: x, fy: y };
}
