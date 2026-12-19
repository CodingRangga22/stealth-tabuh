// Tile kinds of the palace plan: floors, walls, lamps and every kind of cover, with what each blocks and hides.

/** Codes stored in the level grid. */
export const T = {
  WALL: 0,
  TEAK: 1,
  STONE: 2,
  GRASS: 3,
  POND: 4,
  EXIT: 5,
  LAMP: 6,
  PILLAR: 10,
  SCREEN: 11,
  GAMELAN: 12,
  PLANTER: 13,
  CHEST: 14,
  TABLE: 15,
};

/**
 * What each tile does. solid: blocks walking. sight: blocks guards' eyes and lamp light.
 * cover: listed as cover in the legend. hide: 'inside' (step in with E) or 'press' (press your back to it with E).
 */
export const TILE_INFO = {
  [T.WALL]: { name: 'wall', solid: true, sight: true },
  [T.TEAK]: { name: 'teak floor', solid: false, sight: false },
  [T.STONE]: { name: 'courtyard stone', solid: false, sight: false },
  [T.GRASS]: { name: 'garden grass', solid: false, sight: false },
  [T.POND]: { name: 'lotus pond', solid: true, sight: false },
  [T.EXIT]: { name: 'exit gate', solid: false, sight: false },
  [T.LAMP]: { name: 'pelita lamp', solid: true, sight: false },
  [T.PILLAR]: { name: 'saka pillar', solid: true, sight: true, cover: true, hide: 'press', key: 'P' },
  [T.SCREEN]: { name: 'batik screen', solid: true, sight: true, cover: true, hide: 'inside', key: 'B' },
  [T.GAMELAN]: { name: 'gamelan rack', solid: true, sight: true, cover: true, key: 'G' },
  [T.PLANTER]: { name: 'frangipani planter', solid: true, sight: true, cover: true, key: 'F' },
  [T.CHEST]: { name: 'teak chest', solid: true, sight: true, cover: true, key: 'K' },
  [T.TABLE]: { name: 'offering table', solid: true, sight: true, cover: true, key: 'T' },
};

/** Cover kinds by the letter levels use to place them. */
export const COVER_BY_KEY = Object.fromEntries(
  Object.entries(TILE_INFO)
    .filter(([, info]) => info.cover)
    .map(([code, info]) => [info.key, Number(code)]),
);

export const FLOOR_BY_NAME = { teak: T.TEAK, stone: T.STONE, grass: T.GRASS };

export function isCover(code) {
  return TILE_INFO[code]?.cover === true;
}

export function coverName(code) {
  return TILE_INFO[code]?.name ?? 'floor';
}
