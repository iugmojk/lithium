# Kraken GIF Optimizer

Application locale Windows pour convertir une vidéo courte en GIF optimisé pour un écran NZXT Kraken Elite 360 RGB, en MP4 pour Luma ou en vidéo (H.264, H.265, VP9, AV1).

## Démarrage rapide

1. Installe Node.js 18 ou plus et ajoute FFmpeg et FFprobe au `PATH` Windows.
2. Clone le dépôt. Si tu télécharges l’archive ZIP depuis GitHub, décompresse-la.
3. Lance `start.bat` ou exécute `npm start` et ouvre <http://localhost:4130>.

Aucune dépendance npm à installer. Pour une première conversion GIF, dépose une
vidéo locale et choisis le profil `NZXT CAM 32`. Les exports GIF et vidéo
fonctionnent avec FFmpeg et FFprobe. Luma est une application séparée,
actuellement privée. Les actions d’envoi à Luma nécessitent qu’elle tourne
sur le même PC.

Pour créer un raccourci dans le menu Démarrer, lance
`./install-start-menu.ps1` depuis PowerShell dans le dossier du projet.
Pour exécuter les tests, lance `npm test`.

## Licence

Le code de KGO est sous [GNU General Public License version 3](LICENSE)
(`GPL-3.0-only`).

Les [icônes Tabler](public/icons/tabler/LICENSE) sont sous licence MIT.

## Nouveautés de la version 1.2 (12 novembre 2026)

- **Arrêter** (en-tête de la file) : annule la conversion en cours, IA, RIFE,
  FFmpeg, gifski et yt-dlp compris, puis arrête la file. L'entrée revient « en
  attente » (marquée « Annulée ») ; la conversion annulée reste dans
  l'historique avec sa source, sans ses essais. Route :
  `POST /api/jobs/{id}/cancel` (200 si elle attendait, 202 si elle tournait).
- **Une conversion à la fois** : le serveur traite les conversions dans l'ordre
  d'arrivée, dossier surveillé compris, au lieu de les lancer en parallèle sur
  la carte graphique. Une conversion qui attend affiche « En attente : N
  conversions avant celle-ci ».
- **Réglages** (historique) : reprend le format, l'atelier, l'IA, la
  fluidification et l'envoi à Luma d'une conversion passée sur l'entrée active.
  L'extrait, les bandes noires détectées et le nom dans Luma restent ceux de
  l'entrée. Les conversions faites avant la 1.2 n'ont pas gardé leurs réglages.
- **Dossier** (historique) : ouvre l'Explorateur avec le fichier sélectionné
  (`POST /api/jobs/{id}/reveal`, Windows seulement).
- **Carillon de fin de file** (`Paramètres avancés > Alertes`) : petit carillon
  produit par KGO, avec son propre volume (25 % par défaut), quand une file ou
  une conversion se termine ; désactivable. Pendant une file, le titre de
  l'onglet affiche l'avancement (`42 % · Kraken GIF Optimizer`), puis
  « Terminé » ou « Erreur » si l'onglet était en arrière-plan.
- **Exporter les profils / Importer** (sous les profils) : sauvegarde les
  profils personnels dans un fichier JSON et les recharge ; un profil du même
  nom est remplacé, douze au plus.

Corrections :

- Un gifski qui s'arrêtait pendant que FFmpeg lui envoyait encore des images
  (plantage, ou annulation) faisait tomber tout le serveur (`EPIPE` non géré) ;
  la tentative échoue maintenant proprement.
- Une conversion coupée par la fermeture de KGO restait « En cours » pour
  toujours et `Nettoyer` ne la supprimait pas : elle apparaît « Interrompue ».
- `job.json` est écrit de façon atomique : un arrêt en pleine écriture ne
  laisse plus un fichier vide, que l'historique prenait pour une ancienne
  conversion terminée en affichant un essai intermédiaire comme résultat.
- Une requête `Range: bytes=-N` (fin du fichier) recevait le début du fichier.
- Une adresse mal encodée (`%E0`) donnait une erreur 500 ; un dossier voisin
  nommé `public…` n'est plus atteignable par les fichiers statiques.
- Un envoi trop lourd répond 413 avec la limite (750 MiB) au lieu d'une
  erreur 500.

## Nouveautés de la version 1.1 (31 octobre 2026)

- **Fluidifier (RIFE)** : images intermédiaires pour l'anime animé en deux ou en
  trois (voir « Fluidification RIFE » plus bas).
