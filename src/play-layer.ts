// Messages from the landing page's play layer to the game in its iframe (see landing.ts):
// the game pauses while its pause panel is open and resumes when it closes.
export const PLAY_MESSAGE = {
  pause: "heroic:pause",
  resume: "heroic:resume",
  /** The player left the arena from the pause panel: back to the village. */
  leaveArena: "heroic:leave-arena",
  /** From the game, answering a pause: it is in an arena (the panel offers to leave it). */
  inArena: "heroic:in-arena",
  /** The layer is closing: the game sends its last analytics before its iframe goes. */
  end: "heroic:end",
} as const;
