import { Fragment, memo, useLayoutEffect, useRef } from "react";
import { ChatBubble, dayLabel } from "@/components/orders/chat/bubble";
import { useChatMessages } from "@/components/orders/chat/context";

export const MessageList = memo(function MessageList({ onBlankTap }: { onBlankTap: () => void }) {
  const { messages, isError } = useChatMessages();
  const scroller = useRef<HTMLDivElement>(null);
  const tap = useRef({ x: 0, y: 0, scroll: 0 });
  const follow = useRef(true);
  const pinning = useRef(false);
  const count = messages.length;
  const tail = messages[messages.length - 1]?.id ?? "";

  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    if (tail.startsWith("local-")) follow.current = true;
    if (!follow.current) return;
    const gap = node.scrollHeight - node.scrollTop - node.clientHeight;
    if (gap < 2) return;
    pinning.current = true;
    node.scrollTop = node.scrollHeight;
    pinning.current = false;
  }, [count, tail]);

  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (!follow.current) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        node.scrollTop = node.scrollHeight;
      });
    });
    observer.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={scroller}
      onPointerDown={(event) => {
        const node = event.currentTarget;
        tap.current = { x: event.clientX, y: event.clientY, scroll: node.scrollTop };
      }}
      onScroll={(event) => {
        if (pinning.current) return;
        const node = event.currentTarget;
        follow.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80;
      }}
      onPointerUp={(event) => {
        const node = event.currentTarget;
        const moved = Math.hypot(event.clientX - tap.current.x, event.clientY - tap.current.y);
        if (moved < 8 && Math.abs(node.scrollTop - tap.current.scroll) < 2) onBlankTap();
      }}
      className="chat-scroll min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-4 pb-2 [overflow-anchor:none]"
    >
      {isError ? (
        <p className="pt-8 text-center text-sm text-muted">채팅을 열지 못했습니다.</p>
      ) : messages.length === 0 ? (
        <p className="pt-16 text-center text-sm text-muted">아직 메시지가 없습니다.</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {messages.map((message, index) => {
            const day = dayLabel(message.createdAt);
            const previous = messages[index - 1];
            const showDay = !previous || dayLabel(previous.createdAt) !== day;
            return (
              <Fragment key={index}>
                {showDay ? <p className="sticky top-0 z-10 bg-bg py-2 text-center text-xs text-muted">{day}</p> : null}
                <ChatBubble message={message} previous={previous} />
              </Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
});
