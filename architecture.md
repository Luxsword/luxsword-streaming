# Architecture — Luxsword Streaming

Le projet existant utilise React 19, Vite, Tailwind CSS 4, TypeScript, tRPC 11 et Drizzle/MySQL. Le serveur Express dans `server/_core/index.ts` sert les APIs et Vite en développement, puis les fichiers compilés en production. `pnpm dev` est déclaré comme serveur Webdev géré sur le port 3000. Le dépôt et son historique sont conservés.

L’identité visuelle existante est inchangée : fond noir, texte blanc, miniatures authentiques en couleur et accents violets pour la Collection. Les composants publics et mobiles existants restent la référence de design.

Les fichiers de polices d’origine sont servis depuis `client/public/fonts`, et leurs déclarations sont regroupées dans `client/src/fonts.css`. Barlow et Barlow Condensed conservent leurs graisses réelles et leurs sous-ensembles latins ; les licences sont conservées. Les préchargements critiques restent sur le même domaine. Dubai Medium est utilisé en graisse 500 sans synthèse de gras dans les onglets. Les cadres de lecture ne dépendent plus d’une hauteur en pourcentage sans référence ; `client/src/lib/youtubeApi.ts` mutualise le chargement tiers avec timeout et gestion du blocage.

La détection Twitch dans `server/twitchLive.ts` est une lecture de l’API Twitch, partagée entre requêtes simultanées et mise en cache. Seule la procédure `featured.liveStatus` la consulte pour le bloc `TwitchLiveNow` en haut de l’accueil et les notifications dédupliquées. Elle ne crée ni ne modifie d’annonce. `listPublishedAnnouncements` et `listPublicHighlights` excluent les anciennes annonces automatiques Twitch avant la sélection et la pagination, sans supprimer les archives administrateur ni toucher aux contenus éditoriaux.

Les collections restent gérées par les modules existants et la base MySQL partagée. Les tests de cette évolution simulent les services externes et n’écrivent aucune donnée de production.
