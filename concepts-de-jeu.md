# Constantine et le Sanctuaire Vivant : systèmes de jeu

> Document de référence pour l'équipe (journée produit, 17/12/2026).
> **Source de vérité : le code** `jeu/constantine.html` (version du 17/12, ~14h30). Tous les chiffres ci-dessous sont lus dans le code, pas dans le scénario.
> Les écarts avec le scénario PDF de Cédric (« Constantine et le Sanctuaire Vivant — scénario ») sont regroupés à la fin, section 15.
>
> Notations : `l` = niveau, `t` = numéro du territoire (0 = prologue … 5 = Raffinerie), `acte` = progression de la partie (0 au départ, +1 par territoire libéré).

---

## Sommaire

1. Boucle de jeu
2. Ressources
3. Talents (menu T, onglets Arène / Village)
4. Bénédictions d'expédition (arène)
5. Bénédiction du jour
6. Outils (les huit bras) et la Forge
7. Bâtiments, chantiers et améliorations
8. Jauges d'autosuffisance et production
9. Arbre-Mère, rangs et actes
10. Compagnons
11. Habitants et artisans
12. Nuits et catastrophes
13. Arène : vagues, mobs, élites, boss
14. Fin de partie, renaissance, succès, mode admin
15. Écarts avec le scénario

---

## 1. Boucle de jeu

1. **Faille Noire (arène)** : Constantine défend la Graine-Lumière contre des vagues de mobs fossiles. Il ramasse Sève, Éclats et Graines.
2. **Sanctuaire (village)** : il dépense ce butin pour construire et améliorer des bâtiments (chantiers en temps réel) et forger ses outils.
3. Le village produit de la Sève en continu (même jeu fermé, 8 h max) et des Friandises pour les compagnons.
4. La nuit (heure réelle), des catastrophes abîment le village ; les défenses et les compagnons les parent.
5. Chaque territoire libéré fait avancer d'un **acte** : un compagnon, un habitant, un stade de l'Arbre-Mère, de nouveaux bâtiments et outils.
6. Après Mazoutor et les 4 jauges à 100 % : victoire, mode libre, Échos de la Faille et **nouveau cycle héroïque**.

Sauvegarde automatique dans le navigateur (`localStorage`, clé `constantine-save-v1`).

---

## 2. Ressources

| Ressource           | D'où elle vient                                                                                                           | À quoi elle sert                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **Sève**            | Mobs et boss en arène, bonus de victoire, production passive du village, récoltes, parade des catastrophes                | Construire, améliorer, réparer, forger, planter les défenses                         |
| **Éclats purifiés** | Mini-boss (3), champions (5), mobs des vagues renforcées (12 % de chance), victoire de territoire (+3), poisson rare (+2) | Améliorations de bâtiments, outils de niveau 2+, certains bâtiments                  |
| **Graines**         | Champions (2 + rang Cultivateur), victoire de territoire (+2, +1 au prologue), Blandine (+1 par nuit)                     | Bâtiments de culture, améliorations des bâtiments qui en coûtaient, défenses de nuit |
| **Friandises** 🍯   | Production passive (verger, ruche, lavande, ponton), récolte, pêche                                                       | Faire évoluer les compagnons                                                         |

Départ d'une partie : 30 Sève, 0 Éclat, 3 Graines.

---

## 3. Talents (menu « Talents », touche T)

Un seul menu avec deux onglets : **⚔ Arène** et **⌂ Village**. Il regroupe les compétences, les outils, les bénédictions, les compagnons, les habitants et les défenses.

### Points de compétence

| Source                                                                   | Points |
| ------------------------------------------------------------------------ | ------ |
| Atteindre la vague 5 d'un territoire (1 fois par territoire, « palier ») | +1     |
| Libérer un territoire pour la première fois                              | +1     |
| Sauver un habitant majeur (1 par territoire)                             | +1     |
| Nouveau cycle héroïque                                                   | +3     |

Les compétences sont **permanentes** et conservées à chaque nouveau cycle. 6 compétences, **5 rangs max** chacune, 1 point par rang.

### Onglet Arène

| Compétence             | Effet par rang                                                                                                               | Au rang 5                |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| **Gardien**            | Dégâts et soins +10 %, pause entre vagues +0,3 s (le texte affiché dit +1 s)                                                 | +50 %, pause 3,5 s       |
| **Nageur Vif**         | Vitesse +6 %, recharge de la roulade −8 %                                                                                    | +30 %, −40 %             |
| **Élu de Mère Nature** | Rang 1 : 4 bénédictions proposées au lieu de 3. Chaque rang : +3 % de chance qu'un mob normal lâche un coffre de bénédiction | 4 choix, 15 % de coffres |

### Onglet Village

