import { Bot, ChevronDown, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AIChatBox } from "@/components/AIChatBox";
import { trpc } from "@/lib/trpc";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";

type ChatMessage = { role: "user" | "assistant"; content: string };

const suggestions = [
  "Comment ouvrir un pack ?",
  "Comment fonctionne la Collection ?",
  "Comment installer le site en application ?",
];

export default function PublicAIAssistant() {
  const { aiEnabled } = useUserPreferences();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const chat = trpc.ai.chat.useMutation({
    onError: error => toast.error(error.message),
  });

  if (!aiEnabled) return null;

  const sendMessage = (content: string) => {
    const userMessage: ChatMessage = { role: "user", content };
    const nextMessages: ChatMessage[] = [...messages, userMessage].slice(-12);
    setMessages(nextMessages);
    chat.mutate(
      { messages: nextMessages.map(({ role, content: text }) => ({ role, content: text })) },
      {
        onSuccess: ({ answer }) => {
          const assistantMessage: ChatMessage = { role: "assistant", content: answer };
          setMessages(current => [...current, assistantMessage].slice(-12));
        },
      },
    );
  };

  return (
    <div className="public-ai-assistant" aria-live="polite">
      {open && (
        <section id="assistant-luxsword" className="public-ai-panel" aria-label="Assistant Luxsword Streaming">
          <div className="public-ai-panel-header">
            <div className="flex min-w-0 items-center gap-3">
              <span className="public-ai-avatar"><Sparkles className="h-4 w-4" /></span>
              <div className="min-w-0">
                <p className="public-ai-eyebrow">AIDE DU SITE</p>
                <h2>Assistant Luxsword</h2>
              </div>
            </div>
            <button type="button" className="public-ai-close" onClick={() => setOpen(false)} aria-label="Fermer l’assistant">
              <X className="h-4 w-4" />
            </button>
          </div>
          <AIChatBox
            messages={messages}
            onSendMessage={sendMessage}
            isLoading={chat.isPending}
            height="min(560px, calc(100dvh - 170px))"
            placeholder="Pose ta question sur le site…"
            emptyStateMessage="Je peux t’aider à utiliser Luxsword Streaming."
            suggestedPrompts={suggestions}
            className="public-ai-chatbox"
          />
        </section>
      )}
      <button
        type="button"
        className="public-ai-trigger"
        onClick={() => setOpen(current => !current)}
        aria-expanded={open}
        aria-controls="assistant-luxsword"
      >
        {open ? <ChevronDown className="h-5 w-5" /> : <Bot className="h-5 w-5" />}
        <span>{open ? "Réduire" : "Besoin d’aide ?"}</span>
      </button>
    </div>
  );
}
