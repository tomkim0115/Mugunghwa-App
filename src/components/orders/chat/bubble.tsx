import { memo } from "react";
import type { ChatMessage } from "@/lib/orders/chat";
import { useChatActions, useChatSession } from "@/components/orders/chat/context";
import { cn } from "@/lib/cn";

function timeLabel(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function dayLabel(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const same =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  if (same) return "Today";
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function tidyBody(body: string) {
  const lines = body
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length > 1 && lines.every((line) => line.length <= 1)) return lines.join("");
  return lines.join("\n");
}

export const ChatBubble = memo(function ChatBubble({ message, previous }: { message: ChatMessage; previous?: ChatMessage }) {
  const { name } = useChatSession();
  const { openViewer } = useChatActions();
  const mine = message.author === name;
  const body = tidyBody(message.body);
  const day = dayLabel(message.createdAt);
  const showDay = !previous || dayLabel(previous.createdAt) !== day;
  const showName = !previous || previous.author !== message.author || showDay;
  return (
    <div>
      <div className={cn("flex items-end", mine ? "justify-end" : "justify-start")}>
        <div className="w-fit max-w-[80%]">
          {showName ? (
            <p className={cn("mb-1 px-1 text-xs text-muted", mine && "text-right")}>{message.author}</p>
          ) : null}
          <div
            className={cn(
              "w-fit max-w-full rounded-2xl px-3 py-1.5 text-[15px] leading-5",
              mine ? "rounded-br-md bg-primary text-primary-ink" : "rounded-bl-md border border-line bg-surface",
            )}
          >
            {message.image ? (
              <button type="button" tabIndex={-1} onClick={() => openViewer(message.image!)} className="mb-1 block">
                <img src={message.image} alt="" className="h-auto max-h-56 w-52 max-w-full rounded-lg object-cover" />
              </button>
            ) : null}
            <p className={cn("whitespace-pre-wrap break-words", !body && "text-right")}>
              {body ? <span>{body}</span> : null}
              <span
                className={cn(
                  "ml-2 inline-block translate-y-px text-[11px] leading-none",
                  mine ? "text-primary-ink/70" : "text-muted",
                )}
              >
                {timeLabel(message.createdAt)}
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
});
