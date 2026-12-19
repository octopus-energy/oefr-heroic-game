// A small French / English switch, shared by the landing page and the game (no Phaser
// here, the landing page imports it). French is the source language; the choice is saved
// in the browser, so the game opens in the language picked on the landing page.

export type Lang = "fr" | "en";
export const LANGS: readonly Lang[] = ["fr", "en"];

const KEY = "constantine-lang";

const isLang = (v: string | null): v is Lang => v === "fr" || v === "en";

/** `?lang=en` first (and remembered), then the saved choice, then the browser's language. */
function detect(): Lang {
  const asked = new URLSearchParams(window.location.search).get("lang");
  if (isLang(asked)) {
    store(asked);
    return asked;
  }
  try {
    const saved = window.localStorage.getItem(KEY);
    if (isLang(saved)) return saved;
  } catch {
    // private window or blocked storage: fall back to the browser's language
  }
  return navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";
}

function store(l: Lang): void {
  try {
    window.localStorage.setItem(KEY, l);
  } catch {
    // ignore, as above
  }
}

let current: Lang = detect();
document.documentElement.lang = current;

export const getLang = (): Lang => current;

export function setLang(l: Lang): void {
  current = l;
  document.documentElement.lang = l;
  store(l);
}

/** The next language in the list, for a single toggle button. */
export const nextLang = (): Lang => LANGS[(LANGS.indexOf(current) + 1) % LANGS.length]!;

