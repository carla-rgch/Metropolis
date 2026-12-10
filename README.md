# Metropolis — récit illustré au défilement

Site statique (HTML, CSS, JavaScript en modules ES, sans dépendance) : de l'engrenage de la
machine souterraine jusqu'à l'affiche de *Metropolis* par Heinz Schulz-Neudamm (1926).

## Lancer en local

Les modules ES ne se chargent pas en `file://` : servir le dossier.

```sh
python3 -m http.server 8000   # puis http://localhost:8000
```

## Fin

Maria sort du bas de l'écran, au centre, jusqu'aux hanches ; pause sur elle ; puis des anneaux de
lumière la parcourent et elle devient le robot. Les deux images fournies ont exactement le même
cadrage (`assets/maria.webp`, `assets/robot.webp`, détourées et teintées à l'ocre de la ville par
`city/figures.py`) : le robot apparaît en fondu par-dessus Maria. Le titre apparaît en haut : la
typo vectorielle fournie, avec la matière du titre de l'affiche (`city/title.py`). Boutons en bas,
au centre. Hauteur des hanches dans l'image (`--hips`) et hauteur visible (`--robot-vis`) :
`css/style.css`.

## Son

Musique de fond : `assets/audio/the-wheel.mp3` (fichier fourni, en boucle ; droits à régler
avant une mise en ligne publique). Deux bruitages synthétisés en direct, très légers
(`js/music.js`) : le cliquetis des engrenages quand on fait défiler la salle des machines (au
rythme du défilement), un coup sourd quand un immeuble sort de terre (plus fort au premier plan).
Les navigateurs n'autorisent le son qu'après un geste : tout démarre au premier clic, touche ou
toucher ; le bouton en haut à droite coupe ou relance (choix mémorisé).

## Texture de vieux film

`assets/vieux-film.mp4` (vidéo fournie, réencodée en 1280 × 720, 10 s en boucle) posée en
multiplication sur toute l'image : poussières, rayures et fenêtre du projecteur.

## Partie 1 : la salle des machines (canvas)

Un seul plan continu, sans coupe :

1. **Intertitre** : le récit commence sur du noir ; dès qu'on fait défiler, la phrase s'écrit à la
   plume dans le lettrage de l'affiche (voir plus bas), seule, sur le noir (rien ne passe devant).
   Elle s'efface, puis la machinerie s'éclaire : la caméra est dans l'ajour (le trou entre deux
   bras) du rouage héros, qu'elle suit, et elle en sort en reculant ; pause pendant que les
   rouages se mettent en marche, puis le dézoom.
2. **Machinerie en profondeur** (`js/machine/layout.js`) : cinq plans (deux avant-plans, le plan
   principal, deux arrière-plans) + une plaque de fond texturée (`assets/fond-machine.webp`,
   reliefs de roues). La caméra recule à travers eux : parallaxe, tailles très différentes.
   Les roues tournent lentement (presque immobiles sans défilement). Proches = sombres (et flous
   quand ils frôlent l'objectif), lointains = plus clairs, roues
   géantes du fond à peine visibles. Pistons, tuyaux et vannes à volant ; les vannes lâchent de
   temps en temps une fumée claire et transparente.
3. **La gueule se referme** : la tête-machine (`assets/tete-machine.webp`) est un plan placé
   devant toute la machinerie. La caméra la traverse en reculant : les bords de la gueule entrent
   dans le cadre et se resserrent sur les rouages (qui ne bougent pas), l'ombre les gagne.
4. **L'escalier puis les mains** (`assets/hands.webp` bras + levier, `assets/hands-wheel.webp`
   demi-roue ancrée dans le sol) : la caméra
   descend l'escalier de la tête, puis recule lentement entre sept rangées de mains posées sur le
   sol, jusqu'à voir toute la créature, où la caméra marque une pause. Les rangées forment une
   allée en perspective : les plus lointaines juste à côté des pattes, les plus proches en très
   gros plan au bord du cadre ; cinq de chaque côté, alignées sur deux lignes droites ; les bouts
   coupés des bras sont dans la pénombre. Sol en vieux béton carrelé, sombre et abîmé
   (`assets/sol-beton.webp`, `city/floor.py`), projeté en perspective ligne par ligne. Une fumée
   légère s'échappe des deux côtés de la créature pendant le recul. Ses yeux suivent le pointeur
   (pupilles mobiles `assets/pupille.webp`, `setPointer()` dans `js/machine/scene.js`) ;
   d'immenses engrenages se devinent sur le mur du fond. Les rais de lumière de la salle des
   machines sont une texture volumétrique (`assets/rai.webp`, `city/rais.py`), placée dans le monde :
   ils reculent avec la machinerie, à la même échelle. Les plus proches sont les plus sombres, les plus
   lointaines les plus claires ; leviers amples.
