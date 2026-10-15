# KGO — consignes des agents

Carbone : Lithium (Li, Z=3), anciennement `KrakenGifOptimizer`. Règles communes
et registre : `C:\dev\CLAUDE.md` et `C:\dev\registry\projects.yaml` (sur ce PC).

Kraken GIF Optimizer (KGO) est une application locale Windows : vidéo courte
vers GIF pour l'écran NZXT Kraken, MP4 pour Luma ou vidéo H.264/H.265/VP9/AV1.

- Stack : Node.js 18+, sans dépendance npm. FFmpeg et FFprobe dans le PATH ;
  gifski, yt-dlp et Real-ESRGAN optionnels (`tools/`, chemins dans `config.json`).
- Lancer : `start.bat` ou `launch.vbs`, puis http://localhost:4130.
  Raccourci du menu Démarrer : `install-start-menu.ps1`.
- Tester : `npm test`.
- Liens : Luma sur `127.0.0.1:43129` (`src/luma-bridge.js`, `KGO_LUMA_PORT`
  pour les tests) ; boîte d'entrée alimentée par Kuro.
- Données locales ignorées par Git, à ne jamais committer ni lire en entier :
  `config.json`, `inbox.json`, `jobs/`, `backups/`, `experiments/`, `models/`,
  `sources/`.
- Détails fonctionnels : `README.md`.
