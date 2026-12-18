// Every value of the run, shared by all territories.
export const RUN = {
  /** Combat rooms on the main path between the Entrée and the Élite. */
  combatRooms: [2, 4],
  /** Floor interior of a room in tiles [w, h], min and max (the north faces sit above it). */
  floor: { min: [14, 10], max: [24, 16] },
  /** Layout grid cell in tiles: one room per cell, so rooms never overlap. */
  cell: [30, 24],
  /** Floor width of a corridor in tiles, and its longest straight run. */
  corridor: { width: 3, maxLength: 12 },
  /** Layouts tried before giving up on a seed and moving to the next. */
  attempts: 20,
  // encounter, captive, treasure, enterDelay: added by Tasks 2, 7 and 8
} as const;
