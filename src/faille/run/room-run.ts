import Phaser from "phaser";
import { roomLevel, type Level as Where } from "../../analytics/events";
import { tr, type TextKey } from "../../i18n";
import { ELITE_PALIER, writeSave } from "../../progress";
import { TILE_SIZE as T, type PickupKind } from "../../sprites";
import { ENEMIES } from "../enemies";
import { encounterFor, trapLevelAt } from "../level/encounters";
import type { RoomRole } from "../level/generate";
import { RUN } from "../level/tuning";
import type { Level, LevelRoom, LevelTerritoryDef } from "../level/types";
import { FAILLE_EVENTS, type WaveSpec } from "../types";
import type { MinimapDoor, MinimapView } from "../../scenes/hud/minimap";
import { Burst } from "./burst";
import { Heart } from "./heart";
import { Captive } from "./prison";
import type { RunFlow, RunHost } from "./types";

// A level of rooms and corridors, Enter-the-Gungeon style. Walking into a
// fight room for the first time closes its root gates after a short beat and
// raises its monsters; clearing it opens them again. The Élite is the
// checkpoint: beaten, it saves the palier and offers to go home. The Prison
// is a fight against the guards of the territory's captive companion, who
// must be freed before the prison drains them. The Cœur is the champion's
// fight for the caged Graine, then its last stand (Heart).

/** The camera eases onto a locked room over this long, ms. */
const CAMERA_LOCK_MS = 450;
/** A companion brought in before the doors close lands this far inside the door, px. */
const TEAM_INSIDE = 18;
/** Spacing between companions brought in at the same door, px. */
const TEAM_SPREAD = 14;
/** How long the "room purified" banner stays, ms. */
const CLEARED_BANNER_MS = 1500;

const ROOM_NAME: Record<RoomRole, TextKey> = {
  entree: "roomEntree",
  combat: "roomCombat",
  prison: "roomPrison",
  tresor: "roomTresor",
  elite: "roomElite",
  coeur: "roomCoeur",
};

/** Rooms whose doors close on a fight. */
const FIGHTS = new Set<RoomRole>(["combat", "prison", "elite", "coeur"]);

/** Rare drops the Trésor may give, one of them per `RUN.treasure.rare`. */
const RARE: PickupKind[] = ["rosee", "rayon", "brise"];

/** One point per corridor of a room: the centre of the door cells leading to the same room. */
function doorCentres(room: LevelRoom): MinimapDoor[] {
  const byRoom = new Map<number, { x: number; y: number; n: number }>();
  for (const d of room.doors) {
    const sum = byRoom.get(d.to) ?? { x: 0, y: 0, n: 0 };
    byRoom.set(d.to, { x: sum.x + d.c + 0.5, y: sum.y + d.r + 0.5, n: sum.n + 1 });
  }
  return [...byRoom].map(([to, s]) => ({ x: s.x / s.n, y: s.y / s.n, to }));
}

export interface RoomRunOpts {
  level: Level;
  def: LevelTerritoryDef;
  seed: string;
  /** Back from a saved palier: the Entrée's banner says where the run resumes. */
  resumed?: boolean;
  /** A ?room= test level: beating its Élite saves no palier, or the next real run would start at the Cœur. */
  trial?: boolean;
}

export class RoomRun implements RunFlow {
  private readonly level: Level;
  private readonly resumed: boolean;
  private readonly trial: boolean;
  private readonly def: LevelTerritoryDef;
  private readonly rng: Phaser.Math.RandomDataGenerator;
  /** The Trésor's own draws, so encounters don't depend on visiting it first. */
  private readonly treasureRng: Phaser.Math.RandomDataGenerator;
  /** The Prison's captive, when the level has a Prison (set at start, once the scene is up). */
  private prisoner: Captive | null = null;
  /** The Cœur's flow, when the level has a Cœur (set at start, once the Graine is up). */
  private heart: Heart | null = null;
  private readonly fight: Burst;
  private readonly eliteDepth: number;
  private fights = 0;
  private started = false;
  /** Walked into, waiting for `enterDelay` before its doors close. */
  private entering: LevelRoom | null = null;
  /** The room whose fight is on, doors closed. */
  private locked: LevelRoom | null = null;
  /** The beaten Élite while its checkpoint choice is open. */
  private checkpoint: LevelRoom | null = null;
  private camTween: Phaser.Tweens.Tween | null = null;

