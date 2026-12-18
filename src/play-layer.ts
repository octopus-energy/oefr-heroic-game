// Messages from the landing page's play layer to the game in its iframe (see landing.ts):
// the game pauses while the layer is out of fullscreen and resumes when it goes back.
export const PLAY_MESSAGE = {
  pause: "heroic:pause",
  resume: "heroic:resume",
  /** The layer is closing: the game sends its last analytics before its iframe goes. */
  end: "heroic:end",
} as const;