| Compétence      | Effet par rang                                                                               | Au rang 5         |
| --------------- | -------------------------------------------------------------------------------------------- | ----------------- |
| **Cultivateur** | Production +10 % (jauges et Sève/min), +1 graine par champion                                | +50 %, +5 graines |
| **Bâtisseur**   | Constructions −8 % de Sève, 10 % de chance par bâtiment touché de résister à une catastrophe | −40 %, 50 %       |
| **Veilleur**    | 12 % de chance de parer une catastrophe sans défense, avec la récompense                     | 60 %              |

---

## 4. Bénédictions d'expédition (arène)

Pouvoirs temporaires, perdus à la fin de l'expédition (façon roguelite).

**Quand ?**

- Après chaque vague repoussée : choix **1 parmi 3** (1 parmi 4 avec Élu de Mère Nature rang 1).
- Dans les **coffres de Mère Nature**, lâchés par : toutes les élites, tous les mini-boss, et 3 %/rang d'Élu sur les mobs normaux.
- Le tirage exclut les bénédictions déjà au max.

| #   | Bénédiction          | Effet par cumul                                                    | Max |
| --- | -------------------- | ------------------------------------------------------------------ | --- |
| 1   | Tir en éventail      | +2 graines par tir                                                 | 3   |
| 2   | Graines perforantes  | Traverse 1 ennemi de plus                                          | 3   |
| 3   | Graines explosives   | Éclat de pollen à l'impact : 50 % des dégâts, rayon 16 + 6/cumul   | 2   |
| 4   | Ricochet             | Chaque graine rebondit vers un autre ennemi                        | 2   |
| 5   | Bras agiles          | Cadence de tir +30 % (intervalle ×0,77)                            | 4   |
| 6   | Sève concentrée      | Dégâts ×1,35 (multiplicatif)                                       | 4   |
| 7   | Chaîne solaire       | Tous les 6 tirs, un éclair touche 2 + cumul ennemis (×3 dégâts)    | 2   |
| 8   | Racines              | 15 % de chance par cumul d'immobiliser 1 s                         | 3   |
| 9   | Orbite de pétales    | 2 pétales/cumul autour de Constantine (8 dégâts, ×Sève concentrée) | 3   |
| 10  | Roulade pollinisante | Roulade qui explose (×2,5 dégâts, rayon 34) et recharge −30 %      | 2   |
| 11  | Sève vivante         | Chaque purification rend 2 PV                                      | 3   |
| 12  | Écorce épaisse       | +30 PV max et soin complet                                         | 3   |
| 13  | Graine épineuse      | Graine-Lumière +60 PV, pique 15 dégâts les attaquants              | 2   |
| 14  | Mains de fée         | Recharge des outils −30 %                                          | 2   |
| 15  | Récolte abondante    | Sève ramassée +60 %                                                | 2   |

**Bonus au sol** (toutes les 10 à 15 s, 10 s pour les ramasser) : Rosée (+20 PV), Rayon (dégâts ×2 pendant 8 s), Brise (vitesse ×1,4 pendant 8 s).

---

## 5. Bénédiction du jour

À choisir auprès de Mère Nature, **une fois par jour réel** (proposée au lancement si pas encore choisie).

| Bénédiction     | En arène              | Au village                          |
| --------------- | --------------------- | ----------------------------------- |
| Pluie douce     | Régénération 0,8 PV/s | Tous les bâtiments Nourriture +20 % |
| Vent favorable  | Vitesse +15 %         | Moulins-Chanteurs +20 %             |
| Soleil généreux | Dégâts +15 %          | Fleurs-Soleil +20 %                 |

---

## 6. Outils (les huit bras) et la Forge

