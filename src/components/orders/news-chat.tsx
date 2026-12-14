import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { ChatProvider, useChatActions, useChatSession } from "@/components/orders/chat/context";
import { ChatComposer } from "@/components/orders/chat/keyboard";
import { MessageList } from "@/components/orders/chat/message-list";
import { ChatNameBar } from "@/components/orders/chat/names";
import { useBack } from "@/components/orders/back";

export function NewsChat({ onLeave }: { onLeave: () => void }) {
  return (
    <ChatProvider>
      <ChatScreen onLeave={onLeave} />
    </ChatProvider>
  );
}

function ChatScreen({ onLeave }: { onLeave: () => void }) {
  const { photo, viewer } = useChatSession();
  const { closeBoard, clearPhoto, closeViewer } = useChatActions();
  const root = useRef<HTMLDivElement>(null);
  useBack(() => {
    if (viewer) closeViewer();
    else onLeave();
  });

  useEffect(() => {
    const node = root.current;
    const vv = window.visualViewport;
    if (!node || !vv) return;
    let lastH = 0;
    let lastT = 0;
    const apply = () => {
      const height = Math.round(vv.height);
      const top = Math.round(vv.offsetTop);
      if (height === lastH && top === lastT) return;
      lastH = height;
      lastT = top;
      node.style.height = `${height}px`;
      node.style.top = `${top}px`;
    };
    vv.addEventListener("resize", apply);
    vv.addEventListener("scroll", apply);
    apply();
    return () => {
      vv.removeEventListener("resize", apply);
      vv.removeEventListener("scroll", apply);
    };
  }, []);

  return (
    <div ref={root} className="fixed inset-x-0 top-0 z-40 flex flex-col bg-bg lg:left-sidebar">
      <div className="flex items-center justify-between gap-3 px-5 pt-3">
        <p className="min-w-0 truncate font-display text-2xl font-bold leading-none">News Chat Room</p>
        <button
          type="button"
          tabIndex={-1}
          onClick={onLeave}
          className="h-10 shrink-0 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-ink"
        >
          뒤로가기
        </button>
      </div>

      <ChatNameBar />
      <MessageList onBlankTap={closeBoard} />
          {photo ? (
            <div className="flex items-center gap-3 border-t border-line bg-surface px-4 py-2">
              <img src={photo} alt="" className="h-14 w-14 rounded-xl object-cover" />
              <p className="min-w-0 flex-1 text-sm text-muted">사진이 첨부되었습니다</p>
              <button
                type="button"
                tabIndex={-1}
                aria-label="사진 빼기"
                onClick={clearPhoto}
                className="grid size-8 place-items-center rounded-full bg-bg"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : null}
          <ChatComposer />
      {viewer ? (
        <button
          type="button"
          tabIndex={-1}
          className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4"
          onClick={closeViewer}
        >
          <img src={viewer} alt="" className="max-h-full max-w-full rounded-xl object-contain" />
        </button>
      ) : null}
    </div>
  );
}