- **Comparateur côte à côte** des versions de « Comparer les IA », qui ajoute
  aussi une version `+ RIFE` quand RIFE est installé.
- **Mise à jour de yt-dlp** en un clic depuis `Configuration moteur`.
- **Sécurité** : une page web ne peut plus rien modifier dans KGO (voir
  « Contrat local »).

Après la mise à jour, fermer le `node.exe` de KGO puis le relancer : l'interface
signale « Serveur ancien » tant que l'ancien serveur tourne.

## Nouveautés de la version 1.0 (12 octobre 2026)

KGO ne fait plus seulement des GIF pour l'écran du Kraken : c'est un petit
studio vidéo local, relié à Luma dans les deux sens.

- **Sortie vidéo** (`Format > Vidéo`, ou les profils `Vidéo HD`,
  `Partage 25 Mo` et `WebM léger`) : MP4 H.264, MP4 H.265, WebM VP9 ou
  WebM AV1 ; cadre carré pour le Kraken ou format d'origine ; 640, 720,
  1080 px ou la définition de la source, jamais agrandie (le nom du fichier
  donne la définition réellement obtenue) ; qualité constante (haute,
  équilibrée, légère) ou **taille cible** en MiB, tenue en deux passes ; son
  gardé ou retiré.
- **Atelier** : vitesse de ×0,25 à ×4 (le son suit), luminosité, contraste,
  saturation, netteté, miroirs, rotation. L'aperçu montre ces retouches en
  direct.
- **Bandes noires** : « Détecter et retirer » trouve la zone utile commune à
  plusieurs images de l'extrait et la recadre.
- **Boucle parfaite** : `Aller-retour` (la vidéo puis son envers) ou `Fondu`
  (la fin se fond dans le début, durée réglable). « Trouver la boucle »
  cherche dans l'extrait les deux instants les plus semblables et propose
  trois boucles prêtes à appliquer.
- **Aperçu fidèle au Kraken** : les navigateurs affichent 100 ms toute image
  GIF de 10 ms ou moins, si bien qu'un GIF à 60 FPS y saccade. L'aperçu du
  résultat respecte maintenant les délais réels, au rythme d'un écran 60 Hz,
  et affiche la cadence mesurée.
- **Luma en direct** : la pastille de l'en-tête indique si Luma est ouvert et
  quelle scène il affiche. Un résultat peut être ajouté à Luma, devenir une
  **scène assortie** (le média sur le Kraken, ses couleurs sur les
  ventilateurs, la RAM et le GPU) ou être **affiché tout de suite sur le
  Kraken**. Le menu `Après la conversion` fait la même chose automatiquement
  pour chaque entrée. La case `Nom dans Luma`, sous ce menu et dans le
  résultat, nomme le média et la scène ; vide, Luma reçoit le nom de l'entrée.
  La provenance (compte et lien TikTok) suit dans tous les cas.
- **Luma → KGO** : le bouton « Vers KGO » d'un média de Luma le dépose dans la
  file de KGO (lancé au besoin) pour le recadrer, l'améliorer ou le convertir.
- **Dossier surveillé** (Paramètres avancés) : chaque nouvelle vidéo déposée
  dans un dossier est convertie avec les réglages enregistrés, puis passe par
  `Après la conversion`. Ce qui s'y trouvait déjà n'est pas converti, et les
  fichiers du dossier ne sont jamais modifiés.
- **Profils personnels** : « Enregistrer ces réglages comme profil » garde le
  format, l'atelier et l'envoi à Luma sous un nom (douze au plus).
- **Historique** : recherche, filtre (GIF, MP4 pour Luma, vidéos, envoyés à
  Luma, erreurs), suppression d'une seule conversion, espace disque occupé et
  « Nettoyer les sources » (sources de plus de 7 jours, sauf celles de la file).
  « Reconvertir la source » ouvre le média d'origine dans la file et présélectionne
  « MP4 pour Luma ». Tu peux choisir un autre format avant de lancer l'export.
- **Raccourcis** : Espace lecture, I / O début et fin, ← → une image (Maj : une
  seconde), Ctrl+Entrée convertir.
- **Formats d'entrée** : MKV, AVI et GIF en plus du MP4, du MOV et du WebM.
- Correction : la progression de l'encodage « MP4 pour Luma » restait bloquée
  (motif `\d` manquant).

### Contrat local ajouté

