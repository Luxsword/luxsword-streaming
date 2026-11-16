import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("animation du pack", () => {
  const collectionSource = readFileSync(resolve(process.cwd(), "client/src/pages/Collection.tsx"), "utf8");
  const cssSource = readFileSync(resolve(process.cwd(), "client/src/index.css"), "utf8");

  it("conserve le même emballage pour tous les rangs", () => {
    expect(collectionSource).toContain("template-pack-body");
    expect(collectionSource).toContain("template-pack-top");
    expect(collectionSource).not.toContain('pack-luxsword-dore_0df74efe.webp');
    expect(collectionSource).toContain('lx-pack-neon-transparent_3a758952.webp');
    expect(collectionSource).toContain("template-pack-stage");
    expect(collectionSource).not.toContain('PACK · ÉVEIL COSMIQUE');
    expect(collectionSource).not.toContain('className={`relative mx-auto h-64 w-48 border-2 bg-black transition-transform duration-300 ${theme}`');
  });

  it("utilise une main blanche lumineuse comme poignée d’ouverture", () => {
    expect(collectionSource).toContain('aria-label="Faire glisser la main lumineuse de gauche à droite"');
    expect(collectionSource).toContain("<Hand");
    expect(collectionSource).not.toContain('luxsword-red-katana_279770ec.webp');
    expect(collectionSource).toContain("template-pack-tab");
    expect(collectionSource).toContain("hand-closing");
    expect(collectionSource).toContain("hand-open");
    expect(collectionSource).toContain("fill-white");
    expect(collectionSource).toContain("Tire la languette de gauche vers la droite");
    expect(collectionSource).toContain("Découpe le haut du pack pour faire sortir les cartes");
  });

  it("contient entièrement l’image du pack dans son cadre", () => {
    expect(collectionSource).toContain("template-pack-body");
    expect(collectionSource).toContain("template-pack-top");
    expect(collectionSource).not.toContain('absolute inset-1 overflow-hidden bg-black');
    expect(collectionSource).not.toContain('pack-luxsword-dore_a1399838.png" alt="Pack Luxsword_ noir et doré" className="absolute inset-0 h-full w-full object-cover"');
  });

  it("garde des effets de révélation distincts selon la rareté", () => {
    expect(collectionSource).toContain('db-reveal-s');
    expect(collectionSource).toContain('db-reveal-a');
    expect(collectionSource).toContain('db-reveal-b');
    expect(collectionSource).toContain('stage === "charge"');
    expect(cssSource).toContain('@keyframes db-energy-charge');
    expect(cssSource).toContain('.db-reveal-s');
    expect(cssSource).toContain('.db-reveal-standard');
  });

  it("fait tourner fortement la carte S puis la stabilise au reveal", () => {
    expect(cssSource).toContain('@keyframes db-summon-spin');
    expect(cssSource).toContain('rotate(-1080deg)');
    expect(cssSource).toContain('rotate(0deg)');
    expect(cssSource).toContain('.db-reveal-s { animation: db-summon-spin 1500ms');
  });

  it("colore l’écran selon le rang uniquement pendant la révélation", () => {
    expect(collectionSource).toContain('stage === "logo" || stage === "pack" ? "pack-screen-neutral" : screenTone');
    expect(cssSource).toContain('.pack-screen-s { background: radial-gradient');
    expect(cssSource).toContain('.pack-screen-a { background: radial-gradient');
    expect(cssSource).toContain('.pack-screen-b { background: radial-gradient');
    expect(cssSource).toContain('.pack-screen-d { background: radial-gradient');
    expect(cssSource).toContain('.pack-screen-e { background: radial-gradient');
  });

  it("retire la Collection du rendu pendant toute l’ouverture", () => {
    expect(collectionSource).toContain("!opening &&");
    expect(collectionSource).toContain("selectedCard &&");
    expect(collectionSource).toContain('onCollection={() => setOpening(false)}');
  });

  it("utilise la position administrée pour afficher les cartes", () => {
    expect(collectionSource).toContain('position?: number');
    expect(collectionSource).toContain('sort((a, b) => (a.position ?? 999) - (b.position ?? 999))');
    expect(collectionSource).toContain('position: 1');
    expect(collectionSource).toContain('position: 2');
  });

  it("limite les ouvertures à 10 packs par compte Twitch et se réinitialise à minuit local", () => {
    expect(collectionSource).toContain('const dailyPackLimit = 10');
    expect(collectionSource).toContain('now.getFullYear()');
    expect(collectionSource).toContain('now.getMonth() + 1');
    expect(collectionSource).toContain('now.getDate()');
    expect(collectionSource).not.toContain('new Date().toISOString().slice(0, 10)');
    expect(collectionSource).toContain('trpc.twitch.packStatus.useQuery');
    expect(collectionSource).toContain('claimPack.mutateAsync');
    expect(collectionSource).toContain('packsRemaining === 0');
    expect(collectionSource).toContain("La limite de 10 packs pour aujourd’hui est atteinte.");
  });

  it("adapte le bouton album au mobile et masque le sélecteur du pack unique", () => {
    expect(collectionSource).toContain('flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between');
    expect(collectionSource).toContain('w-full items-center justify-center');
    expect(collectionSource).toContain('config.packs.length > 1');
    expect(collectionSource).toContain('Choisir un pack');
  });
  it("retire Images obtenues sans supprimer les cartes ni l’accès aux tomes", () => {
    expect(collectionSource).not.toContain("Images obtenues");
    expect(collectionSource).toContain("Tes cartes");
    expect(collectionSource).toContain("Voir toute ta collection");
    expect(collectionSource).toContain("config.cards.map(card => (");
  });

  it("révèle cinq cartes dans l’interface du modèle", () => {
    expect(collectionSource).toContain('Array.from({ length: 5 }');
    expect(collectionSource).toContain('className={`template-cards ${burstClass}`}');
    expect(collectionSource).toContain('template-card-inner');
    expect(collectionSource).toContain('relative text-center');
    expect(collectionSource).not.toContain('border-2 border-white bg-black shadow-[0_0_70px_rgba(255,255,255,.38)]');
    expect(collectionSource).not.toContain('absolute bottom-0 inset-x-0 bg-black/80 px-3 py-2 text-left');
  });

  it("conserve les cartes avec une clé stable même si leur image ou leur rang change", () => {
    expect(collectionSource).toContain('cardRegistryKey = "luxsword:collection:card-registry"');
    expect(collectionSource).toContain('card.id ?? cardId(card)');
    expect(collectionSource).toContain('legacyKeyFor(card)');
    expect(collectionSource).toContain('current[stableKey] = current[oldKey]');
    expect(collectionSource).toContain('window.localStorage.setItem(inventoryKey, JSON.stringify(current))');
  });

  it("permet de configurer plus de 100 cartes dans un tome", () => {
    const adminSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminCollection.tsx"), "utf8");
    const routerSource = readFileSync(resolve(process.cwd(), "server/routers/content.ts"), "utf8");
    expect(adminSource).toContain("jusqu’à 500 cartes par tome");
    expect(adminSource).toContain('aria-label="Nombre de cases"');
    expect(routerSource).toContain("slots: z.number().int().min(1).max(500)");
    expect(routerSource).toContain("cardKeys: z.array(z.string().max(2048)).max(500)");
    expect(routerSource).toContain("cards: z.array(collectionCard).max(500)");
  });

  it("permet un emplacement global et un emplacement différent dans chaque tome", () => {
    const adminSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminCollection.tsx"), "utf8");
    const routerSource = readFileSync(resolve(process.cwd(), "server/routers/content.ts"), "utf8");
    expect(adminSource).toContain("Case globale");
    expect(adminSource).toContain("Ordre des cartes dans ce tome");
    expect(adminSource).toContain("updateTomeCardPosition");
    expect(adminSource).toContain("cardPositions");
    expect(collectionSource).toContain("tome?.cardPositions?.[keyFor(a)]");
    expect(routerSource).toContain("cardPositions: z.record");
  });

  it("réordonne immédiatement les cartes administrées selon leur emplacement global", () => {
    const adminSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminCollection.tsx"), "utf8");
    expect(adminSource).toContain('.sort((a, b) => (a.position ?? 999) - (b.position ?? 999))');
  });

  it("réserve la carte récompense à la complétion totale du tome", () => {
    const adminSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminCollection.tsx"), "utf8");
    const routerSource = readFileSync(resolve(process.cwd(), "server/routers/content.ts"), "utf8");
    expect(collectionSource).toContain("tomeComplete");
    expect(collectionSource).toContain("Récompense verrouillée");
    expect(collectionSource).toContain("rewardCard");
    expect(adminSource).toContain("Récompense de complétion");
    expect(adminSource).toContain("uploadTomeReward");
    expect(routerSource).toContain("completionReward: z.object");
  });

  it("débloque la récompense uniquement après la complétion du tome", () => {
    expect(collectionSource).toContain('findPendingTomeReward(config.cards, config.tomes, inventory)');
    expect(collectionSource).toContain('claimTomeReward.mutateAsync()');
    expect(collectionSource).toContain('if (rewardClaim.claimed)');
    expect(collectionSource).toContain('Une récompense vous attend dans la Collection.');
    expect(collectionSource).not.toContain('const rewardToReveal = pendingReward');
    expect(collectionSource).toContain('result: "reward" as Result');
    expect(collectionSource).toContain('window.localStorage.removeItem(pendingRewardKey)');
    expect(collectionSource).not.toContain('const rewardReady = Boolean');
  });

  it("affiche les cartes obtenues et verrouillées du tome", () => {
    expect(collectionSource).toContain('progress.owned');
    expect(collectionSource).toContain('progress.total - progress.owned');
  });

  it("garde l’ordre général de la Collection dans le Tome 1", () => {
    expect(collectionSource).toContain('tome?.id !== "tome-1"');
    expect(collectionSource).toContain('const cards = getTomeCards(config.cards, tome)');
    expect(collectionSource).toContain('const rawKeys = cards.map(keyFor)');
  });

  it("renumérote les cases des tomes sans trous à partir de 1", () => {
    const adminSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminCollection.tsx"), "utf8");
    expect(adminSource).toContain('Object.fromEntries(originalKeys.map((key, index) => [key, index + 1]))');
    expect(adminSource).toContain('slots: Math.max(1, originalKeys.length)');
  });

  it("ajuste les cases quand un ancien tome contient déjà plus de cartes", () => {
    const adminSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminCollection.tsx"), "utf8");
    expect(adminSource).toContain("slots: Math.max(1, originalKeys.length)");
    expect(adminSource).toContain("slots: Math.max(1, cardKeys.length)");
    expect(adminSource).toContain("Chaque carte ajoutée occupe automatiquement une case");
  });

  it("affiche exactement une case par carte dans l’album public", () => {
    expect(collectionSource).toContain("const cards = getTomeCards(config.cards, tome)");
    expect(collectionSource).toContain("cards.map(card => (");
    expect(collectionSource).not.toContain("Math.max(tome?.slots ?? cards.length, cards.length)");
  });

  it("permet un fond différent pour chaque tome", () => {
    const adminSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminCollection.tsx"), "utf8");
    const routerSource = readFileSync(resolve(process.cwd(), "server/routers/content.ts"), "utf8");
    expect(adminSource).toContain("backgroundImageUrl");
    expect(adminSource).toContain("uploadTomeBackground");
    expect(adminSource).toContain("Image de fond du tome");
    expect(collectionSource).toContain("tome?.backgroundImageUrl");
    expect(collectionSource).toContain("backgroundImage: `url(${tome.backgroundImageUrl})`");
    expect(routerSource).toContain("backgroundImageUrl: z.string().max(2048)");
  });

  it("corrige les doublons d’emplacement dès la saisie et protège les changements non enregistrés", () => {
    const adminSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminCollection.tsx"), "utf8");
    expect(adminSource).toContain("L’emplacement était déjà utilisé");
    expect(adminSource).toContain("const isDirty = cards !== null");
    expect(adminSource).toContain("beforeunload");
    expect(adminSource).toContain("Rechercher une carte ou un rang");
  });

  it("expose les vues par période et les classements Collection dans les statistiques", () => {
    const dbSource = readFileSync(resolve(process.cwd(), "server/db.ts"), "utf8");
    const statsSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminStats.tsx"), "utf8");
    expect(dbSource).toContain("replayViewEvents");
    expect(dbSource).toContain("last24Hours");
    expect(dbSource).toContain("topCards");
    expect(dbSource).toContain("topCollectors");
    expect(statsSource).toContain("Vues · 24 heures");
    expect(statsSource).toContain("Cartes les plus obtenues");
    expect(statsSource).toContain("Collections les plus avancées");
  });

  it("permet de trier et filtrer le catalogue avec une progression de lecture", () => {
    const replaySource = readFileSync(resolve(process.cwd(), "client/src/pages/Replays.tsx"), "utf8");
    expect(replaySource).toContain("Plus vues");
    expect(replaySource).not.toContain("Toutes qualités");
    expect(replaySource).toContain("Toutes playlists");
    expect(replaySource).toContain("useReplayProgress");
    const progressHook = readFileSync(resolve(process.cwd(), "client/src/hooks/useReplayProgress.ts"), "utf8");
    expect(progressHook).toContain("replayProgressStorageKey");
    expect(replaySource).toContain("progressSeconds");
  });

  it("gère les annonces actives, programmées, ordonnées et miniaturées", () => {
    const schemaSource = readFileSync(resolve(process.cwd(), "drizzle/schema.ts"), "utf8");
    const routerSource = readFileSync(resolve(process.cwd(), "server/routers/content.ts"), "utf8");
    const adminSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminAnnouncements.tsx"), "utf8");
    const dbSource = readFileSync(resolve(process.cwd(), "server/db.ts"), "utf8");
    expect(schemaSource).toContain("isActive: int(\"isActive\")");
    expect(schemaSource).toContain("scheduledAt: timestamp(\"scheduledAt\")");
    expect(routerSource).toContain("scheduledAt: z.coerce.date()");
    expect(routerSource).toContain("thumbnailUrl: z.string().max(2048)");
    expect(adminSource).toContain("Publication programmée");
    expect(adminSource).toContain("moveImage");
    expect(adminSource).toContain("moveVideo");
    expect(dbSource).toContain("announcements.scheduledAt");
  });

  it("propose un profil Collection synchronisé avec Twitch", () => {
    const appSource = readFileSync(resolve(process.cwd(), "client/src/App.tsx"), "utf8");
    const profileSource = readFileSync(resolve(process.cwd(), "client/src/pages/CollectionProfile.tsx"), "utf8");
    expect(appSource).toContain("/collection/profil");
    expect(profileSource).toContain("trpc.twitch.myCollection.useQuery");
    expect(profileSource).toContain("@{status.data.login}");
    expect(profileSource).toContain("Cartes uniques");
  });
  it("célèbre la fin d’un tome et joue un son lors de la révélation", () => {
    expect(collectionSource).toContain("TomeCompletionCelebration");
    expect(collectionSource).toContain("playRevealSound(result)");
    expect(collectionSource).toContain("setCompletionCelebration");
    expect(cssSource).toContain(".tome-celebration-rays");
  });

  it("expose le journal admin et la révocation globale des sessions", () => {
    const routerSource = readFileSync(resolve(process.cwd(), "server/routers.ts"), "utf8");
    const contextSource = readFileSync(resolve(process.cwd(), "server/_core/context.ts"), "utf8");
    const securitySource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminSecurity.tsx"), "utf8");
    expect(routerSource).toContain("loginHistory: adminProcedure.query");
    expect(routerSource).toContain("revokeAllSessions: adminProcedure.mutation");
    expect(contextSource).toContain("getAdminSessionsRevokedAt");
    expect(securitySource).toContain("Déconnecter tous les appareils");
    expect(securitySource).toContain("Dernières connexions");
  });

  it("journalise les ouvertures Twitch et affiche leurs statistiques", () => {
    const twitchSource = readFileSync(resolve(process.cwd(), "server/routers/twitch.ts"), "utf8");
    const dbSource = readFileSync(resolve(process.cwd(), "server/db.ts"), "utf8");
    const statsSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminStats.tsx"), "utf8");
    expect(twitchSource).toContain("recordPackOpening");
    expect(twitchSource).toContain("packOpeningStats");
    expect(dbSource).toContain("getPackOpeningStats");
    expect(statsSource).toContain("Ouvertures de packs");
  });

  it("prépare les contenus récents, l’export CSV et les vidéos externes", () => {
    const homeSource = readFileSync(resolve(process.cwd(), "client/src/pages/Home.tsx"), "utf8");
    const replaySource = readFileSync(resolve(process.cwd(), "client/src/pages/Replays.tsx"), "utf8");
    const adminCollectionSource = readFileSync(resolve(process.cwd(), "client/src/pages/AdminCollection.tsx"), "utf8");
    const announcementSource = readFileSync(resolve(process.cwd(), "client/src/pages/PublicPages.tsx"), "utf8");
    expect(homeSource).toContain("Nouveau");
    expect(replaySource).toContain("Nouveau");
    expect(adminCollectionSource).toContain("exportLogs");
    expect(adminCollectionSource).toContain("TomeLayoutPreview");
    expect(announcementSource).toContain("getExternalEmbedUrl");
  });

  it("programme les rediffusions et confirme leur publication", () => {
    const schemaSource = readFileSync(resolve(process.cwd(), "drizzle/schema.ts"), "utf8");
    const routerSource = readFileSync(resolve(process.cwd(), "server/routers/replays.ts"), "utf8");
    const adminSource = readFileSync(resolve(process.cwd(), "client/src/pages/Admin.tsx"), "utf8");
    const dbSource = readFileSync(resolve(process.cwd(), "server/db.ts"), "utf8");
    expect(schemaSource).toContain('scheduledAt: timestamp("scheduledAt")');
    expect(routerSource).toContain("scheduledAt: z.coerce.date()");
    expect(adminSource).toContain("Programmer la publication");
    expect(adminSource).toContain("Rediffusion programmée");
    expect(dbSource).toContain("replays.scheduledAt");
  });

  it("conserve la nouvelle animation avec un pack lisible et un bouton Skip", () => {
    expect(collectionSource).toContain('stage: "logo" | "pack" | "charge" | "burst"');
    expect(collectionSource).toContain("Passer l’animation");
    expect(collectionSource).toContain("Découpe le haut du pack pour faire sortir les cartes");
    expect(collectionSource).toContain("template-pack-gap");
    expect(collectionSource).toContain("Récompense disponible");
  });

  it("affiche Potion, Haricot Senzu ou Énergie dans la catégorie Rien", () => {
    expect(collectionSource).toContain('name: "Potion"');
    expect(collectionSource).toContain('name: "Haricot Senzu"');
    expect(collectionSource).toContain('name: "Énergie"');
    expect(collectionSource).toContain('Rien · non collectionnable');
    expect(collectionSource).toContain("les objets Rien restent visuels uniquement");
    expect(collectionSource).toContain("nothingItem:");
    expect(collectionSource).toContain("pickNothingItem()");
  });

  it("ne sauvegarde jamais l’objet Rien dans l’inventaire", () => {
    expect(collectionSource).toContain('if (drawnCard.card && drawnCard.card.rank !== "unique")');
    expect(collectionSource).toContain("window.localStorage.setItem(inventoryKey, JSON.stringify(next))");
    expect(collectionSource).toContain("setNothingItem");
    expect(collectionSource).not.toContain('next[keyFor(nothingItem)]');
  });
});