  constructor(
    private readonly host: RunHost,
    opts: RoomRunOpts,
  ) {
    this.level = opts.level;
    this.def = opts.def;
    this.resumed = opts.resumed ?? false;
    this.trial = opts.trial ?? false;
    this.rng = new Phaser.Math.RandomDataGenerator([`${opts.seed}/encounters`]);
    this.treasureRng = new Phaser.Math.RandomDataGenerator([`${opts.seed}/treasure`]);
    this.eliteDepth = opts.level.rooms.find((r) => r.role === "elite")?.depth ?? 1;
    this.fight = new Burst(host);
  }

  get encounter(): number {
    return this.fights;
  }

  // A level resumed at its Cœur counts as wave 2. Under ?room= the Cœur is a test switch,
  // not a resume, so it reports 1 like a full level.
  get firstWave(): number {
    return this.resumed ? 2 : 1;
  }

  where(): Where {
    const room = this.locked ?? this.level.current;
    return roomLevel(this.host.tid, room.role, room.depth);
  }

  get trapLevel(): number {
    const room = this.locked ?? this.level.current;
    return trapLevelAt(room.depth, this.eliteDepth, room.role);
  }

  get spec(): WaveSpec | null {
    return this.locked?.role === "coeur" ? (this.heart?.spec ?? null) : this.fight.spec;
  }

  get area(): Phaser.Geom.Rectangle {
    return this.level.current.area;
  }

  get trapActive(): boolean {
    return this.locked !== null;
  }

  get label(): string {
    return tr(ROOM_NAME[this.level.current.role]);
  }

  minimap(): MinimapView {
    const { level } = this;
    const seen = new Set<number>();
    for (const r of level.rooms) {
      if (!r.visited) continue;
      seen.add(r.id);
      for (const d of r.doors) seen.add(d.to);
    }
    const rooms = level.rooms
      .filter((r) => seen.has(r.id))
      .map((r) => ({
        id: r.id,
        x: r.bounds.c,
        y: r.bounds.r,
        w: r.bounds.w,
        h: r.bounds.h,
        role: r.role,
        visited: r.visited,
        current: r === level.current,
        doors: doorCentres(r),
      }));
    return { cols: level.width / T, rows: level.height / T, rooms };
  }

  get choosing(): boolean {
    return this.checkpoint !== null;
  }

  get captive(): Captive | null {
    return this.prisoner?.held ? this.prisoner : null;
  }

  /** In the Entrée: Mère Nature's intro, the rooms around it wake. */
  start(): void {
    const { host, level } = this;
    if (host.over || this.started) return;
    this.started = true;
    const entree = level.current;
    entree.visited = true;
    level.wake(entree);
    const meta = host.faille.territory;
    const prison = level.rooms.find((r) => r.role === "prison");
    if (prison) this.prisoner = new Captive(host, prison, meta.companion, this.def.prison);
    const coeur = level.rooms.find((r) => r.role === "coeur");
    if (coeur) this.heart = new Heart(host, coeur, this.def, this.rng);
    host.faille.banner(
      this.resumed ? tr("resumeHeart", { name: meta.name }) : `${meta.name}\n« ${meta.intro} »`,
      2400,
    );
  }

