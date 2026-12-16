import { Bot, ChevronDown, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AIChatBox } from "@/components/AIChatBox";
import { trpc } from "@/lib/trpc";
import { useUserPreferences } from "@/contexts/UserPreferencesContext";
import { usePublicTranslation } from "@/hooks/usePublicTranslation";

type ChatMessage = { role: "user" | "assistant"; content: string };

export default function PublicAIAssistant() {
  const { aiEnabled } = useUserPreferences();
  const t = usePublicTranslation();
  const suggestions = [t("ai.openPack"), t("ai.collection"), t("ai.install")];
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
      {
        messages: nextMessages.map(({ role, content: text }) => ({
          role,
          content: text,
        })),
      },
      {
        onSuccess: ({ answer }) => {
          const assistantMessage: ChatMessage = {
            role: "assistant",
            content: answer,
          };
          setMessages(current => [...current, assistantMessage].slice(-12));
        },
      }
    );
  };

  return (
    <div className="public-ai-assistant" aria-live="polite">
      {open && (
        <section
          id="assistant-luxsword"
          className="public-ai-panel"
          aria-label={t("ai.title")}
        >
          <div className="public-ai-panel-header">
            <div className="flex min-w-0 items-center gap-3">
              <span className="public-ai-avatar">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="public-ai-eyebrow">{t("ai.siteHelp")}</p>
                <h2>{t("ai.title")}</h2>
              </div>
            </div>
            <button
              type="button"
              className="public-ai-close"
              onClick={() => setOpen(false)}
              aria-label={t("ai.close")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <AIChatBox
            messages={messages}
            onSendMessage={sendMessage}
            isLoading={chat.isPending}
            height="min(560px, calc(100dvh - 170px))"
            placeholder={t("ai.placeholder")}
            emptyStateMessage={t("ai.empty")}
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
        {open ? (
          <ChevronDown className="h-5 w-5" />
        ) : (
          <Bot className="h-5 w-5" />
        )}
        <span>{open ? t("ai.reduce") : t("ai.needHelp")}</span>
      </button>
    </div>
  );
}
