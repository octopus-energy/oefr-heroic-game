import Phaser from "phaser";

// Custom GLSL: the Faille Noire tar pools and rift fog, the Sanctuaire pond and
// sky, and the camera grade filter (chromatic fringe, split toning, grain, flash).
// All of it is WebGL only: callers check `isWebGL(scene)` (fx/render.ts) first.

type SetUniform = (name: string, value: unknown) => void;

// Phones really run mediump as 16-bit floats (max 65504, ~3 digits), unlike
// desktop GPUs: the hashes below overflow to NaN there and draw black. Ask for
// highp wherever the GPU has it, which is nearly every phone today.
const PRECISION = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

const NOISE = /* glsl */ `
float hash (vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise (vec2 p)
{
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm (vec2 p)
{
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
}
`;

// ---------------------------------------------------------------------------
// Tar pool: a wobbling blob of crude oil with a thin-film rainbow sheen.
// Sampled on the pixel grid so it matches the pixel art.
// ---------------------------------------------------------------------------

const TAR_POOL_FRAG = /* glsl */ `
#pragma phaserTemplate(shaderName)
${PRECISION}
uniform float uTime;
uniform float uSeed;
uniform vec2 uSize;
varying vec2 outTexCoord;
${NOISE}
void main ()
{
    vec2 px = (floor(outTexCoord * uSize) + 0.5) / uSize;
    vec2 uv = px * 2.0 - 1.0;
    float d = length(uv);
    float ang = atan(uv.y, uv.x);
    float edge = 0.72 + 0.26 * fbm(vec2(cos(ang), sin(ang)) * 1.7 + uSeed + uTime * 0.04);
    float mask = step(d, edge);
    if (mask <= 0.0) { gl_FragColor = vec4(0.0); return; }
    vec2 p = uv * vec2(2.6, 2.6 * uSize.y / uSize.x) * 1.4 + uSeed;
    float swirl = fbm(p + vec2(fbm(p + uTime * 0.12), fbm(p - uTime * 0.09)));
    vec3 col = vec3(0.07, 0.045, 0.12);
    vec3 irid = 0.5 + 0.5 * cos(6.2831 * (swirl * 5.0 + uTime * 0.15 + vec3(0.0, 0.33, 0.67)));
    col += irid * smoothstep(0.45, 0.7, swirl) * vec3(0.34, 0.3, 0.46);
    float spec = step(0.86, fbm(p * 1.8 + vec2(uTime * 0.25, 0.0)));
    col += spec * vec3(0.25, 0.55, 0.55);
    // darker lip, then a pale meniscus right at the edge
    col *= mix(0.55, 1.0, smoothstep(edge, edge - 0.25, d));
    col += step(edge - 0.07, d) * vec3(0.06, 0.05, 0.1);
    gl_FragColor = vec4(col, 1.0);
}
`;

export function addTarPool(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
): Phaser.GameObjects.Shader {
  return scene.add.shader(
    {
      name: "TarPool",
      fragmentSource: TAR_POOL_FRAG,
      initialUniforms: { uSeed: seed, uSize: [w, h] },
      setupUniforms: (setUniform: SetUniform) => setUniform("uTime", scene.game.loop.getDuration()),
    },
    x,
    y,
    w,
    h,
  );
}

// ---------------------------------------------------------------------------
// Rift fog: slow wisps of purple and teal mist over the whole arena.
// ---------------------------------------------------------------------------

const FOG_FRAG = /* glsl */ `
#pragma phaserTemplate(shaderName)
${PRECISION}
uniform float uTime;
uniform float uAlpha;
uniform vec2 uSize;
varying vec2 outTexCoord;
${NOISE}
void main ()
{
    vec2 px = floor(outTexCoord * uSize / 2.0) * 2.0;
    vec2 p = px / 150.0;
    float n = fbm(p * vec2(1.0, 1.8) + vec2(uTime * 0.025, uTime * 0.008));
    float n2 = fbm(p * 2.2 - vec2(uTime * 0.04, -uTime * 0.01));
    float f = smoothstep(0.42, 0.9, n * 0.65 + n2 * 0.45);
    // thicker near the bottom of the screen-space quad (low ground mist)
    f *= 0.6 + 0.4 * (1.0 - outTexCoord.y);
    vec3 c = mix(vec3(0.42, 0.3, 0.7), vec3(0.25, 0.65, 0.6), smoothstep(0.3, 0.7, n2));
    float a = f * uAlpha;
    gl_FragColor = vec4(c * a, a);
}
`;

