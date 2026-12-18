import Phaser from "phaser";
import { TERRITORY_DEFS } from "../faille/arenas";
import { Companion } from "../faille/companion";
import { COMPANIONS } from "../faille/companions";
import { Enemy } from "../faille/enemy";
import { ENEMIES, type EnemyKind } from "../faille/enemies";
import { TOOL_ORDER, TOOLS } from "../faille/tools";
import {
  FAILLE_EVENTS,
  type DefeatCause,
  type Arena,
  type Defence,
  type Emitters,
  type Faille,
  type GroundZone,
  type ShotOpts,
  type TeamOrder,
  type ArenaTerritoryDef,
  type Trap,
} from "../faille/types";
import { buildLevel } from "../faille/level/build";
import type { Level, LevelTerritoryDef } from "../faille/level/types";
import { rollElite } from "../faille/run/elite";
import { RoomRun } from "../faille/run/room-run";
import type { RunFlow, RunHost } from "../faille/run/types";
import { roomMusic } from "../room-music";
import type { RoomRole } from "../faille/level/generate";
import { WaveRun } from "../faille/run/wave-run";
import { tr, type TextKey } from "../i18n";
import { addCameraFx, isWebGL, lit } from "../fx/render";
import type { GradeFilter } from "../fx/shaders";
import { Shadows } from "../fx/shadows";
import { createMoveKeys, facing, readMove, type Dir, type MoveKeys } from "../input";
import {
  isUnlocked,
  loadSave,
  ownedCompanions,
  unlockedTools,
  levelShape,
  urlFlags,
  writeSave,
  type Save,
  type UrlFlags,
} from "../progress";
import {
  AMBIENCE,
  COMPANION_VOICE,
  familySfx,
  loadTerritoryMusic,
  PICKUP_SFX,
  playSfx,
  startAmbience,
  startMusic,
  stopAmbience,
  stopMusic,
  territoryMusic,
  toggleMute,
  TOOL_SFX,
  type SfxKey,
  type SfxOpts,
} from "../sfx";
import { FX, type PickupKind } from "../sprites";
import {
  TERRITORIES,
  TERRITORY_ORDER,
  type CompanionId,
  type TerritoryId,
  type TerritoryMeta,
  type ToolId,
} from "../territories";
import { addLabel } from "../ui";
import type { HudScene, HudState } from "./HudScene";
import type { TouchBinding, TouchButton, TouchScene } from "./TouchScene";

// La Faille Noire: Constantine defends the Graine-Lumière against 3 waves of
// a fossil army, in one of the four territories. The territory brings the
// room, its trap and its waves; the families, arms and companions plug in
// through the `Faille` interface (src/faille/types.ts).

export interface GameData {
  territory?: TerritoryId;
  wave?: number;
}

/** A short burst of light (muzzle flash, impacts, purification). */
interface Flash {
  light: Phaser.GameObjects.Light;
  tween?: Phaser.Tweens.Tween;
}

const SEED_MAX = 20;
/** The caged Graine's tint: dull, cold, its light held. Canvas draws no tint: it fades instead. */
const CAGED_TINT = 0x5a4a70;
const CAGED_ALPHA_CANVAS = 0.55;
/** The Graine-Lumière's warning chime plays at or below this life. */
const SEED_LOW = 6;
const PLAYER_MAX = 6;
const PLAYER_SPEED = 110;
// The aim stick only gives a direction: aim this far out, so the camera leans as with a mouse
const TOUCH_AIM_REACH = 160;
const MAX_FLOWERS = 70;
const MAX_HUSKS = 40;
/** The Prison captive's life bar: amber, apart from the team's green. */
const CAPTIVE_BAR = 0xffa040;
/** Purifications that fill the Assaut d'équipe gauge. */
const ASSAULT_MAX = 25;
/** Monster HP grows with each territory (concepts doc: +35 % per territory). */
const TERRITORY_HP = 0.35;
const REINFORCED_HP = 1.5;
const ELITE_HP = 2.2;
/** Mini-bosses and champions keep this share of their HP, so boss fights stay short. */
const BOSS_HP = 0.6;
const ORDERS: TeamOrder[] = ["suis", "protege", "attaque"];
const ORDER_LABEL: Record<TeamOrder, TextKey> = {
  suis: "orderFollow",
  protege: "orderProtect",
  attaque: "orderAttack",
};
// Arm keys: the digit row (Phaser reads key codes, so AZERTY's & é " ' ( - work too)
const TOOL_KEYS = ["ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX"];

export class GameScene extends Phaser.Scene {
  private tid: TerritoryId = "goudron";
  private meta!: TerritoryMeta;
  private tdef!: ArenaTerritoryDef | LevelTerritoryDef;
  private save!: Save;
  private flags!: UrlFlags;
  /** Read by the analytics observer (src/analytics/observer.ts). */
  faille!: Faille;
  private bus!: Phaser.Events.EventEmitter;
  private trap: Trap | null = null;

  private arena!: Arena;
  /** The rooms and corridors of a level territory; null in a one-room arena. */
  private level: Level | null = null;
  private player!: Phaser.Physics.Arcade.Sprite;
  /** The Graine-Lumière: on the arena's dais, or on the Cœur's in a level. */
  private lightSeed: Phaser.Physics.Arcade.Sprite | null = null;
  /** Open in an arena; caged in a level until the Cœur's champion is purified. */
  private graine: "open" | "caged" = "open";
  /** Golden pollen around the Graine, rising only while it is open. */
  private pollen: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private seeds!: Phaser.Physics.Arcade.Group;
  private shots!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.Group;
  private team!: Phaser.Physics.Arcade.Group;
  private zones: GroundZone[] = [];
  private defences: Defence[] = [];
  private flowers: Phaser.GameObjects.Image[] = [];
  private husks: Phaser.GameObjects.Image[] = [];
  private glows = new Map<Phaser.GameObjects.GameObject, Phaser.GameObjects.PointLight>();
  private shadows!: Shadows;
  private bars!: Phaser.GameObjects.Graphics;
  private keys!: MoveKeys;
  private hud!: HudScene;
  private touch!: TouchScene;
  private camTarget = new Phaser.Math.Vector2();
  private aimWorld = new Phaser.Math.Vector2();
  private aimDir = new Phaser.Math.Vector2(0, 1);

  // Lighting and post-processing (WebGL only)
  private webgl = false;
  private seedLight: Phaser.GameObjects.Light | null = null;
  private seedGlow: Phaser.GameObjects.PointLight | null = null;
  private playerLight: Phaser.GameObjects.Light | null = null;
  private flashes: Flash[] = [];
  private grade: GradeFilter | null = null;
  private gameOverGrade: Phaser.Filters.ColorMatrix | null = null;

  private fx!: Emitters;

  // Constantine's state
  private dir: Dir = "down";
  private flip = false;
  private nextShot = 0;
  private shootingUntil = 0;
  private hurtUntil = 0;
  private rayonUntil = 0;
  private briseUntil = 0;
  private shieldUntil = 0;
  private invertUntil = 0;
  private slipUntil = 0;
  private slows: { mult: number; until: number }[] = [];
  private push = new Phaser.Math.Vector2();
  private nextStep = 0;
  private hp = PLAYER_MAX;
  private seedHp = SEED_MAX;
  private statuses = new Map<string, string>();

  // Run state
  /** The 3 waves of the arena: when monsters come and when the run ends. */
  private run!: RunFlow;
  /** Monsters still rising out of their fissure: the wave isn't over yet. */
  private rising = 0;
  private over = false;
  /** The run is already on its way out (freed, or going home from a palier). */
  private ending = false;
  private overAt = 0;
  private loot: Record<PickupKind, number> = { seve: 0, eclat: 0, rosee: 0, rayon: 0, brise: 0 };
  private tools: ToolId[] = [];
  private toolReady = new Map<ToolId, number>();
  /** Touch: which page of four arms is shown. */
  private toolPage = 0;
  private assault = 0;
  private order: TeamOrder = "suis";

  constructor() {
    super("Game");
  }

