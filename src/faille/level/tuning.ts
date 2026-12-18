// Every value of the run, shared by all territories.
export const RUN = {
  /** Combat rooms on the main path between the Entrée and the Élite. */
  combatRooms: [2, 4],
  /** Floor interior of a room in tiles [w, h], min and max (the north faces sit above it). */
  floor: { min: [14, 10], max: [24, 16] },
  /** The Cœur's floor is at least this big: the champion's arena, with room around the Graine. */
  coeurFloor: [20, 13],
  /** Layout grid cell in tiles: one room per cell, so rooms never overlap. */
  cell: [30, 24],
  /** Floor width of a corridor in tiles, and its longest straight run. */
  corridor: { width: 3, maxLength: 12 },
  /** Layouts tried on one seed before moving to a derived one. */
  attempts: 20,
  /** Derived seeds tried after a seed none of whose layouts fits. */
  reseeds: 8,
  /** Monsters in a Combat room: base + perDepth × (depth - 1), × the room's floor area over the average, capped. */
  encounter: {
    base: 5,
    perDepth: 1.5,
    max: 14,
    avgFloorTiles: 19 * 13,
    escortShare: 1 / 3,
    surge: 18,
  },
  /** Beat between walking in and the doors closing, ms. */
  enterDelay: 700,
  /** The Trésor's gift: pickups dropped at its centre, and pips healed. */
  treasure: { seve: 10, eclat: 3, rare: 1, heal: 2 },
  /** The Prison's captive: life in pips, and one pip lost every `drainEvery` ms (48 s to save them). */
  captive: { hp: 12, drainEvery: 4000 },
} as const;
