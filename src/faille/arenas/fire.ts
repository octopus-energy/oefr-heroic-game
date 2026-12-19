import type { Faille, GroundZone } from "../types";

const REACH = 150;
const GAP = 16;

/** Reserve space for incoming fire as well as flames already on the ground. */
export function fireFits(zones: readonly GroundZone[], x: number, y: number, radius: number) {
  return !zones.some(
    (z) =>
      (z.kind === "fire" || z.kind === "fire-warning") &&
      Math.hypot(z.x - x, z.y - y) < radius + z.rx + GAP,
  );
}

interface FireContext extends Pick<Faille, "zones" | "telegraph" | "addZone"> {
  player: { x: number; y: number };
  arena: {
    floor: { left: number; right: number; top: number; bottom: number };
    isOpen(x: number, y: number): boolean;
  };
}

/** Lock the target at warning time, never tracking Constantine as he dodges. */
export function warnFire(f: FireContext, rx: number, ry: number, ms: number): GroundZone | null {
  const b = f.arena.floor;
  for (let i = 0; i < 40; i++) {
    const angle = Math.random() * 2 * Math.PI;
    const distance = rx + GAP + Math.random() * (REACH - rx - GAP);
    const x = f.player.x + Math.cos(angle) * distance;
    const y = f.player.y + 10 + Math.sin(angle) * distance;
    if (x < b.left + rx || x > b.right - rx || y < b.top + ry || y > b.bottom - ry) continue;
    if (!f.arena.isOpen(x, y) || !fireFits(f.zones, x, y, rx)) continue;
    f.telegraph({ x, y, r: rx }, ms, 0xff7a2a);
    return f.addZone({ kind: "fire-warning", x, y, rx, ry });
  }
  return null;
}