// The game's interface. The setting's names (Sanctuaire, Faille Noire, Graine-Lumière, the
// territories and companions) stay French in both languages.
const FR = {
  langToggle: "L : Langue FR",
  // Sanctuary
  sanctuaryTitle: "Le Sanctuaire",
  motherTree: "L'Arbre-Mère",
  treeCall:
    "Constantine... Autrefois, quatre amis dormaient\nau creux de mes racines. Mes chers compagnons\nsont prisonniers dans la Faille Noire.",
  treeQuest:
    "Veux-tu vaincre les alliés du Troll du Pétrole\net ramener mes compagnons au Sanctuaire ?\nCherche Sol dans le Marais de Goudron, en haut à gauche.",
  treeNext: "Entrée ou toucher pour écouter la suite →",
  treeAccept: "Entrée ou toucher : Je les ramènerai !",
  changeCompanion: "C : changer",
  sol: "Cadence +15 %\nMorsure et éclair solaire",
  methis: "Soin toutes les 5 s\nGriffes et bouclier",
  tiede: "Dégâts x2 au 5e tir\nMottes et pièges",
  ondine: "Vitesse +15 %\nJet et raz-de-marée",
  rescued: "{name} est libre !\nChoisissez votre compagnon au Sanctuaire.",
  rescueContinue: "Entrée ou toucher pour continuer →",
  "rescue.sol":
    "Merci, Constantine ! Tu sens ça ?\nC'est le parfum des feuilles de l'Arbre-Mère !\nJe la retrouverais les yeux fermés !",
  "rescue.methis":
    "Merci, Constantine. Je te dois une de mes neuf vies.\nEt si tu as besoin de moi, je serai là.\nMême à l'heure de la sieste.",
  "rescue.tiede":
    "Merci, Constantine ! Je creusais vers toi.\nEncore un peu et je débouchais\njuste sous tes tentacules !",
  "rescue.ondine":
    "Merci, Constantine ! Pour tenir le coup,\nje comptais les vagues. La prochaine,\non la prend ensemble ?",
  sanctuaryHint: "WASD/ZQSD : bouger · Brèche : entrer · C : compagnons · M : son",
  // Map
  mapTitle: "Compagnons",
  mapLoot: "Butin au Sanctuaire : {seve} Sève · {eclat} Éclats purifiés",
  mapHint: "← → : parcourir · Entrée : choisir · C : Sanctuaire",
  locked: "À libérer",
  companionActive: "Avec toi ✓",
  companionChoose: "Choisir",
  companionSaveFailed: "Choix non sauvegardé · C : Sanctuaire",
  freed: "Libéré ✓",
  resumeHeartShort: "Reprise au Cœur",
  reconquer: "À reconquérir",
  // touch buttons
  swapSanctuary: "Sanctuaire",
  swapMap: "Compagnons",
  fullscreen: "Plein écran",
  exitFullscreen: "Quitter",
  leaveFullscreen: "Quitter le plein écran",
  leaveArena: "Quitter l’arène",
  exitGame: "Quitter le jeu",
  paused: "Pause",
  resume: "Reprendre",
  musicVolume: "Musique",
  sfxVolume: "Effets",
  // HUD
  hudLine: "{territory} · {label}   Sève {seve}   Éclats {eclat}",
  hudClick: "clic",
  hudHint: "ZQSD : bouger · clic : tirer · Espace : assaut · M : son",
  // waves
  resumeAt: "{name}\nReprise à la vague {wave}",
  resumeHeart: "{name}\nReprise au Cœur",
  wave: "Vague {wave}",
  waveOf: "Vague {wave}/{waves}",
  lastWave: "Vague de libération !",
  waveCleared: "Vague {wave} purifiée !",
  roomCleared: "Salle purifiée !",
  roomLastPush: "Dernière poussée !\nPurifie les derniers ennemis.",
  checkpoint: "Palier sauvegardé.",
  checkpointTrial: "Palier atteint.",
  checkpointFailed: "Impossible de sauvegarder le palier.",
  roomEntree: "Entrée",
  roomCombat: "Combat",
  roomTresor: "Trésor",
  roomPrison: "Prison",
  roomElite: "Élite",
  roomCoeur: "Cœur",
  "free.goudron": "Le Marais de Goudron est libre !\nÉcoute... les grenouilles chantent à nouveau.",
  "free.brumes": "Les Plaines Brumeuses sont libres !\nLe vent rapporte le parfum du trèfle.",
  "free.cendres": "Les Mines de Cendres sont libres !\nUne fougère se déplie au fond du puits.",
  "free.rouille": "Le Port Rouillé est libre !\nSous les pontons, les poissons sont de retour.",
  unlocks: "Nouveau territoire : {name}",
  assault: "Assaut d'équipe !",
  // game over
  playerDown: "Constantine est à bout de forces...",
  seedOut: "La Graine-Lumière s'est éteinte...",
  gameOver: "{msg}\nOn garde 50 % du butin.\n{key} : reprendre à la vague {wave}",
  levelOver: "{msg}\nOn garde 50 % du butin.\n{key} : réessayer",
  tapScreen: "Touche l'écran",
  // buffs and pickups
  buffRayon: "Rayon",
  buffBrise: "Brise",
  buffShield: "Protégé",
  buffInverted: "Commandes inversées !",
  pickSeve: "+1 Sève",
  pickEclat: "+1 Éclat purifié",
  pickRosee: "Rosée : soins !",
  pickRayon: "Rayon : dégâts x2 !",
  pickBrise: "Brise : vitesse !",
};

export type TextKey = keyof typeof FR;

