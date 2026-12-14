import { Bell, Bot, Check, Settings2, Sparkles, X } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";

function SettingRow({ checked, label, description, icon, onChange }: { checked: boolean; label: string; description: string; icon: ReactNode; onChange: (value: boolean) => void }) {
  return (
    <label className="public-settings-row">
      <span className="public-settings-row-icon">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="public-settings-label">{label}</span>
        <span className="public-settings-description">{description}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} className="sr-only" />
      <span className={`public-settings-switch ${checked ? "is-on" : ""}`} aria-hidden="true"><span>{checked && <Check className="h-3 w-3" />}</span></span>
    </label>
  );
}

export default function PublicUserSettings() {
  const [open, setOpen] = useState(false);
  const { aiEnabled, siteNotificationsEnabled, reducedMotion, setPreference } = useUserPreferences();

  return (
    <div className="public-settings" aria-live="polite">
      {open && (
        <section className="public-settings-panel" aria-label="Paramètres utilisateur">
          <div className="public-settings-header">
            <div className="flex items-center gap-3"><span className="public-settings-avatar"><Settings2 className="h-4 w-4" /></span><div><p className="public-ai-eyebrow">PERSONNALISATION</p><h2>Paramètres</h2></div></div>
            <button type="button" className="public-settings-close" onClick={() => setOpen(false)} aria-label="Fermer les paramètres"><X className="h-4 w-4" /></button>
          </div>
          <div className="public-settings-body">
            <p className="public-settings-intro">Ces réglages sont enregistrés sur cet appareil uniquement.</p>
            <SettingRow checked={aiEnabled} label="Assistant IA" description="Afficher le bouton d’aide Luxsword." icon={<Bot className="h-4 w-4" />} onChange={value => setPreference("aiEnabled", value)} />
            <SettingRow checked={siteNotificationsEnabled} label="Notifications du site" description="Nouvelles rediffusions, lives et renouvellement des packs." icon={<Bell className="h-4 w-4" />} onChange={value => setPreference("siteNotificationsEnabled", value)} />
            <SettingRow checked={reducedMotion} label="Réduire les animations" description="Limiter les transitions et mouvements décoratifs." icon={<Sparkles className="h-4 w-4" />} onChange={value => setPreference("reducedMotion", value)} />
          </div>
        </section>
      )}
      <button type="button" className="public-settings-trigger" onClick={() => setOpen(current => !current)} aria-expanded={open} aria-label="Ouvrir les paramètres utilisateur">
        {open ? <X className="h-5 w-5" /> : <Settings2 className="h-5 w-5" />}
      </button>
    </div>
  );
}
