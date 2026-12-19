// The palace levels as data (named rooms, doors, cover, lamps, guard loops, tempos) and the content counts they make.
import { TOOLS } from './tools.js';
import { kindsUsed } from './guard-kinds.js';
import { COVER_BY_KEY } from './cover.js';

/** Wings of the kraton; each holds a run of levels. */
export const WINGS = [
  { name: 'OUTER COURT', note: 'gates, halls and the lotus water' },
];

/*
 * A level is drawn on a 34 x 24 tile plan. Everything not inside a room is wall.
 * rooms: [x, y, w, h] interiors with a floor and a NAME. doors: wall tiles opened into floor.
 * cover: letters of cover.js (P pillar, B batik screen, G gamelan rack, F planter, K chest, T offering table).
 * guards: route = loop of [x, y, wait seconds, look degrees (0 east, 90 south)].
 * zones: rooms that hear a second gamelan at another tempo.
 */
export const LEVELS = [
  {
    id: '1-1',
    wing: 0,
    name: 'The Pelita Gate',
    brief: 'Two watchmen walk slow loops. Cross on the gong.',
    tempo: 'sedang',
    gamelan: 'pendopo gamelan',
    par: 75,
    pebbles: 2,
    rooms: [
      { name: 'GANDOK', r: [1, 1, 9, 11], floor: 'teak' },
      { name: 'GATE COURT', r: [1, 13, 9, 10], floor: 'stone' },
      { name: 'DALEM', r: [11, 1, 14, 7], floor: 'teak' },
      { name: 'PENDOPO', r: [11, 9, 14, 14], floor: 'teak' },
      { name: 'LOTUS COURT', r: [26, 1, 7, 22], floor: 'stone' },
    ],
    patches: [{ floor: 'grass', r: [2, 19, 3, 3] }],
    ponds: [[28, 11, 3, 3]],
    doors: [[5, 12], [10, 4], [10, 18], [15, 8], [20, 8], [25, 3], [25, 16]],
    cover: {
      P: [[13, 11], [17, 11], [21, 11], [13, 15], [17, 15], [21, 15], [13, 19], [17, 19], [21, 19]],
      B: [[4, 3], [7, 9], [13, 4], [21, 4]],
      G: [[16, 17], [17, 17], [18, 17]],
      F: [[2, 14], [8, 14], [8, 21], [29, 7], [29, 17]],
      K: [[1, 1], [2, 1]],
      T: [[17, 1]],
    },
    lamps: [[8, 6], [5, 17], [12, 6], [23, 6], [24, 9], [11, 22], [32, 4], [32, 22]],
    start: [3, 21],
    keris: [17, 2],
    exit: [33, 20],
    guards: [
      { kind: 'watchman', name: 'Arya', route: [[12, 13, 2, -90], [23, 13, 1.5], [23, 20, 2, 180], [12, 20, 2]] },
      { kind: 'watchman', name: 'Bayu', route: [[27, 2, 2, 90], [31, 2, 1], [31, 21, 2.5, 180], [27, 21, 1]] },
      { kind: 'watchman', name: 'Sekar', route: [[12, 3, 2.5, 0], [23, 3, 2.5, 180]] },
    ],
  },
  {
    id: '1-2',
    wing: 0,
    name: 'Hall of Nine Pillars',
    brief: 'The captain sees far down the hall. Use the pillars.',
    tempo: 'sedang',
    gamelan: 'hall gamelan',
    par: 50,
    pebbles: 2,
    rooms: [
      { name: 'WEST GANDOK', r: [1, 1, 7, 22], floor: 'teak' },
      { name: 'PRINGGITAN', r: [9, 1, 16, 3], floor: 'teak' },
      { name: 'PENDOPO AGUNG', r: [9, 5, 16, 18], floor: 'teak' },
      { name: 'EAST COURT', r: [26, 1, 7, 22], floor: 'stone' },
    ],
    patches: [],
    ponds: [[28, 14, 3, 3]],
    doors: [[8, 7], [8, 19], [12, 4], [21, 4], [25, 10], [25, 2]],
    cover: {
      P: [[12, 8], [16, 8], [20, 8], [12, 13], [16, 13], [20, 13], [12, 18], [16, 18], [20, 18]],
      B: [[3, 5], [5, 15], [10, 2], [23, 2]],
      G: [[14, 21], [15, 21], [16, 21], [17, 21]],
      F: [[27, 6], [31, 6], [27, 20]],
      K: [[1, 1], [7, 22]],
      T: [[16, 1]],
    },
    lamps: [[4, 11], [24, 13], [9, 13], [13, 1], [19, 1], [32, 8], [31, 21]],
    start: [2, 21],
    keris: [16, 2],
    exit: [30, 23],
    guards: [
      { kind: 'captain', name: 'Pak Wiryo', route: [[14, 6, 3, 90], [18, 6, 3, 90]] },
      { kind: 'watchman', name: 'Joko', route: [[2, 2, 2], [6, 2, 1], [6, 20, 2], [2, 20, 1]] },
      { kind: 'watchman', name: 'Sastro', route: [[23, 7, 2, 180], [23, 20, 2], [23, 10, 0], [29, 10, 2, 90], [29, 3, 1], [29, 10, 0]] },
    ],
  },
  {
    id: '1-3',
    wing: 0,
    name: 'Two Gamelans',
    brief: 'The pavilion plays fast, the shrine plays slow. Listen to where you stand.',
    tempo: 'lambat',
    gamelan: 'shrine gamelan',
    zones: [{ name: 'pavilion gamelan', tempo: 'cepat', r: [1, 1, 20, 22] }],
    par: 45,
    pebbles: 3,
    rooms: [
      { name: 'GAMELAN PAVILION', r: [1, 1, 20, 5], floor: 'teak' },
      { name: 'WATER COURT', r: [1, 7, 20, 16], floor: 'stone' },
      { name: 'SHRINE', r: [22, 1, 11, 9], floor: 'teak' },
      { name: 'PAWON', r: [22, 11, 11, 12], floor: 'teak' },
    ],
    patches: [],
    ponds: [[4, 10, 4, 3], [12, 10, 5, 3], [4, 17, 4, 3], [12, 17, 5, 3]],
    doors: [[6, 6], [15, 6], [21, 3], [21, 15], [27, 10]],
    cover: {
      G: [[5, 1], [6, 1], [7, 1], [12, 1], [13, 1], [14, 1]],
      B: [[24, 3], [28, 6], [17, 4]],
      P: [[24, 13], [30, 13], [24, 19], [30, 19]],
      F: [[2, 8], [19, 8], [19, 21]],
      K: [[26, 15], [28, 17]],
      T: [[31, 1]],
    },
    lamps: [[10, 1], [9, 15], [23, 8], [32, 16], [1, 17], [26, 22]],
    start: [31, 21],
    keris: [31, 2],
    exit: [0, 19],
    guards: [
      { kind: 'captain', name: 'Pak Darmo', route: [[10, 8, 3, 90], [10, 21, 3, -90]] },
      { kind: 'watchman', name: 'Bayu', route: [[2, 3, 2, 90], [19, 3, 2, 90]] },
      { kind: 'watchman', name: 'Arya', route: [[23, 12, 2], [31, 12, 1], [31, 20, 2], [23, 20, 1]] },
    ],
  },
];

/** Every count the title, strip, level select and README claim, computed from the data above. */
export function contentCounts() {
  const coverKeys = new Set();
  const tempos = new Set();
  for (const level of LEVELS) {
    for (const key of Object.keys(level.cover)) if (COVER_BY_KEY[key] !== undefined) coverKeys.add(key);
    tempos.add(level.tempo);
    for (const zone of level.zones ?? []) tempos.add(zone.tempo);
  }
  return {
    levels: LEVELS.length,
    wings: new Set(LEVELS.map((l) => l.wing)).size,
    guardKinds: kindsUsed(LEVELS).length,
    coverKinds: coverKeys.size,
    tools: TOOLS.length,
    tempos: tempos.size,
  };
}

/** The content strip line, e.g. "3 LEVELS · 1 WING · 2 GUARD KINDS ...". */
export function contentLine() {
  const c = contentCounts();
  const s = (n, word) => `${n} ${word}${n === 1 ? '' : 'S'}`;
  return [s(c.levels, 'LEVEL'), s(c.wings, 'WING'), s(c.guardKinds, 'GUARD KIND'), s(c.coverKinds, 'COVER KIND'), s(c.tools, 'TOOL'), s(c.tempos, 'TEMPO')].join('  ·  ');
}