export function addFog(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 0.22,
): Phaser.GameObjects.Shader {
  return scene.add
    .shader(
      {
        name: "RiftFog",
        fragmentSource: FOG_FRAG,
        initialUniforms: { uAlpha: alpha, uSize: [w, h] },
        setupUniforms: (setUniform: SetUniform) =>
          setUniform("uTime", scene.game.loop.getDuration()),
      },
      x,
      y,
      w,
      h,
    )
    .setOrigin(0);
}

// ---------------------------------------------------------------------------
// Pond water: deep in the middle, caustic ripples, sky glints and rings
// spreading from where the waterfall lands. Sampled on the pixel grid.
// ---------------------------------------------------------------------------

const WATER_FRAG = /* glsl */ `
#pragma phaserTemplate(shaderName)
${PRECISION}
uniform float uTime;
uniform vec2 uSize;
uniform vec2 uFall;
varying vec2 outTexCoord;
${NOISE}
void main ()
{
    vec2 px = floor(vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uSize) + 0.5;
    vec2 uv = px / uSize;
    vec2 p = px / 24.0;
    float depth = smoothstep(0.0, 0.6, min(min(uv.x, 1.0 - uv.x) * 2.0, 1.0 - uv.y) * 1.6);
    vec3 shallow = vec3(0.36, 0.7, 0.9);
    vec3 deep = vec3(0.12, 0.33, 0.66);
    vec3 col = mix(shallow, deep, depth);
    // caustic web
    float n = fbm(p + vec2(uTime * 0.25, uTime * 0.1));
    float m = fbm(p * 1.3 - vec2(uTime * 0.18, -uTime * 0.07));
    float web = 1.0 - abs(n - m) * 5.0;
    col += step(0.82, web) * vec3(0.18, 0.25, 0.25) * (1.0 - depth * 0.5);
    // sky glints
    float glint = step(0.88, fbm(p * 2.3 + vec2(uTime * 0.6, 0.0)));
    col += glint * vec3(0.5, 0.55, 0.5);
    // rings spreading from the waterfall
    float d = length((px - uFall) * vec2(1.0, 1.8));
    float ring = step(0.82, sin(d * 0.35 - uTime * 4.0)) * smoothstep(70.0, 10.0, d);
    col += ring * vec3(0.3, 0.35, 0.35);
    gl_FragColor = vec4(col, 1.0);
}
`;

/** `fall`: where the waterfall lands, in pixels from the top-left of the pond. */
export function addWater(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  fall: [number, number],
): Phaser.GameObjects.Shader {
  return scene.add
    .shader(
      {
        name: "PondWater",
        fragmentSource: WATER_FRAG,
        initialUniforms: { uSize: [w, h], uFall: fall },
        setupUniforms: (setUniform: SetUniform) =>
          setUniform("uTime", scene.game.loop.getDuration()),
      },
      x,
      y,
      w,
      h,
    )
    .setOrigin(0);
}

// ---------------------------------------------------------------------------
// Sky: cloud shadows drifting over the village, and slanted sun rays.
// One quad over the whole map, in world space, so it scrolls with the ground.
// ---------------------------------------------------------------------------