5. **Remontée au-dessus de la tête** (on voit encore les yeux) : pause pour lire « 1 000 figurants
   filmés six fois pour créer 6 000 silhouettes », pendant que la dalle de la ville (calques SVG)
   descend dans le cadre, calée au pixel sur la caméra du canvas (`machine.slab()` et `slabKey`
   dans `js/main.js`) : un seul plan, sans fondu.

- Roues : les quatre PNG fournis, **tels quels**. L'entraxe tient compte de la hauteur réelle des
  dents (tête + pied, `meshDist` dans `js/machine/parts.js`) ; `collisions()` vérifie qu'aucune roue
  n'en chevauche une autre dans un même plan.
- Caméra : `KEYS` dans `js/machine/scene.js` (échelle, centre, décentrement vertical `oy`).
- Rythme : `WARP_VH` (même fichier) fixe combien de défilement (en vh) chaque étape consomme.
  La caméra suit une interpolation monotone (`monotone()` dans `js/svg.js`) : vitesse continue,
  aucun arrêt aux clés ; seules cinq pauses voulues : le plan large des engrenages, toute la
  créature, « 1 000 figurants… », le texte du ciel, Maria. La hauteur de `.story` dans `css/style.css` doit valoir la
  somme + `PART2_VH` (`js/main.js`) + 100vh.

## Lettrage

`js/lettering.js` : capitales dessinées d'après le titre de l'affiche de Schulz-Neudamm (traits en
biseau, plus larges en bas, O polygonal). Aucun fichier de police : chaque lettre est une suite de
traits, ce qui permet l'écriture à la plume. Utilisé pour l'intertitre, la phrase des figurants
(`js/titles.js`), le texte incrusté dans le ciel (« Le film original a disparu… », avec une pause
de la caméra) et le titre « Metropolis » de la fin. Les textes sont aussi présents dans le HTML pour les lecteurs d'écran.

## Objectif et pellicule

- Flou léger sur les bords (`.lens`, `backdrop-filter`) et vignettage (`.vignette`), pilotés
  par `--edge-blur` et `--vignette`.
- Le « vieux film » est une vidéo en multiplication (`assets/vieux-film.mp4`, voir plus haut) ;
  en mouvement réduit, elle reste à l'arrêt.

## Ville

`js/layers/city.js` : les bâtiments fournis, détourés (`city/cut.py`) et teintés selon leur
profondeur (`city/build.py`, qui écrit `assets/ville/*.webp` et `js/layers/city-layout.js`),
placés comme dans la composition de référence et sur toute la largeur : la tour à coupole au
centre, derrière les autres et plus haute ; les plus proches beaucoup plus gros et plus sombres.
Tous sont posés sur la dalle (étirés en hauteur si besoin) ; la parallaxe ne les soulève jamais.
Ils sortent de terre lourdement, par à-coups, dans un fog de poussière sombre : d'abord le premier plan, puis de plus en plus
loin, la coupole en dernier. Lumière pré-calculée et floue comme de la fumée (`city/lights.py`) :
rayons derrière la coupole, projecteurs petits au loin et grands au premier plan (ceux-là partent
du sol et éclairent les façades), brume au sol ; trois viaducs aériens relient des immeubles, avec
leur train qui roule (`city/infra.py`) ; le dirigeable fourni traverse le ciel. La route à
arcades qui sépare la ville de la salle des machines est l'image fournie, répétée sans couture. Parallaxe entre
les plans ; nulle dans le cadrage final (`CITY_FINAL`), où la composition est exacte.

