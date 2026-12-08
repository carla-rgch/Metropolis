# Metropolis — récit illustré au défilement

Site statique (HTML, CSS, JavaScript en modules ES, sans dépendance) : de l'engrenage de la
machine souterraine jusqu'à l'affiche de *Metropolis* par Heinz Schulz-Neudamm (1926).

## Lancer en local

Les modules ES ne se chargent pas en `file://` : servir le dossier.

```sh
python3 -m http.server 8000   # puis http://localhost:8000
```

## Affiche

`assets/metropolis-poster-original.jpg` est l'affiche originale de Heinz Schulz-Neudamm,
réutilisée telle quelle pour la scène finale **et** pour le robot aperçu avant le dernier dézoom
(recadrage par masque de la même image). Le fichier actuel mesure 309 × 699 px : pour un robot
plus net, remplacer ce fichier par une version haute définition **du même cadrage**, au même
chemin. La hauteur est recalculée d'après le fichier ; si le cadrage diffère, ajuster
`ROBOT` (position de la tête en fractions de l'image) dans `js/layers/poster.js`.

Les couleurs « poster » (`--poster-*` dans `css/style.css`, `OCHRE` dans `js/main.js`) ont été
prélevées sur ce fichier.

## Autres fichiers fournis

- `assets/rouage.webp` : le rouage fourni, détouré (son faux fond en damier a été retiré).
  Il remplace le premier engrenage ; le récit commence dans son trou central. Ses mesures
  (centre, rayon, angle d'une dent) sont dans `HERO_IMG`, `js/layers/mechanics.js`.
  Toute la mécanique utilise désormais le même pas de dents (16 dents pour la roue héros).
- `assets/old-film-grain.mp4` / `.webm` : la texture « vieux film » fournie, convertie en
  niveaux de gris, 1280 px, 24 i/s, sans son (≈ 1 Mo), posée en surimpression (fusion
  *screen*, opacité 0,42 dans `css/style.css`, classe `.film-grain`). Elle est masquée en
  mouvement réduit.
- `assets/concrete-wall.jpg` : le mur de béton de la scène finale.
- `assets/fonts/` : Quicksand (SIL Open Font License), utilisée pour la légende, les
  boutons, la zone Sources et la maquette de réservation.

## Rotation des engrenages

Au repos, les rouages tournent très lentement (`IDLE_SPEED`, `js/main.js`) ; c'est le
défilement qui les entraîne (`SCROLL_DRIVE`), avec un léger amorti.

## Organisation

```
index.html                 structure, notices, légende, boutons, maquette de réservation
css/style.css              mise en page, scène épinglée (position: sticky), mobile, mouvement réduit
js/main.js                 caméra liée au scroll, palette gris → ocre, notices, accessibilité
js/booking.js              maquette de réservation (fictive, n'enregistre rien)
js/svg.js                  utilitaires SVG
js/layers/defs.js          dégradés, motifs de fenêtres, cannelures, grain
js/layers/gears.js         calque engrenage (roues dentées, engrènement)
js/layers/mechanics.js     calque mécanique (façade, rouages, bielles, courroie, cadrans, conduites)
js/layers/workers.js       calque ouvriers (symbole animé unique → gestes synchronisés)
js/layers/city.js          calque immeubles (fondations, ville, passerelles, quartiers luxueux)
js/layers/poster.js        calques robot, mur et affiche
.github/workflows/pages.yml  déploiement GitHub Pages
```

Tous les chemins sont relatifs : le site fonctionne dans un sous-répertoire
(`https://<compte>.github.io/<dépôt>/`).

## Déploiement

1. Pousser ces fichiers sur la branche `main`.
2. Settings → Pages → *Build and deployment* → Source : **GitHub Actions**.
3. Le workflow « Déploiement GitHub Pages » publie le site à chaque push.

## Accessibilité

- `prefers-reduced-motion` : huit états fixes, fondus simples, rouages immobiles.
- Sans JavaScript : notices, affiche, légende et boutons s'affichent dans le flux normal.
- Lien d'évitement vers l'affiche et les boutons ; boutons utilisables au clavier ;
  la maquette de réservation est un `<dialog>` modal (Échap pour fermer).

## Sources

- Cinémathèque française, fiche du film : https://www.cinematheque.fr/film/40645.html
- Cinémathèque française, dossier « Le robot de Metropolis » : https://www.cinematheque.fr/zooms/robot-metropolis/fr/telechargement/metropolis2011-VF.pdf
- MoMA, Heinz Schulz-Neudamm, *Poster for Metropolis* : https://www.moma.org/collection/works/88252
- filmportal.de, « Die Krise: Parufamet und Gigantomanie » : https://www.filmportal.de/thema/die-krise-parufamet-und-gigantomanie
