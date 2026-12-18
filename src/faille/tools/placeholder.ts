import type { ToolId } from "../../territories";
import type { ToolDef } from "../types";

// Stand-in arm until its territory builds it: a burst of light, nothing more.
export function placeholderTool(id: ToolId, name: string, cooldown: number): ToolDef {
  return {
    id,
    name,
    cooldown,
    use(f, point) {
      f.flash(point.x, point.y, 0xffffff, 80, 1.5, 300);
      f.fx.sparks.explode(10, point.x, point.y);
      f.banner(`${name} : bientôt !`, 900);
      return true;
    },
  };
}
