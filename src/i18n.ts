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
// territories, arms and companions) stay French in both languages.
const FR = {
  langToggle: "L : Langue FR",
  // Sanctuary
  sanctuaryTitle: "Le Sanctuaire",
  sanctuaryHint:
    "WASD/ZQSD : bouger · Brèche : entrer dans un territoire · T : Arbre-Mère · M : son · TAB : carte",
  sealed: "Scellée",
  sealedAfter: "Scellée : libère d'abord {name}",
  // Map
  mapTitle: "La Faille Noire",
  mapLoot: "Butin au Sanctuaire : {seve} Sève · {eclat} Éclats purifiés",
  mapHint: "← → : choisir · Entrée : entrer dans la Faille · TAB : Sanctuaire",
  locked: "Verrouillé",
  freed: "Libéré ✓",
  resumeWave: "Reprise vague {wave}/{waves}",
  resumeHeartShort: "Reprise au Cœur",
  reconquer: "À reconquérir",
  // touch buttons
  swapSanctuary: "Sanctuaire",
  swapMap: "Faille Noire",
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
  hudLine: "{territory} · Vague {wave}/{waves}   Sève {seve}   Éclats {eclat}",
  hudOrder: "Consigne : {order}",
  hudClick: "clic",
  hudHint:
    "ZQSD : bouger · clic : tirer · 1-6 : outils · Espace : assaut · C : consigne · M : son · TAB : Sanctuaire",
  orderFollow: "Suis-moi",
  orderProtect: "Protège la Graine",
  orderAttack: "Attaque",
  // waves
  resumeAt: "{name}\nReprise à la vague {wave}",
  resumeHeart: "{name}\nReprise au Cœur",
  wave: "Vague {wave}",
  waveOf: "Vague {wave}/{waves}",
  lastWave: "Vague de libération !",
  waveCleared: "Vague {wave} purifiée !",
  palier: "Palier ! Vague {wave} purifiée.",
  palierGoOn: "Continuer (Entrée)",
  palierGoHome: "Rentrer au Sanctuaire (Échap)",
  roomCleared: "Salle purifiée !",
  checkpoint: "Palier ! Le chemin du Cœur est ouvert.",
  roomEntree: "Entrée",
  roomCombat: "Combat",
  roomTresor: "Trésor",
  roomPrison: "Prison",
  roomElite: "Élite",
  roomCoeur: "Cœur",
  liberated: "{name} libéré !",
  unlocks: "Nouveau territoire : {name}\nNouveaux bras : {tools}",
  assault: "Assaut d'équipe !",
  // game over
  playerDown: "Constantine est à bout de forces...",
  seedOut: "La Graine-Lumière s'est éteinte...",
  gameOver: "{msg}\nOn garde 50 % du butin.\n{key} : reprendre à la vague {wave}",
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
  sanctuaryHint:
    "WASD/ZQSD: move · Brèche: enter a territory · T: Mother Tree · M: sound · TAB: map",
  sealed: "Sealed",
  sealedAfter: "Sealed: free {name} first",
  mapTitle: "La Faille Noire",
  mapLoot: "Loot at the Sanctuaire: {seve} Sève · {eclat} purified Éclats",
  mapHint: "← →: choose · Enter: go into the Faille · TAB: Sanctuaire",
  locked: "Locked",
  freed: "Freed ✓",
  resumeWave: "Resume at wave {wave}/{waves}",
  resumeHeartShort: "Resume at the Heart",
  reconquer: "To reclaim",
  swapSanctuary: "Sanctuaire",
  swapMap: "Faille Noire",
  fullscreen: "Fullscreen",
  exitFullscreen: "Exit",
  leaveFullscreen: "Exit fullscreen",
  leaveArena: "Leave the arena",
  exitGame: "Exit game",
  paused: "Paused",
  resume: "Resume",
  musicVolume: "Music",
  sfxVolume: "Effects",
  hudLine: "{territory} · Wave {wave}/{waves}   Sève {seve}   Éclats {eclat}",
  hudOrder: "Order: {order}",
  hudClick: "LMB",
  hudHint:
    "WASD: move · click: shoot · 1-6: tools · Space: assault · C: order · M: sound · TAB: Sanctuaire",
  orderFollow: "Follow me",
  orderProtect: "Guard the Seed",
  orderAttack: "Attack",
  resumeAt: "{name}\nResuming at wave {wave}",
  resumeHeart: "{name}\nResume at the Heart",
  wave: "Wave {wave}",
  waveOf: "Wave {wave}/{waves}",
  lastWave: "Liberation wave!",
  waveCleared: "Wave {wave} purified!",
  palier: "Milestone! Wave {wave} purified.",
  palierGoOn: "Keep going (Enter)",
  palierGoHome: "Back to the Sanctuaire (Esc)",
  roomCleared: "Room purified!",
  checkpoint: "Checkpoint! The way to the Heart is open.",
  roomEntree: "Entrance",
  roomCombat: "Fight",
  roomTresor: "Treasure",
  roomPrison: "Prison",
  roomElite: "Elite",
  roomCoeur: "Heart",
  liberated: "{name} freed!",
  unlocks: "New territory: {name}\nNew arms: {tools}",
  assault: "Team assault!",
  playerDown: "Constantine is worn out...",
  seedOut: "The Graine-Lumière went out...",
  gameOver: "{msg}\nYou keep 50% of the loot.\n{key}: resume at wave {wave}",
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
