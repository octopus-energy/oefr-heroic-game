import type { TerritoryId } from "../../territories";
import type { LevelTerritoryDef } from "../level/types";
import type { AnimDef, ArenaTerritoryDef } from "../types";
import { standardWave } from "../waves";
import { BRUMES, buildBrumesArena } from "./brumes";
import { CENDRES, buildCendresArena } from "./cendres";
import { GOUDRON } from "./goudron";
import { ROUILLE, buildRouilleArena } from "./rouille";

const TERRITORY_DEFS: Record<TerritoryId, LevelTerritoryDef> = {
  goudron: GOUDRON,
  brumes: BRUMES,
  cendres: CENDRES,
  rouille: ROUILLE,
};

/** Animations of every territory's sheets, registered at boot. */
export const TERRITORY_ANIMS: AnimDef[] = Object.values(TERRITORY_DEFS).flatMap((t) => t.anims);

const WAVE_ARENAS = {
  brumes: buildBrumesArena,
  cendres: buildCendresArena,
  rouille: buildRouilleArena,
};

/** Only an explicit wave test uses the old single-room layouts. */
export function territoryDef(
  t: TerritoryId,
  waveTest: boolean,
): LevelTerritoryDef | ArenaTerritoryDef {
  const level = TERRITORY_DEFS[t];
  if (!waveTest || t === "goudron") return level;
  return {
    kind: "arena",
    ambient: level.ambient,
    camera: level.camera,
    anims: level.anims,
    createTrap: level.createTrap,
    buildArena: WAVE_ARENAS[t],
    waves: (w) => standardWave(w, level.family),
  };
}
