import type { EnemyDef } from "../enemy";
import { CHARBON, type CharbonKind } from "./charbon";
import { GAZ, type GazKind } from "./gaz";
import { HUILE, type HuileKind } from "./huile";
import { PETROLE, type PetroleKind } from "./petrole";

// Every monster of the fossil armies, one file per family.

export type EnemyKind = PetroleKind | GazKind | CharbonKind | HuileKind;

export const ENEMIES: Record<EnemyKind, EnemyDef> = { ...PETROLE, ...GAZ, ...CHARBON, ...HUILE };
