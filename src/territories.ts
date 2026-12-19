// The four territories of the Faille Noire, in the order the scenario frees
// them (Pétrole, Gaz, Charbon, Huile). Each has a companion to rescue in its Prison.

export type TerritoryId = "goudron" | "brumes" | "cendres" | "rouille";
export type CompanionId = "sol" | "methis" | "tiede" | "ondine";

export interface TerritoryMeta {
  id: TerritoryId;
  name: string;
  family: string;
  /** The companion held in this territory's Prison. */
  companion: CompanionId;
  /** Mère Nature introduces the territory. */
  intro: string;
  /** Map card colour. */
  color: number;
  /** Bright accent: the swirl and light of its Brèche in the village. */
  glow: number;
}

export const TERRITORY_ORDER: TerritoryId[] = ["goudron", "brumes", "cendres", "rouille"];

export const TERRITORIES: Record<TerritoryId, TerritoryMeta> = {
  goudron: {
    id: "goudron",
    name: "Marais de Goudron",
    family: "Pétrole",
    companion: "sol",
    intro: "Commence par le marais : c'est de là que vient le goudron.",
    color: 0x43335e,
    glow: 0x3de0c8,
  },
  brumes: {
    id: "brumes",
    name: "Plaines Brumeuses",
    family: "Gaz",
    companion: "methis",
    intro: "Sol flaire une odeur de gaz qui vient des Plaines.",
    color: 0x7c9a33,
    glow: 0xe2f28a,
  },
  cendres: {
    id: "cendres",
    name: "Mines de Cendres",
    family: "Charbon",
    companion: "tiede",
    intro: "Les Pouffeurs sortent des cheminées des Mines de Cendres.",
    color: 0xff7a2a,
    glow: 0xffb04e,
  },
  rouille: {
    id: "rouille",
    name: "Port Rouillé",
    family: "Huile",
    companion: "ondine",
    intro: "Un énorme câble alimente la Raffinerie depuis le Port Rouillé.",
    color: 0xa4532b,
    glow: 0xd8803e,
  },
};

/** Waves in a territory; the last one frees it. */
export const WAVES_PER_TERRITORY = 3;
/** After the champion (wave 2) the player may go home with the loot, and later resume there. */
export const PALIER_EVERY = 2;
