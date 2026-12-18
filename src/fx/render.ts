import Phaser from "phaser";
import { GradeFilter, registerShaders } from "./shaders";

// Small helpers shared by the scenes for WebGL-only rendering: lighting and the
// camera post-processing stack. In Canvas they do nothing.

export const isWebGL = (scene: Phaser.Scene): boolean => scene.renderer.type === Phaser.WEBGL;

type Lightable = Phaser.GameObjects.GameObject & { setLighting(enable: boolean): unknown };

/** Shade the object with the Scene's lights (and its normal map, if it has one). */
export function lit<O extends Lightable>(o: O): O {
  if (isWebGL(o.scene)) o.setLighting(true);
  return o;
}

export interface CameraFxConfig {
  bloom: { threshold: number; blendAmount: number };
  vignette: { radius: number; strength: number };
  aberration?: number;
  grain?: number;
}

/**
 * Bloom, then the colour grade (fringe, split toning, grain, flashes), then a
 * vignette, all in screen space. Returns the grade filter, for screen flashes.
 */
export function addCameraFx(
  cam: Phaser.Cameras.Scene2D.Camera,
  { bloom, vignette, aberration, grain }: CameraFxConfig,
): GradeFilter | null {
  if (!isWebGL(cam.scene)) return null;
  registerShaders(cam.scene);
  Phaser.Actions.AddEffectBloom(cam, { ...bloom, blurRadius: 2 });
  const grade = new GradeFilter(cam);
  if (aberration !== undefined) grade.aberration = aberration;
  if (grain !== undefined) grade.grain = grain;
  cam.filters.external.add(grade);
  cam.filters.external.addVignette(0.5, 0.5, vignette.radius, vignette.strength, 0x100030);
  return grade;
}
