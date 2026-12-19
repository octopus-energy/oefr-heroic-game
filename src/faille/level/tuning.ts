// Every value of the run, shared by all territories.
export const RUN = {
  /** Combat rooms on the main path between the Entrée and the Élite. */
  combatRooms: [2, 4],
  /** Floor interior of a room in tiles [w, h], min and max (the north faces sit above it). */
  floor: { min: [8, 6], max: [22, 16] },
  /** Floor interior bands [w, h] for distinct room silhouettes (all within `floor`). */
  roomShapes: {
    small: { min: [8, 6], max: [11, 8] },
    medium: { min: [12, 9], max: [16, 12] },
    large: { min: [17, 12], max: [22, 16] },
    wide: { min: [17, 7], max: [22, 9] },
    tall: { min: [9, 12], max: [11, 16] },
  },
  /** The Cœur's floor is at least this big: the champion's arena, with room around the Graine. */
  coeurFloor: [16, 13],
  /** Layout grid cell in tiles: one room per cell, so rooms never overlap. */
  cell: [26, 22],
  /** Floor width of a corridor in tiles, and its longest straight run. */
  corridor: { width: 3, maxLength: 12 },
  /** Layouts tried on one seed before moving to a derived one. */
  attempts: 20,
  /** Derived seeds tried after a seed none of whose layouts fits. */
  reseeds: 8,
  /** Interpolate between representative floor areas; clamp unusually small and large rooms. */
  combat: [
    { tiles: 70, durationMs: 10_000, intervalMs: 1650, cap: 3 },
    { tiles: 150, durationMs: 15_000, intervalMs: 1500, cap: 5 },
    { tiles: 280, durationMs: 20_000, intervalMs: 1200, cap: 8 },
  ],
  /** The mini-boss has its own slot in addition to the escort cap. */
  elite: { durationMs: [22_000, 28_000], intervalMs: 1800, cap: 5 },
  /** Extra delay when only one slot remains. */
  crowdSlowdown: 0.3,
  /** Clearing all enemies shaves this fraction off the remaining wait, once per arrival. */
  clearSpeedup: 0.2,
  /** Prison guards and the champion's escort scale with depth and floor area. */
  encounter: {
    base: 5,
    perDepth: 1.5,
    min: 2,
    max: 16,
    avgFloorTiles: 15 * 10,
    tilesPerEnemy: 16,
    /** Extra guards in the finite Prison queue, not extra simultaneous enemies. */
    prisonReserves: 6,
    escortShare: 1 / 3,
  },
  /** Beat between walking in and the doors closing, ms. */
  enterDelay: 700,
  /** The Trésor's gift: pickups dropped at its centre, and pips healed. */
  treasure: { seve: 10, eclat: 3, rare: 1, heal: 2 },
  /** The Cœur's finale after the champion falls: time for the Graine's roots and light to reach full strength, ms. */
  heart: {
    rootMs: 25_000,
    spawnEveryMs: 1600,
  },
} as const;
