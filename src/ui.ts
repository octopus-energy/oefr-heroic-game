import Phaser from "phaser";
import { FONTS, type FontKey } from "./fonts.gen";
import { nextLang, setLang, tr } from "./i18n";
import { playSfx } from "./sfx";

/**
 * How a label looks. Sizes are whole multiples of the pixel font, so its pixels stay
 * square at any window size.
 */
export interface LabelStyle {
  /** `font-body` (default) for everything; `font-tiny` for the smallest key labels. */
  font?: FontKey;
  /** Whole-number zoom of the font: 2 for titles and banners. */
  scale?: number;
  /** Fill colour, applied as a multiply tint (WebGL only: Canvas draws the text white). */
  color?: number;
  align?: "left" | "center" | "right";
  /** Wraps on spaces past this width, in pixels. */
  wrap?: number;
}

/** Interface text: titles, HUD lines, card names. */
export const UI_TEXT: LabelStyle = { color: 0xf0ffff };
/** Small grey key hints in the bottom-right corner of the screen. */
export const HINT_TEXT: LabelStyle = { color: 0xa49fc8 };

const ALIGN = { left: 0, center: 1, right: 2 } as const;

/**
 * Text in the game's pixel font (drawn by scripts/sprites/font.mjs). Glyphs are white with
 * a baked ink outline, coloured with a tint.
 */
export class Label extends Phaser.GameObjects.BitmapText {
  constructor(scene: Phaser.Scene, x: number, y: number, text: string, style: LabelStyle) {
    const { font = "font-body", scale = 1, color = 0xf0ffff, align = "left", wrap } = style;
    super(scene, x, y, font, "", scale, ALIGN[align]);
    // scaled titles and tweened labels still snap to whole pixels
    this.setVertexRoundMode("fullAuto");
    if (wrap !== undefined) this.setMaxWidth(wrap);
    this.setColor(color).setText(text);
    scene.add.existing(this);
  }

  setColor(color: number): this {
    return this.setTint(color);
  }

  override setText(value: string | string[]): this {
    if (import.meta.env.DEV) {
      const chars = this.fontData.chars as Record<number, unknown>;
      const text = Array.isArray(value) ? value.join("\n") : value;
      const missing = [...new Set(text)].filter((c) => c !== "\n" && !chars[c.charCodeAt(0)]);
      if (missing.length) console.warn(`${this.font}: no glyph for ${missing.join(" ")} in`, text);
    }
    return super.setText(value);
  }
}

export function addLabel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: LabelStyle = UI_TEXT,
): Label {
  return new Label(scene, x, y, text, style);
}

/**
 * Builds the bitmap fonts from their sheets (loaded with the sprites) and the glyph table
 * in fonts.gen.ts. Each glyph cell holds the glyph and its 1 px outline; glyphs advance by
 * their width plus one, so neighbours share an outline column.
 */
export function registerFonts(scene: Phaser.Scene): void {
  for (const [key, font] of Object.entries(FONTS) as [FontKey, (typeof FONTS)[FontKey]][]) {
    if (scene.cache.bitmapFont.has(key)) continue;
    const [cellW, cellH] = font.cell;
    const source = scene.textures.get(key).source[0]!;
    const cols = Math.floor(source.width / cellW);
    const chars: Record<number, object> = {};
    const glyph = (i: number, w: number) => {
      const x = (i % cols) * cellW;
      const y = Math.floor(i / cols) * cellH;
      return {
        x,
        y,
        width: w + 2,
        height: cellH,
        centerX: Math.floor((w + 2) / 2),
        centerY: Math.floor(cellH / 2),
        xOffset: 0,
        yOffset: 0,
        xAdvance: w + 1,
        data: {},
        kerning: {},
        u0: x / source.width,
        v0: 1 - y / source.height,
        u1: (x + w + 2) / source.width,
        v1: 1 - (y + cellH) / source.height,
      };
    };
    [...font.glyphs].forEach((c, i) => {
      const g = glyph(i, font.widths[i]!);
      chars[c.charCodeAt(0)] = g;
      // capitals-only fonts draw lowercase with the capitals
      const lower = c.toLowerCase();
      if (font.fold && lower !== c) chars[lower.charCodeAt(0)] = g;
    });
    scene.cache.bitmapFont.add(key, {
      data: { retroFont: true, font: key, size: 1, lineHeight: font.lineHeight, chars },
      frame: null,
      texture: key,
    });
  }
}

/**
 * The language switch of the menu scenes (village and map): a tap on the label or the L
 * key. The scene restarts, so every label it built is drawn again in the new language.
 */
export function addLangToggle(scene: Phaser.Scene, x: number, y: number): Label {
  const toggle = () => {
    setLang(nextLang());
    playSfx(scene, "ui-click");
    scene.scene.restart({});
  };
  scene.input.keyboard?.on(Phaser.Input.Keyboard.Events.KEY_DOWN + "L", toggle);
  const label = addLabel(scene, x, y, tr("langToggle"))
    .setScrollFactor(0)
    .setDepth(10_000)
    .setInteractive({ useHandCursor: true });
  label.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, toggle);
  label.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => label.setColor(0xffd23f));
  label.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => label.setColor(0xf0ffff));
  return label;
}