Tout reste sur `127.0.0.1` :

- `GET /api/luma/status` : Luma joignable ou non, version, mode, scène active ;
- `POST /api/jobs/{id}/luma` avec `{"mode": "add" | "scene" | "show"}` ;
- `POST /api/inbox/file` avec `{"path", "name", "origin"}` : chemin absolu
  d'une vidéo ou d'un GIF ; refusé avec un en-tête `Origin` étranger ou sans
  `Content-Type: application/json`, pour qu'une page web ne puisse pas y
  déposer de chemin ;
- `POST /api/sources/inbox/{id}` : copie (ou conversion en MP4 pour l'aperçu)
  du fichier reçu dans `sources/` ;
- `GET /api/storage`, `DELETE /api/jobs/{id}`, `POST /api/sources/cleanup` ;
- `GET /api/watch` et `POST /api/watch` (`watch.json` dans le dossier de
  données).

`KGO_LUMA_PORT` change le port de Luma (tests) ; par défaut 43129.

Toute l'API refuse un en-tête `Host` autre que `localhost`, `127.0.0.1` ou
`[::1]` sur le port de KGO (rebinding DNS), et toute requête `POST` ou `DELETE`
portant un en-tête `Origin` étranger : une page web ne peut ni changer la
configuration (chemins des outils), ni lancer, ni supprimer quoi que ce soit.
Passent l'interface elle-même et les clients sans `Origin` (Luma, Yoru).
Une extension Chrome (`chrome-extension://…`) n'a droit qu'aux deux envois de
Kuro : `POST /api/inbox/tiktok` et `POST /api/jobs`. `POST /api/config`,
`POST /api/tools/ytdlp/update` et `POST /api/watch`, qui désignent un
exécutable lancé par KGO ou un dossier qu'il convertit, exigent l'en-tête
`Origin` de KGO : seule son interface peut les appeler.

`POST /api/inbox/file` refuse (415) un fichier dont le contenu n'est pas une
vidéo ou un GIF reconnu, même renommé en `.mp4`. Un envoi par `POST /api/jobs`
est écrit sur le disque pendant sa réception (plus de copie en mémoire) ; trois
envois au plus en même temps (429 au-delà). Un `inbox.json`, `watch.json` ou
`config.json` illisible est mis de côté en `<nom>.corrupt-<date>` au lieu
d'être écrasé.

### Ce qui reste à vérifier à la main

Les tests automatiques encodent de vraies vidéos avec FFmpeg et font
dialoguer KGO avec une API Luma en simulation. Restent à vérifier en usage
réel : l'AV1 et le H.265 sur de longues vidéos (temps d'encodage), l'aperçu
H.265 dans Chrome selon le décodeur matériel, et l'affichage sur le vrai
Kraken d'une scène créée depuis KGO.

## Outils optionnels

- gifski CLI est optionnel. L'application sait l'utiliser en mode Auto si un binaire console est disponible.
- yt-dlp est nécessaire pour importer un lien TikTok. La recherche TikTok et le mode de secours lorsque yt-dlp échoue utilisent Chrome.
- Pour l’upscale, installe la version Windows de [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN), avec le modèle AnimeVideo-v3. Renseigne le chemin de `realesrgan-ncnn-vulkan.exe` dans `Configuration moteur`.
- Pour la fluidification, installe RIFE en suivant les indications ci-dessous.

`config.example.json` donne des exemples de chemins. Les réglages de
`Configuration moteur` sont enregistrés localement dans `config.json`.

## Profils rapides

Les boutons de profil donnent directement les modes de sortie courants :

- `Luma MP4`: vidéo H.264 640 x 640 pour Luma, FPS de la source jusqu'à 60,
  IA d'upscale Real-ESRGAN, sans cible de taille (voir plus bas) ;
- `Luma MP4 AniSD`: même sortie, nettoyée par AniSD ×2, sans fluidification
  RIFE (réglages de la conversion du 31 octobre 2026) ;
- `NZXT CAM 32`: cible 32 MiB, 60 FPS maximum, sans IA d'upscale ;
- `NZXT CAM 60`: cible 60 MiB, 60 FPS maximum, sans IA d'upscale ;
- `Vidéo HD`, `Partage 25 Mo` et `WebM léger`: sorties vidéo (voir plus haut) ;
- `Luma 100`, `Luma 200`, `Luma 250` et `Luma 300`: cible correspondante,
  60 FPS maximum, IA d'upscale Real-ESRGAN et priorité qualité.

