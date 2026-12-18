import type { CompanionId } from "../../territories";
import type { CompanionDef } from "../companion";
import { METHIS } from "./methis";
import { ONDINE } from "./ondine";
import { SOL } from "./sol";
import { TIEDE } from "./tiede";

export const COMPANIONS: Record<CompanionId, CompanionDef> = {
  sol: SOL,
  methis: METHIS,
  tiede: TIEDE,
  ondine: ONDINE,
};