  create(data: GameData): void {
    this.resetState();
    this.save = loadSave();
    this.flags = urlFlags();
    this.tid = this.pickTerritory(data);
    this.meta = TERRITORIES[this.tid];
    const def = TERRITORY_DEFS[this.tid];
    this.tdef = def;
    const firstWave = data.wave ?? this.flags.wave ?? (this.save.palier[this.tid] ?? 0) + 1;

    this.webgl = isWebGL(this);
    if (this.webgl) this.lights.enable().setAmbientColor(this.tdef.ambient);

    let start: { x: number; y: number };
    if (def.kind === "level") start = this.startLevel(def);
    else {
      this.arena = def.buildArena(this);
      this.run = new WaveRun(this.createRunHost(), def, { firstWave });
      const at = this.arena.seedPos!;
      this.createSeed(at);
      start = { x: at.x, y: at.y + 70 };
    }
    this.zones = [...this.arena.zones];
    this.shadows = new Shadows(this);

    this.player = this.physics.add.sprite(start.x, start.y, "constantine").play("idle-down");
    this.player.body!.setSize(14, 10, false);
    (this.player.body as Phaser.Physics.Arcade.Body).setOffset(9, 20);
    this.player.setCollideWorldBounds(true);
    this.shadows.add(this.player, 18, 13);

    this.seeds = this.physics.add.group({ defaultKey: "projectiles", maxSize: 60 });
    this.shots = this.physics.add.group({ defaultKey: "projectiles", maxSize: 80 });
    this.enemies = this.physics.add.group();
    this.pickups = this.physics.add.group();
    this.team = this.physics.add.group();
    this.bars = this.add.graphics().setDepth(9_600);

    this.createParticles();
    this.createColliders();
    this.createLighting();
    this.createCamera();
    this.faille = this.createFaille();

    this.hud = this.scene.get("Hud") as HudScene;
    this.scene.launch("Hud");
    this.hud.bind(() => this.hudState());

    this.tools = unlockedTools(this.save, this.flags.admin);
    for (const id of this.tools) TOOLS[id].start?.(this.faille);
    ownedCompanions(this.save, this.flags.admin).forEach((id) => this.addCompanion(id));
    this.trap = this.tdef.createTrap?.(this.faille) ?? null;

    this.createInput();
    startAmbience(this, AMBIENCE[this.tid]);
    this.bindMusic();
    this.bus.on(FAILLE_EVENTS.TOOL, (id: ToolId, point: Phaser.Math.Vector2) => {
      this.sfx(TOOL_SFX[id]);
      // the net lands a moment after the throw
      if (id === "filet") this.sfx("filet-splash", { at: point, delay: 380 });
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopAmbience(this);
      stopMusic(this);
      this.scene.stop("Hud");
      this.glows.clear();
      this.bus.removeAllListeners();
    });

    this.cameras.main.fadeIn(600, 16, 0, 48);
    // a level starts in its Entrée, whose banner is the intro
    if (this.level) {
      this.run.start();
      return;
    }
    const { firstWave: wave } = this.run;
    this.hud.showBanner(
      wave > 1
        ? tr("resumeAt", { name: this.meta.name, wave })
        : `${this.meta.name}\n« ${this.meta.intro} »`,
      2400,
    );
    this.time.delayedCall(wave > 1 ? 1600 : 2600, () => this.run.start());
  }

  /**
   * A level territory: this run's map of rooms (a new one each run), the
   * Graine caged on the Cœur's dais, and the room flow. Constantine starts in
   * the Entrée.
   */
  private startLevel(def: LevelTerritoryDef): { x: number; y: number } {
    const seed = this.flags.seed ?? String(Date.now());
    const shape = levelShape(this.save, this.tid, this.flags);
    const level = buildLevel(
      this,
      def,
      {
        shape,
        withPrison: !this.save.companions.includes(this.meta.companion),
        pieces: def.pieces,
      },
      seed,
    );
    this.level = level;
    this.arena = level;
    this.graine = "caged";
    this.createSeed(level.seedPos);
    // its look lives with its state: the Cœur's run starts seconds later
    this.lightSeed?.setTint(CAGED_TINT);
    if (!this.webgl) this.lightSeed?.setAlpha(CAGED_ALPHA_CANVAS);
    this.run = new RoomRun(this.createRunHost(), {
      level,
      def,
      seed,
      resumed: !this.flags.room && shape.kind === "short",
      trial: this.flags.room !== null,
    });
    return level.current.center;
  }

  /** The Graine-Lumière standing on its dais at `at`. */
  private createSeed(at: { x: number; y: number }): void {
    this.lightSeed = this.physics.add
      .staticSprite(at.x, at.y - 18, "light-seed")
      .play("light-seed-pulse");
    (this.lightSeed.body as Phaser.Physics.Arcade.StaticBody).setSize(22, 14).setOffset(5, 32);
    this.lightSeed.setDepth(this.lightSeed.y + 18);
  }

  /** The Cœur's champion is purified: the Graine shines again and can be hurt. */
  private openGraine(): void {
    this.graine = "open";
    this.lightSeed?.clearTint().setAlpha(1);
    this.seedLight?.setVisible(true);
    this.seedGlow?.setVisible(true);
    this.pollen?.start();
  }

  private pickTerritory(data: GameData): TerritoryId {
    const asked = data.territory ?? this.flags.territory;
    if (asked && (this.flags.admin || isUnlocked(this.save, asked))) return asked;
    // the first territory not yet freed
    return (
      TERRITORY_ORDER.find((t) => !this.save.liberated.includes(t) && isUnlocked(this.save, t)) ??
      "goudron"
    );
  }

  private resetState(): void {
    this.trap = null;
    this.level = null;
    this.lightSeed = null;
    this.pollen = null;
    this.rising = 0;
    this.zones = [];
    this.graine = "open";
    this.defences = [];
    this.flowers = [];
    this.husks = [];
    this.flashes = [];
    this.glows = new Map();
    this.statuses = new Map();
    this.slows = [];
    this.push = new Phaser.Math.Vector2();
    this.dir = "down";
    this.flip = false;
    this.nextShot = this.shootingUntil = this.hurtUntil = this.rayonUntil = this.briseUntil = 0;
    this.shieldUntil = this.invertUntil = this.slipUntil = 0;
    this.nextStep = 0;
    this.hp = PLAYER_MAX;
    this.seedHp = SEED_MAX;
    this.over = false;
    this.ending = false;
    this.overAt = 0;
    this.loot = { seve: 0, eclat: 0, rosee: 0, rayon: 0, brise: 0 };
    this.tools = [];
    this.toolReady = new Map();
    this.toolPage = 0;
    this.assault = 0;
    this.order = "suis";
    this.seedLight = this.seedGlow = this.playerLight = null;
    this.grade = null;
    this.gameOverGrade = null;
    this.bus = new Phaser.Events.EventEmitter();
  }

  // ---------------------------------------------------------------------------
  // The interface the plugins see
  // ---------------------------------------------------------------------------

  private createFaille(): Faille {
    // getters read the live run state (an arrow keeps `this` bound to the scene)
    const g = () => this;
    return {
      scene: this,
      time: this.time,
      bus: this.bus,
      fx: this.fx,
      get territory() {
        return g().meta;
      },
      get arena() {
        return g().arena;
      },
      get player() {
        return g().player;
      },
      get graine() {
        return g().graine;
      },
      get lightSeed() {
        return g().lightSeed;
      },
      objective: () => this.objective(),
      get webgl() {
        return g().webgl;
      },
      get wave() {
        return g().run.encounter;
      },
      get firstWave() {
        return g().run.firstWave;
      },
      where: () => this.run.where(),
      get trapLevel() {
        return g().run.trapLevel;
      },
      get reduceEffects() {
        return g().flags.reduce;
      },
      get playerLife() {
        return g().hp / PLAYER_MAX;
      },
      get seedLife() {
        return g().graine === "open" ? g().seedHp / SEED_MAX : 1;
      },
      get hud() {
        return g().hud;
      },
      get order() {
        return g().order;
      },
      get zones() {
        return g().zones;
      },
      enemies: () => this.enemies.getChildren().filter((e) => e.active) as Enemy[],
      companions: () => this.team.getChildren().filter((c) => c.active) as Companion[],
      hasCompanion: (id) =>
        this.team.getChildren().some((c) => (c as Companion).def.id === id && c.active),
      defences: () => {
        this.defences = this.defences.filter((d) => d.alive);
        return this.defences;
      },
      addDefence: (d) => void this.defences.push(d),
      addEnemy: (kind, x, y, opts) => this.addEnemy(kind, x, y, opts?.elite ?? false, opts?.rise),
      spawnEnemy: (kind) => this.spawn(kind, this.run.area, rollElite(this.run.spec, kind)),
      spawnPoint: () => this.spawnPoint(this.run.area),
      hitEnemy: (e, dmg, dir) => this.hitEnemy(e, dmg, dir),
      hurtPlayer: (dmg, from) => this.hurtPlayer(dmg, from),
      healPlayer: (n) => {
        this.hp = Math.min(PLAYER_MAX, this.hp + n);
      },
      damageSeed: (dmg) => this.damageSeed(dmg),
      healSeed: (n) => {
        if (this.graine !== "open") return;
        this.seedHp = Math.min(SEED_MAX, this.seedHp + n);
      },
      // these may be called every frame: the sound only marks the start of the effect
      shieldPlayer: (ms) => {
        if (this.time.now >= this.shieldUntil) this.sfx("tool-bouclier");
        this.shieldUntil = Math.max(this.shieldUntil, this.time.now + ms);
      },
      slowPlayer: (mult, ms) => {
        if (!this.slows.some((s) => this.time.now < s.until)) this.sfx("slow");
        this.slows.push({ mult, until: this.time.now + ms });
      },
      invertControls: (ms) => {
        if (this.time.now >= this.invertUntil) this.sfx("woozy");
        // accessibility: a shorter inversion
        const d = this.flags.reduce ? ms * 0.4 : ms;
        this.invertUntil = Math.max(this.invertUntil, this.time.now + d);
      },
      pushPlayer: (vx, vy) => void this.push.add({ x: vx, y: vy }),
      slipPlayer: (ms) => {
        if (this.time.now >= this.slipUntil) this.sfx("slip");
        this.slipUntil = Math.max(this.slipUntil, this.time.now + ms);
      },
      shoot: (opts) => this.shoot(opts),
      clearShots: (x, y, r) => {
        let n = 0;
        for (const o of this.shots.getChildren()) {
          const s = o as Phaser.Physics.Arcade.Sprite;
          if (s.active && Phaser.Math.Distance.Between(s.x, s.y, x, y) < r) {
            this.popShot(s);
            n++;
          }
        }
        return n;
      },
      addZone: (z) => {
        this.zones.push(z);
        return z;
      },
      removeZone: (z) => this.removeZone(z),
      telegraph: (shape, ms, color) => this.telegraph(shape, ms, color ?? 0xff3e68),
      setStatus: (id, label) => {
        if (label) this.statuses.set(id, label);
        else this.statuses.delete(id);
      },
      banner: (text, ms) => this.hud.showBanner(text, ms),
      flash: (x, y, c, r, i, ms) => this.flash(x, y, c, r, i, ms),
      screenFlash: (c, a, ms) => this.screenFlash(c, a, ms),
      shake: (ms, i) => this.cameras.main.shake(ms, i),
      glowFor: (obj, c, r, i) => void this.glowFor(obj, c, r, i),
      aimPoint: () => this.aimWorld.clone(),
      sfx: (key, opts) => this.sfx(key, opts),
    };
  }