## Typographie

Boutons et sous-titres : « Metropolis Lettrage » (`assets/fonts/metropolis-lettrage.woff2`), les
capitales de `js/lettering.js` exportées en police (`city/font-dump.mjs` puis `city/font.py`).

`assets/fonts/` : Quicksand (SIL Open Font License), utilisée pour la légende, les boutons,
la zone Sources et la réservation. Les textes « affiche » (intertitre, figurants, texte du ciel, légende) ne
sont pas une police : voir Lettrage.

## Organisation

```
index.html                 structure, textes accessibles, légende, boutons, réservation
css/style.css              mise en page, scène épinglée (position: sticky), objectif, textes, mobile
js/main.js                 découpage du récit, caméra amortie, palette gris → ocre, textes
js/machine/engine.js       canvas : calques, caméra en perspective, éclairage, ombres, flous
js/machine/parts.js        rouages fournis (entraxe, collisions), pistons, tuyaux, vannes, mur, cuves, mains
js/machine/layout.js       composition de la machinerie en plans de profondeur
js/machine/scene.js        partie 1 du storyboard (intertitre, caméra, tête, mains, montée)
js/lettering.js            lettrage d'après le titre de l'affiche, écriture à la plume
js/titles.js               textes des figurants et du ciel
js/music.js                musique de fond et bruitages (engrenages, immeubles)
music/compose.py           partition et rendu de la musique (non publié avec le site)
js/booking.js              réservation : séance et places, puis lien vers la billetterie
js/svg.js                  utilitaires SVG
js/layers/defs.js          dégradés, motifs de fenêtres, cannelures
js/layers/city.js          ville : bâtiments en plans de profondeur, construction, rayons, projecteurs, dirigeable
js/layers/city-layout.js   placement des bâtiments (généré par city/build.py)
city/                      bâtiments, lumières, sol, Maria et robot, titre : scripts de préparation des images (non publiés)
.github/workflows/pages.yml  déploiement GitHub Pages
```

Tous les chemins sont relatifs : le site fonctionne dans un sous-répertoire
(`https://<compte>.github.io/<dépôt>/`).

## Déploiement

1. Pousser ces fichiers sur la branche `main`.
2. Settings → Pages → *Build and deployment* → Source : **GitHub Actions**.
3. Le workflow « Déploiement GitHub Pages » publie le site à chaque push.

## Accessibilité

- `prefers-reduced-motion` : huit états fixes, fondus simples, rouages immobiles, pas de rayures.
- Sans JavaScript : notices, affiche, légende et boutons s'affichent dans le flux normal.
- Lien d'évitement vers l'affiche et les boutons ; boutons utilisables au clavier ;
  la réservation est un `<dialog>` modal (Échap pour fermer).

## Sources

- Cinémathèque française, fiche du film : https://www.cinematheque.fr/film/40645.html
- Cinémathèque française, dossier « Le robot de Metropolis » : https://www.cinematheque.fr/zooms/robot-metropolis/fr/telechargement/metropolis2011-VF.pdf
- MoMA, Heinz Schulz-Neudamm, *Poster for Metropolis* : https://www.moma.org/collection/works/88252
- filmportal.de, « Die Krise: Parufamet und Gigantomanie » : https://www.filmportal.de/thema/die-krise-parufamet-und-gigantomanie