Les réglages précis sont regroupés dans `Paramètres avancés`. Ils peuvent
modifier le profil choisi avant la conversion. La sortie finale est toujours
au minimum en 640 x 640, même si une ancienne file ou une requête demande une
résolution plus basse.

## MP4 pour Luma

Luma accepte aussi une vidéo en entrée. Il la décode une seule fois vers son
cache Kraken : la taille du fichier ne compte donc pas, et les compromis du GIF
(palette de 256 couleurs, tramage, baisse de FPS pour tenir une cible en MiB)
deviennent des pertes inutiles. Le format `MP4 pour Luma` (profil `Luma MP4`
ou `Paramètres avancés > Format`) remplace toute la boucle d'essais GIF par une
seule passe H.264 : 640 x 640, CRF 12, `yuv420p`, audio AAC, au FPS de la
source plafonné à 60 (jamais d'images dupliquées). L'IA, le recadrage et la
sélection de temps s'appliquent comme pour un GIF.

Mesuré le 30 septembre 2026 sur trois clips passés par le vrai pipeline de Luma
(décodage, préparation 640, quantification RGB565 de l'écran) :

- qualité d'image : environ 38 dB en MP4 contre 30 à 32 dB pour le GIF gifski,
  le plafond de l'écran étant autour de 41,5 à 42 dB ; fichier 5 à 6 fois plus léger ;
- timing : un GIF « 60 FPS » fait par gifski ne stocke que des délais de 20 ms
  et se joue donc à 50 FPS, 20 % plus lentement que la source (FFmpeg, lui,
  alterne 10 et 20 ms, voir « 60 FPS » plus bas) ; le MP4 garde le timing
  exact ;
- `yuv444p` ne gagne qu'environ 0,5 dB, et Chrome ne lit pas le H.264 4:4:4
  (l'aperçu KGO serait cassé) : `yuv420p` est retenu.

Remesuré le 31 octobre 2026 sur trois clips TikTok (240 images à 60 FPS, PSNR
sur l'écran après réduction RGB565, référence : les images 640 x 640 données à
x264) :

| CRF | PSNR écran | Taille (Mio par minute) |
|---|---|---|
| plafond RGB565 | 41,6 à 42,8 dB | — |
| 4 | 39,8 à 40,7 dB | 72 à 106 |
| 8 | 39,4 à 40,5 dB | 38 à 62 |
| **12 (retenu)** | 38,9 à 40,1 dB | 19 à 38 |
| 16 | 38,1 à 39,6 dB | 10 à 25 |

Descendre sous CRF 12 ne gagne que 0,4 à 0,9 dB, invisible à l'œil, pour un
fichier 2 à 4 fois plus gros : CRF 12 reste. Même à CRF 4, il reste environ
2 dB jusqu'au plafond ; le 4:2:0 n'en explique qu'environ 0,5 dB (mesure du
30 septembre), le reste n'a pas été attribué.

Il n'y a plus de limite de durée, ni dans KGO ni dans Luma (avant le
31 octobre 2026 : 120 s). Un long clip coûte surtout du temps d'IA et de
l'espace disque dans le cache Kraken de Luma, environ 10 Mo par seconde à
60 FPS.

Sur le vrai Kraken (essai supervisé de Luma, 31 octobre 2026), un MP4 pour Luma
« 60 FPS » s'affiche à **30,7 FPS** : c'est le plafond du protocole USB de
l'écran (25 à 35 FPS selon le contenu, NZXT CAM compris). Le timing reste exact,
Luma saute simplement les images en trop ; un GIF ne fait pas mieux.

## Options avancees

- Source web: colle un lien TikTok et ajoute-le a la file. L'application prepare aussitot un MP4 local avec yt-dlp, puis tu peux le previsualiser, le couper et le cadrer avant de lancer la conversion.
- Extrait: renseigne un debut et/ou une fin en secondes pour convertir seulement une partie de la video.
- Timeline: deplace les poignees de debut/fin, navigue dans le MP4 et lis uniquement la selection en boucle avant la conversion. Le son est actif par defaut ; le bouton haut-parleur a cote de Lecture/Pause permet de le couper ou de le reactiver pour les apercus suivants dans la page. Le curseur Volume place sous les boutons regle le niveau de l'apercu : le volume et l'etat muet sont memorises dans le navigateur et repris tels quels au lancement suivant, meme apres un redemarrage. Si le navigateur bloque la lecture automatique avec son, clique sur Lecture. Les GIFs exportes restent sans son.
- Cadrage: ajuste le zoom et le deplacement horizontal/vertical du recadrage carre.
- Apercu temps reel: le mode Recadrer/Bandes, le zoom et la position sont reproduits directement dans la simulation Kraken.
- Estimation: l'interface estime la difficulte a partir de la duree selectionnee, du FPS max et de la limite cible (32, 60, 100, 200, 250 ou 300 MiB). Elle donne aussi la durée de conversion attendue, d'après la médiane des conversions terminées semblables de l'historique (même amélioration et même IA, même fluidification, GIF ou vidéo) ; sans conversion semblable, elle n'en affiche pas.
- 60 FPS: c'est la valeur par defaut de tous les profils. Un GIF ne stocke ses delais qu'en centiemes de seconde : FFmpeg alterne donc 20, 10 et 20 ms, ce qui fait exactement 60 FPS en moyenne (Luma accepte les delais de 10 ms). gifski, lui, releve tout delai sous 20 ms a 20 ms : ses GIF « 60 FPS » se jouaient a 50 FPS (49,97 FPS mesures sur quatre GIF du 29 octobre 2026). Depuis le 31 octobre 2026, KGO remet ensuite la timeline exacte dans le GIF (20, 10, 20 ms...) quand toutes ses images ont garde 20 ms ; sinon il le laisse tel quel. Si la cible en MiB ne tient pas, l'optimiseur baisse le FPS de lui-meme.

## Notes

Le GIF est un format lourd. Pour tenir sous 32 MiB ou 60 MiB, l'application essaie plusieurs profils en gardant d'abord une sortie carree propre, puis en baissant progressivement le framerate et le nombre de couleurs. La resolution de rendu ne descend jamais sous 640 x 640.

Quand un essai depasse la limite, l'application estime directement le FPS utile avec le ratio cible / taille obtenue, puis teste seulement quelques valeurs autour de cette estimation. Par exemple, si 30 FPS donne 60.65 MiB pour une cible 60 MiB, elle va tester autour de 29 FPS au lieu de descendre lentement.

Apres le premier GIF valide, un budget de polissage separe reste disponible pour augmenter couleurs, qualite, resolution ou FPS. L'application vise la zone haute sous la limite tout en conservant le candidat juge le plus qualitatif.

Plusieurs MP4 et liens TikTok peuvent etre ajoutes dans la meme file. Chaque
entrée reçoit un numéro fixe (`#001`, `#002`, etc.) qui ne change pas quand tu
réordonnes la file. Glisse une ligne pour la déplacer, ou utilise `✎` (ou un
double-clic sur son nom) pour lui donner un nom personnalisé. Clique une ligne
pour prévisualiser cette source et régler son extrait/cadrage ; le bouton `▶`
convertit une seule entrée et `Convertir la file` traite les entrées en attente
dans l'ordre. `Même mode pour tous` copie les réglages de l'entrée active sur
toute la file, sauf l'extrait (début/fin), propre à chaque vidéo. Une nouvelle
entrée reprend de même le mode courant mais part de la vidéo entière, et un
extrait qui dépasse la durée de sa vidéo est ramené à la vidéo entière au
chargement. Une file en cours peut être mise en pause après l'élément
actuel, puis reprise ; une erreur est relancée automatiquement jusqu'à trois
tentatives au total.

La file du navigateur est conservée localement (métadonnées dans le stockage
local, fichiers MP4 dans IndexedDB) afin de retrouver les entrées après une
réouverture de KGO. Les conversions créées côté serveur gardent en plus leur
numéro, leur position et leur lot horodaté dans `jobs/<id>/job.json`.

Une entrée convertie reste dans la file pendant la session (bouton `↻` pour la
reconvertir), puis en est retirée à la réouverture suivante de KGO : la file ne
garde que ce qui reste à faire, et le GIF terminé se retrouve dans l'historique.
Les entrées en attente, en erreur ou dont le fichier est à resélectionner sont
conservées.

L'historique regroupe les conversions d'un même lancement sous une `File du
date et heure précise`. Clique le groupe pour dérouler ses GIFs et retrouver
chaque numéro. Le panneau d'aperçu reste collé à droite sur grand écran ; un
aperçu historique affiche le GIF final et, quand la source originale existe,
le bouton `Source` donne accès à la timeline et au volume. Le GIF lui-même
reste muet, comme tout GIF exporté.

Sur une entrée qui a encore sa vidéo d'origine, `Reconvertir la source` ajoute
cette vidéo entière à la file au format `MP4 pour Luma`. Tu peux
choisir un autre format ou ajuster l'extrait avant de lancer la conversion.

Quand Luma est lance, le bouton `Ajouter a Luma` importe directement un GIF
ou un MP4 termine dans sa bibliotheque Medias. Le bouton attend la copie, la miniature et
la preparation Kraken avant de confirmer l'ajout. L'echange reste strictement
local entre KGO et `127.0.0.1:43129`.

Si Luma est fermé au moment d'un envoi automatique (`Après la conversion`),
l'envoi reste « en attente » dans le `job.json` et part dès que Luma répond :
KGO vérifie toutes les 15 s, et reprend au lancement les envois laissés en
attente. Les conversions faites avant ce changement gardent leur erreur ; le
bouton `Ajouter a Luma` de l'historique les envoie.

## Boite d'entree Kuro

Cette intégration utilise Kuro et Yoru, des projets séparés de KGO. Tu peux
importer un lien TikTok directement dans KGO.

Depuis une fiche Kuro marquee `J'aime`, Yoru peut proposer des edits TikTok
publics. Kuro peut aussi ajouter directement une video TikTok avec son bouton
discret `+ KGO`. Le lien est garde dans la petite file locale de Kuro si KGO est
ferme, puis transmis automatiquement a l'ouverture de l'interface. Quand KGO
est deja lance, l'envoi arrive directement dans sa boite d'entree locale sur
`127.0.0.1:4130`.

Le lien reste persistant dans `inbox.json` cote KGO : il n'est retire qu'apres
que KGO a reussi a telecharger et preparer la source dans sa file.

Kuro et Yoru ne telechargent aucune video. KGO valide a nouveau le domaine
TikTok, utilise son flux yt-dlp/Chrome isole existant et conserve les reglages
de cadrage et de qualite sous le controle de l'utilisateur. L'etape
`Ajouter a Luma` reste separee et n'applique aucun profil materiel.

Contrat local :

- `POST /api/search/tiktok` recoit une requete Yoru bornee et une limite de
  1 a 8. KGO charge la recherche dans un profil Chrome headless temporaire,
  extrait uniquement les URLs `/@createur/video/{id}`, supprime le profil et
  garde le resultat en memoire 15 minutes. Cette etape ne telecharge rien ;
- `POST /api/inbox/tiktok` recoit `url`, `contextTitle`, `candidateTitle` et
  `candidateId`. Seuls les domaines TikTok HTTP(S) sont acceptes ;
- `GET /api/inbox` retourne les liens en attente, bornes aux 100 derniers ;
- `DELETE /api/inbox/{id}` acquitte un lien apres preparation reussie ;
- un meme URL deja en attente est deduplique et retourne avec
  `duplicate: true`.

La boite d'entree est locale, sans authentification reseau, car le serveur
ecoute exclusivement sur `127.0.0.1`. Elle ne doit pas etre exposee sur le LAN.

Chaque conversion ecrit un petit `job.json` dans son dossier. L'historique peut donc retrouver les GIFs termines apres redemarrage. Le bouton `Nettoyer` supprime les conversions terminees et leurs fichiers locaux dans `jobs/`.

Pour utiliser un vrai gifski CLI, renseigne son chemin dans le panneau `Configuration moteur` de l'interface. Le CLI officiel peut recevoir un flux FFmpeg, donc l'application lui enverra des images preparees par FFmpeg au lieu de lui demander d'ouvrir directement le MP4.

Pour utiliser les liens TikTok, renseigne aussi le chemin `yt-dlp.exe` dans le meme panneau si l'application ne le detecte pas automatiquement. Les liens sont acceptes uniquement depuis un domaine TikTok.

TikTok casse régulièrement les anciennes versions de yt-dlp. Sous son chemin,
`Configuration moteur` affiche la date de la version utilisée (en orange au-delà
de 30 jours) et le bouton `Mettre à jour yt-dlp` lance sa propre mise à jour
(`yt-dlp -U`, même canal stable ou nightly). Elle remplace l'exécutable en place,
donc un `yt-dlp.exe` rangé dans un dossier protégé (Program Files) ou installé
avec pip ne peut pas se mettre à jour ainsi : le message l'indique. Quand un lien
TikTok échoue avec un yt-dlp trop ancien, l'erreur propose la mise à jour.
Routes : `GET /api/tools/ytdlp` et `POST /api/tools/ytdlp/update`.
## Moteurs d’amélioration IA

Dans Paramètres avancés → Amélioration → IA Anime, le menu Moteur IA permet
de choisir APISR ×2, AniSD ×2 ou Real-ESRGAN. Le choix est conservé par entrée de file.
Les anciens réglages continuent d'utiliser Real-ESRGAN. APISR et AniSD
nécessitent un runtime CUDA et des scripts d’intégration locaux qui ne sont
pas fournis dans le dépôt public.

AniSD ×2 (« fidèle max », ajouté le 29 octobre 2026) nettoie la compression sans
redessiner les traits, là où APISR les reconstruit. Il passe par TensorRT : environ
1,6 fois plus lent qu'APISR, et le premier usage prépare le moteur pour la carte
(environ 45 s).

Comparer les IA : le bouton « Comparer les IA » (vidéo active de la file : fichier
ou lien TikTok) et le même bouton sur une ligne de l'historique génèrent une version
par moteur disponible (sans IA, Real-ESRGAN, APISR, AniSD), avec les réglages
courants. Le nom du moteur est incrusté en bas à gauche de chaque sortie, après
l'IA ; les versions sont traitées une par une dans un lot « Comparaison IA ».
Depuis l'historique, l'extrait (début/fin) de l'ancienne conversion n'est pas repris.

Le comparateur s'ouvre à la fin d'une comparaison, et depuis l'historique avec
« Côte à côte » sur le lot « Comparaison IA ». Toutes les versions suivent une
horloge commune : les GIF sont décodés avec leurs délais réels (Chrome ou Edge,
`ImageDecoder`), les vidéos recalées dessus. Deux dispositions : `Rideau` (deux
versions superposées, glisser sur l'image pour déplacer la séparation) et
`Grille` (jusqu'à quatre). Espace lecture, ← → une image, Z zoom ×2 puis ×4 en
pixels réels, centré sous la souris. Chaque version affiche ses FPS et sa taille.

## Fluidification RIFE (31 octobre 2026)

`Paramètres avancés → Amélioration → Fluidifier (RIFE)` invente les images
manquantes jusqu'aux `FPS max` (60 au plus), avec ou sans IA Anime (après elle :
moins d'images à agrandir). L'anime est souvent animé « en deux » ou « en trois »
(un dessin tenu 2 ou 3 images) : KGO retire d'abord ces doublons (`mpdecimate`),
puis RIFE crée les étapes entre deux dessins proches, aux instants exacts de la
cadence visée. Deux dessins séparés de plus de 0,15 s (une pose) ou par un
changement de plan (`scdet`, score ≥ 10) restent tels quels, sans fondu.
Les exports vidéo conservent le son par défaut, y compris après l'IA et RIFE.

Décompresse l’[archive Windows de rife-ncnn-vulkan 20221029](https://github.com/nihui/rife-ncnn-vulkan/releases/tag/20221029)
dans `tools/rife/`. Ce dossier doit contenir directement
`rife-ncnn-vulkan.exe`, ses DLL et le dossier du modèle `rife-v4.6/`.
Sur une RTX 4070 Ti SUPER : environ 110 images
générées par seconde. Mesuré sur une mire « en deux » à 24 FPS : 120 images à
60 FPS dont plus de 100 différentes, contre 24 dessins à l'origine. Le rendu sur
un vrai anime est une affaire de goût : la version `+ RIFE` du comparateur est
faite pour en juger.

Pour isoler des tests, définir `KGO_DATA_DIR` vers un dossier dédié avant de
lancer le serveur. Cette variable déplace jobs, sources et boîte Kuro, sans
changer le répertoire du code ni les réglages outils.

Un outil (FFmpeg, gifski, IA, RIFE) qui n'écrit plus rien pendant 20 minutes
est arrêté, avec tout ce qu'il a lancé, pour libérer la file ; yt-dlp l'est
après 3 minutes. `KGO_TOOL_IDLE_TIMEOUT_MS` change le premier délai (0 : jamais).
Fermer KGO (Ctrl+C) arrête la conversion en cours : elle apparaît « Interrompue »
au lancement suivant, qui supprime aussi les fichiers temporaires orphelins.
