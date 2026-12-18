import type Phaser from "phaser";
import type { Level } from "../../analytics/events";
import type { Save } from "../../progress";
import type { SfxKey, SfxOpts } from "../../sfx";
import type { PickupKind } from "../../sprites";
import type { CompanionId, TerritoryId } from "../../territories";
import type { EnemyKind } from "../enemies";
import type { Faille, WaveSpec } from "../types";
import type { MinimapRoom } from "../../scenes/hud/minimap";
import type { Captive } from "./prison";

// How a run unfolds inside the Game scene: the 3 waves of one arena (WaveRun),
// or a level of rooms and corridors. The flow decides when monsters come and
// when the run ends; the scene keeps the game rules.

/** What a run flow needs from the Game scene. The scene keeps the game rules (damage, loot, purification). */
export interface RunHost {
  readonly faille: Faille;
  readonly save: Save;
  readonly tid: TerritoryId;
  /** The run is lost: nothing more starts (timers still fire after a defeat). */
  readonly over: boolean;
  /** A fissure, then the enemy, inside `area`. */
  spawn(kind: EnemyKind, area: Phaser.Geom.Rectangle, elite: boolean): void;
  rising(): number;
  /** A pickup lands near (x, y), as monsters drop them. */
  drop(x: number, y: number, kind: PickupKind): void;
  showChoice(title: string, options: string[], pick: (i: number) => void): void;
  hideChoice(): void;
  /** Bank `share` of the loot and go to the Sanctuary. */
  goHome(share: number): void;
  /** The territory is freed: save, fanfare, back to the Sanctuary. */
  liberate(): void;
  sfx(key: SfxKey, opts?: SfxOpts): void;
  /** A still sprite of the companion standing at (x, y), lit and shadowed: the Prison's captive. */
  holdCaptive(id: CompanionId, x: number, y: number): Phaser.GameObjects.Sprite;
  /** The captive joins at (x, y) with the join tweens and sounds, and is saved for good. */
  rescue(id: CompanionId, x: number, y: number): void;
  /** The Cœur's Graine leaves its cage: it can be hurt and healed, its life bar shows. */
  openGraine(): void;
}

export interface RunFlow {
  /** f.wave: encounters started this run (waves in WaveRun, fights in RoomRun). Companions come back 2 later. */
  readonly encounter: number;
  /** The wave the run began at: above 1 when it resumes. */
  readonly firstWave: number;
  /** The wave or room being played, as analytics names it. */
  where(): Level;
  readonly trapLevel: number;
  /** Elite share and reinforced flag of the current fight, for addEnemy. */
  readonly spec: WaveSpec | null;
  /** Floor of the current room: spawn points, the trap, sheltering companions. */
  readonly area: Phaser.Geom.Rectangle;
  /** Whether the trap runs right now (a fight is on). */
  readonly trapActive: boolean;
  /** HUD line: e.g. "Vague 2/3", or the room's name. */
  readonly label: string;
  /** The rooms the HUD map shows (visited and their neighbours), or null for a single arena. */
  minimap(): MinimapRoom[] | null;
  start(): void;
  update(time: number, delta: number): void;
  /** Admin N. */
  skip(): void;
  /** ENTER / ESC on a choice. */
  choose(goOn: boolean): void;
  readonly choosing: boolean;
  /** The Prison's captive while it is held, for its life bar. */
  readonly captive?: Captive | null;
}
