import type { ToolId } from "../../territories";
import type { ToolDef } from "../types";
import { ARROSOIR } from "./arrosoir";
import { BOUCLIER } from "./bouclier";
import { CLE } from "./cle";
import { FILET } from "./filet";
import { LANTERNE } from "./lanterne";
import { SOUFFLE } from "./souffle";

// Constantine's arms after the Lance-Graines (arm 1, the click), in arm order:
// keys 1-6 on the keyboard follow this order.
export const TOOL_ORDER: ToolId[] = ["arrosoir", "cle", "bouclier", "lanterne", "souffle", "filet"];

export const TOOLS: Record<ToolId, ToolDef> = {
  arrosoir: ARROSOIR,
  cle: CLE,
  bouclier: BOUCLIER,
  lanterne: LANTERNE,
  souffle: SOUFFLE,
  filet: FILET,
};
