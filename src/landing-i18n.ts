import { getLang, setLang, type Lang } from "./i18n";

// The landing page is written in French in index.html. Elements marked `data-i18n` (their
// content), `data-i18n-alt` and `data-i18n-content` (those attributes) are looked up here
// by their French text, whitespace collapsed. The setting's names stay French.

const EN: Record<string, string> = {
  // <head>
  "Constantine et le Sanctuaire Vivant": "Constantine and the Living Sanctuary",
  "Incarnez un petit poulpe courageux, rebâtissez un village autosuffisant avec l’aide de Mère Nature et repoussez les armées fossiles du Troll du Pétrole.":
    "Play a brave little octopus, rebuild a self-sufficient village with Mother Nature’s help and drive back the Oil Troll’s fossil armies.",

  // hero
  "Huit bras, une planète à réparer.": "Eight arms, one planet to fix.",
  'Constantine et le Sanctuaire <span class="accent-pink">Vivant</span>':
    'Constantine and the <span class="accent-pink">Living</span> Sanctuary',
  "Incarnez un petit poulpe courageux ! Rebâtissez un village autosuffisant avec l’aide de Mère Nature et repoussez les armées fossiles du Troll du Pétrole.":
    "Play a brave little octopus! Rebuild a self-sufficient village with Mother Nature’s help and drive back the Oil Troll’s fossil armies.",
  "Jouer maintenant": "Play now",
  "Sur iPhone, pour jouer en plein écran : touchez Partager, puis « Sur l’écran d’accueil ».":
    "On iPhone, to play fullscreen: tap Share, then “Add to Home Screen”.",
  "Capture du jeu : Constantine et ses compagnons face au Grand Gluant dans le Marais de Goudron":
    "Game screenshot: Constantine and friends facing the Grand Gluant in the Marais de Goudron",
  "Marais de Goudron · Vague 10": "Marais de Goudron · Wave 10",
  "Constantine, le petit poulpe rose": "Constantine, the little pink octopus",

  // story
  "Capture du jeu : la carte de la Faille Noire et ses quatre territoires":
    "Game screenshot: the map of the Faille Noire and its four territories",
  "L’histoire": "The story",
  "Verdélia vivait au rythme du soleil, du vent et des marées. Puis Uranium, la Terreur Atomique, est tombé du ciel et a terrassé Constantine. Sa chute a ouvert la Faille Noire, par où le Troll du Pétrole est remonté. Il ne reste à Mère Nature qu’une branche verte.":
    "Verdélia lived by the rhythm of the sun, the wind and the tides. Then Uranium, the Atomic Terror, fell from the sky and struck Constantine down. Its fall opened the Faille Noire, and the Oil Troll climbed back up through it. Mother Nature has only one green branch left.",
  "Constantine a huit bras et un village à rebâtir : repousser les armées fossiles de Mazoutor dans la Faille Noire, rapporter des ressources, agrandir le Sanctuaire, puis repartir avec plus de force. Les champion·nes fossiles vaincu·es sont purifié·es et deviennent ses compagnon·nes.":
    "Constantine has eight arms and a village to rebuild: drive Mazoutor’s fossil armies back into the Faille Noire, bring resources home, grow the Sanctuaire, then head out again stronger. Defeated fossil champions are purified and become companions.",
  "Quand le village couvre seul ses besoins, de jour comme de nuit, Uranium revient, attiré par sa lumière. Le dernier combat a lieu là où tout a commencé.":
    "Once the village meets its own needs, day and night, Uranium returns, drawn by its light. The final battle takes place where it all began.",

  // features
  "Stratégie &amp; combat": "Strategy &amp; combat",
  "Ce qui vous attend": "What awaits you",
  "Capture du jeu : le Sanctuaire, le village à faire renaître":
    "Game screenshot: the Sanctuaire, the village to bring back to life",
  "Le Sanctuaire": "The Sanctuaire",
  "Faites renaître votre village": "Bring your village back to life",
  "Bâtissez un village 100 % autosuffisant et générez vos propres ressources. Pilotez votre réseau énergétique en temps réel pour prospérer.":
    "Build a 100% self-sufficient village and generate your own resources. Run your energy grid in real time to thrive.",
  "Capture du jeu : un combat contre la Bulle-Mère dans les Plaines Brumeuses":
    "Game screenshot: a fight against the Bulle-Mère in the Plaines Brumeuses",
  "Repoussez les armées fossiles et purifiez vos ennemis":
    "Drive back the fossil armies and purify your enemies",
  "Chaque nuit, repoussez des vagues d’ennemis fossiles grâce à des pouvoirs spéciaux ! Débloquez des capacités naturelles dévastatrices pour protéger votre sanctuaire.":
    "Every night, push back waves of fossil enemies with special powers! Unlock devastating natural abilities to protect your sanctuary.",
  "Capture du jeu : le Port Rouillé, plongé dans le noir":
    "Game screenshot: the Port Rouillé, plunged into darkness",
  "Port Rouillé, la nuit": "Port Rouillé, at night",
  "Survivez aux nuits de tempête": "Survive the stormy nights",
  "Tempête, sable, calme plat, inondation, incendie : la nuit met votre village à l’épreuve. Blandine vous prévient la veille. Variez vos sources d’énergie et stockez le soleil du jour pour tenir jusqu’au matin.":
    "Storm, sand, dead calm, flood, fire: the night puts your village to the test. Blandine warns you the day before. Mix your energy sources and store the daytime sun to last until morning.",
  "Unissez vos forces à celles de Mère Nature pour libérer la planète des énergies fossiles !":
    "Join forces with Mother Nature to free the planet from fossil fuels!",

  // territories
  "Quatre territoires, quatre ambiances": "Four territories, four atmospheres",
  "Chaque arène de la Faille Noire porte la marque de l’énergie fossile qui l’occupe. Vingt vagues, un mini-boss, un champion à purifier, et le territoire est libéré.":
    "Each arena of the Faille Noire bears the mark of the fossil fuel that holds it. Twenty waves, a mini-boss, a champion to purify, and the territory is free.",
  "Capture : le Marais de Goudron": "Screenshot: the Marais de Goudron",
  "Pétrole · le Grand Gluant": "Oil · the Grand Gluant",
  "Un marécage noir et poisseux, sous des torches vacillantes.":
    "A black, sticky swamp under flickering torches.",
  "Capture : les Plaines Brumeuses": "Screenshot: the Plaines Brumeuses",
  "Gaz · la Bulle-Mère": "Gas · the Bulle-Mère",
  "Des prairies fanées, noyées sous une brume épaisse.": "Faded meadows drowned in a thick haze.",
  "Capture : les Mines de Cendres": "Screenshot: the Mines de Cendres",
  "Charbon · le Mineur de Cendres": "Coal · the Mineur de Cendres",
  "Des galeries brûlantes, où la suie flotte dans l’air.":
    "Scorching tunnels where soot hangs in the air.",
  "Capture : le Port Rouillé": "Screenshot: the Port Rouillé",
  "Huile · la Chaudière Folle": "Fuel oil · the Chaudière Folle",
  "Des quais rongés de rouille, au grondement des chaudières.":
    "Rust-eaten docks, rumbling with boilers.",

  // arms
  "Huit bras, huit outils": "Eight arms, eight tools",
  "Un poulpe-jardinier sait tout faire en même temps : planter, réparer et défendre.":
    "A gardener octopus can do it all at once: plant, repair and defend.",
  "Plantez à distance et tirez en pleine vague.": "Plant from afar and shoot mid-wave.",
  "Les cultures poussent plus vite, vos alliés guérissent.": "Crops grow faster, your allies heal.",
  "Réparez le village et posez des tourelles de lierre.":
    "Repair the village and set up ivy turrets.",
  "Protégez un bâtiment la nuit et bloquez les coups.":
    "Protect a building at night and block blows.",
  "Éclairez les zones sombres, faites fondre le goudron.": "Light up dark areas, melt the tar.",
  "Relancez les moulins, repoussez les ennemis.": "Restart the windmills, push enemies back.",
  "Évacuez les inondations, immobilisez un groupe d’ennemis.":
    "Drain floods, pin down a group of enemies.",
  "Cœur de Mère Nature": "Heart of Mother Nature",
  "Bénissez tout le village et purifiez vos ennemis.":
    "Bless the whole village and purify your enemies.",

  // companions
  "Les méchant·es ne meurent pas : on les purifie": "Villains don’t die: they get purified",
  "Chaque champion·ne fossile vaincu·e devient un·e compagnon·ne fidèle, au village comme au combat.":
    "Every defeated fossil champion becomes a loyal companion, in the village and in battle.",
  "Sol, le Chien Soleil": "Sol, the Sun Dog",
  "Ancien Grand Gluant, né du pétrole": "Once the Grand Gluant, born of oil",
  "Booste vos Fleurs-Soleil et fonce sur les ennemis.":
    "Boosts your Fleurs-Soleil and charges at enemies.",
  "Méthis, le Chat Biométhane": "Méthis, the Biomethane Cat",
  "Ancienne Bulle-Mère, née du gaz": "Once the Bulle-Mère, born of gas",
  "Transforme les déchets en énergie et soigne en ronronnant.":
    "Turns waste into energy and heals by purring.",
  "Tiède, la Taupe Géothermale": "Tiède, the Geothermal Mole",
  "Ancien Mineur de Cendres, né du charbon": "Once the Mineur de Cendres, born of coal",
  "Chauffe vos serres et creuse sous les ennemis.":
    "Heats your greenhouses and digs under enemies.",
  "Ondine, la Loutre des Marées": "Ondine, the Tide Otter",
  "Ancienne Chaudière Folle, née de l’huile": "Once the Chaudière Folle, born of fuel oil",
  "Fait tourner les Roues des Marées et renverse les ennemis.":
    "Spins the Tide Wheels and knocks enemies over.",

  // villagers
  "Les habitant·es du Sanctuaire": "The people of the Sanctuaire",
  "Chaque habitant·e sauvé·e s’installe au village, ouvre un bâtiment et vous parle à la première personne.":
    "Every villager you save settles in the village, opens a building and talks to you in their own voice.",
  "Narratrice et guide": "Narrator and guide",
  "Il ne me reste qu’une branche. Mais huit bras vont me prêter main-forte. Et toi, tu as le temps.":
    "I only have one branch left. But eight arms are going to lend me a hand. And you, you have time.",
  "Blandine l’Hirondelle": "Blandine the Swallow",
  "Prévient des catastrophes": "Warns of disasters",
  "Je vole partout, je vois tout, et je te préviens toujours avant l’orage.":
    "I fly everywhere, I see everything, and I always warn you before the storm.",
  "Greg Jackson, l’Énergéticien": "Greg Jackson, the Energy Expert",
  "Ouvre l’Atelier des Énergies": "Opens the Energy Workshop",
  "Je suis sûr qu’on peut faire tourner tout un village avec le vent et le soleil.":
    "I’m sure we can run a whole village on wind and sun.",
  "Zizou, le Champion du Pré": "Zizou, the Meadow Champion",
  "Ouvre le Terrain d’entraînement": "Opens the Training Ground",
  "Sur le terrain comme dans la Faille, on gagne en équipe.":
    "On the pitch as in the Faille, we win as a team.",
  "Céline Stein, la Tisseuse de Réseaux": "Céline Stein, the Grid Weaver",
  "Relie les bâtiments": "Links the buildings",
  "Un réseau, c’est comme une famille : quand chacun partage, personne ne manque de rien.":
    "A grid is like a family: when everyone shares, nobody goes without.",
  "Céline Dion, la Voix des Marées": "Céline Dion, the Voice of the Tides",
  "Calme les tempêtes": "Calms the storms",
  "Tant que ce phare brillera, ma voix portera jusqu’au large.":
    "As long as this lighthouse shines, my voice will carry out to sea.",

  // real energy
  "Apprendre en jouant": "Learn as you play",
  "Le saviez-vous ?": "Did you know?",
  "Chaque élément du jeu correspond à une vraie solution énergétique. Le Grimoire de Mère Nature vous la fait découvrir, sans jamais interrompre la partie.":
    "Every element of the game matches a real energy solution. Mother Nature’s Grimoire introduces it to you, without ever interrupting play.",
  "Panneau solaire : le jour seulement": "Solar panel: daytime only",
  "Éolienne : arrêt par calme plat": "Wind turbine: stops when the wind drops",
  "Batterie : le jour tient la nuit": "Battery: the day carries the night",

  // FAQ
  "Questions fréquentes": "Frequently asked questions",
  "Est-ce gratuit ?": "Is it free?",
  "Oui. Le jeu est gratuit et ne propose aucun achat.":
    "Yes. The game is free and has no purchases.",
  "Sur quoi puis-je jouer ?": "What can I play on?",
  "Dans votre navigateur, depuis un simple lien, sur ordinateur et sur mobile (en mode paysage).":
    "In your browser, from a simple link, on computer and on mobile (in landscape).",
  "Combien de temps dure l’aventure ?": "How long is the adventure?",
  "Environ 5 h de jeu actif, réparties sur une dizaine de jours : les chantiers avancent en temps réel, même jeu fermé. Chaque session dure 15 à 30 minutes.":
    "About 5 hours of active play, spread over ten days or so: building work goes on in real time, even with the game closed. Each session lasts 15 to 30 minutes.",
  "Ma partie est-elle sauvegardée ?": "Is my game saved?",
  "[À définir : sauvegarde dans le navigateur seulement, ou avec un compte pour passer de l’ordinateur au mobile ?]":
    "[To be decided: saved in the browser only, or with an account to switch between computer and mobile?]",

  // closing
  "Constantine en transat, avec des lunettes de soleil":
    "Constantine in a deckchair, wearing sunglasses",
  "Prêt·e à rebâtir Verdélia ?": "Ready to rebuild Verdélia?",
  "Un village à faire renaître, un Troll à rendormir, un titan à apaiser. Constantine n’attend que vous.":
    "A village to revive, a Troll to put back to sleep, a titan to soothe. Constantine is waiting for you.",
  "Gratuit · Sans achat · Ordinateur et mobile · Tous publics":
    "Free · No purchases · Computer and mobile · All ages",
  "Mentions légales · Crédits · octopusenergy.fr · Hackathon Octopus Energy France":
    "Legal notice · Credits · octopusenergy.fr · Octopus Energy France Hackathon",
};

