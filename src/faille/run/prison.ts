import type Phaser from "phaser";
import { tr } from "../../i18n";
import type { CompanionId } from "../../territories";
import { COMPANIONS } from "../companions";
import type { LevelRoom, PrisonHook } from "../level/types";
import { FAILLE_EVENTS } from "../types";
import type { RunHost } from "./types";

const FREED_BANNER_MS = 3200;

/** The companion stays safe in its cage until the last guard falls. */
export class Captive {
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

  free(): void {
    const f = this.host.faille;
    const { x, y } = this.sprite;
    this.cage.free();
    this.sprite.destroy();
    this.host.rescue(this.id, x, y);
    const name = COMPANIONS[this.id].name.split(",")[0]!;
    f.banner(tr("rescued", { name }), FREED_BANNER_MS);
    f.bus.emit(FAILLE_EVENTS.PRISON, this.id, true);
  }
}
