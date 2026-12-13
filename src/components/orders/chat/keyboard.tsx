import { memo, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Delete, ImagePlus, Send, Space } from "lucide-react";
import { createComposer } from "@/components/orders/chat/hangul";
import { useChatActions, useChatSession } from "@/components/orders/chat/context";
import { cn } from "@/lib/cn";

type Mode = "kr" | "en" | "num";

const KR = ["ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ", "ㅁㄴㅇㄹㅎㅗㅓㅏㅣ", "ㅋㅌㅊㅍㅠㅜㅡ"];
const EN = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const NUM = ["1234567890", "-/:;()₩&@\"", ".,?!'"];

const TENSE: Record<string, string> = { ㅂ: "ㅃ", ㅈ: "ㅉ", ㄷ: "ㄸ", ㄱ: "ㄲ", ㅅ: "ㅆ", ㅐ: "ㅒ", ㅔ: "ㅖ" };

function rows(mode: Mode, shift: boolean) {
  const source = mode === "kr" ? KR : mode === "en" ? EN : NUM;
  return source.map((row) =>
    [...row].map((key) => {
      if (!shift) return key;
      if (mode === "en") return key.toUpperCase();
      return TENSE[key] ?? key;
    }),
  );
}

export const ChatComposer = memo(function ChatComposer() {
  const { photo, board } = useChatSession();
  const { openBoard, submit, openPhoto } = useChatActions();
  const hasPhoto = Boolean(photo);
  const open = board;
  const composer = useRef(createComposer());
  const textRef = useRef("");
  const previewRef = useRef<HTMLSpanElement>(null);
  const sendButtonRef = useRef<HTMLButtonElement>(null);
  const [mode, setMode] = useState<Mode>("kr");
  const [shift, setShift] = useState(false);
  const shiftLock = useRef(false);
  const flags = useRef({ hasPhoto, shift });
  flags.current = { hasPhoto, shift };

  const paint = () => {
    const value = composer.current.text();
    textRef.current = value;
    const node = previewRef.current;
    if (node) {
      node.textContent = value;
      if (open) {
        const caret = document.createElement("span");
        caret.setAttribute("aria-hidden", "true");
        caret.className = "ml-px inline-block h-[1.05em] w-0.5 translate-y-px bg-primary align-text-bottom";
        node.appendChild(caret);
      }
      const field = node.parentElement;
      if (field) field.scrollTop = field.scrollHeight;
    }
    if (sendButtonRef.current) sendButtonRef.current.disabled = !value.trim() && !flags.current.hasPhoto;
  };

  useLayoutEffect(() => {
    paint();
  });

  const press = (key: string) => {
    if (composer.current.text().length >= 500) return;
    composer.current.input(key);
    if (flags.current.shift && !shiftLock.current) setShift(false);
    paint();
  };

  const backspace = () => {
    composer.current.backspace();
    paint();
  };

  const send = () => {
    const body = composer.current.text().trim();
    if (!body && !flags.current.hasPhoto) return;
    submit(body);
    composer.current.clear();
    paint();
  };

  const actions = useRef({ press, backspace, send });
  actions.current = { press, backspace, send };
  const onChar = useCallback((key: string) => actions.current.press(key), []);
  const onBackspace = useCallback(() => actions.current.backspace(), []);
  const onShift = useCallback(() => {
    setShift((on) => {
      if (on) {
        shiftLock.current = false;
        return false;
      }
      return true;
    });
  }, []);
  const onToggleLang = useCallback(() => {
    setMode((current) => (current === "kr" ? "en" : "kr"));
    setShift(false);
  }, []);
  const onToggleNum = useCallback(() => {
    setMode((current) => (current === "num" ? "kr" : "num"));
  }, []);

  return (
    <div className={open ? "bg-[#1b1814] text-white" : "bg-surface"}>
      <div className="flex items-end gap-2 bg-surface px-3 py-1.5 text-ink">
        <button
          type="button"
          tabIndex={-1}
          aria-label="사진 올리기"
          onPointerDown={(event) => event.preventDefault()}
          onClick={openPhoto}
          className="mb-0.5 grid size-11 shrink-0 place-items-center rounded-full border border-line bg-bg"
        >
          <ImagePlus className="size-5" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          onPointerDown={(event) => {
            event.preventDefault();
            openBoard();
          }}
          className="block max-h-32 min-h-11 min-w-0 flex-1 overflow-y-auto rounded-2xl border border-line bg-bg px-4 py-2 text-left text-base leading-6"
        >
          <span ref={previewRef} className="whitespace-pre-wrap break-words" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label="보내기"
          ref={sendButtonRef}
          onPointerDown={(event) => {
            event.preventDefault();
            send();
          }}
          className="mb-0.5 grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-ink disabled:opacity-40"
        >
          <Send className="size-4" />
        </button>
      </div>
      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <Board
            mode={mode}
            shift={shift}
            onChar={onChar}
            onBackspace={onBackspace}
            onEnter={() => onChar("\n")}
            onShift={onShift}
            onToggleLang={onToggleLang}
            onToggleNum={onToggleNum}
          />
        </div>
      </div>
    </div>
  );
});