  update(time: number): void {
    const { host, level } = this;
    if (!this.started || host.over) return;
    const f = host.faille;
    const feet = (f.player.body as Phaser.Physics.Arcade.Body).center;
    const at = level.roomAt(feet.x, feet.y);
    // walking out of the Élite answers its checkpoint: Constantine goes on
    if (this.checkpoint && !this.checkpoint.area.contains(feet.x, feet.y)) this.resolveCheckpoint();
    if (at && at !== level.current) {
      level.current = at;
      level.wake(at);
    }
    if (at && !at.visited && !this.entering && !this.locked) this.visit(at);

    const room = this.locked;
    if (!room) return;
    // the Cœur ends the run itself: the territory is freed once its surge is held
    if (room.role === "coeur") return this.heart?.update(time);
    if (room.role === "prison") this.prisoner?.update(time);
    if (this.fight.update(time)) this.cleared(room);
  }

  skip(): void {
    if (this.host.over || this.checkpoint || !this.locked) return;
    if (this.locked.role === "coeur") this.heart?.skip();
    else this.fight.skip();
  }

  choose(goOn: boolean): void {
    const { host } = this;
    if (!this.checkpoint) return;
    this.resolveCheckpoint();
    host.sfx(goOn ? "ui-confirm" : "ui-click");
    // going on: the way to the Cœur is open, nothing more to start here
    if (!goOn) host.goHome(1);
  }

  /** The checkpoint prompt closes; going on needs nothing more, the way to the Cœur is open. */
  private resolveCheckpoint(): void {
    this.checkpoint = null;
    this.host.hideChoice();
  }

  /** First steps into a room. */
  private visit(room: LevelRoom): void {
    room.visited = true;
    if (room.role === "tresor") return this.gift(room);
    if (!FIGHTS.has(room.role)) return;
    this.entering = room;
    this.host.faille.time.delayedCall(RUN.enterDelay, () => this.lock(room));
  }

  /** The doors close and the fight starts. */
  private lock(room: LevelRoom): void {
    const { host } = this;
    const f = host.faille;
    this.entering = null;
    if (host.over) return;
    // Constantine stepped back out during the beat: the room waits for him
    const feet = (f.player.body as Phaser.Physics.Arcade.Body).center;
    const reach = Phaser.Geom.Rectangle.Inflate(Phaser.Geom.Rectangle.Clone(room.area), T, T);
    if (!reach.contains(feet.x, feet.y)) {
      room.visited = false;
      return;
    }
    this.gatherTeam(room);
    this.level.doors.close(room, [f.player, ...f.companions()]);
    this.lockCamera(room);
    this.locked = room;
    this.fights++;
    if (room.role === "coeur") this.heart?.start();
    else
      this.fight.start(
        encounterFor(
          room.role === "elite" ? "elite" : room.role === "prison" ? "prison" : "combat",
          room.depth,
          room.floor.w * room.floor.h,
          this.def.family,
          this.rng,
        ),
        room,
      );
    for (const c of f.companions()) c.wave(f);
    if (room.role === "elite" || room.role === "coeur") {
      const boss = this.spec?.spawns.map((k) => ENEMIES[k]).find((d) => d.rank);
      f.banner(`${tr(ROOM_NAME[room.role])}${boss ? `\n${boss.name} !` : ""}`);
    }
    host.sfx("wave-start");
    f.bus.emit(FAILLE_EVENTS.ROOM, { role: room.role, depth: room.depth });
  }

  /**
   * The gates only push whoever stands in a doorway, so a companion further
   * out would be shut in the corridor: Mère Nature brings it in, just inside
   * the door nearest Constantine.
   */
  private gatherTeam(room: LevelRoom): void {
    const f = this.host.faille;
    const p = f.player;
    // door cells measured and used by their centre
    const away = (d: { c: number; r: number }) =>
      Phaser.Math.Distance.Between(d.c * T + T / 2, d.r * T + T / 2, p.x, p.y);
    const door = room.doors.reduce((a, b) => (away(a) < away(b) ? a : b));
    const a = room.area;
    const x = Phaser.Math.Clamp(door.c * T + T / 2, a.left + TEAM_INSIDE, a.right - TEAM_INSIDE);
    const y = Phaser.Math.Clamp(door.r * T + T / 2, a.top + TEAM_INSIDE, a.bottom - TEAM_INSIDE);
    // spread along the wall the door is in
    const along = door.side === "n" || door.side === "s" ? [1, 0] : [0, 1];
    let n = 0;
    for (const c of f.companions()) {
      if (c.out || a.contains(c.x, c.y)) continue;
      const k = (n % 2 ? -1 : 1) * Math.ceil(n / 2) * TEAM_SPREAD;
      n++;
      f.fx.leaves.explode(8, c.x, c.y);
      (c.body as Phaser.Physics.Arcade.Body).reset(x + along[0]! * k, y + along[1]! * k);
      f.fx.leaves.explode(8, c.x, c.y);
    }
  }