Clic = Lance-Graines ; touches **1 à 7** (AZERTY &, é, ", ', (, -, è acceptées). Roulade : Espace ou Maj.

| Bras | Outil               | Débloqué                     | Recharge niv. 1      | Effet en arène (selon niveau `l`)                                                                                     |
| ---- | ------------------- | ---------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Clic | Lance-Graines       | Départ (niv. 1)              | Tir toutes les 0,3 s | Dégâts 6 × (1 + 25 % par niveau au-dessus de 1). +1 graine par tir au niv. 3, +1 au niv. 5                            |
| 1    | Arrosoir de Pluie   | Départ (niv. 1)              | 12 s                 | Soigne Constantine de 18 + 8×l, la Graine de 1,2× ça, et les tourelles                                                |
| 2    | Clé des Fées        | Acte 1                       | 14 s                 | Tourelle de lierre : 40 PV, dure 16 + 3×l s, tire toutes les 0,6 s pour 4 + 2×l, portée 130. Max 1 + l/2 tourelles    |
| 3    | Bouclier-Feuille    | Acte 1                       | 12 s                 | Bloque tous les coups pendant 2,5 + 0,5×l s                                                                           |
| 4    | Lanterne Solaire    | Acte 2                       | 10 s                 | Rayon de 1,2 s, 40 + 15×l dégâts/s, double contre les Visqueux, efface les traînées de goudron                        |
| 5    | Souffle-Vent        | Acte 2                       | 8 s                  | Rayon 70 + 10×l : 5 + 3×l dégâts, repousse les mobs (pas les boss), efface les projectiles                            |
| 6    | Filet des Marées    | Acte 3                       | 12 s                 | Zone sous le curseur, rayon 34 + 4×l, immobilise 2 + 0,5×l s (×0,4 sur les boss)                                      |
| 7    | Cœur de Mère Nature | Acte 4 (ou phase 3 du Troll) | Jauge verte à 100    | Purifie tous les mobs normaux à l'écran, 120 × (1 + 0,2×l) aux boss, efface projectiles et traînées. Rendort Mazoutor |

- **Recharge** : −8 % par niveau au-dessus de 1, puis ×0,7 par cumul de « Mains de fée ».
- **Jauge du Cœur** : +1,6 par mob purifié, +20 par boss, ×(1 + 15 % par niveau du Cœur).
- **Effets au village** : seulement la Clé des Fées (réparations à moitié prix) et l'Arrosoir niveau 3 (pare la Sécheresse).

### La Forge (Aurélien)

Bâtiment fixe du village. Chaque outil monte jusqu'au **niveau 5**.

| Amélioration | Sève | Éclats |
| ------------ | ---- | ------ |
| 1 → 2        | 14   | 0      |
| 2 → 3        | 42   | 2      |
| 3 → 4        | 81   | 4      |
| 4 → 5        | 129  | 6      |

Formule : Sève = 14 × l^1,6 ; Éclats = 2 × (l − 1).

---

## 7. Bâtiments, chantiers et améliorations

### Règles

- **19 emplacements** sur la carte. Les 5 du Quartier de l'Étang restent sous la brume tant que l'Arbre-Mère n'est pas « Jeune arbre » (acte 2).
- **5 niveaux** par bâtiment. Production ×1 ; ×1,55 ; ×2,1 ; ×2,65 ; ×3,2 (soit +55 % par niveau).
- **Chantiers en temps réel**, ils continuent jeu fermé. **2 chantiers maximum** en même temps.

| Niveau visé | 1     | 2     | 3      | 4      | 5   |
| ----------- | ----- | ----- | ------ | ------ | --- |
| Durée       | 2 min | 5 min | 15 min | 30 min | 1 h |

- **Coups de marteau** : cliquer sur un chantier retire max(3 s, 2 % de la durée), plafonné à 25 % de la durée totale.
- **Coût d'amélioration** du niveau `l` vers `l+1` (le **coût double** à chaque niveau) :
  - Sève = coût de base × 2^l (puis −8 % par rang de Bâtisseur)
  - Éclats = (Éclats de base, ou 1 si aucun) × 2^(l−1), donc **toute amélioration coûte des Éclats**
  - Graines = l, seulement si le bâtiment coûtait des graines
  - Exemple, Moulin-Chanteur (base 22 Sève) : 1→2 = 44 S + 1 É ; 2→3 = 88 + 2 ; 3→4 = 176 + 4 ; 4→5 = 352 + 8.
- **Bâtiment abîmé** (catastrophe) : ne produit plus. Réparation = 5 × niveau Sève (moitié avec la Clé des Fées).
- Première construction d'un bâtiment « énergie » : nouvelle page du **Grimoire** (« Le saviez-vous ? », équivalent réel).

### Catalogue (valeurs au niveau 1)

« Acte » = débloqué quand ce nombre de territoires est libéré (acte 1 = après le prologue). Les bâtiments marqués ★ peuvent être construits plusieurs fois ; les autres une seule fois.

| Bâtiment                       | Jauge      | Valeur       | Acte | Coût      | Particularités                                    |
| ------------------------------ | ---------- | ------------ | ---- | --------- | ------------------------------------------------- |
| Champs de Blé-d'Or ★           | Nourriture | 14           | 0    | 12 S, 1 G | Récolte toutes les 90 s : 4 Sève × niveau         |
| Fleurs-Soleil ★                | Énergie    | 14 (le jour) | 0    | 14 S, 1 G | Solaire : compte le jour, la nuit via le stockage |
| Chaumière ★                    | Joie       | 8            | 0    | 10 S      |                                                   |
| Moulin-Chanteur ★              | Énergie    | 13           | 1    | 22 S      |                                                   |
| Grotte aux Coquillages         | Stockage   | 34           | 1    | 24 S, 1 É | Pare le Calme plat                                |
| Verger de Pommiers-Lune        | Nourriture | 12 (+4 Joie) | 1    | 18 S, 1 G | 1 Friandise/min ; récolte 2 S + 1 🍯              |
| Champ de lavande               | Joie       | 12           | 1    | 16 S, 1 G | 0,5 Friandise/min ; récolte 2 S + 1 🍯            |
| Ruche                          | Nourriture | 6            | 1    | 18 S      | 1,5 Friandise/min                                 |
| Boulangerie (Antje)            | Nourriture | 10 (+6 Joie) | 1    | 24 S, 1 É |                                                   |
| Grenier                        | Stockage   | 24           | 1    | 20 S      |                                                   |
| Atelier des Énergies (Greg)    | Énergie    | 8            | 1    | 24 S, 2 É |                                                   |
| Chaudron de Méthis             | Énergie    | 12           | 2    | 26 S, 2 É |                                                   |
| Pré des Animaux Heureux        | Joie       | 16           | 2    | 22 S      |                                                   |
| Terrain d'entraînement (Zizou) | Joie       | 5            | 2    | 24 S, 2 É |                                                   |
| Taverne                        | Joie       | 12           | 2    | 26 S      |                                                   |
| Moulin à farine                | Nourriture | 9            | 2    | 24 S, 1 É |                                                   |
| Fleuristerie (Cédric)          | Joie       | 10           | 2    | 22 S, 1 G |                                                   |
| Atelier du peintre (Quentin)   | Joie       | 10           | 2    | 22 S, 1 É |                                                   |
| Ponton de l'étang (Charly)     | Nourriture | 6            | 2    | 20 S      | 1 Friandise/min ; **pêche**                       |
| Serre de Tiède                 | Nourriture | 16           | 3    | 30 S, 3 É |                                                   |
| Réserve d'eau                  | Stockage   | 20           | 3    | 28 S, 2 É |                                                   |
| Poste du Réseau (Céline Stein) | Énergie    | 10           | 3    | 30 S, 3 É |                                                   |
| Roue des Marées                | Énergie    | 16           | 4    | 34 S, 3 É |                                                   |
| Kiosque de Céline Dion         | Joie       | 20           | 4    | 30 S, 2 É |                                                   |

Bâtiments fixes, non améliorables : **Arbre-Mère** (centre), **Forge**, **Galerie des Légendes** (succès, personnages, album, bestiaire), **Portail** de la Faille.

### Activités au village

- **Récolte** : blé, verger, lavande mûrissent toutes les 90 s (✦ doré), clic pour récolter (valeurs × multiplicateur de niveau).
- **Pêche** (Ponton) : lancer la ligne, recliquer dans les 0,7 s quand le bouchon plonge. +2 + niveau du ponton Friandises ; 12 % de poisson rare (+2 Éclats).
- **Coups de marteau** sur les chantiers (voir plus haut).

### Défenses de nuit (plantées une seule fois, via Mère Nature)

| Défense          | Acte | Coût      | Effet                                       |
| ---------------- | ---- | --------- | ------------------------------------------- |
| Haies Brise-Vent | 1    | 30 S, 1 G | Pare la Tempête de vent                     |
| Saules-Chanteurs | 2    | 36 S, 2 G | Pare l'Inondation                           |
| Arbres-Pare-Feu  | 3    | 40 S, 2 G | Pare l'Incendie                             |
| Murs de Mousse   | 3    | 40 S, 3 É | Un bâtiment touché de moins par catastrophe |

---

## 8. Jauges d'autosuffisance et production

Quatre jauges plafonnées à 100 %, affichées en permanence dans le HUD.

- **Joie** = somme des bâtiments Joie (et bonus Joie du verger, de la boulangerie) + 5 par habitant majeur + 5 par compagnon.
- **Multiplicateur global** m = (1 + 0,5 × Joie/100) × (1 + 10 % par rang de Cultivateur). La Joie donne donc jusqu'à +50 %.
- **Nourriture** = somme Nourriture × m.
- **Énergie** : multiplicateur m × 1,10 (Greg) × 1,15 (Céline Stein).
  - Jour = solaire + autres énergies.
  - Nuit = autres énergies + min(Stockage, solaire).
  - Jauge = moyenne de min(Jour, 100) et min(Nuit, 100). **Il faut donc stocker pour la nuit.**
- **Stockage** = somme des bâtiments Stockage.

**Production passive de Sève** (par minute) = 0,5 + (Nourriture + Énergie)/40 × (1 + 10 % par rang de Cultivateur) × (1 + 4 % par stade de compagnon). Elle continue jeu fermé, **8 h maximum**, créditée au retour au Sanctuaire.

---

## 9. Arbre-Mère, rangs et actes

| Acte | Après             | Territoire suivant               | Arbre-Mère                                 | Rang de Constantine | Compagnon gagné | Habitant sauvé |
| ---- | ----------------- | -------------------------------- | ------------------------------------------ | ------------------- | --------------- | -------------- |
| 0    | Départ            | Vagues d'entraînement (3 vagues) | Souche                                     | Apprenti            | —               | —              |
| 1    | Prologue          | Marais de Goudron (pétrole)      | Pousse                                     | Apprenti            | —               | Blandine       |
| 2    | Marais            | Plaines Brumeuses (gaz)          | Jeune arbre (la brume se lève sur l'Étang) | Jardinier           | Sol             | Greg Jackson   |
| 3    | Plaines           | Mines de Cendres (charbon)       | Grand arbre                                | Jardinier           | Méthis          | Zizou          |
| 4    | Mines             | Port Rouillé (fioul)             | Grand arbre en boutons                     | Gardien             | Tiède           | Céline Stein   |
| 5    | Port              | Raffinerie Noire (Mazoutor)      | Grand arbre en boutons                     | Gardien             | Ondine          | Céline Dion    |
| —    | Mazoutor rendormi | Échos de la Faille               | **Arbre en fleurs**                        | Gardien             | —               | —              |
| —    | 4 jauges à 100 %  | —                                | Arbre en fleurs                            | **Légende**         | —               | —              |

L'apparence de Constantine (chapeau, bas du corps) change avec le rang. Les PV de Constantine montent aussi avec l'acte (60 + 10 × acte).

---

## 10. Compagnons

Chaque champion purifié (vague 5 de son territoire) devient un compagnon : il suit Constantine en arène et vit au Sanctuaire.

| Compagnon                        | Fossile d'origine           | En arène                                                                         | Au village                                                                   |
| -------------------------------- | --------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Sol**, le Chien Soleil         | Pétrole (Grand Gluant)      | Fonce sur l'ennemi le plus proche toutes les 3 s : 15 × (1 + 0,15 × acte) dégâts | Fleurs-Soleil +25 % (+50 % de ce bonus par stade) ; pare la Tempête de sable |
| **Méthis**, le Chat Biométhane   | Gaz (Bulle-Mère)            | Toutes les 5 s, soigne 8 PV à Constantine et à la Graine                         | Texte seulement (« alimente le Chaudron »)                                   |
| **Tiède**, la Taupe Géothermale  | Charbon (Mineur de Cendres) | Toutes les 4 s, immobilise un ennemi 2 s et lui inflige 8 dégâts                 | Texte seulement (« chauffe les serres »)                                     |
| **Ondine**, la Loutre des Marées | Fioul (Chaudière Folle)     | Toutes les 5 s, repousse les ennemis autour d'une cible (rayon 40, 10 dégâts)    | Pare l'Inondation (« fait tourner les Roues »)                               |

- **Compagnons invincibles** : ils combattent sans perdre de PV ni devoir se reposer. En prison, il suffit de vaincre les gardes pour les libérer, sans limite de temps.
- **Évolution** (Album des compagnons, avec des Friandises) :

| Stade      | Coût  | Effet                                                                                       |
| ---------- | ----- | ------------------------------------------------------------------------------------------- |
| Petit      | —     | Base                                                                                        |
| Adulte     | 10 🍯 | Recharge −30 %, +50 % PV et dégâts du dash, bonus village +50 %, sprite plus grand          |
| Légendaire | 30 🍯 | Idem +50 %, et **Onde légendaire** toutes les 6 s (rayon 40, 20 × (1 + 0,15 × acte) dégâts) |

Chaque stade de chaque compagnon donne aussi +4 % à la production de Sève.

---

## 11. Habitants et artisans

### Habitants majeurs (sauvés en libérant un territoire, +1 point de compétence chacun, +5 Joie)

| Habitant                             | Sauvé au          | Effet en jeu                                                       |
| ------------------------------------ | ----------------- | ------------------------------------------------------------------ |
| Blandine l'Hirondelle                | Prologue          | +1 graine chaque nuit ; le bilan du matin devient son « bulletin » |
| Greg Jackson, l'Énergéticien         | Marais de Goudron | Énergie +10 %                                                      |
| Zizou, le Champion du Pré            | Plaines Brumeuses | Point de compétence (commun à tous)                                |
| Céline Stein, la Tisseuse de Réseaux | Mines de Cendres  | Énergie +15 % ; page Grimoire « Réseau »                           |
| Céline Dion, la Voix des Marées      | Port Rouillé      | Pare la Tempête de vent                                            |

### Artisans (PNJ visibles quand leur bâtiment est construit, avec des répliques)

Aurélien (Forge, toujours présent), Antje (Boulangerie), Cédric (Fleuristerie), Quentin (Atelier du peintre), Charly (Ponton de l'étang). Pas d'effet chiffré propre : l'effet vient du bâtiment.

---

## 12. Nuits et catastrophes

- **Nuit réelle** de 20 h à 7 h (le ciel du village suit l'heure). Un « jour » de jeu bascule à 3 h du matin.
- Au lancement, le jeu traite les nuits passées depuis la dernière visite (**5 nuits maximum**) et affiche le bilan du matin.
- Bouton **« Simuler la nuit »** au village (pour la démo et les tests) : catastrophe au choix ou au hasard, avec animation.

### Fréquence et gravité selon l'acte

| Acte                                | 0     | 1    | 2    | 3    | 4    | 5+    |
| ----------------------------------- | ----- | ---- | ---- | ---- | ---- | ----- |
| Probabilité de catastrophe par nuit | 100 % | 90 % | 50 % | 33 % | 20 % | 20 %  |
| Bâtiments abîmés par catastrophe    | 1     | 1    | 2    | 3    | 4    | 4     |
| Catastrophes par nuit               | 1     | 1    | 1    | 1    | 1    | **2** |

Pour chaque catastrophe, dans l'ordre : parade (défense ou compagnon) ; sinon 12 % de parade gratuite par rang de Veilleur ; sinon des bâtiments sont abîmés (Murs de Mousse : un de moins ; Bâtisseur : 10 % de résister par rang). **Une catastrophe parée rapporte 10 + 5 × acte Sève.**

| Catastrophe          | Touche                                  | Parade                              |
| -------------------- | --------------------------------------- | ----------------------------------- |
| Tempête de vent      | Moulins, Fleurs-Soleil, Blé, Chaumières | Haies Brise-Vent ou Céline Dion     |
| Tempête de sable     | Fleurs-Soleil                           | Sol                                 |
| Calme plat           | Moulins                                 | Au moins une Grotte aux Coquillages |
| Inondation           | Blé, Grotte aux Coquillages, Verger     | Saules-Chanteurs ou Ondine          |
| Incendie             | Verger, Taverne, Chaumières, Pré        | Arbres-Pare-Feu                     |
| Sécheresse (acte 3+) | Blé, Verger, Serre                      | Arrosoir de Pluie niveau 3          |

Chaque bilan rappelle la leçon énergie associée (« Des Coquillages de Lune auraient gardé l'énergie de la veille »).

---

## 13. Arène : vagues, mobs, élites, boss

### Constantine en arène

PV 60 + 10 × acte ; dégâts 6 (× outils, Gardien, Soleil) ; tir toutes les 0,3 s ; vitesse 95 ; roulade 0,28 s (invulnérable), recharge 1,1 s. Visée à la souris, clic maintenu pour tirer.

### La Graine-Lumière

200 PV, **chaque coup est plafonné à 10 % de ses PV max**, 0,5 s d'invulnérabilité après un coup. Elle récupère 25 % entre deux vagues. Si elle s'éteint, l'expédition est perdue.

### Territoires et vagues

| Territoire            | Vagues | Famille        | Mini-boss (vague 3) | Champion (vague 5)                        |
| --------------------- | ------ | -------------- | ------------------- | ----------------------------------------- |
| Vagues d'entraînement | 3      | Visqueux       | —                   | —                                         |
| Marais de Goudron     | 10     | Visqueux       | Gros Visqueux       | Le Grand Gluant                           |
| Plaines Brumeuses     | 10     | Pouffeurs      | Gros Pouffeur       | La Bulle-Mère                             |
| Mines de Cendres      | 10     | Golems de Suie | Golem Contremaître  | Le Mineur de Cendres                      |
| Port Rouillé          | 10     | Rouilleux      | Gros Rouilleux      | La Chaudière Folle                        |
| Raffinerie Noire      | 7      | Mélange        | —                   | Mazoutor en vague 7                       |
| Échos de la Faille    | ∞      | Mélange        | —                   | Un champion au hasard toutes les 5 vagues |

- **Nombre de mobs** : prologue 4 + 2 × vague ; territoires arrondi(5 + 1,4 × vague) (un tiers seulement à la vague 5, celle du champion) ; Raffinerie + vague en plus ; vague 10 : +4 mobs mixtes ; Échos 6 + 1,5 × vague.
- **Vagues 6 à 10 « renforcées »** (et toute la Raffinerie) : PV ×1,5, butin ×1,5, 12 % de chance d'Éclat.
- **Palier** : après la vague 5, on peut reprendre directement à la vague 6.
- **Pause entre vagues** : 2 s (+0,3 s par rang de Gardien), puis choix d'une bénédiction. Entrée pour sauter la pause.
- **Défaite ou fuite** : on garde **50 %** du butin ramassé.
- **Victoire** : tout le butin, plus 20 × (t + 1) Sève, +3 Éclats, +2 Graines (prologue : +1 Graine).
- **Difficulté** : PV des mobs × (1 + 0,35 × t), dégâts × (1 + 0,2 × t) ; Échos : PV +8 % par vague.

### Mobs

| Mob                     | PV  | Vitesse | Dégâts | Comportement                                                                                                 |
| ----------------------- | --- | ------- | ------ | ------------------------------------------------------------------------------------------------------------ |
| Visqueux (pétrole)      | 12  | 26      | 8      | Laisse des traînées de goudron qui ralentissent (−45 %). 55 % de chance de se diviser en 2 petits            |
| Pouffeur (gaz)          | 7   | 56      | 14     | Vise la Graine si elle est plus proche. Près d'une cible, gonfle 1 s puis **explose** (rayon 28)             |
| Golem de Suie (charbon) | 46  | 16      | 15     | Charge (1 s de préparation avec ligne rouge, puis dash, dégâts ×1,5). Crache une fumée qui **aveugle** 2,5 s |
| Rouilleux (fioul)       | 22  | 24      | 10     | Vise la Graine et les tourelles. **Mortiers** (zone annoncée 1,1 s avant, rayon 18) toutes les 3,5 à 5 s     |

**Butin d'un mob** : 2 × (1 + 0,3 × t) Sève (±30 %).

### Élites

À partir de la vague 4 (hors prologue, et dans les Échos), **12 %** des mobs sont des élites : **PV ×2,2**, halo coloré et étiquette. Elles lâchent toujours un **coffre de bénédiction**.

| Élite  | Effet                                             |
| ------ | ------------------------------------------------- |
| Rapide | Vitesse ×1,5                                      |
| Blindé | Armure = 50 % des PV, absorbe 60 % de chaque coup |
| Régén. | Régénère 3 % de ses PV max par seconde            |

### Boss

| Boss                              | PV de base     | Attaques                                                                              | Butin                                                                   |
| --------------------------------- | -------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Mini-boss (×2 taille)             | 140            | Anneau de 8 projectiles toutes les 3 s                                                | 15 × (1 + 0,3 t) Sève, 3 Éclats, coffre                                 |
| Le Grand Gluant                   | 480            | Anneau de 12, invoque 2 Visqueux, traînées                                            | 30 × (1 + 0,3 t) Sève, 5 Éclats, 2 + Cultivateur Graines, **compagnon** |
| La Bulle-Mère                     | 480            | Spirale continue, invoque 3 Pouffeurs                                                 | idem                                                                    |
| Le Mineur de Cendres              | 480            | Éventail de 5 visé, fumée aveuglante                                                  | idem                                                                    |
| La Chaudière Folle                | 480            | Salve de 3 sur la Graine, anneau de 10                                                | idem                                                                    |
| **Mazoutor**, le Troll du Pétrole | 900 × 3 phases | Anneaux (12 + 2 × phase), invocations, éventails (phase 2+), double spirale (phase 3) | Victoire de la Raffinerie                                               |

Les boss accélèrent de 35 % sous la moitié de leurs PV et ne peuvent pas s'approcher de la Graine.
**Mazoutor** : à chaque fin de phase, un compagnon lui retire une partie de sa force (PV remis à 90 %). Après la phase 3, il chancelle : la jauge du Cœur est remplie, et il faut utiliser le **Cœur de Mère Nature (7)** pour le rendormir.

---

## 14. Fin de partie, renaissance, succès, mode admin

### Victoire

1. Rendormir Mazoutor : Arbre en fleurs, Échos de la Faille ouverts.
2. Les **4 jauges à 100 %** : Fête de l'Équinoxe, rang **Légende**, mode libre.

### Nouveau cycle héroïque (renaissance)

Disponible auprès de Mère Nature après la victoire.

- **Remis à zéro** : Sanctuaire, ressources, outils, actes, compagnons, habitants.
- **Conservé** : compétences, points non dépensés **+3**, Grimoire, record des Échos, nombre d'expéditions.
- **Difficulté** : PV des mobs × (1 + 0,6 × cycle), dégâts × (1 + 0,4 × cycle).

### Succès (22, dans la Galerie des Légendes)

Premiers pas · Main verte · Purificateur (100 purifications) · Grand Purificateur (1 000) · Un ami pour la vie · La meute complète · Sauveteur (5 habitants) · Graine intacte (libérer un territoire sans que la Graine soit touchée) · Forgeron (outil niv. 5) · Huit bras · Bâtisseur (8 bâtiments) · Village complet (12 types) · Nuit paisible · Garde-manger plein · Jour et nuit · Coquillages pleins · Village heureux · Arbre en fleurs · Bonne nuit, Mazoutor · Fête de l'Équinoxe · Écho lointain (vague 10 des Échos) · Cycle héroïque.

La Galerie contient aussi : Personnages (4 rangs de Constantine, compagnons, habitants), Album des compagnons (évolutions), Bestiaire (compteur de purifications par mob, champions).

### Mode admin (tests)

Accès : Menu ou Pause, bouton « Mode admin » (ou Ctrl+Maj+A, ou `#admin` dans l'URL). Mémorisé dans le navigateur.

- **Sanctuaire** : ressources illimitées, chantiers instantanés, terminer les chantiers, +500 Sève / +50 Éclats / +20 Graines, lancer n'importe quel territoire à n'importe quelle vague, déclencher une catastrophe, forcer jour/nuit, tout débloquer, passer l'acte.
- **Arène** : passer la vague (touche N), aller aux vagues 3/5/6/10 (ou à Mazoutor), gagner le territoire, invincibilité.

### Autres

- Langue FR / EN (bouton au village), plein écran (F).
- Grimoire de Mère Nature : 9 pages (Blé, Fleur-Soleil, Moulin, Roue, Coquillage, Chaudron, Serre, Réseau, Armées fossiles).

---

## 15. Écarts avec le scénario

Le scénario dit : « aucune mécanique absente de ce document n'est ajoutée au jeu » sans validation. Les écarts ci-dessous sont à **valider ou corriger** par l'équipe.

### Compressions pour la démo (choix assumés)

| Sujet                                                  | Scénario                                                             | Implémenté                                                                                                                             |
| ------------------------------------------------------ | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Vagues par territoire                                  | 20 (mini-boss v5, champion v10, renforcées 11–20, palier tous les 5) | **10** (mini-boss v3, champion v5, renforcées 6–10, un seul palier v5)                                                                 |
| Raffinerie Noire                                       | 30 vagues puis le Troll                                              | **7 vagues**, Troll en vague 7                                                                                                         |
| Terres Sauvages, quêtes secondaires, chaînes de quêtes | Source des graines et des habitants                                  | **Absentes**. Les graines viennent des champions, des victoires et de Blandine ; les habitants sont sauvés en libérant les territoires |
| Lumens                                                 | Ressource produite par le village                                    | **Absente** ; la Sève passive joue ce rôle                                                                                             |
| Simuler la nuit                                        | —                                                                    | Bouton visible en jeu (démo)                                                                                                           |

### Ajouts non prévus par le scénario

- **15 bénédictions d'expédition** (choix après chaque vague, coffres) et les **élites** (Rapide, Blindé, Régén.).
- Compétences **Nageur Vif**, **Élu de Mère Nature** et **Veilleur**. Le scénario prévoit 3 branches (Cultivateur, Bâtisseur, Gardien).
- **Nouveau cycle héroïque** avec difficulté accrue : direction validée par l'équipe le matin, absente du PDF.
- **Galerie des Légendes** (succès, bestiaire), **succès**.
- Mobs : division des Visqueux, charge des Golems, mortiers des Rouilleux, explosion différée des Pouffeurs.
- Mode admin accessible depuis le menu (le scénario le veut absent de la version publique).

### Prévu mais non implémenté (ou partiellement)

- **Outils au Sanctuaire** : seuls la Clé (réparations ½ prix) et l'Arrosoir niv. 3 ont un effet. Manquent : planter avec le Lance-Graines, accélérer les cultures, protéger un bâtiment (Bouclier), éclairer (Lanterne), relancer les moulins (Souffle-Vent), évacuer l'eau (Filet), bénédiction du village (Cœur).
- **Parades** manquantes : Bouclier-Feuille, Souffle-Vent, Filet des Marées, Arrosoir contre l'Incendie, serres couvertes, Réserve d'eau contre la Sécheresse (le bâtiment existe mais ne pare rien).
- **Bonus village des compagnons** : seul Sol a un effet chiffré (Ondine pare l'Inondation). Méthis et Tiède : texte seulement. Méthis ne souffle pas de « nuages protecteurs ».
- **Parade récompensée** en Sève seulement (le scénario dit Sève et Joie).
- **Brume** : un seul quartier (l'Étang) au lieu de quatre (Verger, Étang, Colline, Port).
- **Bâtiments « Préparation »** (Forge, Atelier, Terrain, Ponton) et **défenses** : non améliorables sur 5 niveaux comme prévu (Forge fixe, défenses plantées une fois).
- **Gravité des catastrophes** : seulement un nombre de bâtiments abîmés (pas de « récolte perdue » ni de « quartier hors service »).
- **Planter des graines** sur une parcelle : les graines sont un coût de construction, pas un semis.
- **Défis de Mère Nature** (quiz hebdo), **classement** des Échos, **mode décoration**, **catastrophes saisonnières**, **défense en direct** pendant la nuit : absents.
- **Artisans** : présents et bavards, mais sans effet propre (le scénario donne à Cédric les graines de fleurs, à Quentin les cartes).

### Détails à corriger dans le code

- Compétence Gardien : le texte annonce « pause +1 s par rang », le code donne **+0,3 s**.
- Arbre-Mère : le scénario annonce 5 stades mais en utilise 6 dans la table des actes (« Grand arbre en boutons ») ; le code en a 6, cohérent avec la table.
- Pluie douce : « cultures +20 % » s'applique à tous les bâtiments Nourriture (ruche, boulangerie, ponton compris).