const Board = memo(function Board({
  mode,
  shift,
  onChar,
  onBackspace,
  onEnter,
  onShift,
  onToggleLang,
  onToggleNum,
}: {
  mode: Mode;
  shift: boolean;
  onChar: (key: string) => void;
  onBackspace: () => void;
  onEnter: () => void;
  onShift: () => void;
  onToggleLang: () => void;
  onToggleNum: () => void;
}) {
  const board = rows(mode, shift);
  return (
    <div className="space-y-1.5 px-0.5 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))]">
      {board.map((row, index) => (
        <div key={index} className={cn("flex justify-center gap-1", index === 1 && "px-2")}>
          {index === 2 ? <Key label="⇧" wide active={shift} onPress={onShift} /> : null}
          {row.map((key) => (
            <Key key={key} label={key} onPress={() => onChar(key)} />
          ))}
          {index === 2 ? <Key label="⌫" wide repeat onPress={onBackspace} icon={<Delete className="size-5" />} /> : null}
        </div>
      ))}
      <div className="flex gap-1">
        <Key label={mode === "kr" ? "영문" : "한글"} wide onPress={onToggleLang} />
        <Key label="123" wide={mode !== "num"} onPress={onToggleNum} />
        <button
          type="button"
          tabIndex={-1}
          onPointerDown={(event) => {
            event.preventDefault();
            onChar(" ");
          }}
          className="flex h-12 min-w-0 flex-1 items-center justify-center rounded-xl bg-[#3a342c] text-lg active:bg-primary active:text-primary-ink"
        >
          <Space className="size-5 opacity-70" />
        </button>
        <Key label="Enter" wide onPress={onEnter} />
      </div>
    </div>
  );
});

function Key({
  label,
  onPress,
  wide,
  active,
  accent,
  repeat,
  icon,
}: {
  label: string;
  onPress: () => void;
  wide?: boolean;
  active?: boolean;
  accent?: boolean;
  repeat?: boolean;
  icon?: ReactNode;
}) {
  const hold = useRef<number | null>(null);
  const pulse = useRef<number | null>(null);
  const stop = () => {
    if (hold.current !== null) window.clearTimeout(hold.current);
    if (pulse.current !== null) window.clearInterval(pulse.current);
    hold.current = null;
    pulse.current = null;
  };
  return (
    <button
      type="button"
      tabIndex={-1}
      onPointerDown={(event) => {
        event.preventDefault();
        onPress();
        if (!repeat) return;
        stop();
        hold.current = window.setTimeout(() => {
          pulse.current = window.setInterval(onPress, 70);
        }, 320);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      className={cn(
        "flex h-12 touch-manipulation items-center justify-center rounded-xl text-[18px] leading-none font-medium select-none active:bg-primary active:text-primary-ink",
        wide ? "min-w-11 shrink-0 px-1 text-[15px]" : "min-w-0 flex-1",
        active ? "bg-primary text-primary-ink" : accent ? "bg-primary text-primary-ink" : "bg-[#3a342c]",
      )}
    >
      {icon ?? label}
    </button>
  );
}