const SKY_FRAG = /* glsl */ `
#pragma phaserTemplate(shaderName)
${PRECISION}
uniform float uTime;
uniform vec2 uSize;
varying vec2 outTexCoord;
${NOISE}
void main ()
{
    vec2 px = floor(vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uSize / 2.0) * 2.0;
    vec2 p = px / 220.0 + vec2(uTime * 0.018, uTime * 0.006);
    float cloud = smoothstep(0.5, 0.68, fbm(p));
    // rays: diagonal bands, slowly breathing
    float band = sin((px.x + px.y * 0.6) / 38.0 + fbm(px / 300.0 + uTime * 0.05) * 4.0);
    float ray = smoothstep(0.7, 1.0, band) * (0.6 + 0.4 * sin(uTime * 0.4)) * (1.0 - cloud);
    vec3 shadowCol = vec3(0.08, 0.06, 0.2);
    vec3 rayCol = vec3(1.0, 0.93, 0.7);
    float aShadow = cloud * 0.22;
    float aRay = ray * 0.07;
    vec3 col = shadowCol * aShadow * (1.0 - aRay) + rayCol * aRay;
    gl_FragColor = vec4(col, aShadow + aRay * (1.0 - aShadow));
}
`;

export function addSky(scene: Phaser.Scene, w: number, h: number): Phaser.GameObjects.Shader {
  return scene.add
    .shader(
      {
        name: "SanctuarySky",
        fragmentSource: SKY_FRAG,
        initialUniforms: { uSize: [w, h] },
        setupUniforms: (setUniform: SetUniform) =>
          setUniform("uTime", scene.game.loop.getDuration()),
      },
      0,
      0,
      w,
      h,
    )
    .setOrigin(0);
}

// ---------------------------------------------------------------------------
// Grade: the final camera look. Chromatic fringe towards the edges, cool
// shadows and warm highlights, animated film grain, and a full-screen flash.
// ---------------------------------------------------------------------------

const GRADE_FRAG = /* glsl */ `
#pragma phaserTemplate(shaderName)
${PRECISION}
uniform sampler2D uMainSampler;
uniform vec2 uResolution;
uniform float uTime;
uniform float uAberration;
uniform float uGrain;
uniform float uFlash;
uniform vec3 uFlashColor;
varying vec2 outTexCoord;
float hash (vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main ()
{
    vec2 uv = outTexCoord;
    vec2 dir = uv - 0.5;
    vec2 off = dir * dot(dir, dir) * uAberration;
    vec4 c = texture2D(uMainSampler, uv);
    vec3 col = vec3(texture2D(uMainSampler, uv + off).r, c.g, texture2D(uMainSampler, uv - off).b);
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col * vec3(0.9, 0.94, 1.14), col * vec3(1.08, 1.0, 0.88), smoothstep(0.15, 0.75, l));
    // wrapped so the hash input stays small, even with mediump and a long session
    vec2 cell = mod(floor(uv * uResolution), 256.0) + mod(floor(uTime * 24.0), 31.0) * 7.31;
    float g = hash(cell) - 0.5;
    col += g * uGrain * (1.0 - l * 0.6);
    col = mix(col, uFlashColor * c.a, uFlash);
    gl_FragColor = vec4(col, c.a);
}
`;

const GRADE_NODE = "FilterHeroicGrade";

export class GradeFilter extends Phaser.Filters.Controller {
  aberration = 0.012;
  grain = 0.035;
  flash = 0;
  flashColor: [number, number, number] = [1, 1, 1];

  constructor(camera: Phaser.Cameras.Scene2D.Camera) {
    super(camera, GRADE_NODE);
  }
}

class GradeNode extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
    super(GRADE_NODE, manager, undefined, GRADE_FRAG);
  }

  override setupUniforms(
    controller: Phaser.Filters.Controller,
    drawingContext: Phaser.Renderer.WebGL.DrawingContext,
  ): void {
    const c = controller as GradeFilter;
    const pm = this.programManager;
    pm.setUniform("uResolution", [drawingContext.width, drawingContext.height]);
    pm.setUniform("uTime", c.camera.scene.game.loop.getDuration());
    pm.setUniform("uAberration", c.aberration);
    pm.setUniform("uGrain", c.grain);
    pm.setUniform("uFlash", c.flash);
    pm.setUniform("uFlashColor", c.flashColor);
  }
}

/** Register the grade render node once per game (the manager is shared by every Scene). */
export function registerShaders(scene: Phaser.Scene): void {
  if (scene.renderer.type !== Phaser.WEBGL) return;
  const nodes = (scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer).renderNodes;
  if (!nodes.hasNode(GRADE_NODE)) nodes.addNodeConstructor(GRADE_NODE, GradeNode);
}
