// The saved sound settings, shared by the game and the landing page's pause panel.
// No Phaser here: the landing page imports it. The two live in different documents of
// one origin, so a change saved by one reaches the other through the `storage` event.

export interface SoundPrefs {
  mute: boolean;
  /** Master volume, stepped by the HUD sound button. */
  volume: number;
  /** Music loops, 0 to 1. */
  music: number;
  /** Effects and ambience, 0 to 1. */
  sfx: number;
}

export const SOUND_STORE = "constantine-son-v1";

const clamp = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;

export function loadSoundPrefs(): SoundPrefs {
  const prefs: SoundPrefs = { mute: false, volume: 1, music: 1, sfx: 1 };
  try {
    const raw = window.localStorage.getItem(SOUND_STORE);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SoundPrefs>;
      prefs.mute = saved.mute === true;
      prefs.volume = clamp(saved.volume);
      prefs.music = clamp(saved.music);
      prefs.sfx = clamp(saved.sfx);
    }
  } catch {
    // private window or blocked storage: default sound
  }
  return prefs;
}

export function saveSoundPrefs(prefs: SoundPrefs): void {
  try {
    window.localStorage.setItem(SOUND_STORE, JSON.stringify(prefs));
  } catch {
    // ignore, as above
  }
}