  /** The view eases from where it is onto the room, then stays inside it. */
  private lockCamera(room: LevelRoom): void {
    const cam = this.host.faille.scene.cameras.main;
    const b = room.bounds;
    const to = new Phaser.Geom.Rectangle(b.c * T, b.r * T, b.w * T, b.h * T);
    // a room smaller than the view: bounds widen around its centre, or Phaser pins it to the top-left
    if (to.width < cam.displayWidth) {
      to.x = to.centerX - cam.displayWidth / 2;
      to.width = cam.displayWidth;
    }
    if (to.height < cam.displayHeight) {
      to.y = to.centerY - cam.displayHeight / 2;
      to.height = cam.displayHeight;
    }
    const r = Phaser.Geom.Rectangle.Union(cam.worldView, to);
    this.camTween?.stop();
    this.camTween = this.host.faille.scene.tweens.add({
      targets: r,
      x: to.x,
      y: to.y,
      width: to.width,
      height: to.height,
      duration: CAMERA_LOCK_MS,
      ease: "Sine.easeInOut",
      onUpdate: () => cam.setBounds(r.x, r.y, r.width, r.height),
    });
  }

  private releaseCamera(): void {
    this.camTween?.stop();
    this.camTween = null;
    this.host.faille.scene.cameras.main.setBounds(0, 0, this.level.width, this.level.height);
  }

  /** Mère Nature left a gift: Sève, Éclats, a rare drop, and a little life. */
  private gift(room: LevelRoom): void {
    const { host } = this;
    const f = host.faille;
    const { seve, eclat, rare, heal } = RUN.treasure;
    const { x, y } = room.center;
    const drops: PickupKind[] = [
      ...Array.from({ length: seve }, (): PickupKind => "seve"),
      ...Array.from({ length: eclat }, (): PickupKind => "eclat"),
      ...Array.from({ length: rare }, () => this.treasureRng.pick(RARE)),
    ];
    for (const kind of drops) host.drop(x, y, kind);
    f.healPlayer(heal);
    f.fx.leaves.explode(24, x, y);
    f.flash(x, y, 0xfff4b0, 160, 1.8, 800);
    f.banner(tr("roomTresor"), 1200);
    host.sfx("pickup-rosee");
  }

  private cleared(room: LevelRoom): void {
    const { host } = this;
    const f = host.faille;
    this.locked = null;
    this.level.doors.open(room);
    this.releaseCamera();
    f.bus.emit(FAILLE_EVENTS.ROOM_CLEARED, { role: room.role, depth: room.depth });
    if (room.role === "prison" && this.prisoner?.held) {
      this.prisoner.free();
      host.sfx("wave-cleared");
      return;
    }
    if (room.role !== "elite") {
      f.banner(tr("roomCleared"), CLEARED_BANNER_MS);
      host.sfx("wave-cleared");
      return;
    }
    if (!this.trial) {
      const { save, tid } = host;
      save.palier[tid] = Math.max(save.palier[tid] ?? 0, ELITE_PALIER);
      writeSave(save);
    }
    this.checkpoint = room;
    host.sfx("palier");
    host.showChoice(tr("checkpoint"), [tr("palierGoOn"), tr("palierGoHome")], (i) =>
      this.choose(i === 0),
    );
  }
}
