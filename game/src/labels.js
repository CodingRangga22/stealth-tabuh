// Map label layout: labels queue up during a frame, then are placed by priority so none overlaps another or a reserved box.

/** Priorities: must-show labels never drop; the rest move a row up or down, or drop, to stay clear. */
export const PRI = { name: 120, must: 100, bubble: 90, actor: 80, room: 60, info: 40, minor: 20 };

const queue = [];
const reserved = [];
let active = false;
let order = 0;
let bounds = null;

/** The part of the map on screen (map pixels): labels are slid inside it so none is cut by the frame. */
export function setLabelBounds(x0, y0, x1, y1) {
  bounds = { x0, y0, x1, y1 };
}

/** Start a frame: from now on map labels are queued instead of drawn. */
export function beginLabels() {
  queue.length = 0;
  reserved.length = 0;
  active = true;
  order = 0;
}

export function labelsActive() {
  return active;
}

/** Keep a box (an alert badge, a figure's head) clear of labels. */
export function reserve(x, y, w, h) {
  if (active) reserved.push({ x, y, w, h });
}

/**
 * Queue a label. item: { text, x, y, size, weight, align, pri, plate, draw(ctx, x, y, w, h), w, h }.
 * Text labels are measured here; `draw` labels (speech bubbles) bring their own size.
 */
export function queueLabel(ctx, item) {
  if (!item.draw) {
    ctx.save();
    ctx.font = `${item.weight ?? 'bold'} ${item.size}px "Segoe UI", Tahoma, sans-serif`;
    item.w = ctx.measureText(item.text).width + (item.plate ? 14 : 6);
    ctx.restore();
    item.h = item.size + (item.plate ? 8 : 4);
  }
  item.order = order;
  order += 1;
  queue.push(item);
}

function boxOf(item, dx, dy, raw = false) {
  const left = item.align === 'left' ? item.x - 3 : item.align === 'right' ? item.x - item.w + 3 : item.x - item.w / 2;
  let x = left + dx;
  let y = item.y - item.h / 2 + dy;
  if (bounds && !raw) {
    x = Math.max(bounds.x0 + 2, Math.min(bounds.x1 - item.w - 2, x));
    y = Math.max(bounds.y0 + 2, Math.min(bounds.y1 - item.h - 2, y));
  }
  return { x, y, w: item.w, h: item.h };
}

function hits(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Place every queued label (highest priority first) and draw it. Returns how many dropped and how many still overlap. */
export function flushLabels(ctx, drawText) {
  active = false;
  const placed = reserved.map((r) => ({ ...r, fixed: true }));
  const shown = [];
  let dropped = 0;
  let overlaps = 0;
  const clashes = [];
  let maxNameNudge = 0;
  queue.sort((a, b) => b.pri - a.pri || a.order - b.order);
  for (const item of queue) {
    // A label whose thing is off the frame is not slid in (it would point at nothing): it is left out.
    if (bounds && (item.x < bounds.x0 || item.x > bounds.x1 || item.y < bounds.y0 - 10 || item.y > bounds.y1 + 10)) continue;
    const step = item.h + 2;
    // An actor's name is placed first and only within 24 px of its actor (others then make room).
    const nameTries = [[0, 0], [0, 8], [12, 0], [-12, 0], [0, 16], [12, 8], [-12, 8], [24, 0], [-24, 0], [0, 24]];
    // A label tied to a thing (item.near) only tries spots close to it; others may also slide a full width aside.
    const tries = item.pri === PRI.name ? nameTries : item.pri >= PRI.must && item.near ? [[0, 0], [0, -step], [0, step], [item.w * 0.3, 0], [-item.w * 0.3, 0], [item.w * 0.3, step], [-item.w * 0.3, step]] : item.pri >= PRI.must ? [[0, 0], [0, -step], [0, step], [0, -2 * step], [0, 2 * step], [item.w * 0.6, 0], [-item.w * 0.6, 0], [-item.w * 0.6, step], [item.w * 0.6, step], [-item.w, 0], [item.w, 0], [-item.w * 0.6, -step], [item.w * 0.6, -step], [0, 3 * step]] : [[0, 0], [0, -step], [0, step], [0, -2 * step], [0, 2 * step], [item.w * 0.55, 0], [-item.w * 0.55, 0]];
    let spot = null;
    for (const [dx, dy] of tries) {
      const box = boxOf(item, dx, dy);
      if (!placed.some((p) => hits(box, p))) {
        spot = { box, dx, dy };
        break;
      }
    }
    if (!spot) {
      if (item.pri < PRI.must && item.pri !== PRI.name) {
        dropped += 1;
        continue;
      }
      spot = { box: boxOf(item, 0, 0), dx: 0, dy: 0 };
      // A must-show label with no clear spot still draws, and counts as an overlap (shots fail on it).
      if (placed.some((p) => hits(spot.box, p))) {
        overlaps += 1;
        clashes.push(item.text ?? "bubble");
      }
    }
    if (item.pri === PRI.name) maxNameNudge = Math.max(maxNameNudge, Math.hypot(spot.box.x - boxOf(item, 0, 0).x, spot.box.y - boxOf(item, 0, 0).y));
    placed.push(spot.box);
    shown.push({ item, ...spot });
  }
  for (const { item, box } of shown) {
    if (item.draw) item.draw(ctx, box.x, box.y, box.w, box.h);
    else {
      if (item.plate) {
        ctx.fillStyle = 'rgba(10,6,3,0.82)';
        ctx.strokeStyle = 'rgba(232,190,110,0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(box.x, box.y, box.w, box.h, 4);
        ctx.fill();
        ctx.stroke();
      }
      drawText(ctx, item, item.x + (box.x - boxOf(item, 0, 0, true).x), item.y + (box.y - boxOf(item, 0, 0, true).y));
    }
  }
  return { shown: shown.length, dropped, overlaps, clashes, maxNameNudge: Math.round(maxNameNudge) };
}
