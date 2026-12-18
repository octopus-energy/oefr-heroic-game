import type Phaser from "phaser";
import type { CompanionId } from "../../territories";
import { COMPANIONS } from "../companions";
import { RUN } from "../level/tuning";
import type { LevelRoom, PrisonHook } from "../level/types";
import { FAILLE_EVENTS } from "../types";
import type { RunHost } from "./types";

// The territory's companion, held in its Prison room. Its guards target
// Constantine, not the captive: the danger is the prison itself, which drains
// one pip every `RUN.captive.drainEvery` while the guards stand. Cleared in
// time, the cage opens and the companion joins for good; otherwise it is
// carried deeper into the Faille, to be found again on a later run.

/** Tint and length of the flash as the prison takes a pip. */
const DRAIN_FLASH = { color: 0x8040a0, ms: 140 };
/** How the captive fades away once lost: sinking this far, over this long. */
const LOST_FADE = { dy: 10, ms: 1400 };
/** Banner times, ms. */
const BANNER_MS = { freed: 3200, lost: 3000 };

/** The captive companion of a Prison room: a sprite of its texture in the territory's cage, losing life over time while its guards stand. */
export class Captive {
  readonly hpMax: number = RUN.captive.hp;
  private life: number = RUN.captive.hp;
  private gone = false;
  private freed = false;
  private nextDrain = 0;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly cage: { free(): void; destroy(): void };

  constructor(
    private readonly host: RunHost,
    room: LevelRoom,
    private readonly id: CompanionId,
    hook: PrisonHook,
  ) {
    const { x, y } = room.center;
    this.cage = hook.build(host.faille.scene, x, y);
    this.sprite = host.holdCaptive(id, x, y);
  }

  get hp(): number {
    return this.life;
  }

  /** Life ran out: the cage stays shut; the companion can be rescued on a later run. */
  get lost(): boolean {
    return this.gone;
  }

  /** Still in its cage and in danger: its life bar shows. */
  get held(): boolean {
    return !this.gone && !this.freed;
  }

  /** Where its life bar sits: above its head. */
  get barAt(): { x: number; y: number } {
    const s = this.sprite;
    return { x: s.x, y: s.y - s.displayHeight / 2 - 5 };
  }

  /** Called while the guards stand: the prison drains the captive. */
  update(time: number): void {
    if (!this.held) return;
    if (!this.nextDrain) this.nextDrain = time + RUN.captive.drainEvery;
    if (time < this.nextDrain) return;
    this.nextDrain += RUN.captive.drainEvery;
    this.life--;
    const s = this.sprite.setTint(DRAIN_FLASH.color);
    this.host.faille.time.delayedCall(DRAIN_FLASH.ms, () => s.active && s.clearTint());
    if (this.life <= 0) this.lose();
  }

  /** Guards cleared in time: the cage opens and the companion joins (host adds it to the team and the save). */
  free(): void {
    if (!this.held) return;
    this.freed = true;
    const f = this.host.faille;
    const { x, y } = this.sprite;
    this.cage.free();
    this.sprite.destroy();
    this.host.rescue(this.id, x, y);
    f.banner(`${COMPANIONS[this.id].name} est libre et rejoint Constantine !`, BANNER_MS.freed);
    f.bus.emit(FAILLE_EVENTS.PRISON, this.id, true);
  }

  private lose(): void {
    this.gone = true;
    const f = this.host.faille;
    const s = this.sprite;
    f.fx.puffs.explode(14, s.x, s.y + 6);
    f.scene.tweens.add({
      targets: s,
      alpha: 0,
      y: s.y + LOST_FADE.dy,
      duration: LOST_FADE.ms,
      ease: "Sine.easeIn",
      onComplete: () => s.destroy(),
    });
    f.banner(`${COMPANIONS[this.id].name} est emporté plus loin dans la Faille...`, BANNER_MS.lost);
    this.host.sfx("seed-low");
    f.bus.emit(FAILLE_EVENTS.PRISON, this.id, false);
  }
}
