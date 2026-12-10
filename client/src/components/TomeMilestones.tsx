import { useEffect, useRef, useState } from "react";
import { Trophy } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getTomeProgress, type CollectionCard, type TomeMembership } from "@shared/collectionProgress";

type Tome = TomeMembership & { title: string; completionReward?: unknown };
type Milestone = { tome: Tome; accountId: string; key: string };
export default function TomeMilestones({ cards, tomes, inventory, accountId, ready, active }: {
  cards: CollectionCard[]; tomes: Tome[]; inventory: Record<string, number>; accountId: string | null; ready: boolean; active: boolean;
}) {
  const [pending, setPending] = useState<Milestone[]>([]);
  const memorySeen = useRef(new Set<string>());
  useEffect(() => {
    if (!ready || !accountId) return;
    const next: Milestone[] = [];
    for (const tome of tomes) {
      if (!getTomeProgress(cards, tome, inventory).complete) continue;
      const key = `luxsword:collection:tome-celebrated:${accountId}:${tome.id}`;
      if (memorySeen.current.has(key)) continue;
      memorySeen.current.add(key);
      try { if (localStorage.getItem(key)) continue; } catch { /* Per-session fallback. */ }
      next.push({ tome, accountId, key });
    }
    if (next.length) setPending(current => [...current, ...next]);
  }, [cards, tomes, inventory, accountId, ready]);
  const milestone = pending.find(item => item.accountId === accountId);
  const tome = milestone?.tome;
  const open = ready && active && Boolean(milestone);
  useEffect(() => {
    // Do not consume a celebration while an opening animation or another viewer hides it.
    if (!open || !milestone) return;
    try { localStorage.setItem(milestone.key, "1"); } catch { /* Per-session fallback never changes eligibility. */ }
  }, [open, milestone]);
  const dismiss = () => setPending(current => current.filter(item => item.key !== milestone?.key));
  return <Dialog open={open} onOpenChange={nextOpen => { if (!nextOpen) dismiss(); }}>
    <DialogContent className="isolate max-w-md overflow-hidden rounded-2xl border-amber-200/40 bg-zinc-950 p-7 text-center text-white sm:p-10">
      <div aria-hidden="true" className="tome-celebration-rays pointer-events-none absolute inset-[-40%] -z-10" />
      <div className="tome-milestone-emblem mx-auto grid h-24 w-24 place-items-center rounded-full border border-amber-200/60 bg-amber-200/10 text-amber-200 shadow-[0_0_50px_rgba(253,230,138,.2)]"><Trophy className="h-12 w-12" /></div>
      <DialogHeader className="mt-5 text-center sm:text-center"><DialogTitle className="text-4xl font-extrabold">{tome?.title} terminé !</DialogTitle><DialogDescription className="mt-3 text-base leading-6 text-zinc-200">Tu as obtenu toutes les cartes uniques de ce tome. Bravo !{Boolean(tome?.completionReward) && " Ta récompense surprise se récupère en ouvrant un pack, si tu ne l’as pas déjà obtenue."}</DialogDescription></DialogHeader>
      <button type="button" onClick={dismiss} className="mt-5 min-h-12 rounded-md bg-amber-200 px-5 py-3 text-sm font-bold text-black">Continuer ma collection</button>
    </DialogContent>
  </Dialog>;
}
