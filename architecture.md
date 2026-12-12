# Architecture — Luxsword Streaming

Le projet existant utilise React 19, Vite, Tailwind CSS 4, TypeScript, tRPC 11 et Drizzle/MySQL. Le serveur Express dans `server/_core/index.ts` sert les APIs et Vite en développement, puis les fichiers compilés en production. `pnpm dev` est déclaré comme serveur Webdev géré sur le port 3000. Le dépôt et son historique sont conservés.

L’identité visuelle existante est inchangée : fond noir, texte blanc, miniatures authentiques en couleur et accents violets pour la Collection. Les composants publics et mobiles existants restent la référence de design.

La détection Twitch dans `server/twitchLive.ts` est une lecture de l’API Twitch, partagée entre requêtes simultanées et mise en cache. Seule la procédure `featured.liveStatus` la consulte pour le bloc `TwitchLiveNow` en haut de l’accueil et les notifications dédupliquées. Elle ne crée ni ne modifie d’annonce. `listPublishedAnnouncements` et `listPublicHighlights` excluent les anciennes annonces automatiques Twitch avant la sélection et la pagination, sans supprimer les archives administrateur ni toucher aux contenus éditoriaux.

Les collections restent gérées par les modules existants et la base MySQL partagée. Les tests de cette évolution simulent les services externes et n’écrivent aucune donnée de production.
