# Icônes de KGO

KGO n'utilise qu'un seul jeu d'icônes : **Tabler Icons**, style « outline »,
version **3.52.0** (https://github.com/tabler/tabler-icons, publiée le
14 novembre 2026).

- Licence MIT, Copyright (c) 2020-2026 Paweł Kuna : texte complet dans
  `public/icons/tabler/LICENSE`, à garder à côté des icônes.
- Les SVG sont copiés tels quels dans `public/icons/tabler/` (jamais de CDN,
  aucune dépendance npm). Pour une nouvelle icône, prendre le fichier de la même
  version dans `icons/outline/` du dépôt et l'ajouter à ce dossier.
- Affichage : `<span class="icon icon-…" aria-hidden="true"></span>` dans un
  bouton qui porte son propre `aria-label` ou `title`. La classe `.icon`
  (`public/styles.css`) dessine le SVG en masque CSS avec la couleur du texte
  (`currentColor`) : l'icône suit le thème et l'état du bouton.
- Pas d'emoji ni de caractère Unicode en guise d'icône. Les flèches dans le
  texte (« ← → : une image », « 1.2 → 1.3 ») sont de la typographie, pas des
  icônes.

## Icônes en usage

| Classe | Fichier | Usage |
|---|---|---|
| `icon-play` | `player-play.svg` | lecture (aperçu, comparateur, lancer une entrée) |
| `icon-pause` | `player-pause.svg` | pause |
| `icon-refresh` | `refresh.svg` | relancer une entrée déjà convertie |
| `icon-pencil` | `pencil.svg` | renommer une entrée de la file |
| `icon-arrow-up` | `arrow-up.svg` | monter une entrée |
| `icon-arrow-down` | `arrow-down.svg` | descendre une entrée |
| `icon-chevron-left` | `chevron-left.svg` | image précédente |
| `icon-chevron-right` | `chevron-right.svg` | image suivante, section repliable |
| `icon-plus` | `plus.svg` | déplier un groupe |
| `icon-minus` | `minus.svg` | replier un groupe |
| `icon-volume` | `volume.svg` | son actif |
| `icon-volume-off` | `volume-off.svg` | son coupé |
| `icon-x` | `x.svg` | supprimer, retirer, fermer |

## Icône de l'application

Le navigateur et le raccourci Windows utilisent le monogramme KGO par défaut.
Pour personnaliser l'icône sur ton PC, place `app-icon.ico` et, si besoin,
`app-icon.png` dans `local-icons/` à la racine de KGO. Git ignore ce dossier.
Relance `install-start-menu.ps1` pour mettre à jour le raccourci Windows.

## Choix du jeu (16 novembre 2026)

Choisi par un vote de cinq modèles indépendants, demandé par Nath, sur un même
dossier (règles du projet, 12 icônes à couvrir, critères : licence,
couverture, cohérence visuelle, intégration, pérennité). Décompte de Borda
(3, 2, 1, 0 points).

| Votant | 1er | 2e | 3e | 4e |
|---|---|---|---|---|
| Claude Sonnet | Tabler | Phosphor | Lucide | Material |
| Claude Opus | Tabler | Lucide | Phosphor | Material |
| Claude Haiku | Tabler | Lucide | Phosphor | Material |
| Codex Sol | Lucide | Tabler | Phosphor | Material |
| Codex Astra | Tabler | Lucide | Phosphor | Material |

Résultat : Tabler 14 points (4 premières places), Lucide 10, Phosphor 6,
Material Symbols 0. Raisons principales : licence MIT simple, catalogue le plus
large pour les besoins futurs, trait fin en `currentColor` lisible à 14-20 px
sur fond sombre. Changer de jeu est une décision de Nath.
