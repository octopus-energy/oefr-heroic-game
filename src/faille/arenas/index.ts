import type { TerritoryId } from "../../territories";
import type { LevelTerritoryDef } from "../level/types";
import type { AnimDef, ArenaTerritoryDef } from "../types";
import { BRUMES } from "./brumes";
import { CENDRES } from "./cendres";
import { GOUDRON } from "./goudron";
import { ROUILLE } from "./rouille";

export const TERRITORY_DEFS: Record<TerritoryId, ArenaTerritoryDef | LevelTerritoryDef> = {
  goudron: GOUDRON,
  brumes: BRUMES,
  cendres: CENDRES,
  rouille: ROUILLE,
};

/** Animations of every territory's sheets, registered at boot. */
export const TERRITORY_ANIMS: AnimDef[] = Object.values(TERRITORY_DEFS).flatMap((t) =>
  t.kind === "arena" ? t.anims : [],
);