const TABLES: Record<Lang, Record<string, string> | null> = { fr: null, en: EN };

const norm = (s: string): string => s.replace(/\s+/g, " ").trim();

/** Each translatable spot, with its French original read once from the page. */
interface Spot {
  read: () => string;
  write: (s: string) => void;
  fr: string;
}

const spots: Spot[] = [];

function addSpot(read: () => string, write: (s: string) => void): void {
  spots.push({ read, write, fr: norm(read()) });
}

for (const el of document.querySelectorAll<HTMLElement>("[data-i18n]"))
  // the table is ours and constant, so markup like the title's accent span is kept
  addSpot(
    () => el.innerHTML,
    (s) => (el.innerHTML = s),
  );
for (const el of document.querySelectorAll<HTMLImageElement>("[data-i18n-alt]"))
  addSpot(
    () => el.alt,
    (s) => (el.alt = s),
  );
for (const el of document.querySelectorAll<HTMLMetaElement>("[data-i18n-content]"))
  addSpot(
    () => el.content,
    (s) => (el.content = s),
  );

if (import.meta.env.DEV) {
  const missing = spots.filter((s) => !(s.fr in EN)).map((s) => s.fr);
  if (missing.length) console.warn("Landing page text with no English translation:", missing);
}

const buttons = document.querySelectorAll<HTMLButtonElement>("button[data-lang]");

function apply(lang: Lang): void {
  const table = TABLES[lang];
  for (const s of spots) s.write(table?.[s.fr] ?? s.fr);
  for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
}

for (const b of buttons)
  b.addEventListener("click", () => {
    const lang = b.dataset.lang === "en" ? "en" : "fr";
    setLang(lang);
    apply(lang);
  });

apply(getLang());
