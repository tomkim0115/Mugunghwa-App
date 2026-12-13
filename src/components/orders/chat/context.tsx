import { createContext, useCallback, useContext, useMemo, useRef, useState, type Context, type MutableRefObject, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { listChat, sendChat, type ChatMessage } from "@/lib/orders/chat";
import { savedChatName, storeChatName } from "@/components/orders/chat/storage";
import { compressChatPhoto } from "@/components/orders/chat/photo";

type ChatSession = {
  name: string;
  photo: string | null;
  viewer: string | null;
  board: boolean;
};

type ChatMessages = {
  messages: ChatMessage[];
  isError: boolean;
};

type ChatActions = {
  stick: MutableRefObject<boolean>;
  choose: (name: string) => void;
  submit: (body: string) => void;
  openPhoto: () => void;
  clearPhoto: () => void;
  openBoard: () => void;
  closeBoard: () => void;
  openViewer: (image: string) => void;
  closeViewer: () => void;
};

const EMPTY_MESSAGES: ChatMessage[] = [];

function reuseMessages(previous: unknown, incoming: unknown): ChatMessage[] {
  const next = Array.isArray(incoming) ? (incoming as ChatMessage[]) : EMPTY_MESSAGES;
  const prev = Array.isArray(previous) ? (previous as ChatMessage[]) : EMPTY_MESSAGES;
  if (!prev.length) return next;
  const used = new Array<boolean>(prev.length).fill(false);
  let same = prev.length === next.length;
  const merged = next.map((item, index) => {
    let match = -1;
    for (let i = 0; i < prev.length; i += 1) {
      if (used[i]) continue;
      const old = prev[i];
      if (old.author === item.author && old.body === item.body && (old.image ?? "") === (item.image ?? "")) {
        match = i;
        break;
      }
    }
    if (match < 0) {
      same = false;
      return item;
    }
    used[match] = true;
    if (match !== index) same = false;
    return prev[match];
  });
  if (same) return prev;
  return merged;
}

const SessionContext = createContext<ChatSession | null>(null);
const MessagesContext = createContext<ChatMessages | null>(null);
const ActionsContext = createContext<ChatActions | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const listFn = useServerFn(listChat);
  const sendFn = useServerFn(sendChat);
  const [name, setName] = useState(() => savedChatName() || "Headquarter");
  const [photo, setPhoto] = useState<string | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const [board, setBoard] = useState(true);
  const stick = useRef(true);
  const nameRef = useRef(name);
  const photoRef = useRef(photo);
  nameRef.current = name;
  photoRef.current = photo;

  const query = useQuery({
    queryKey: ["news-chat"],
    queryFn: () => listFn({ data: {} }),
    refetchInterval: 2500,
    refetchOnWindowFocus: true,
    structuralSharing: reuseMessages,
  });

  const { mutate } = useMutation({
    mutationFn: (payload: { body: string; image?: string }) =>
      sendFn({ data: { author: nameRef.current, ...payload } }),
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ["news-chat"] });
      const previous = queryClient.getQueryData<ChatMessage[]>(["news-chat"]);
      const optimistic: ChatMessage = {
        id: `local-${crypto.randomUUID()}`,
        author: nameRef.current,
        body: payload.body,
        image: payload.image ?? null,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<ChatMessage[]>(["news-chat"], [...(previous ?? []), optimistic]);
      return { previous };
    },
    onSuccess: (next) => {
      queryClient.setQueryData<ChatMessage[]>(["news-chat"], (current) => {
        const locals = (current ?? []).filter((item) => item.id.startsWith("local-"));
        const used = new Set<string>();
        const merged = next.map((item) => {
          const match = locals.find(
            (local) =>
              !used.has(local.id) &&
              local.author === item.author &&
              local.body === item.body &&
              (local.image ?? "") === (item.image ?? ""),
          );
          if (match) {
            used.add(match.id);
            return match;
          }
          const kept = (current ?? []).find(
            (old) => old.author === item.author && old.body === item.body && (old.image ?? "") === (item.image ?? ""),
          );
          return kept ?? item;
        });
        const extra = locals.filter((local) => !used.has(local.id));
        const result = extra.length ? [...merged, ...extra] : merged;
        if (current && current.length === result.length && current.every((item, index) => item === result[index])) return current;
        return result;
      });
    },
    onError: (_error, _payload, context) => {
      if (context?.previous) queryClient.setQueryData(["news-chat"], context.previous);
      toast("보내지 못했습니다.");
    },
  });

  const mutateRef = useRef(mutate);
  mutateRef.current = mutate;

  const choose = useCallback((next: string) => {
    setName(next);
    storeChatName(next);
  }, []);

  const submit = useCallback(
    (body: string) => {
      const text = body.trim();
      const image = photoRef.current ?? undefined;
      if ((!text && !image) || !nameRef.current) return;
      stick.current = true;
      setPhoto(null);
      mutateRef.current({ body: text, image });
    },
    [],
  );

  const openPhoto = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.tabIndex = -1;
    input.style.cssText = "position:fixed;left:12px;bottom:12px;width:44px;height:44px;opacity:0";
    input.onchange = () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return;
      void compressChatPhoto(file)
        .then((image) => setPhoto(image))
        .catch(() => toast("사진을 처리하지 못했습니다."));
    };
    input.addEventListener("cancel", () => input.remove());
    document.body.appendChild(input);
    input.click();
  }, []);

  const clearPhoto = useCallback(() => setPhoto(null), []);
  const openBoard = useCallback(() => setBoard(true), []);
  const closeBoard = useCallback(() => setBoard(false), []);
  const openViewer = useCallback((image: string) => setViewer(image), []);
  const closeViewer = useCallback(() => setViewer(null), []);

  const messages = query.data ?? EMPTY_MESSAGES;
  const session = useMemo<ChatSession>(
    () => ({ name, photo, viewer, board }),
    [name, photo, viewer, board],
  );
  const feed = useMemo<ChatMessages>(() => ({ messages, isError: query.isError }), [messages, query.isError]);
  const actions = useMemo<ChatActions>(
    () => ({ stick, choose, submit, openPhoto, clearPhoto, openBoard, closeBoard, openViewer, closeViewer }),
    [choose, submit, openPhoto, clearPhoto, openBoard, closeBoard, openViewer, closeViewer],
  );

  return (
    <ActionsContext.Provider value={actions}>
      <SessionContext.Provider value={session}>
        <MessagesContext.Provider value={feed}>{children}</MessagesContext.Provider>
      </SessionContext.Provider>
    </ActionsContext.Provider>
  );
}

function useRequired<T>(context: Context<T | null>, label: string) {
  const value = useContext(context);
  if (!value) throw new Error(`${label}는 ChatProvider 안에서만 쓸 수 있습니다.`);
  return value;
}

export function useChatSession() {
  return useRequired(SessionContext, "useChatSession");
}

export function useChatMessages() {
  return useRequired(MessagesContext, "useChatMessages");
}

export function useChatActions() {
  return useRequired(ActionsContext, "useChatActions");
}

export function useChat() {
  return { ...useChatSession(), ...useChatMessages(), ...useChatActions() };
}