const EN: Record<TextKey, string> = {
  langToggle: "L: Language EN",
  sanctuaryTitle: "The Sanctuaire",
  motherTree: "The Mother Tree",
  treeCall:
    "Constantine... Four friends once slept curled up\namong my roots. Now my beloved companions\nare prisoners in the Faille Noire.",
  treeQuest:
    "Will you defeat the Oil Troll's allies\nand bring my companions home?\nLook for Sol in the Marais de Goudron, up and left.",
  treeNext: "Press Enter or tap to listen →",
  treeAccept: "Press Enter or tap: I'll bring them home!",
  changeCompanion: "C: switch",
  sol: "+15% fire rate\nBite and solar flare",
  methis: "Heal every 5s\nClaws and shield",
  tiede: "Every 5th shot hits x2\nEarth clods and traps",
  ondine: "+15% move speed\nWater jet and tidal wave",
  rescued: "{name} is free!\nChoose your companion in the Sanctuaire.",
  rescueContinue: "Press Enter or tap to continue →",
  "rescue.sol":
    "Thank you, Constantine! Can you smell that?\nIt's the Mother Tree's leaves!\nI could find my way back to her with my eyes shut!",
  "rescue.methis":
    "Thank you, Constantine. I owe you one of my nine lives.\nIf you ever need me, I'll be there.\nEven at nap time.",
  "rescue.tiede":
    "Thanks, Constantine! I was digging toward you.\nOne more scoop and I'd have popped up\nright under your tentacles!",
  "rescue.ondine":
    "Thank you, Constantine! I counted waves\nto keep my spirits up. Want to ride\nthe next one together?",
  sanctuaryHint: "WASD/ZQSD: move · Brèche: enter · C: companions · M: sound",
  mapTitle: "Companions",
  mapLoot: "Loot at the Sanctuaire: {seve} Sève · {eclat} purified Éclats",
  mapHint: "← →: browse · Enter: choose · C: Sanctuaire",
  locked: "Rescue first",
  companionActive: "With you ✓",
  companionChoose: "Choose",
  companionSaveFailed: "Could not save choice · C: Sanctuaire",
  freed: "Freed ✓",
  resumeHeartShort: "Resume at the Heart",
  reconquer: "To reclaim",
  swapSanctuary: "Sanctuaire",
  swapMap: "Companions",
  fullscreen: "Fullscreen",
  exitFullscreen: "Exit",
  leaveFullscreen: "Exit fullscreen",
  leaveArena: "Leave the arena",
  exitGame: "Exit game",
  paused: "Paused",
  resume: "Resume",
  musicVolume: "Music",
  sfxVolume: "Effects",
  hudLine: "{territory} · {label}   Sève {seve}   Éclats {eclat}",
  hudClick: "LMB",
  hudHint: "WASD: move · click: shoot · Space: assault · M: sound",
  resumeAt: "{name}\nResuming at wave {wave}",
  resumeHeart: "{name}\nResume at the Heart",
  wave: "Wave {wave}",
  waveOf: "Wave {wave}/{waves}",
  lastWave: "Liberation wave!",
  waveCleared: "Wave {wave} purified!",
  roomCleared: "Room purified!",
  roomLastPush: "Final push!\nPurify the remaining enemies.",
  checkpoint: "Checkpoint saved.",
  checkpointTrial: "Checkpoint reached.",
  checkpointFailed: "Could not save checkpoint.",
  roomEntree: "Entrance",
  roomCombat: "Fight",
  roomTresor: "Treasure",
  roomPrison: "Prison",
  roomElite: "Elite",
  roomCoeur: "Heart",
  "free.goudron": "Marais de Goudron is free!\nListen... the frogs are singing again.",
  "free.brumes": "Plaines Brumeuses are free!\nThe wind carries the scent of clover again.",
  "free.cendres": "Mines de Cendres are free!\nA fern unfurls at the bottom of the shaft.",
  "free.rouille": "Port Rouillé is free!\nBeneath the docks, the fish are back.",
  unlocks: "New territory: {name}",
  assault: "Team assault!",
  playerDown: "Constantine is worn out...",
  seedOut: "The Graine-Lumière went out...",
  gameOver: "{msg}\nYou keep 50% of the loot.\n{key}: resume at wave {wave}",
  levelOver: "{msg}\nYou keep 50% of the loot.\n{key}: try again",
  tapScreen: "Tap the screen",
  buffRayon: "Ray",
  buffBrise: "Breeze",
  buffShield: "Shielded",
  buffInverted: "Controls reversed!",
  pickSeve: "+1 Sève",
  pickEclat: "+1 purified Éclat",
  pickRosee: "Dew: healing!",
  pickRayon: "Ray: double damage!",
  pickBrise: "Breeze: speed!",
};

const TABLES: Record<Lang, Record<TextKey, string>> = { fr: FR, en: EN };

/** The interface text for `key` in the current language, with `{name}` placeholders filled. */
export function tr(key: TextKey, vars?: Record<string, string | number>): string {
  const s = TABLES[current][key];
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => String(vars[k] ?? m)) : s;
}
