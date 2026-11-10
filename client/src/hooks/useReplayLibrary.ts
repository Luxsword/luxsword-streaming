import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { anonymousLibraryKey, libraryChangedEvent, parseReplayLibrary, type LibraryFlags, type ReplayLibrary } from "@shared/replayLibrary";

export function useReplayLibrary() {
  const utils = trpc.useUtils();
  const account = trpc.replayLibrary.mine.useQuery(undefined, { retry: false, staleTime: 0, refetchOnWindowFocus: true });
  const [guest, setGuest] = useState<ReplayLibrary>({});
  useEffect(() => {
    const refresh = () => { try { setGuest(parseReplayLibrary(localStorage.getItem(anonymousLibraryKey))); } catch { setGuest({}); } };
    refresh(); window.addEventListener("storage", refresh); window.addEventListener(libraryChangedEvent, refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener(libraryChangedEvent, refresh); };
  }, []);
  const update = trpc.replayLibrary.setFlag.useMutation({
    onMutate: async input => {
      await utils.replayLibrary.mine.cancel();
      const previous = utils.replayLibrary.mine.getData();
      utils.replayLibrary.mine.setData(undefined, current => {
        if (!current?.connected) return current;
        const old = current.entries.find(entry => entry.replayId === input.replayId) ?? { replayId: input.replayId, favorite: 0, watchLater: 0 };
        return { ...current, entries: [...current.entries.filter(entry => entry.replayId !== input.replayId), { ...old, [input.field]: input.value ? 1 : 0 }] };
      });
      return { previous };
    },
    onError: (error, _input, context) => { if (context?.previous) utils.replayLibrary.mine.setData(undefined, context.previous); toast.error(error.message || "Impossible d’enregistrer cette liste."); },
    onSettled: () => { void utils.replayLibrary.mine.invalidate(); },
  });
  const connected = account.data?.connected === true;
  const entries: ReplayLibrary = connected ? Object.fromEntries(account.data!.entries.map(entry => [String(entry.replayId), { favorite: Boolean(entry.favorite), watchLater: Boolean(entry.watchLater) }])) : account.isError ? {} : guest;
  const setFlag = useCallback((replayId: number, field: keyof LibraryFlags, value: boolean) => {
    if (account.isLoading || account.isError || update.isPending) return;
    if (connected) { update.mutate({ replayId, field, value }); return; }
    try {
      const current = parseReplayLibrary(localStorage.getItem(anonymousLibraryKey));
      const next = { ...current, [replayId]: { ...(current[replayId] ?? { favorite: false, watchLater: false }), [field]: value } };
      localStorage.setItem(anonymousLibraryKey, JSON.stringify(next));
      setGuest(next); window.dispatchEvent(new Event(libraryChangedEvent));
    } catch { toast.error("Le navigateur empêche la sauvegarde sur cet appareil."); }
  }, [account.isLoading, account.isError, connected, update]);
  return { entries, setFlag, connected, disabled: account.isLoading || account.isError || update.isPending, error: account.isError };
}