  // ---------------------------------------------------------------------------
  // Setup: particles, physics, lights, camera, input
  // ---------------------------------------------------------------------------

  private createParticles(): void {
    const burst = (cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig, depth: number) =>
      this.add.particles(0, 0, "fx", { emitting: false, ...cfg }).setDepth(depth);
    this.fx = {
      sparks: burst(
        {
          frame: [FX.spark, FX.dot],
          lifespan: { min: 180, max: 380 },
          speed: { min: 40, max: 140 },
          scale: { start: 0.6, end: 0 },
          color: [0xffffff, 0xa6f57e, 0x4fd16b],
          blendMode: Phaser.BlendModes.ADD,
        },
        9_400,
      ),
      leaves: burst(
        {
          frame: [FX.leaf, FX.petal, FX.twinkle],
          lifespan: { min: 700, max: 1300 },
          speed: { min: 30, max: 110 },
          angle: { min: 200, max: 340 },
          gravityY: 120,
          rotate: { min: 0, max: 360 },
          scale: { start: 1, end: 0.3 },
          alpha: { start: 1, end: 0 },
        },
        9_400,
      ),
      dust: burst(
        {
          frame: FX.smoke,
          lifespan: 450,
          speedX: { min: -14, max: 14 },
          speedY: { min: -10, max: -2 },
          scale: { start: 0.25, end: 0.7 },
          alpha: { start: 0.35, end: 0 },
          tint: 0xa49fc8,
        },
        4,
      ),
      puffs: burst(
        {
          frame: [FX.smoke, FX.gas],
          lifespan: { min: 500, max: 900 },
          speed: { min: 20, max: 70 },
          scale: { start: 0.6, end: 1.6 },
          alpha: { start: 0.6, end: 0 },
        },
        9_300,
      ),
      drops: burst(
        {
          frame: [FX.drop, FX.bubble],
          lifespan: { min: 300, max: 600 },
          speed: { min: 30, max: 90 },
          angle: { min: 200, max: 340 },
          gravityY: 300,
          scale: { start: 1, end: 0.5 },
        },
        9_300,
      ),
    };
    // golden pollen orbiting the Graine-Lumière
    const s = this.lightSeed && this.arena.seedPos;
    if (!s) return;
    this.pollen = this.add
      .particles(s.x, s.y - 26, "fx", {
        emitting: this.graine === "open",
        frame: [FX.dot, FX.twinkle],
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Ellipse(0, 10, 56, 30),
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
        frequency: 140,
        lifespan: { min: 1200, max: 2200 },
        speedY: { min: -22, max: -8 },
        scale: { start: 0.35, end: 0 },
        color: [0xfff4b0, 0xffd23f, 0xe89a1c],
        blendMode: Phaser.BlendModes.ADD,
      })
      .setDepth(s.y + 10);
  }

  private createColliders(): void {
    const P = this.physics.add;
    // a level's root gates block like walls while a fight lasts
    const walls = [this.arena.solids, ...(this.level ? [this.level.doors.solids] : [])];
    for (const solids of walls) {
      P.collider(this.player, solids);
      P.collider(this.enemies, solids, (e) => {
        (e as Enemy).bumpedAt = this.time.now;
      });
      P.collider(this.team, solids);
      P.overlap(this.seeds, solids, (s) => this.impact(s as Phaser.Physics.Arcade.Sprite));
      P.overlap(this.shots, solids, (o) => this.popShot(o as Phaser.Physics.Arcade.Sprite));
    }
    P.collider(this.enemies, this.enemies);
    P.overlap(this.seeds, this.enemies, (s, e) =>
      this.onSeedHit(s as Phaser.Physics.Arcade.Sprite, e as Enemy),
    );
    P.overlap(this.player, this.enemies, (_p, e) => this.onEnemyTouchPlayer(e as Enemy));
    P.overlap(this.team, this.enemies, (c, e) => {
      if ((e as Enemy).def.contact !== 0) (c as Companion).hurt(1, this.faille);
    });
    P.overlap(this.player, this.pickups, (_p, k) =>
      this.collect(k as Phaser.Physics.Arcade.Sprite),
    );
    P.overlap(this.player, this.shots, (_p, o) => {
      const s = o as Phaser.Physics.Arcade.Sprite;
      this.popShot(s);
      this.hurtPlayer((s.getData("damage") as number) ?? 1);
    });
    P.overlap(this.team, this.shots, (c, o) => {
      const s = o as Phaser.Physics.Arcade.Sprite;
      this.popShot(s);
      (c as Companion).hurt((s.getData("damage") as number) ?? 1, this.faille);
    });
    if (this.lightSeed) {
      P.collider(this.player, this.lightSeed);
      P.overlap(this.lightSeed, this.enemies, (_s, e) => this.onEnemyTouchSeed(e as Enemy));
      P.overlap(this.lightSeed, this.shots, (_s, o) => {
        const s = o as Phaser.Physics.Arcade.Sprite;
        if (this.graine !== "open") return;
        this.popShot(s);
        this.damageSeed((s.getData("damage") as number) ?? 1);
      });
    }
    // a level: the whole map, the walls and gates keep everyone in the rooms and corridors
    const f = this.arena.floor;
    if (this.level) this.physics.world.setBounds(0, 0, this.arena.width, this.arena.height);
    else this.physics.world.setBounds(f.x, f.y - 14, f.width, f.height + 14);
  }

