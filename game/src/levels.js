// The palace levels as data (named rooms, doors, cover, lamps, guard loops, tempos) and the content counts they make.
import { TOOLS } from './tools.js';
import { kindsUsed } from './guard-kinds.js';
import { COVER_BY_KEY } from './cover.js';

/** Wings of the kraton; each holds a run of levels. */
export const WINGS = [
  { name: 'OUTER COURT', note: 'gates, halls and the lotus water' },
  { name: 'KEPUTREN', note: 'gardens, kitchens and the drummer' },
  { name: 'DALEM AGUNG', note: 'heirloom halls and the shrine' },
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
      { kind: 'watchman', name: 'Sastro', route: [[23, 7, 2, 180], [23, 20, 2], [23, 10, 0], [29, 10, 2, 90], [29, 3, 1], [29, 10, 0], [23, 10, 0]] },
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
      G: [[5, 1], [6, 1], [7, 1], [12, 1], [13, 1], [14, 1], [22, 1], [23, 1], [24, 1]],
      B: [[24, 4], [28, 6], [17, 4]],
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
  // Route tuples may end in a tempo: the drummer calls that tempo when he reaches the waypoint.
  {
    id: '1-4', wing: 0, name: 'The Kennel Yard', brief: 'The dog sees little but hears every off-beat step.',
    tempo: 'sedang', gamelan: 'pagelaran gamelan', par: 40, pebbles: 2,
    rooms: [
      { name: 'STABLES', r: [1, 1, 10, 10], floor: 'stone' }, { name: 'PAGELARAN', r: [12, 1, 21, 10], floor: 'teak' },
      { name: 'KENNEL YARD', r: [1, 12, 20, 11], floor: 'stone' }, { name: 'SHRINE GATE', r: [22, 12, 11, 11], floor: 'stone' },
    ],
    patches: [{ floor: 'grass', r: [3, 17, 4, 4] }], ponds: [],
    doors: [[5, 11], [11, 4], [27, 11], [21, 18]],
    cover: {
      P: [[15, 4], [19, 4], [25, 4], [15, 7], [19, 7], [25, 7]], B: [[8, 3], [29, 14], [24, 19]], G: [[30, 1], [31, 1], [32, 1]],
      F: [[9, 15], [14, 18], [17, 13]], K: [[1, 1], [10, 10]], T: [[22, 1]],
    },
    lamps: [[1, 6], [12, 9], [32, 6], [20, 12], [22, 22], [32, 17]],
    start: [2, 21], keris: [22, 2], exit: [33, 21],
    guards: [
      { kind: 'dog', name: 'Belang', route: [[7, 14, 1.5], [18, 14, 1], [18, 20, 1.5], [7, 20, 1]] },
      { kind: 'watchman', name: 'Rara', route: [[13, 9, 2, 0], [31, 9, 2, 180]] },
      { kind: 'watchman', name: 'Tirta', route: [[23, 13, 2, 90], [31, 13, 1], [31, 21, 2, -90], [23, 21, 1]] },
    ],
  },
  {
    id: '2-1', wing: 1, name: 'Drummer of the Pendopo', brief: 'Ratri drums the gamelan fast, then slow. Read the bar.',
    tempo: 'sedang', gamelan: 'pendopo gamelan', par: 60, pebbles: 2,
    rooms: [
      { name: 'WEST GALLERY', r: [1, 1, 6, 22], floor: 'teak' }, { name: 'PENDOPO', r: [8, 1, 18, 15], floor: 'teak' },
      { name: 'SOUTH COURT', r: [8, 17, 18, 6], floor: 'stone' }, { name: 'EAST GALLERY', r: [27, 1, 6, 22], floor: 'teak' },
    ],
    patches: [], ponds: [],
    doors: [[7, 4], [7, 19], [26, 10], [26, 20], [13, 16], [20, 16]],
    cover: {
      G: [[14, 2], [15, 2], [16, 2], [17, 2], [18, 2]], P: [[11, 8], [15, 8], [19, 8], [23, 8], [11, 12], [15, 12], [19, 12], [23, 12]],
      B: [[3, 6], [4, 14], [31, 7], [29, 15]], F: [[10, 21], [23, 21], [17, 19]], K: [[32, 22]], T: [[30, 1]],
    },
    lamps: [[1, 11], [8, 1], [25, 1], [32, 11], [8, 22], [25, 15]],
    start: [2, 21], keris: [30, 2], exit: [0, 2],
    guards: [
      { kind: 'drummer', name: 'Ratri', route: [[10, 5, 2, 90, 'cepat'], [21, 5, 1.5], [21, 10, 2, 90, 'lambat'], [10, 10, 1.5]] },
      { kind: 'watchman', name: 'Joko', route: [[9, 18, 2, 0], [24, 18, 2, 180]] },
      { kind: 'watchman', name: 'Sastro', route: [[28, 3, 2, 90], [28, 21, 2, -90]] },
    ],
  },
  {
    id: '2-2', wing: 1, name: 'Garden of the Keputren', brief: 'A slow gamelan, a quick dog. Cross the lawn on the gong.',
    tempo: 'lambat', gamelan: 'garden gamelan', par: 85, pebbles: 3,
    rooms: [
      { name: 'KEPUTREN GARDEN', r: [1, 1, 22, 22], floor: 'grass' }, { name: 'BATHING HOUSE', r: [24, 1, 9, 10], floor: 'stone' },
      { name: 'KEPUTREN HALL', r: [24, 12, 9, 11], floor: 'teak' },
    ],
    patches: [], ponds: [[5, 5, 4, 3], [13, 5, 4, 3], [5, 15, 4, 3], [13, 15, 4, 3]],
    doors: [[23, 4], [23, 18], [28, 11]],
    cover: {
      G: [[10, 10], [11, 10], [12, 10]], P: [[9, 9], [13, 9], [9, 12], [13, 12]], F: [[2, 10], [19, 10], [10, 20], [19, 20], [2, 2]],
      B: [[26, 7], [30, 3], [27, 19], [30, 15]], K: [[32, 22]], T: [[32, 1]],
    },
    lamps: [[11, 1], [1, 12], [22, 12], [11, 22], [24, 10], [24, 22]],
    start: [2, 21], keris: [31, 2], exit: [33, 20],
    guards: [
      { kind: 'dog', name: 'Belang', route: [[3, 13, 1], [20, 13, 1], [20, 3, 1], [3, 3, 1]] },
      { kind: 'watchman', name: 'Melati', route: [[25, 5, 2, 0], [31, 5, 2, 180]] },
      { kind: 'watchman', name: 'Kenanga', route: [[25, 14, 2, 90], [25, 21, 2, 0], [31, 21, 1.5, -90], [31, 14, 1.5, 180]] },
    ],
  },
  {
    id: '2-3', wing: 1, name: 'Kendang and Captain', brief: 'Two gamelans. The drummer only rules the hall.',
    tempo: 'lambat', gamelan: 'gallery gamelan', zones: [{ name: 'hall gamelan', tempo: 'sedang', r: [1, 1, 15, 10] }], par: 35, pebbles: 2,
    rooms: [
      { name: 'GAMELAN HALL', r: [1, 1, 15, 10], floor: 'teak' }, { name: 'ARCADE', r: [1, 12, 15, 11], floor: 'stone' },
      { name: 'THRONE GALLERY', r: [17, 1, 16, 22], floor: 'teak' },
    ],
    patches: [], ponds: [],
    doors: [[8, 11], [16, 5], [16, 18]],
    cover: {
      G: [[3, 1], [4, 1], [5, 1], [6, 1], [32, 10], [32, 11], [32, 12]],
      P: [[20, 4], [28, 4], [20, 9], [28, 9], [20, 14], [28, 14], [20, 19], [28, 19]], B: [[6, 15], [10, 17], [12, 5]],
      K: [[14, 1]], F: [[14, 13]], T: [[25, 1]],
    },
    lamps: [[10, 1], [1, 17], [15, 22], [17, 12], [32, 1], [32, 17]],
    start: [2, 22], keris: [25, 2], exit: [33, 21],
    guards: [
      { kind: 'drummer', name: 'Gendhing', route: [[3, 4, 2, 90, 'cepat'], [13, 4, 1], [13, 8, 2, 180, 'sedang'], [3, 8, 1]] },
      { kind: 'captain', name: 'Pak Wiryo', route: [[24, 20, 3, -90], [24, 6, 3, 90]] },
      { kind: 'watchman', name: 'Sri', route: [[4, 14, 2, 0], [12, 14, 1], [12, 19, 2, 180], [4, 19, 1]] },
    ],
  },
  {
    id: '2-4', wing: 1, name: 'Pawon at Night', brief: 'Kitchen, drummer and dog. The yard is long and loud.',
    tempo: 'cepat', gamelan: 'pringgitan gamelan', par: 65, pebbles: 3,
    rooms: [
      { name: 'PAWON', r: [1, 1, 12, 10], floor: 'teak' }, { name: 'PRINGGITAN', r: [14, 1, 19, 10], floor: 'teak' },
      { name: 'BACK YARD', r: [1, 12, 32, 11], floor: 'stone' },
    ],
    patches: [{ floor: 'grass', r: [20, 18, 6, 4] }], ponds: [],
    doors: [[13, 5], [6, 11], [25, 11]],
    cover: {
      G: [[29, 1], [30, 1], [31, 1], [32, 1]], P: [[17, 4], [21, 4], [25, 4], [17, 8], [21, 8], [25, 8]], B: [[4, 4], [10, 5]],
      K: [[2, 9], [11, 9]], F: [[8, 15], [15, 18], [27, 14], [30, 20]], T: [[7, 1]],
    },
    lamps: [[12, 1], [1, 6], [20, 1], [32, 6], [1, 12], [16, 22], [32, 13]],
    start: [31, 21], keris: [7, 2], exit: [0, 20],
    guards: [
      { kind: 'drummer', name: 'Ratri', route: [[15, 6, 2, 0, 'lambat'], [28, 6, 2, 180, 'cepat']] },
      { kind: 'watchman', name: 'Darmi', route: [[2, 7, 2, 0], [11, 7, 2, 180]] },
      { kind: 'dog', name: 'Si Hitam', route: [[4, 16, 1.5, 0], [28, 16, 1.5, 180]] },
    ],
  },
  {
    id: '3-1', wing: 2, name: 'Hall of Heirlooms', brief: 'The gallery plays fast, the hall steady. The captain keeps the north row.',
    tempo: 'sedang', gamelan: 'hall gamelan', zones: [{ name: 'gallery gamelan', tempo: 'cepat', r: [1, 15, 20, 8] }], par: 50, pebbles: 2,
    rooms: [
      { name: 'PUSAKA HALL', r: [1, 1, 20, 13], floor: 'teak' }, { name: 'GAMELAN GALLERY', r: [1, 15, 20, 8], floor: 'teak' },
      { name: 'GUARDROOM', r: [22, 1, 11, 9], floor: 'stone' }, { name: 'EAST COURT', r: [22, 11, 11, 12], floor: 'stone' },
    ],
    patches: [], ponds: [],
    doors: [[7, 14], [16, 14], [21, 5], [21, 19], [27, 10]],
    cover: {
      G: [[9, 1], [10, 1], [11, 1], [3, 22], [4, 22], [5, 22], [6, 22]], P: [[5, 5], [10, 5], [15, 5], [5, 9], [10, 9], [15, 9]],
      B: [[24, 3], [30, 7], [25, 15], [30, 19]], K: [[32, 1], [22, 9]], F: [[12, 18], [17, 20]], T: [[18, 1]],
    },
    lamps: [[1, 7], [20, 9], [10, 13], [1, 19], [20, 22], [32, 5], [22, 16]],
    start: [26, 22], keris: [18, 2], exit: [0, 3],
    guards: [
      { kind: 'captain', name: 'Pak Darmo', route: [[3, 3, 3, 0], [17, 3, 3, 180]] },
      { kind: 'watchman', name: 'Sekar', route: [[3, 11, 2, -90], [17, 11, 2, -90]] },
      { kind: 'dog', name: 'Gembul', route: [[3, 17, 1, 0], [18, 17, 1, 180]] },
      { kind: 'watchman', name: 'Bayu', route: [[24, 12, 2, 0], [30, 12, 1, 90], [30, 17, 2, 180], [24, 17, 1, -90]] },
    ],
  },
  {
    id: '3-2', wing: 2, name: 'Drum and Dog', brief: 'The court drummer sets the pace; the dog guards the east lane.',
    tempo: 'lambat', gamelan: 'court gamelan', par: 50, pebbles: 2,
    rooms: [
      { name: 'NORTH PENDOPO', r: [1, 1, 32, 8], floor: 'teak' }, { name: 'WEST LANE', r: [1, 10, 8, 13], floor: 'stone' },
      { name: 'INNER COURT', r: [10, 10, 14, 13], floor: 'stone' }, { name: 'EAST LANE', r: [25, 10, 8, 13], floor: 'stone' },
    ],
    patches: [], ponds: [],
    doors: [[4, 9], [16, 9], [29, 9], [9, 16], [24, 16]],
    cover: {
      P: [[6, 3], [12, 3], [18, 3], [24, 3], [6, 6], [12, 6], [18, 6], [24, 6]], G: [[14, 21], [15, 21], [16, 21], [17, 21], [18, 21]],
      B: [[3, 13], [6, 19], [28, 13], [30, 19]], F: [[11, 11], [22, 11], [11, 18]], K: [[1, 1]], T: [[30, 1]],
    },
    lamps: [[9, 8], [27, 1], [1, 15], [32, 15], [23, 22], [10, 22]],
    start: [2, 21], keris: [30, 2], exit: [33, 12],
    guards: [
      { kind: 'drummer', name: 'Ratri', route: [[12, 13, 2, 0, 'cepat'], [21, 13, 1.5], [21, 18, 2, 180, 'lambat'], [12, 18, 1.5]] },
      { kind: 'dog', name: 'Gembul', route: [[27, 11, 1, 90], [27, 21, 1, -90]] },
      { kind: 'captain', name: 'Pak Wiryo', route: [[3, 4, 3, 0], [30, 4, 3, 180]] },
    ],
  },
  {
    id: '3-3', wing: 2, name: 'The Long Pendopo', brief: 'Two captains sweep the long hall. Cross between their looks.',
    tempo: 'sedang', gamelan: 'pendopo gamelan', par: 55, pebbles: 2,
    rooms: [
      { name: 'WEST GANDOK', r: [1, 1, 7, 22], floor: 'teak' }, { name: 'LONG PENDOPO', r: [9, 1, 16, 22], floor: 'teak' },
      { name: 'EAST GANDOK', r: [26, 1, 7, 22], floor: 'teak' },
    ],
    patches: [], ponds: [],
    doors: [[8, 4], [8, 12], [8, 20], [25, 4], [25, 12], [25, 20]],
    cover: {
      P: [[12, 5], [17, 5], [21, 5], [12, 11], [17, 11], [21, 11], [12, 17], [17, 17], [21, 17]], G: [[14, 22], [15, 22], [16, 22], [17, 22], [18, 22]],
      B: [[3, 6], [5, 16], [29, 8], [30, 17]], K: [[1, 1], [32, 22]], T: [[32, 1]],
    },
    lamps: [[1, 12], [32, 12], [9, 8], [24, 8], [9, 16], [24, 16]],
    start: [2, 21], keris: [31, 2], exit: [0, 2],
    guards: [
      { kind: 'captain', name: 'Pak Wiryo', route: [[14, 3, 3, 90], [14, 20, 3, -90]] },
      { kind: 'captain', name: 'Pak Darmo', route: [[19, 20, 3, -90], [19, 3, 3, 90]] },
      { kind: 'drummer', name: 'Gendhing', route: [[28, 3, 2, 90, 'cepat'], [28, 21, 2, -90, 'lambat']] },
      { kind: 'watchman', name: 'Joko', route: [[6, 3, 2, 90], [6, 21, 2, -90]] },
    ],
  },
  {
    id: '3-4', wing: 2, name: 'Shrine of the Keris', brief: 'All four guards and two gamelans stand between you and the shrine.',
    tempo: 'lambat', gamelan: 'shrine gamelan', zones: [{ name: 'court gamelan', tempo: 'cepat', r: [1, 1, 14, 10] }], par: 70, pebbles: 3,
    rooms: [
      { name: 'GAMELAN COURT', r: [1, 1, 14, 10], floor: 'stone' }, { name: 'OUTER HALL', r: [1, 13, 14, 10], floor: 'teak' },
      { name: 'CORRIDOR', r: [16, 1, 4, 22], floor: 'teak' }, { name: 'SHRINE', r: [21, 1, 12, 12], floor: 'teak' },
      { name: 'SHRINE YARD', r: [21, 14, 12, 9], floor: 'grass' },
    ],
    patches: [], ponds: [],
    doors: [[7, 11], [7, 12], [15, 5], [15, 18], [20, 3], [20, 16], [26, 13]],
    cover: {
      G: [[5, 1], [6, 1], [7, 1], [8, 1], [32, 8], [32, 9], [32, 10]], P: [[23, 4], [29, 4], [23, 9], [29, 9]],
      B: [[3, 16], [11, 20], [24, 17], [30, 20], [3, 5]], F: [[10, 4], [12, 8]], K: [[14, 13]], T: [[26, 1]],
    },
    lamps: [[1, 8], [14, 1], [14, 22], [19, 11], [32, 1], [21, 22], [32, 14]],
    start: [2, 21], keris: [26, 2], exit: [33, 20],
    guards: [
      { kind: 'drummer', name: 'Ratri', route: [[3, 3, 2, 0, 'sedang'], [12, 3, 2, 180, 'cepat']] },
      { kind: 'dog', name: 'Belang', route: [[17, 2, 1, 90], [17, 21, 1, -90]] },
      { kind: 'captain', name: 'Pak Darmo', route: [[22, 6, 3, 0], [30, 6, 3, 180]] },
      { kind: 'watchman', name: 'Tirta', route: [[22, 15, 2, 0], [31, 15, 1.5, 90], [31, 21, 2, 180], [22, 21, 1.5, -90]] },
      { kind: 'watchman', name: 'Sekar', route: [[3, 14, 2, 0], [12, 14, 2, 180]] },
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

/** The content strip line, e.g. "12 LEVELS · 3 WINGS · 4 GUARD KINDS ...". */
export function contentLine() {
  const c = contentCounts();
  const s = (n, word) => `${n} ${word}${n === 1 ? '' : 'S'}`;
  return [s(c.levels, 'LEVEL'), s(c.wings, 'WING'), s(c.guardKinds, 'GUARD KIND'), s(c.coverKinds, 'COVER KIND'), s(c.tools, 'TOOL'), s(c.tempos, 'TEMPO')].join('  ·  ');
}
