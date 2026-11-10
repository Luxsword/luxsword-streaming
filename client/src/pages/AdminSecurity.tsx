import { useEffect, useState } from "react";
import { startRegistration } from "@simplewebauthn/browser";
import { AlertTriangle, Check, History, LogOut, Pencil, Plus, ScanFace, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";

export default function AdminSecurity() {
  const utils = trpc.useUtils();
  const passkeys = trpc.auth.passkeyList.useQuery();
  const history = trpc.auth.loginHistory.useQuery();
  const registrationOptions = trpc.auth.passkeyRegistrationOptions.useQuery(undefined, { enabled: false });
  const registrationVerify = trpc.auth.passkeyRegistrationVerify.useMutation();
  const rename = trpc.auth.passkeyRename.useMutation();
  const remove = trpc.auth.passkeyDelete.useMutation();
  const revokeAll = trpc.auth.revokeAllSessions.useMutation();
  const [newLabel, setNewLabel] = useState("Mon appareil");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingLabel, setEditingLabel] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!passkeys.data?.length && !newLabel) setNewLabel("Mon appareil");
  }, [passkeys.data, newLabel]);

  const register = async () => {
    if (!newLabel.trim()) return;
    setBusy(true);
    try {
      const result = await registrationOptions.refetch();
      if (!result.data) throw new Error("Impossible de préparer l’enregistrement.");
      const response = await startRegistration({ optionsJSON: result.data });
      await registrationVerify.mutateAsync({ response, label: newLabel });
      await Promise.all([utils.auth.passkeyList.invalidate(), utils.auth.loginHistory.invalidate()]);
      setNewLabel("");
      toast.success("Nouvel appareil enregistré.", { description: "Une alerte de sécurité a été enregistrée dans l’historique." });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement annulé.");
    } finally {
      setBusy(false);
    }
  };

  const saveLabel = async (id: number) => {
    if (!editingLabel.trim()) return;
    try {
      await rename.mutateAsync({ id, label: editingLabel });
      await utils.auth.passkeyList.invalidate();
      setEditingId(null);
      toast.success("Nom de l’appareil mis à jour.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de renommer cet appareil.");
    }
  };

  const deletePasskey = async (id: number, label: string) => {
    if (!window.confirm(`Supprimer la passkey « ${label} » ? Ton compte Manus propriétaire restera le seul moyen de connexion.`)) return;
    try {
      await remove.mutateAsync({ id });
      await utils.auth.passkeyList.invalidate();
      toast.success("Appareil supprimé.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de supprimer cet appareil.");
    }
  };

  const revokeSessions = async () => {
    if (!window.confirm("Déconnecter tous les appareils administrateurs ? Les passkeys resteront enregistrées, mais chaque appareil devra se reconnecter.")) return;
    try {
      await revokeAll.mutateAsync();
      toast.success("Toutes les sessions admin ont été révoquées.");
      window.location.href = "/admin/login";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de révoquer les sessions.");
    }
  };

  return <DashboardLayout><main className="mx-auto max-w-4xl pb-16 text-foreground">
    <header className="mb-8 border-b border-white/10 pb-7"><p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.17em] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5" />Sécurité administrateur</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-.065em] sm:text-5xl">Appareils autorisés</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">L’administration est réservée à ton compte Manus propriétaire. Les passkeys ci-dessous peuvent confirmer ton identité uniquement après cette connexion ; elles ne donnent aucun accès seules.</p></header>
    <section className="border border-white/10 bg-card p-5 sm:p-7"><div className="flex items-start gap-3"><ScanFace className="mt-1 h-5 w-5 shrink-0" /><div><h2 className="text-xl font-bold">Ajouter une passkey de vérification</h2><p className="mt-1 text-sm leading-6 text-zinc-400">Tu peux conserver des appareils de vérification biométrique. La connexion Manus propriétaire reste obligatoire dans tous les cas.</p></div></div><div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end"><div className="flex-1 space-y-2"><Label htmlFor="new-device-label">Nom de l’appareil</Label><Input id="new-device-label" maxLength={120} value={newLabel} onChange={event => setNewLabel(event.target.value)} placeholder="iPhone de Luxsword_" /></div><Button type="button" onClick={() => void register()} disabled={busy || !newLabel.trim()} className="gap-2"><Plus className="h-4 w-4" />{busy ? "Enregistrement…" : "Ajouter l’appareil"}</Button></div></section>
    <section className="mt-6 border border-white/10 bg-card p-5 sm:p-7"><div className="flex items-center justify-between gap-4"><div><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Passkeys enregistrées</p><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Tes appareils</h2></div><span className="font-mono text-xs text-zinc-400">{passkeys.data?.length ?? 0} appareil{(passkeys.data?.length ?? 0) > 1 ? "s" : ""}</span></div><div className="mt-5 space-y-3">{passkeys.isLoading ? <p className="text-sm text-muted-foreground">Chargement…</p> : passkeys.data?.length ? passkeys.data.map(passkey => <div key={passkey.id} className="flex flex-col gap-3 border border-white/10 bg-black/20 p-4 sm:flex-row sm:items-center"><div className="min-w-0 flex-1">{editingId === passkey.id ? <div className="flex gap-2"><Input autoFocus maxLength={120} value={editingLabel} onChange={event => setEditingLabel(event.target.value)} /><Button type="button" size="icon" onClick={() => void saveLabel(passkey.id)} aria-label="Enregistrer le nom"><Check className="h-4 w-4" /></Button></div> : <><p className="truncate font-semibold">{passkey.label}</p><p className="mt-1 font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">Ajouté le {new Date(passkey.createdAt).toLocaleDateString()}</p></>}</div><div className="flex gap-2"><Button type="button" variant="outline" size="sm" onClick={() => { setEditingId(passkey.id); setEditingLabel(passkey.label); }} className="gap-2"><Pencil className="h-3.5 w-3.5" />Renommer</Button><Button type="button" variant="outline" size="sm" onClick={() => void deletePasskey(passkey.id, passkey.label)} className="gap-2 text-red-200 hover:text-red-100"><Trash2 className="h-3.5 w-3.5" />Supprimer</Button></div></div>) : <p className="border border-dashed border-white/20 p-6 text-center text-sm text-muted-foreground">Aucune passkey enregistrée. Connecte-toi avec ton compte Manus propriétaire pour accéder à l’administration.</p>}</div></section>
    <section className="mt-6 border border-amber-200/20 bg-amber-950/10 p-5 sm:p-7"><div className="flex items-start gap-3"><AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-amber-200" /><div><h2 className="text-xl font-bold">Révoquer toutes les sessions</h2><p className="mt-1 text-sm leading-6 text-zinc-400">Déconnecte immédiatement tous les navigateurs administrateurs. Chaque appareil devra se reconnecter avec ton compte Manus propriétaire. Les passkeys restent enregistrées mais ne remplacent pas la connexion Manus.</p></div></div><Button type="button" variant="outline" onClick={() => void revokeSessions()} disabled={revokeAll.isPending} className="mt-5 gap-2 border-amber-200/40 text-amber-100 hover:bg-amber-100/10"><LogOut className="h-4 w-4" />{revokeAll.isPending ? "Révocation…" : "Déconnecter tous les appareils"}</Button></section>
    <section className="mt-6 border border-white/10 bg-card p-5 sm:p-7"><div className="flex items-center gap-3"><History className="h-5 w-5" /><div><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Journal de sécurité</p><h2 className="mt-1 text-2xl font-bold tracking-[-.05em]">Dernières connexions</h2></div></div><div className="mt-5 divide-y divide-white/10 border border-white/10">{history.isLoading ? <p className="p-5 text-sm text-muted-foreground">Chargement…</p> : history.data?.length ? history.data.map(event => <div key={event.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold">{event.method === "passkey-added" ? "Nouvelle passkey ajoutée" : event.method === "passkey" ? "Face ID / passkey" : "Code de secours"}</p><p className="text-xs text-zinc-500">{event.label ?? "Accès administrateur"}</p></div><time className="font-mono text-[10px] uppercase tracking-[.1em] text-zinc-500">{new Date(event.createdAt).toLocaleString()}</time></div>) : <p className="p-5 text-sm text-muted-foreground">Aucune connexion enregistrée pour le moment.</p>}</div></section>
    <p className="mt-5 text-xs leading-5 text-muted-foreground">Conseil : protège ton compte Manus et ses moyens de récupération. La session active expire automatiquement après 30 minutes sans activité et se renouvelle quand tu utilises l’administration.</p>
  </main></DashboardLayout>;
}