  private createLighting(): void {
    lit(this.player);
    if (!this.webgl) return;
    this.playerLight = this.lights.addLight(0, 0, 110, 0xff9bea, 0.55, 30);
    for (let i = 0; i < 5; i++) {
      const light = this.lights.addLight(0, 0, 80, 0xffffff, 0, 24);
      light.setVisible(false);
      this.flashes.push({ light });
    }
    const seed = this.lightSeed;
    if (!seed) return;
    lit(seed);
    const { x, y } = this.arena.seedPos!;
    this.seedLight = this.lights.addLight(x, y - 10, 300, 0xffd27a, 1.3, 90);
    this.seedGlow = this.add
      .pointlight(x, y - 38, 0xffd23f, 22, 0.25, 0.1)
      .setDepth(seed.depth + 1);
    this.tweens.add({
      targets: this.seedLight,
      intensity: 1.6,
      radius: 320,
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    this.tweens.add({
      targets: this.seedGlow,
      intensity: 0.35,
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    // caged, its light is held
    this.seedLight.setVisible(this.graine === "open");
    this.seedGlow.setVisible(this.graine === "open");
  }

  private createCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.arena.width, this.arena.height);
    this.camTarget.set(this.player.x, this.player.y);
    cam.startFollow(this.camTarget, true, 0.12, 0.12);
    this.grade = addCameraFx(cam, {
      bloom: { threshold: 0.78, blendAmount: this.tdef.camera?.bloom ?? 0.4 },
      vignette: { radius: 0.95, strength: this.tdef.camera?.vignette ?? 0.35 },
    });
    if (!this.webgl) return;
    // turned on at game over: the world loses its colour
    this.gameOverGrade = cam.filters.external.addColorMatrix();
    this.gameOverGrade.colorMatrix.saturate(-0.65).brightness(0.8, true);
    this.gameOverGrade.setActive(false);
  }

  /**
   * The territory's music, one intensity tier per stretch of waves: it starts on
   * the tier of the coming wave once its files are loaded, and steps up as each
   * wave begins. It fades out on a defeat, and on the liberation so the fanfare
   * rings alone.
   */
  private bindMusic(): void {
    // a level starts calm; a wave run starts on the tier of its first wave
    let key = this.level
      ? roomMusic(this.tid, "entree", 0)
      : territoryMusic(this.tid, this.run.encounter + 1);
    let ended = false;
    const play = () => {
      if (ended) return;
      if (key) startMusic(this, key);
      else stopMusic(this);
    };
    const end = (ms: number) => () => {
      ended = true;
      stopMusic(this, ms);
    };
    this.bus.on(FAILLE_EVENTS.WAVE, (w: number) => {
      key = territoryMusic(this.tid, w);
      play();
    });
    // a level follows its rooms: the first combat stays calm, the Cœur gets the top tier
    this.bus.on(FAILLE_EVENTS.ROOM, (room: { role: RoomRole; depth: number }) => {
      key = roomMusic(this.tid, room.role, room.depth);
      play();
    });
    this.bus.on(FAILLE_EVENTS.DEFEAT, end(2000));
    this.bus.on(FAILLE_EVENTS.LIBERATED, end(1500));
    loadTerritoryMusic(this, this.tid, play);
  }

  private createInput(): void {
    this.keys = createMoveKeys(this);
    const kb = this.input.keyboard!;
    const E = Phaser.Input.Keyboard.Events;
    kb.on(E.KEY_DOWN + "TAB", () => this.leave());
    kb.on(E.KEY_DOWN + "R", () => this.over && this.scene.restart({ territory: this.tid }));
    kb.on(E.KEY_DOWN + "SPACE", () => this.unleashAssault());
    kb.on(E.KEY_DOWN + "C", () => this.cycleOrder());
    kb.on(E.KEY_DOWN + "M", () => toggleMute(this));
    kb.on(E.KEY_DOWN + "ENTER", () => this.run.choosing && this.run.choose(true));
    kb.on(E.KEY_DOWN + "ESC", () => this.run.choosing && this.run.choose(false));
    if (this.flags.admin) kb.on(E.KEY_DOWN + "N", () => this.run.skip());
    TOOL_KEYS.forEach((name, i) => kb.on(E.KEY_DOWN + name, () => this.useTool(TOOL_ORDER[i]!)));
    kb.addCapture(["TAB", "SPACE"]);
    this.input.mouse?.disableContextMenu();

    this.touch = this.scene.get("Touch") as TouchScene;
    this.scene.bringToTop("Touch");
    const binding: TouchBinding = {
      swapLabel: tr("swapSanctuary"),
      aim: true,
      onSwap: () => this.leave(),
      // a short grace period, so the thumb still on the sticks doesn't restart at once
      onTap: () =>
        this.over &&
        this.time.now > this.overAt + 800 &&
        this.scene.restart({ territory: this.tid }),
      buttons: () => this.touchButtons(),
      ignore: (x, y) => this.hud.onButton(x, y),
      onButton: (id) => this.onTouchButton(id),
    };
    this.touch.bind(binding);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.touch.unbind(binding));
  }

  // ---------------------------------------------------------------------------
  // Presentation helpers
  // ---------------------------------------------------------------------------

  private sfx(key: SfxKey, opts?: SfxOpts): void {
    playSfx(this, key, opts);
  }

  /** Light flash from the pool: colour, radius, peak intensity, fade time. */
  private flash(
    x: number,
    y: number,
    color: number,
    radius: number,
    intensity: number,
    ms: number,
  ) {
    if (!this.flashes.length) return;
    const f = this.flashes.shift()!;
    this.flashes.push(f);
    f.tween?.stop();
    f.light.setPosition(x, y).setColor(color).setRadius(radius).setIntensity(intensity);
    f.light.setVisible(true);
    f.tween = this.tweens.add({
      targets: f.light,
      intensity: 0,
      duration: ms,
      ease: "Quad.easeOut",
      onComplete: () => f.light.setVisible(false),
    });
  }

  /** Tint the whole screen for a moment (grade filter). */
  private screenFlash(color: [number, number, number], amount: number, ms: number): void {
    const g = this.grade;
    if (!g) return;
    this.tweens.killTweensOf(g);
    g.flashColor = color;
    g.flash = amount;
    this.tweens.add({ targets: g, flash: 0, duration: ms, ease: "Quad.easeOut" });
  }

  /** A soft additive glow that follows a projectile or pickup. */
  private glowFor(
    obj: Phaser.GameObjects.Sprite,
    color: number,
    radius: number,
    intensity: number,
  ) {
    if (!this.webgl) return;
    let g = this.glows.get(obj);
    if (!g) {
      g = this.add.pointlight(obj.x, obj.y, color, radius, intensity, 0.08);
      this.glows.set(obj, g);
      obj.once(Phaser.GameObjects.Events.DESTROY, () => {
        g!.destroy();
        this.glows.delete(obj);
      });
    }
    g.color.setFromRGB(Phaser.Display.Color.IntegerToRGB(color));
    g.radius = radius;
    g.intensity = intensity;
  }

  /** The ground lights up where a strong attack will land. */
  private telegraph(
    shape:
      | { x: number; y: number; r: number }
      | { x: number; y: number; x2: number; y2: number; w: number },
    ms: number,
    color: number,
  ): void {
    this.sfx("telegraph", { at: shape });
    const g = this.add.graphics().setDepth(2.5).setBlendMode(Phaser.BlendModes.ADD);
    const draw = (t: number) => {
      g.clear();
      const a = 0.18 + 0.22 * Math.abs(Math.sin(t * Math.PI * 4));
      if ("r" in shape) {
        g.fillStyle(color, a).fillEllipse(shape.x, shape.y, shape.r * 2, shape.r * 1.4);
        g.lineStyle(1, color, 0.9).strokeEllipse(
          shape.x,
          shape.y,
          shape.r * 2 * t,
          shape.r * 1.4 * t,
        );
        g.lineStyle(1, color, 0.6).strokeEllipse(shape.x, shape.y, shape.r * 2, shape.r * 1.4);
      } else {
        g.lineStyle(shape.w, color, a).lineBetween(shape.x, shape.y, shape.x2, shape.y2);
        g.lineStyle(1, color, 0.9).lineBetween(shape.x, shape.y, shape.x2, shape.y2);
      }
    };
    draw(0);
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      onUpdate: (tw) => draw(tw.getValue() ?? 0),
      onComplete: () => g.destroy(),
    });
  }

  // ---------------------------------------------------------------------------
  // The run: what the flow (WaveRun) asks of the scene
  // ---------------------------------------------------------------------------

  private createRunHost(): RunHost {
    const g = () => this;
    return {
      get faille() {
        return g().faille;
      },
      get save() {
        return g().save;
      },
      get tid() {
        return g().tid;
      },
      get over() {
        return g().over;
      },
      spawn: (kind, area, elite) => this.spawn(kind, area, elite),
      rising: () => this.rising,
      drop: (x, y, kind) => this.dropPickup(x, y, kind),
      showChoice: (title, options, pick) => this.hud.showChoice(title, options, pick),
      hideChoice: () => this.hud.hideChoice(),
      goHome: (share) => this.goHome(share),
      liberate: () => this.liberate(),
      sfx: (key, opts) => this.sfx(key, opts),
      holdCaptive: (id, x, y) => this.holdCaptive(id, x, y),
      rescue: (id, x, y) => this.join(id, x, y),
      openGraine: () => this.openGraine(),
    };
  }

  /** Safe at a palier: bank `share` of the loot and fade to the Sanctuary. */
  private goHome(share: number): void {
    this.ending = true;
    this.bus.emit(FAILLE_EVENTS.LEFT, share === 1);
    this.bank(share);
    this.cameras.main.fadeOut(500, 16, 0, 48);
    this.time.delayedCall(520, () => this.scene.start("Sanctuary", { from: this.tid }));
  }

  /** Last wave: the territory is freed and opens the next one. */
  private liberate(): void {
    this.ending = true;
    this.bus.emit(FAILLE_EVENTS.LIBERATED);
    const first = !this.save.liberated.includes(this.tid);
    if (first) this.save.liberated.push(this.tid);
    this.save.palier[this.tid] = 0;
    this.bank(1);
    this.screenFlash([1, 1, 0.85], 0.6, 1200);
    this.fx.leaves.explode(60, this.player.x, this.player.y);
    this.sfx("liberation");
    const next = TERRITORY_ORDER[TERRITORY_ORDER.indexOf(this.tid) + 1];
    const unlocks = first && next ? TERRITORIES[next] : null;
    const tools = unlocks?.tools.map((t) => TOOLS[t].name).join(", ");
    this.hud.showBanner(
      `${tr("liberated", { name: this.meta.name })}${unlocks ? `\n${tr("unlocks", { name: unlocks.name, tools: tools ?? "" })}` : ""}`,
      0,
    );
    this.time.delayedCall(5000, () => {
      this.cameras.main.fadeOut(600, 16, 0, 48);
      this.time.delayedCall(620, () =>
        this.scene.start("Sanctuary", { from: this.tid, opened: unlocks?.id }),
      );
    });
  }

  /** TAB mid-run, or Leave the arena in the pause panel: running away keeps half the loot (between waves at a palier, all of it). */
  leave(): void {
    if (!this.over) {
      // TAB during the liberation banner or the palier fade is not running away
      const choosing = this.run.choosing;
      if (!this.ending) this.bus.emit(FAILLE_EVENTS.LEFT, choosing);
      this.bank(choosing ? 1 : 0.5);
    }
    this.scene.start("Sanctuary", { from: this.tid });
  }

  private bank(share: number): void {
    this.save.seve += Math.round(this.loot.seve * share);
    this.save.eclat += Math.round(this.loot.eclat * share);
    this.loot.seve = this.loot.eclat = 0;
    writeSave(this.save);
  }

  /** Open floor near the edges of `f`, away from Constantine. */
  private spawnPoint(f: Phaser.Geom.Rectangle): Phaser.Math.Vector2 {
    const p = new Phaser.Math.Vector2();
    for (let i = 0; i < 40; i++) {
      const side = Phaser.Math.Between(0, 3);
      p.x =
        side === 0
          ? f.left + 20
          : side === 1
            ? f.right - 20
            : Phaser.Math.Between(f.left + 24, f.right - 24);
      p.y =
        side === 2
          ? f.top + 24
          : side === 3
            ? f.bottom - 20
            : Phaser.Math.Between(f.top + 24, f.bottom - 24);
      const far = Phaser.Math.Distance.Between(p.x, p.y, this.player.x, this.player.y) > 100;
      if (far && this.arena.isOpen(p.x, p.y + 12)) return p;
    }
    return p.set(f.centerX, f.top + 24);
  }

  /** A fissure bubbles up first, then the enemy rises out of it, inside `area`. */
  private spawn(kind: EnemyKind, area: Phaser.Geom.Rectangle, elite: boolean): void {
    const at = this.spawnPoint(area);
    const def = ENEMIES[kind];
    const big = Boolean(def.rank);
    const feet = at.y + def.shadow[1];
    const hole = lit(
      this.add.image(at.x, feet, "tar-trail").setScale(0.2).setDepth(2).setTint(0x8070b0),
    );
    this.tweens.add({ targets: hole, scale: big ? 2.6 : 1.4, duration: 500, ease: "Back.easeOut" });
    this.fx.drops.explode(6, at.x, feet);
    this.sfx(big ? "boss-arrival" : "spawn-fissure", { at });
    if (big) this.telegraph({ x: at.x, y: feet, r: 30 }, 1000, 0xf050f8);
    this.rising++;
    this.time.delayedCall(big ? 1000 : 550, () => {
      this.rising--;
      if (this.over) return;
      this.fx.puffs.explode(big ? 12 : 5, at.x, feet - 4);
      this.flash(at.x, feet, 0x8f80ff, big ? 140 : 70, 1.2, 400);
      if (big) this.cameras.main.shake(300, 0.006);
      this.addEnemy(kind, at.x, at.y, elite, true);
      this.tweens.add({
        targets: hole,
        alpha: 0,
        delay: 400,
        duration: 600,
        onComplete: () => hole.destroy(),
      });
    });
  }

  private addEnemy(kind: EnemyKind, x: number, y: number, elite: boolean, rise = false): Enemy {
    const def = ENEMIES[kind];
    const reinforced = this.run.spec?.reinforced ?? false;
    const t = TERRITORY_ORDER.indexOf(this.tid);
    const hpScale =
      (1 + TERRITORY_HP * t) *
      (reinforced ? REINFORCED_HP : 1) *
      (elite ? ELITE_HP : 1) *
      (def.rank ? BOSS_HP : 1);
    const e = new Enemy(this, x, y, kind, def, hpScale);
    e.elite = elite;
    e.reinforced = reinforced;
    this.enemies.add(e);
    e.setup();
    this.shadows.add(e, def.shadow[0] * (def.scale ?? 1), def.shadow[1] * (def.scale ?? 1));
    lit(e);
    if (this.webgl && def.light) {
      const [color, radius, intensity] = def.light;
      const light = this.lights.addLight(x, y, radius, color, intensity, radius * 0.25);
      e.light = light;
      e.once(Phaser.GameObjects.Events.DESTROY, () => this.lights.removeLight(light));
    }
    // elites wear a halo
    if (elite) this.glowFor(e, 0xf050f8, 26, 0.5);
    def.setup?.(e, this.faille);
    this.introduce(kind);
    if (rise) {
      const sy = e.scaleY;
      e.setScale(e.scaleX, sy * 0.2).setAlpha(0.4);
      this.tweens.add({ targets: e, scaleY: sy, alpha: 1, duration: 350, ease: "Back.easeOut" });
    }
    return e;
  }

  /** Each monster is presented by a short card the first time it shows up. */
  private introduce(kind: EnemyKind): void {
    const def = ENEMIES[kind];
    if (!def.fiche || this.save.seen.includes(kind)) return;
    this.save.seen.push(kind);
    writeSave(this.save);
    this.hud.showFiche(def.name, def.fiche, def.texture);
  }

  private addCompanion(id: CompanionId): Companion {
    const def = COMPANIONS[id];
    const n = this.team.getLength();
    const c = new Companion(this, this.player.x + 20 - n * 12, this.player.y + 14, def, n);
    this.team.add(c);
    this.shadows.add(c, def.shadow[0], def.shadow[1]);
    lit(c);
    c.nextSpecial = this.time.now + def.cooldown * 0.5;
    if (this.webgl && def.light) {
      const [color, radius, intensity] = def.light;
      c.light = this.lights.addLight(c.x, c.y, radius, color, intensity, radius * 0.25);
      c.once(Phaser.GameObjects.Events.DESTROY, () => c.light && this.lights.removeLight(c.light));
    }
    def.setup?.(c, this.faille);
    return c;
  }

  // ---------------------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------------------

  override update(time: number, delta: number): void {
    this.arena.update(time, delta);
    // shadows lean away from the Graine where it shines: its room, open
    const shining = this.graine === "open" && (!this.level || this.level.current.role === "coeur");
    this.shadows.update(shining ? this.arena.seedPos : undefined);
    this.updateGlows();
    if (this.over) return;
    this.updateZones(time);
    this.updatePlayer(time);
    this.updateEnemies(time, delta);
    for (const c of this.faille.companions()) c.tick(this.faille, time, delta);
    for (const id of this.tools) TOOLS[id].update?.(this.faille, time, delta);
    if (this.run.trapActive) this.trap?.update(time, delta);
    this.updateShots(time);
    this.updatePickups();
    this.drawBars();
    this.run.update(time, delta);
  }

  private hudState(): HudState {
    const now = this.time.now;
    const boss = this.faille.enemies().find((e) => e.def.rank && !e.def.hazard);
    return {
      territory: this.meta.name,
      label: this.run.label,
      minimap: this.run.minimap(),
      hp: this.hp,
      hpMax: PLAYER_MAX,
      seedHp: this.graine === "open" ? this.seedHp : null,
      seedMax: SEED_MAX,
      loot: this.loot,
      buffs: [
        now < this.rayonUntil ? tr("buffRayon") : "",
        now < this.briseUntil ? tr("buffBrise") : "",
        now < this.shieldUntil ? tr("buffShield") : "",
        now < this.invertUntil ? tr("buffInverted") : "",
        ...this.statuses.values(),
      ].filter(Boolean),
      tools: TOOL_ORDER.map((id, i) => ({
        id,
        key: i + 1,
        name: TOOLS[id].name,
        locked: !this.tools.includes(id),
        ready: this.toolCharge(id),
      })),
      assault: this.assault / ASSAULT_MAX,
      order: this.team.getLength() ? tr(ORDER_LABEL[this.order]) : null,
      boss: boss ? { name: boss.def.name, hp: boss.hp, hpMax: boss.hpMax } : null,
      touch: this.touch.active,
    };
  }

  private toolCharge(id: ToolId): number {
    const ready = this.toolReady.get(id) ?? 0;
    return Phaser.Math.Clamp(1 - (ready - this.time.now) / TOOLS[id].cooldown, 0, 1);
  }

  private updateZones(time: number): void {
    this.zones = this.zones.filter((z) => {
      if (z.until === undefined || time < z.until) return true;
      z.obj?.destroy();
      return false;
    });
    this.slows = this.slows.filter((s) => time < s.until);
  }

  private removeZone(z: GroundZone): void {
    const i = this.zones.indexOf(z);
    if (i >= 0) this.zones.splice(i, 1);
    z.obj?.destroy();
  }

  private inZone(z: GroundZone, x: number, y: number): boolean {
    const dx = (x - z.x) / z.rx;
    const dy = (y - z.y) / z.ry;
    return dx * dx + dy * dy < 1;
  }

  private updatePlayer(time: number): void {
    const p = this.player;
    const touch = this.touch.active;
    const move = (
      touch && this.touch.move.lengthSq() > 0 ? this.touch.move : readMove(this.keys)
    ).clone();
    if (time < this.invertUntil) move.negate();
    const feetY = p.y + 10;

    let slow = 1;
    for (const z of this.zones) {
      if (!this.inZone(z, p.x, feetY)) continue;
      if (z.slow !== undefined) slow = Math.min(slow, z.slow);
      if (z.burn) {
        this.hurtPlayer(z.burn);
        this.sfx("burn");
      }
    }
    for (const s of this.slows) slow = Math.min(slow, s.mult);
    for (const c of this.faille.companions())
      for (const z of this.zones)
        if (z.burn && this.inZone(z, c.x, c.y + 8)) c.hurt(z.burn, this.faille);

    const speed = PLAYER_SPEED * slow * (time < this.briseUntil ? 1.5 : 1);
    const want = move.clone().scale(speed).add(this.push);
    const body = p.body as Phaser.Physics.Arcade.Body;
    // on oil, Constantine keeps sliding and turns slowly
    if (time < this.slipUntil) body.velocity.lerp(want, 0.04);
    else body.velocity.copy(want);
    this.push.reset();

    let aim: Phaser.Math.Vector2;
    let trigger: boolean;
    if (touch) {
      // twin-stick: Constantine faces the aim stick and fires once it is pushed far enough
      aim = this.touch.aim.clone().scale(TOUCH_AIM_REACH);
      trigger = this.touch.firing;
      this.aimWorld.set(p.x + aim.x, p.y + aim.y);
    } else {
      // Aim in world space every frame: the camera moves even when the mouse doesn't
      const pointer = this.input.activePointer;
      this.cameras.main.getWorldPoint(pointer.x, pointer.y, this.aimWorld);
      aim = new Phaser.Math.Vector2(this.aimWorld.x - p.x, this.aimWorld.y - (p.y + 2));
      trigger =
        pointer.leftButtonDown() && !this.run.choosing && !this.hud.onButton(pointer.x, pointer.y);
    }
    if (aim.lengthSq() > 4) this.aimDir.copy(aim).normalize();
    if (trigger && time > this.nextShot && aim.lengthSq() > 4) this.fire(this.aimDir, time);

    const aiming = time < this.shootingUntil || (touch && aim.lengthSq() > 0);
    if (aiming) ({ dir: this.dir, flip: this.flip } = facing(aim.x, aim.y));
    else if (move.lengthSq() > 0) ({ dir: this.dir, flip: this.flip } = facing(move.x, move.y));

    if (time >= this.hurtUntil) {
      const anim = time < this.shootingUntil ? "shoot" : move.lengthSq() > 0 ? "walk" : "idle";
      p.play(`${anim}-${this.dir}`, true);
    }
    p.setFlipX(this.flip);
    p.setDepth(p.y + 16);

    // footsteps kick up dust (or tar splashes)
    if (move.lengthSq() > 0 && time > this.nextStep) {
      this.nextStep = time + (slow < 1 ? 260 : 170);
      this.sfx(slow < 1 ? "step-sticky" : "step");
      if (slow < 1) this.fx.drops.explode(1, p.x, feetY);
      else this.fx.dust.explode(2, p.x, feetY + 2);
    }

    // Gungeon-style camera: leans towards the cursor
    const lean = Phaser.Math.Clamp(aim.length(), 0, 260) / 260;
    const dirAim = aim.lengthSq() > 0 ? aim.clone().normalize() : aim;
    this.camTarget.set(p.x + dirAim.x * lean * 60, p.y + dirAim.y * lean * 45);
    this.playerLight?.setPosition(p.x, p.y + 4);
  }

  private fire(dir: Phaser.Math.Vector2, time: number): void {
    const p = this.player;
    this.nextShot = time + 240;
    this.shootingUntil = time + 320;
    const x = p.x + dir.x * 14;
    const y = p.y + 2 + dir.y * 14;
    const rayon = time < this.rayonUntil;
    this.launchSeed(x, y, dir, rayon);
    this.sfx("shot", { rate: rayon ? 1.15 : 1 });
    const m = this.add
      .sprite(x, y, "muzzle")
      .setDepth(y + 21)
      .setBlendMode(Phaser.BlendModes.ADD)
      .play("muzzle");
    m.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => m.destroy());
    this.flash(x, y, 0xb8ff9a, 110, 1.6, 90);
    this.cameras.main.shake(40, 0.0012);
    this.ejectHusk(dir);
  }

  private launchSeed(
    x: number,
    y: number,
    dir: Phaser.Math.Vector2,
    rayon: boolean,
    dmg = 1,
  ): void {
    const s = this.seeds.get(x, y) as Phaser.Physics.Arcade.Sprite | null;
    if (!s) return;
    s.enableBody(true, x, y, true, true);
    s.play("seed-spin");
    s.body!.setCircle(3, 5, 5);
    s.setVelocity(dir.x * 300, dir.y * 300);
    s.setData("born", this.time.now);
    s.setData("dmg", dmg);
    s.setDepth(y + 20);
    this.glowFor(s, rayon ? 0xffd23f : 0x4fd16b, rayon ? 22 : 16, 0.55);
  }

  /** The Lance-Graines spits out the empty husk, which bounces and stays on the floor. */
  private ejectHusk(dir: Phaser.Math.Vector2): void {
    const p = this.player;
    const side = dir.x >= 0 ? -1 : 1;
    const h = lit(
      this.add
        .image(p.x, p.y + 2, "fx", Math.random() < 0.5 ? FX.huskH : FX.huskV)
        .setDepth(p.y + 17),
    );
    const groundY = p.y + 10 + Phaser.Math.Between(-3, 4);
    const tx = p.x + side * Phaser.Math.Between(10, 22);
    const lift = Phaser.Math.Between(10, 16);
    const x0 = h.x;
    const y0 = p.y + 2;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 380,
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        // two hops: a big arc then a small bounce
        const hop =
          t < 0.7
            ? Math.sin((t / 0.7) * Math.PI) * lift
            : Math.sin(((t - 0.7) / 0.3) * Math.PI) * 3;
        h.setPosition(
          Phaser.Math.Linear(x0, tx, t),
          Phaser.Math.Linear(y0, groundY, Math.min(1, t * 1.4)) - hop,
        );
        h.setAngle(t * 540 * side);
      },
      onComplete: () => h.setDepth(2),
    });
    this.husks.push(h);
    if (this.husks.length > MAX_HUSKS) {
      const old = this.husks.shift()!;
      this.tweens.add({ targets: old, alpha: 0, duration: 400, onComplete: () => old.destroy() });
    }
  }

  private updateEnemies(time: number, delta: number): void {
    const f = this.faille;
    const defences = f.defences();
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Enemy;
      if (!e.active) continue;
      const def = e.def;
      const handled = !e.frozen && def.update?.(e, f, time, delta) === true;
      if (e.active && !handled) this.steer(e, time, defences);
      if (!e.active) continue;
      e.speedScale = 1;
      e.setDepth(e.y + e.displayHeight / 2);
      e.light?.setPosition(e.x, e.y);
    }
  }

  /** Walk to the target, around pillars and crates, unless held or knocked back. */
  private steer(e: Enemy, time: number, defences: Defence[]): void {
    const def = e.def;
    if (e.frozen) {
      e.setVelocity(0, 0);
      return;
    }
    let tx: number;
    let ty: number;
    if (def.target === "player") {
      tx = this.player.x;
      ty = this.player.y + 6;
    } else if (def.target === "defence" && defences.length) {
      const d = defences.reduce((a, b) =>
        Phaser.Math.Distance.BetweenPoints(a, e) < Phaser.Math.Distance.BetweenPoints(b, e) ? a : b,
      );
      tx = d.x;
      ty = d.y;
    } else {
      const o = this.objective();
      tx = o.x;
      ty = o.y;
    }
    const to = new Phaser.Math.Vector2(tx - e.x, ty - e.y);
    // dazzled: wander off
    if (time < e.dazzledUntil) to.set(Math.cos(time * 0.003 + e.x), Math.sin(time * 0.003 + e.y));
    if (to.length() > 2) to.normalize();
    else to.reset();
    const speed = def.speed * e.speedScale * (e.elite ? 1.15 : 1);
    if (time - e.bumpedAt < 50 && time > e.detourUntil && speed > 0) {
      const sign = Math.random() < 0.5 ? 1 : -1;
      e.detour.set(-to.y * sign, to.x * sign);
      e.detourUntil = time + 450;
    }
    if (time < e.detourUntil) to.scale(0.35).add(e.detour).normalize();
    to.scale(speed);
    if (time < e.knockUntil) to.copy(e.knock);
    e.setVelocity(to.x, to.y);
    if (e.texture.key !== "pouffeur" && Math.abs(to.x) > 1) e.setFlipX(to.x < 0);
  }

  private updateShots(time: number): void {
    const b = this.physics.world.bounds;
    for (const obj of this.seeds.getChildren()) {
      const s = obj as Phaser.Physics.Arcade.Sprite;
      if (!s.active) continue;
      if (time - (s.getData("born") as number) > 900 || !b.contains(s.x, s.y)) this.impact(s);
    }
    const defences = this.faille.defences();
    for (const obj of this.shots.getChildren()) {
      const s = obj as Phaser.Physics.Arcade.Sprite;
      if (!s.active) continue;
      const life = s.getData("life") as number | undefined;
      if (!b.contains(s.x, s.y) || (life && time - (s.getData("born") as number) > life)) {
        this.popShot(s);
        continue;
      }
      const hit = defences.find((d) => Phaser.Math.Distance.Between(d.x, d.y, s.x, s.y) < 12);
      if (hit) {
        hit.hurt((s.getData("damage") as number) ?? 1);
        this.popShot(s);
      }
    }
  }

  private updateGlows(): void {
    for (const [obj, g] of this.glows) {
      const s = obj as Phaser.GameObjects.Sprite;
      g.setVisible(s.active && s.visible);
      g.setPosition(s.x, s.y).setDepth(s.depth - 1);
    }
  }

  /** Sève drifts towards Constantine when close (a little magnet). */
  private updatePickups(): void {
    const p = this.player;
    for (const obj of this.pickups.getChildren()) {
      const k = obj as Phaser.Physics.Arcade.Sprite;
      if (!k.active || this.tweens.isTweening(k)) continue;
      const d = Phaser.Math.Distance.Between(k.x, k.y, p.x, p.y + 6);
      if (d < 46) {
        const v = new Phaser.Math.Vector2(p.x - k.x, p.y + 6 - k.y).normalize().scale(180);
        k.setVelocity(v.x, v.y);
      } else k.setVelocity(0, 0);
      k.setDepth(k.y + 6);
    }
  }

  /** Life bars over the companions' heads, over elites and over the Prison's captive. */
  private drawBars(): void {
    const g = this.bars.clear();
    const bar = (x: number, y: number, w: number, k: number, color: number) => {
      g.fillStyle(0x100030, 0.85).fillRect(x - w / 2 - 1, y - 1, w + 2, 4);
      g.fillStyle(color).fillRect(x - w / 2, y, w * k, 2);
    };
    for (const c of this.faille.companions()) {
      if (c.out) continue;
      const y = c.y - c.displayHeight / 2 - 5;
      bar(c.x, y, 18, c.hp / c.hpMax, 0x4fd16b);
      // special recharge, a thin gold line under the life
      g.fillStyle(0xffd23f, 0.9).fillRect(c.x - 9, y + 3, 18 * c.charge, 1);
    }
    for (const e of this.faille.enemies())
      if (e.elite) bar(e.x, e.y - e.displayHeight / 2 - 4, 16, e.hp / e.hpMax, 0xf050f8);
    const cap = this.run.captive;
    if (cap) bar(cap.barAt.x, cap.barAt.y, 22, cap.hp / cap.hpMax, CAPTIVE_BAR);
  }

  // ---------------------------------------------------------------------------
  // Arms, team
  // ---------------------------------------------------------------------------

  private useTool(id: ToolId): void {
    if (this.over || !this.tools.includes(id)) return;
    const now = this.time.now;
    if (now < (this.toolReady.get(id) ?? 0)) return;
    const def = TOOLS[id];
    const point = this.aimWorld.clone();
    if (!def.use(this.faille, point, this.aimDir.clone())) return;
    this.toolReady.set(id, now + def.cooldown);
    this.bus.emit(FAILLE_EVENTS.TOOL, id, point);
  }

  private cycleOrder(): void {
    if (!this.team.getLength()) return;
    this.order = ORDERS[(ORDERS.indexOf(this.order) + 1) % ORDERS.length]!;
    this.hud.showBanner(tr("hudOrder", { order: tr(ORDER_LABEL[this.order]) }), 1000);
    this.sfx("order");
    // the first companion answers
    const c = this.faille.companions()[0];
    if (c) this.sfx(COMPANION_VOICE[c.def.id], { at: c, delay: 180 });
  }

  /** Assaut d'équipe: every companion's special at once, and Constantine strikes with them. */
  private unleashAssault(): void {
    if (this.over || this.assault < ASSAULT_MAX) return;
    this.assault = 0;
    const p = this.player;
    for (const c of this.faille.companions()) c.unleash(this.faille);
    const n = 16 + this.team.getLength() * 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.launchSeed(p.x, p.y + 2, new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)), true, 2);
    }
    this.flash(p.x, p.y, 0xffd23f, 260, 2.6, 700);
    this.screenFlash([1, 0.95, 0.6], 0.45, 600);
    this.cameras.main.shake(300, 0.008);
    this.fx.leaves.explode(30, p.x, p.y);
    this.hud.showBanner(tr("assault"), 1200);
    this.sfx("assault");
  }

  private touchButtons(): TouchButton[] {
    const open = TOOL_ORDER.filter((id) => this.tools.includes(id));
    // the scenario shows four arms at a time on a phone; a page button swaps them
    const pages = Math.max(1, Math.ceil(open.length / 4));
    this.toolPage %= pages;
    const shown = open.slice(this.toolPage * 4, this.toolPage * 4 + 4);
    const buttons: TouchButton[] = shown.map((id) => ({
      id,
      icon: `tool-${id}`,
      ready: this.toolCharge(id),
    }));
    if (pages > 1) buttons.push({ id: "page", label: "⋯", ready: 1 });
    if (this.team.getLength()) buttons.push({ id: "order", label: "C", ready: 1 });
    buttons.push({ id: "assault", label: "★", ready: this.assault / ASSAULT_MAX, big: true });
    return buttons;
  }

  private onTouchButton(id: string): void {
    if (id === "page") this.toolPage++;
    else if (id === "order") this.cycleOrder();
    else if (id === "assault") this.unleashAssault();
    else if (this.run.choosing) this.run.choose(true);
    else this.useTool(id as ToolId);
  }

  // ---------------------------------------------------------------------------
  // Combat
  // ---------------------------------------------------------------------------

  private onSeedHit(seed: Phaser.Physics.Arcade.Sprite, e: Enemy): void {
    if (!seed.active || !e.active) return;
    const v = (seed.body as Phaser.Physics.Arcade.Body).velocity.clone().normalize();
    const dmg = (seed.getData("dmg") as number) ?? 1;
    this.impact(seed, false);
    this.hitEnemy(e, dmg * (this.time.now < this.rayonUntil ? 2 : 1), v);
  }

  private hitEnemy(e: Enemy, dmg: number, dir?: Phaser.Math.Vector2): void {
    if (!e.active) return;
    if (e.invulnerable) {
      this.fx.sparks.explode(2, e.x, e.y);
      this.sfx("shield-glance", { at: e, volume: 0.5 });
      return;
    }
    this.sfx("enemy-hit", { at: e });
    this.sfx(familySfx(e, this.tid, "hit"), { at: e });
    e.hp -= dmg;
    e.setTint(0xf0ffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(60, () => {
      if (!e.active) return;
      e.setTintMode(Phaser.TintModes.MULTIPLY);
      if (e.def.tint !== undefined) e.setTint(e.def.tint);
      else e.clearTint();
    });
    const knock = e.def.knock ?? 140;
    if (dir && knock > 0 && !e.def.rank) {
      e.knock.copy(dir).scale(knock);
      e.knockUntil = this.time.now + 80;
    }
    e.def.onHit?.(e, this.faille, dmg);
    if (e.hp <= 0) this.purify(e);
  }

  /** `sound`: off when the seed hits an enemy, which makes its own. */
  private impact(seed: Phaser.Physics.Arcade.Sprite, sound = true): void {
    if (!seed.active) return;
    if (sound) this.sfx("seed-impact", { at: seed });
    const fx = this.add
      .sprite(seed.x, seed.y, "seed-impact")
      .setDepth(seed.depth)
      .setBlendMode(Phaser.BlendModes.ADD)
      .play("seed-impact");
    fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
    this.fx.sparks.explode(5, seed.x, seed.y);
    this.flash(seed.x, seed.y, 0x8cff70, 60, 1.2, 160);
    seed.disableBody(true, true);
  }

  /** Villains don't die: Mère Nature purifies them, and a flower grows. */
  private purify(e: Enemy): void {
    const def = e.def;
    const big = Boolean(def.rank);
    this.bus.emit(FAILLE_EVENTS.PURIFY, e);
    def.onPurify?.(e, this.faille);
    this.sfx(big ? "purify-boss" : "purify", { at: e });
    this.sfx(familySfx(e, this.tid, "purify"), { at: e, volume: 0.8 });
    const fx = this.add
      .sprite(e.x, e.y + (big ? 0 : 2), "purify")
      .setScale(big ? 2 : 1)
      .setDepth(e.depth)
      .play("purify");
    // the flower stays: the Faille Noire grows greener with every purification
    fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      lit(fx);
      fx.setDepth(fx.y + (big ? 20 : 10));
      this.flowers.push(fx);
      if (this.flowers.length > MAX_FLOWERS) {
        const old = this.flowers.shift()!;
        this.tweens.add({ targets: old, alpha: 0, duration: 600, onComplete: () => old.destroy() });
      }
    });
    this.fx.leaves.explode(big ? 40 : 14, e.x, e.y);
    this.fx.sparks.explode(big ? 20 : 8, e.x, e.y);
    this.flash(e.x, e.y, 0xd8ffb0, big ? 260 : 130, 2.4, big ? 900 : 450);
    this.cameras.main.shake(big ? 400 : 70, big ? 0.008 : 0.002);
    if (big) this.screenFlash([1, 1, 0.85], 0.5, 700);
    // hit-stop: a tiny freeze sells the impact
    this.physics.world.pause();
    this.time.delayedCall(big ? 120 : 35, () => !this.over && this.physics.world.resume());
    this.assault = Math.min(ASSAULT_MAX, this.assault + (big ? 8 : 1));

    // reinforced waves (wave 3) give more, and the rare Éclats
    const loot = e.reinforced ? 1.5 : 1;
    const drops: PickupKind[] = Array.from({ length: Math.round(def.sap * loot) }, () => "seve");
    const eclat = (def.eclat ?? 0) + (e.reinforced ? 0.12 : 0) + (e.elite ? 1 : 0);
    for (let n = eclat; n > 0; n--) if (n >= 1 || Math.random() < n) drops.push("eclat");
    if (Math.random() < 0.12)
      drops.push(Phaser.Utils.Array.GetRandom(["rosee", "rayon", "brise"] as PickupKind[]));
    for (const kind of drops) this.dropPickup(e.x, e.y + 6, kind);
    // a level's companion is rescued from its Prison instead (RoomRun)
    if (def.rank === "champion" && !this.level) this.befriend(e);
    e.destroy();
  }

  /** WaveRun: the champion of wave 2, purified by Mère Nature, becomes a companion. */
  private befriend(e: Enemy): void {
    const id = this.meta.companion;
    if (!this.faille.hasCompanion(id)) {
      const name = COMPANIONS[id].name;
      this.hud.showBanner(`Mère Nature purifie ${e.def.name}...\nIl devient ${name} !`, 3200);
    }
    this.join(id, e.x, e.y);
  }

  /** The Prison's captive, standing still in its cage until freed. */
  private holdCaptive(id: CompanionId, x: number, y: number): Phaser.GameObjects.Sprite {
    const def = COMPANIONS[id];
    const s = lit(this.add.sprite(x, y, def.texture).play(def.idle));
    s.setDepth(y + def.shadow[1]);
    this.shadows.add(s, def.shadow[0], def.shadow[1]);
    return s;
  }

  /** A companion joins the team for good at (x, y): saved, then it grows out of a burst of leaves. */
  private join(id: CompanionId, x: number, y: number): void {
    if (!this.save.companions.includes(id)) {
      this.save.companions.push(id);
      writeSave(this.save);
    }
    if (this.faille.hasCompanion(id)) {
      this.fx.leaves.explode(30, x, y);
      return;
    }
    const c = this.addCompanion(id);
    c.setPosition(x, y).setScale(0.2).setAlpha(0);
    this.tweens.add({
      targets: c,
      scale: 1,
      alpha: 1,
      duration: 900,
      delay: 500,
      ease: "Back.easeOut",
    });
    this.time.delayedCall(500, () => {
      this.sfx("companion-join");
      this.sfx(COMPANION_VOICE[id], { at: c, delay: 900 });
      this.fx.leaves.explode(30, x, y);
      this.flash(x, y, 0xfff4b0, 220, 2.6, 1200);
    });
  }

  private onEnemyTouchPlayer(e: Enemy): void {
    if (e.def.onTouchPlayer?.(e, this.faille)) return;
    const dmg = e.def.contact ?? 1;
    if (dmg > 0) this.hurtPlayer(dmg, e);
  }

  /** The Graine's feet when it is open, else Constantine's. */
  private objective(): Phaser.Math.Vector2 {
    const seed = this.lightSeed;
    return this.graine === "open" && seed
      ? new Phaser.Math.Vector2(seed.x, seed.y + 20)
      : new Phaser.Math.Vector2(this.player.x, this.player.y + 6);
  }

  private onEnemyTouchSeed(e: Enemy): void {
    if (this.graine !== "open") return;
    if (e.def.onTouchSeed?.(e, this.faille)) return;
    if (this.time.now < e.nextBite) return;
    e.nextBite = this.time.now + 1000;
    this.damageSeed(e.def.bite ?? 1);
  }

  private hurtPlayer(dmg: number, from?: { x: number; y: number }): void {
    const now = this.time.now;
    if (this.over || now < this.hurtUntil + 600) return;
    if (now < this.shieldUntil) {
      // the hit glances off
      this.sfx("shield-glance");
      this.fx.sparks.explode(6, this.player.x, this.player.y);
      this.flash(this.player.x, this.player.y, 0xa6f57e, 70, 1.6, 200);
      this.hurtUntil = now;
      return;
    }
    if (this.flags.admin) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.hurtUntil = now + 350;
    this.player.play("hurt");
    this.sfx("hurt");
    this.cameras.main.shake(100, 0.006);
    this.screenFlash([1, 0.24, 0.4], 0.35, 300);
    if (from) {
      const push = new Phaser.Math.Vector2(this.player.x - from.x, this.player.y - from.y)
        .normalize()
        .scale(10);
      this.player.setPosition(this.player.x + push.x, this.player.y + push.y);
    }
    this.tweens.add({
      targets: this.player,
      alpha: 0.3,
      yoyo: true,
      repeat: 4,
      duration: 80,
      onComplete: () => this.player.setAlpha(1),
    });
    if (this.hp === 0) this.gameOver("player");
  }

  private damageSeed(dmg: number): void {
    if (this.over || this.graine !== "open") return;
    this.seedHp = Math.max(0, this.seedHp - dmg);
    this.sfx("seed-hit");
    if (this.seedHp > 0 && this.seedHp <= SEED_LOW) this.sfx("seed-low");
    this.lightSeed?.setTint(0xff3e68);
    this.seedLight?.setColor(0xff5070);
    this.time.delayedCall(90, () => {
      this.lightSeed?.clearTint();
      this.seedLight?.setColor(0xffd27a);
    });
    if (this.seedHp === 0) this.gameOver("seed");
  }

  private gameOver(cause: DefeatCause): void {
    this.bus.emit(FAILLE_EVENTS.DEFEAT, cause);
    const msg = tr(cause === "player" ? "playerDown" : "seedOut");
    this.over = true;
    this.overAt = this.time.now;
    stopAmbience(this, 2000);
    this.sfx("game-over");
    // defeat: half of the loot picked up comes home; the palier is kept
    this.bank(0.5);
    this.physics.pause();
    this.anims.pauseAll();
    this.gameOverGrade?.setActive(true);
    if (this.seedLight) {
      this.tweens.killTweensOf(this.seedLight);
      this.tweens.add({ targets: this.seedLight, intensity: 0.3, duration: 1200 });
    }
    const palier = this.save.palier[this.tid] ?? 0;
    this.hud.showBanner(
      tr("gameOver", { msg, key: this.touch.active ? tr("tapScreen") : "R", wave: palier + 1 }),
      0,
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.anims.resumeAll());
  }

  // ---------------------------------------------------------------------------
  // Enemy shots, pickups
  // ---------------------------------------------------------------------------

  private shoot(o: ShotOpts): Phaser.Physics.Arcade.Sprite | null {
    const s = this.shots.get(o.x, o.y) as Phaser.Physics.Arcade.Sprite | null;
    if (!s) return null;
    s.enableBody(true, o.x, o.y, true, true);
    s.setTexture(o.texture ?? "projectiles");
    if (o.anim) s.play(o.anim);
    else if (o.frame !== undefined) s.stop().setFrame(o.frame);
    else s.play("oil-shot");
    const r = o.radius ?? 3;
    s.body!.setCircle(r, s.width / 2 - r, s.height / 2 - r);
    s.setVelocity(o.dir.x * o.speed, o.dir.y * o.speed);
    s.setDepth(9_500);
    s.setData({ damage: o.damage ?? 1, born: this.time.now, life: o.life, onPop: o.onPop });
    this.sfx("enemy-shot", { at: o });
    // enemy shots glow danger-red so they read in the dark, like Gungeon bullets
    this.glowFor(s, o.glow ?? 0xff3e68, 14, 0.6);
    return s;
  }

  private popShot(o: Phaser.Physics.Arcade.Sprite): void {
    if (!o.active) return;
    this.fx.drops.explode(2, o.x, o.y);
    const onPop = o.getData("onPop") as ShotOpts["onPop"];
    o.disableBody(true, true);
    onPop?.(o.x, o.y);
  }

  private dropPickup(x: number, y: number, kind: PickupKind): void {
    const k = this.pickups.create(x, y, "pickups") as Phaser.Physics.Arcade.Sprite;
    k.play(`pickup-${kind}`).setData("kind", kind).setDepth(y);
    k.body!.setSize(10, 10, true);
    const color: Record<PickupKind, number> = {
      seve: 0xffd23f,
      eclat: 0xc8c0ff,
      rosee: 0x8fd0ff,
      rayon: 0xffd23f,
      brise: 0x9ff2e4,
    };
    this.glowFor(k, color[kind], 14, 0.4);
    this.shadows.add(k, 8, 7);
    const a = Math.random() * Math.PI * 2;
    const r = 6 + Math.random() * 14;
    this.tweens.add({
      targets: k,
      x: x + Math.cos(a) * r,
      y: y + Math.sin(a) * r,
      duration: 300,
      ease: "Quad.out",
    });
  }

  private collect(k: Phaser.Physics.Arcade.Sprite): void {
    if (!k.active) return;
    const kind = k.getData("kind") as PickupKind;
    this.loot[kind]++;
    this.sfx(PICKUP_SFX[kind]);
    const now = this.time.now;
    const label: Record<PickupKind, string> = {
      seve: tr("pickSeve"),
      eclat: tr("pickEclat"),
      rosee: tr("pickRosee"),
      rayon: tr("pickRayon"),
      brise: tr("pickBrise"),
    };
    if (kind === "rosee") {
      this.hp = Math.min(PLAYER_MAX, this.hp + 2);
      this.seedHp = Math.min(SEED_MAX, this.seedHp + 3);
    } else if (kind === "rayon") this.rayonUntil = now + 8000;
    else if (kind === "brise") this.briseUntil = now + 6000;
    const t = addLabel(this, k.x, k.y - 8, label[kind], {
      color: kind === "seve" ? 0xffd23f : 0xf0ffff,
    })
      .setOrigin(0.5)
      .setDepth(10_000);
    this.tweens.add({
      targets: t,
      y: t.y - 14,
      alpha: 0,
      duration: 800,
      onComplete: () => t.destroy(),
    });
    this.fx.sparks.explode(3, k.x, k.y);
    k.destroy();
  }
}
