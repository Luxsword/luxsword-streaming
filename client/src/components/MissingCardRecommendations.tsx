import { easiestMissingCards } from "@shared/collectionInsights";
import { collectionCardKey, type CollectionCard } from "@shared/collectionProgress";

type Props = {
  cards: (CollectionCard & { packIds?: string[] })[];
  drops: { rank: string; rate: number }[];
  packs: { id: string; title: string }[];
  inventory: Record<string, number>;
};

export default function MissingCardRecommendations({ cards, drops, packs, inventory }: Props) {
  const recommendations = easiestMissingCards(cards, drops, packs, inventory);
  return <section className="mt-8 rounded-xl border border-white/15 bg-white/[.025] p-5 sm:p-6" aria-labelledby="missing-cards-title">
    <h2 id="missing-cards-title" className="text-2xl font-bold">Les cartes manquantes les plus accessibles</h2>
    <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-400">Classées par probabilité d’obtenir cette carte précise dans le pack indiqué. Le tirage reste aléatoire : aucune ouverture ne garantit une carte, même après plusieurs essais.</p>
    {recommendations.length ? <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{recommendations.map(({ card, pack, probability }) => <li key={collectionCardKey(card)} className="min-w-0 overflow-hidden rounded-lg border border-white/10 bg-black/30">
      <img src={card.imageUrl} alt={card.name} width={200} height={300} loading="lazy" decoding="async" className="aspect-[2/3] w-full object-contain" />
      <div className="p-3"><h3 className="text-sm font-semibold leading-5 text-white">{card.name}</h3><p className="mt-2 text-xs text-violet-200">Rang {card.rank} · {probability.toLocaleString("fr-FR", { maximumFractionDigits: 3 })} % par pack</p><p className="mt-1 text-xs text-zinc-400">{pack?.title}</p></div>
    </li>)}</ul> : <p className="mt-4 text-sm text-violet-200">{cards.length && cards.every(card => inventory[collectionCardKey(card)] > 0) ? "Toutes les cartes de base sont obtenues. Bravo !" : "Aucune carte manquante disponible dans les packs actuels."}</p>}
  </section>;
}
