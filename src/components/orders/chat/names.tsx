import { memo } from "react";
import { useChatActions, useChatSession } from "@/components/orders/chat/context";
import { cn } from "@/lib/cn";

export const CHAT_NAMES = ["Headquarter", "El Cerrito", "Oakland", "Castro Valley", "Al's Big Burger"] as const;

export const ChatNameBar = memo(function ChatNameBar() {
  const { name } = useChatSession();
  const { choose } = useChatActions();
  return (
    <div className="mt-3 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {CHAT_NAMES.map((item) => (
        <button
          key={item}
          type="button"
          tabIndex={-1}
          onClick={() => choose(item)}
          className={cn(
            "h-8 shrink-0 rounded-full px-3 text-sm font-medium",
            item === name ? "bg-primary text-primary-ink" : "border border-line bg-surface",
          )}
        >
          {item}
        </button>
      ))}
    </div>
  );
});

