import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Check, Copy, RotateCcw, Search, Share2, Star } from "lucide-react";
import { DEMO_CHAT, DEMO_ITEMS, DEMO_STORES, DEMO_VENDORS, type DemoItem } from "./mock-data";

function haptic(ms = 8) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* ignore */
  }
}

function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef(0);
  const show = (text: string) => {
    setMsg(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 1800);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { msg, show };
}

export function ScreenChrome({
  title,
  onBack,
  children,
  footer,
}: {
  title: string;
  onBack?: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="dl-phone flex flex-col">
      <header className="sticky top-0 z-20 border-b px-4 pb-3 pt-3" style={{ borderColor: "var(--dl-line)", background: "color-mix(in srgb, var(--dl-bg) 88%, transparent)", backdropFilter: "blur(10px)" }}>
        <div className="flex items-center justify-between gap-3">
          <h1 className="dl-display min-w-0 truncate text-xl font-bold tracking-tight">{title}</h1>
          {onBack ? (
            <button type="button" className="dl-btn h-9 px-3 text-sm" onClick={onBack}>
              뒤로
            </button>
          ) : null}
        </div>
      </header>
      <div className="flex-1 overflow-y-auto px-4 pb-28 pt-4">{children}</div>
      {footer}
    </div>
  );
}

/** Home / mode gate */
export function HomeScreen({ onOpen }: { onOpen: (screen: string) => void }) {
  return (
    <div className="dl-phone flex min-h-[100dvh] flex-col items-center justify-center px-5 pb-10">
      <div className="flex -translate-y-2 flex-col items-center" style={{ color: "var(--dl-accent)" }}>
        <span
          aria-hidden
          className="block h-28 w-28 bg-current"
          style={{
            WebkitMaskImage: "url(/mugunghwa-mark.png)",
            maskImage: "url(/mugunghwa-mark.png)",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
            WebkitMaskPosition: "center",
            maskPosition: "center",
            WebkitMaskSize: "contain",
            maskSize: "contain",
          }}
        />
        <span aria-hidden className="mt-5 h-px w-8 bg-current opacity-70" />
        <p className="dl-display mt-3 text-base font-bold tracking-[0.28em] uppercase">Mugunghwa</p>
      </div>

      <div className="mt-4 w-full max-w-sm rounded-[1.2rem] px-4 py-3" style={{ background: "var(--dl-soft)", color: "var(--dl-accent)" }}>
        <p className="text-sm font-semibold">일요일 마감까지</p>
        <p className="dl-display mt-0.5 text-2xl font-black tabular-nums leading-none">3시간 12분</p>
      </div>

      <div className="mt-8 grid w-full max-w-sm grid-cols-2 gap-3">
        <button type="button" aria-label="Operation" className="dl-card flex min-h-36 flex-col items-center justify-center gap-2 px-3" onClick={() => onOpen("operation")}>
          <span aria-hidden className="grid size-12 place-items-center rounded-full text-sm font-bold" style={{ background: "var(--dl-accent)", color: "var(--dl-accent-ink)" }}>
            Op
          </span>
          <span className="dl-display text-[15px] font-bold">Operation</span>
        </button>
        <button type="button" aria-label="Inventory" className="dl-card flex min-h-36 flex-col items-center justify-center gap-2 px-3" onClick={() => onOpen("store")}>
          <span aria-hidden className="grid size-12 place-items-center rounded-full text-sm font-bold" style={{ background: "var(--dl-soft)", color: "var(--dl-accent)" }}>
            발주
          </span>
          <span className="dl-display text-[15px] font-bold">Inventory</span>
        </button>
        <button type="button" aria-label="News Chat Room" className="dl-card col-span-2 flex min-h-24 flex-col items-center justify-center gap-2 px-3" onClick={() => onOpen("chat")}>
          <span className="dl-display text-[15px] font-bold">News Chat Room</span>
          <span className="text-sm" style={{ color: "var(--dl-muted)" }}>
            매장 소식 · 사진
          </span>
        </button>
      </div>
      <button type="button" aria-label="Headquarter 미리보기" className="mt-4 text-sm font-semibold underline-offset-4 hover:underline" style={{ color: "var(--dl-muted)" }} onClick={() => onOpen("hq")}>
        Headquarter 미리보기 →
      </button>
    </div>
  );
}

type QtyMap = Record<string, number>;

function QtyControls({
  qty,
  onDelta,
  onSet,
}: {
  qty: number;
  onDelta: (d: number) => void;
  onSet: (n: number) => void;
}) {
  const [pop, setPop] = useState(false);
  const hold = useRef({ hold: 0, repeat: 0, gen: 0 });

  const bump = (d: number) => {
    if (d < 0 && qty <= 0) return false;
    onDelta(d);
    setPop(false);
    requestAnimationFrame(() => setPop(true));
    return true;
  };

  const stop = () => {
    hold.current.gen += 1;
    window.clearTimeout(hold.current.hold);
    window.clearInterval(hold.current.repeat);
  };

  useEffect(() => () => stop(), []);

  const start = (which: "inc" | "dec", event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    stop();
    const d = which === "inc" ? 1 : -1;
    haptic();
    if (!bump(d)) return;
    const gen = hold.current.gen;
    hold.current.hold = window.setTimeout(() => {
      if (hold.current.gen !== gen) return;
      hold.current.repeat = window.setInterval(() => {
        if (hold.current.gen !== gen) return;
        if (!bump(d)) stop();
      }, 120);
    }, 420);
  };

  return (
    <div className="dl-qty">
      <button
        type="button"
        aria-label="줄이기"
        disabled={qty <= 0}
        onPointerDown={(e) => start("dec", e)}
        onPointerUp={stop}
        onPointerCancel={stop}
        onContextMenu={(e) => e.preventDefault()}
      >
        −
      </button>
      <button
        type="button"
        className={`dl-qty-figure ${pop ? "pop" : ""}`}
        aria-label="빠른 수량"
        title="길게 누르면 자주 쓰는 수량"
        onContextMenu={(e) => {
          e.preventDefault();
          const quick = qty === 0 ? 2 : qty < 5 ? 5 : 10;
          onSet(quick);
          haptic(12);
          setPop(false);
          requestAnimationFrame(() => setPop(true));
        }}
      >
        {qty}
      </button>
      <button
        type="button"
        className="plus"
        aria-label="늘리기"
        onPointerDown={(e) => start("inc", e)}
        onPointerUp={stop}
        onPointerCancel={stop}
        onContextMenu={(e) => e.preventDefault()}
      >
        +
      </button>
    </div>
  );
}

function SwipeRow({
  item,
  qty,
  fav,
  onDelta,
  onSet,
  onToggleFav,
  onQuickAdd,
}: {
  item: DemoItem;
  qty: number;
  fav: boolean;
  onDelta: (d: number) => void;
  onSet: (n: number) => void;
  onToggleFav: () => void;
  onQuickAdd: () => void;
}) {
  const [dx, setDx] = useState(0);
  const start = useRef({ x: 0, y: 0, mode: "none" as "none" | "x" | "y" });

  return (
    <div
      className={`dl-row ${dx !== 0 ? "is-swiping" : ""}`}
      style={{ transform: dx ? `translate3d(${dx}px,0,0)` : undefined }}
      onPointerDown={(e) => {
        start.current = { x: e.clientX, y: e.clientY, mode: "none" };
      }}
      onPointerMove={(e) => {
        const mx = e.clientX - start.current.x;
        const my = e.clientY - start.current.y;
        if (start.current.mode === "none") {
          if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
          start.current.mode = Math.abs(mx) > Math.abs(my) * 1.1 ? "x" : "y";
        }
        if (start.current.mode !== "x") return;
        setDx(Math.max(-96, Math.min(96, mx)));
      }}
      onPointerUp={() => {
        if (dx > 56) {
          onQuickAdd();
          haptic();
        } else if (dx < -56) {
          onToggleFav();
          haptic();
        }
        setDx(0);
        start.current.mode = "none";
      }}
      onPointerCancel={() => {
        setDx(0);
        start.current.mode = "none";
      }}
    >
      <div className="pointer-events-none absolute inset-y-0 left-0 flex w-24 items-center justify-center text-xs font-bold" style={{ color: "var(--dl-ok)", opacity: dx > 20 ? 1 : 0 }}>
        +지난
      </div>
      <div className="pointer-events-none absolute inset-y-0 right-0 flex w-24 items-center justify-center text-xs font-bold" style={{ color: "var(--dl-accent)", opacity: dx < -20 ? 1 : 0 }}>
        ★
      </div>
      <button type="button" aria-label="즐겨찾기" className="grid size-9 shrink-0 place-items-center rounded-full" style={{ color: fav ? "var(--dl-accent)" : "var(--dl-muted)" }} onClick={onToggleFav}>
        <Star className="size-4" fill={fav ? "currentColor" : "none"} />
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold leading-snug">{item.name}</p>
        <p className="text-xs" style={{ color: "var(--dl-muted)" }}>
          {item.vendor} · {item.unit}
          {item.lastQty ? ` · 지난 ${item.lastQty}` : ""}
        </p>
      </div>
      <QtyControls qty={qty} onDelta={onDelta} onSet={onSet} />
    </div>
  );
}

/** Store ordering list with gesture qty, favorites, reorder-last, progress */
export function StoreScreen({ onBack, onOpenHq }: { onBack: () => void; onOpenHq: () => void }) {
  const { msg, show } = useToast();
  const [q, setQ] = useState("");
  const [filledOnly, setFilledOnly] = useState(false);
  const [favs, setFavs] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(DEMO_ITEMS.map((i) => [i.id, Boolean(i.favorite)])),
  );
  const [qtys, setQtys] = useState<QtyMap>({});
  const [sent, setSent] = useState(false);

  const filled = useMemo(() => Object.values(qtys).filter((n) => n > 0).length, [qtys]);
  const progress = Math.min(1, filled / 8);

  const applyLastOrder = () => {
    const next: QtyMap = {};
    for (const item of DEMO_ITEMS) {
      if (item.lastQty) next[item.id] = item.lastQty;
    }
    setQtys(next);
    setSent(false);
    show("지난 발주를 담았습니다");
    haptic(14);
  };

  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return DEMO_ITEMS.filter((item) => {
      if (filledOnly && !(qtys[item.id] > 0)) return false;
      if (!needle) return true;
      return item.name.includes(needle) || item.vendor.toLowerCase().includes(needle);
    }).sort((a, b) => {
      const af = favs[a.id] ? 0 : 1;
      const bf = favs[b.id] ? 0 : 1;
      if (af !== bf) return af - bf;
      const aq = a.frequent ? 0 : 1;
      const bq = b.frequent ? 0 : 1;
      if (aq !== bq) return aq - bq;
      return a.name.localeCompare(b.name, "ko");
    });
  }, [q, filledOnly, qtys, favs]);

  const footer = (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t px-4 pt-3" style={{ borderColor: "var(--dl-line)", background: "var(--dl-surface)", paddingBottom: "max(0.85rem, env(safe-area-inset-bottom))" }}>
      <div className="mx-auto flex w-full max-w-[390px] items-center gap-3">
        <div className="min-w-14">
          <p className="text-xs" style={{ color: "var(--dl-muted)" }}>
            담은 품목
          </p>
          <p className="text-xl font-bold tabular-nums">{filled}</p>
        </div>
        <button
          type="button"
          className="dl-btn flex-1"
          onClick={() => {
            setSent(true);
            show(filled ? "사장님께 보냈습니다" : "필요 없음으로 보냈습니다");
            haptic(16);
          }}
        >
          {sent ? "다시 보내기" : filled ? "보내기" : "필요 없음으로 보내기"}
        </button>
      </div>
    </div>
  );

  return (
    <ScreenChrome title="El Cerrito" onBack={onBack} footer={footer}>
      <div className="mb-3">
        <div className="dl-progress mb-2">
          <span style={{ width: `${Math.max(8, progress * 100)}%` }} />
        </div>
        <p className="text-sm" style={{ color: "var(--dl-muted)" }}>
          일요일 마감까지 3시간 12분 · {filled}/8 담음
        </p>
      </div>

      <div className="mb-3 flex gap-2">
        <button type="button" className="dl-btn flex-1 gap-2 text-sm" onClick={applyLastOrder}>
          <RotateCcw className="size-4" />
          지난 발주 담기
        </button>
        <button type="button" className="dl-btn dl-btn-ghost text-sm" onClick={onOpenHq}>
          HQ
        </button>
      </div>

      <label className="mb-2 flex h-11 items-center gap-2 rounded-full border px-4" style={{ borderColor: "var(--dl-line)", background: "var(--dl-surface)" }}>
        <Search className="size-4" style={{ color: "var(--dl-muted)" }} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="품목·업체 찾기"
          className="w-full bg-transparent text-base outline-none"
        />
        {q ? (
          <button type="button" className="text-sm font-semibold" style={{ color: "var(--dl-accent)" }} onClick={() => setQ("")}>
            지우기
          </button>
        ) : null}
      </label>

      <div className="mb-3 flex flex-wrap gap-1.5">
        <button type="button" className="dl-chip" aria-pressed={!filledOnly} onClick={() => setFilledOnly(false)}>
          전체
        </button>
        <button type="button" className="dl-chip" aria-pressed={filledOnly} onClick={() => setFilledOnly((v) => !v)}>
          담은 것만
        </button>
        <button type="button" className="dl-chip is-on">
          자주 시킴
        </button>
      </div>

      {q && items.length === 0 ? (
        <div className="dl-empty">
          <div className="mark">?</div>
          <p className="dl-display text-lg font-bold">찾는 품목이 없어요</p>
          <p className="mt-1 text-sm" style={{ color: "var(--dl-muted)" }}>
            철자를 바꿔 보거나 업체로 검색해 보세요
          </p>
        </div>
      ) : (
        <div className="dl-card px-2">
          {items.map((item) => (
            <SwipeRow
              key={item.id}
              item={item}
              qty={qtys[item.id] ?? 0}
              fav={Boolean(favs[item.id])}
              onDelta={(d) =>
                setQtys((prev) => ({
                  ...prev,
                  [item.id]: Math.max(0, Math.round(((prev[item.id] ?? 0) + d) * 10) / 10),
                }))
              }
              onSet={(n) => setQtys((prev) => ({ ...prev, [item.id]: n }))}
              onToggleFav={() => {
                setFavs((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                show(favs[item.id] ? "즐겨찾기 해제" : "즐겨찾기에 고정");
              }}
              onQuickAdd={() => {
                const n = item.lastQty ?? 1;
                setQtys((prev) => ({ ...prev, [item.id]: n }));
                show(`${item.name} ${n}${item.unit} 담음`);
              }}
            />
          ))}
        </div>
      )}

      {sent ? (
        <div className="dl-card dl-success-burst mt-4 p-4 text-center" style={{ background: "var(--dl-ok-soft)", borderColor: "transparent" }}>
          <p className="dl-display text-lg font-bold" style={{ color: "var(--dl-ok)" }}>
            보냈습니다
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--dl-ok)" }}>
            본사 화면에 바로 합쳐집니다
          </p>
        </div>
      ) : null}

      <p className="mt-4 text-center text-xs" style={{ color: "var(--dl-muted)" }}>
        팁: 왼쪽으로 밀면 ★ · 오른쪽으로 밀면 지난 수량 · 숫자를 길게 누르면 빠른 수량
      </p>

      <div className={`dl-toast ${msg ? "show" : ""}`}>{msg}</div>
    </ScreenChrome>
  );
}

/** HQ vendor cards with copy / share / progress */
export function HqScreen({ onBack }: { onBack: () => void }) {
  const { msg, show } = useToast();
  const [copied, setCopied] = useState(() => new Set(DEMO_VENDORS.filter((v) => v.copied).map((v) => v.name)));

  const stacked = [...DEMO_VENDORS].sort((a, b) => {
    const ac = copied.has(a.name) ? 1 : 0;
    const bc = copied.has(b.name) ? 1 : 0;
    return ac - bc;
  });
  const done = copied.size;
  const total = DEMO_VENDORS.length;

  return (
    <ScreenChrome title="Headquarter" onBack={onBack}>
      <div className="mb-3">
        <div className="dl-progress mb-2">
          <span style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <p className="text-sm" style={{ color: "var(--dl-muted)" }}>
          업체 보내기 {done}/{total}
        </p>
      </div>

      <div className="mb-3 grid grid-cols-3 gap-2">
        {DEMO_STORES.map((store) => (
          <div
            key={store.id}
            className="rounded-[1rem] px-2 py-3 text-center text-sm font-semibold"
            style={{
              background:
                store.tone === "sent"
                  ? "var(--dl-ok-soft)"
                  : store.tone === "draft"
                    ? "var(--dl-soft)"
                    : "var(--dl-surface)",
              color:
                store.tone === "sent"
                  ? "var(--dl-ok)"
                  : store.tone === "draft"
                    ? "var(--dl-accent)"
                    : "var(--dl-muted)",
              border: store.tone === "wait" ? "1px solid var(--dl-line)" : "none",
            }}
          >
            <span className="block leading-tight">{store.name}</span>
            <span className="mt-1 block text-xs font-medium">{store.label}</span>
          </div>
        ))}
      </div>

      {stacked.length === 0 ? (
        <div className="dl-empty">
          <div className="mark">✓</div>
          <p className="dl-display text-lg font-bold">보낼 주문이 없어요</p>
        </div>
      ) : (
        <div className="space-y-3">
          {stacked.map((vendor) => {
            const doneCard = copied.has(vendor.name);
            return (
              <article
                key={vendor.name}
                className={`dl-card p-4 ${doneCard ? "dl-success-burst" : ""}`}
                style={doneCard ? { opacity: 0.72 } : undefined}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="dl-display text-xl font-black">{vendor.name}</h2>
                    <ul className="mt-2 space-y-1 text-sm" style={{ color: "var(--dl-muted)" }}>
                      {vendor.lines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                  {doneCard ? (
                    <span className="grid size-9 place-items-center rounded-full" style={{ background: "var(--dl-ok-soft)", color: "var(--dl-ok)" }}>
                      <Check className="size-4" />
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    className="dl-btn flex-1 gap-2 text-sm"
                    onClick={() => {
                      setCopied((prev) => new Set([...prev, vendor.name]));
                      show(`${vendor.name} 주문을 복사했습니다`);
                      haptic();
                    }}
                  >
                    <Copy className="size-4" />
                    복사
                  </button>
                  <button
                    type="button"
                    className="dl-btn dl-btn-ghost flex-1 gap-2 text-sm"
                    onClick={() => {
                      setCopied((prev) => new Set([...prev, vendor.name]));
                      show(`${vendor.name} · 카톡·문자로 보내기`);
                      haptic(12);
                    }}
                  >
                    <Share2 className="size-4" />
                    보내기
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <button
        type="button"
        className="dl-btn mt-4 w-full"
        onClick={() => {
          setCopied(new Set(DEMO_VENDORS.map((v) => v.name)));
          show("업체별 주문을 모두 복사했습니다");
        }}
      >
        전부 복사
      </button>
      <div className={`dl-toast ${msg ? "show" : ""}`}>{msg}</div>
    </ScreenChrome>
  );
}

/** Chat room */
export function ChatScreen({ onBack }: { onBack: () => void }) {
  return (
    <div className="dl-phone flex h-[100dvh] flex-col">
      <header className="flex items-center justify-between gap-3 px-4 pt-3">
        <h1 className="dl-display text-xl font-bold">News Chat Room</h1>
        <button type="button" className="dl-btn h-9 px-3 text-sm" onClick={onBack}>
          뒤로
        </button>
      </header>
      <div className="mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {["전체", "El Cerrito", "Oakland", "Castro Valley"].map((name, i) => (
          <button key={name} type="button" className="dl-chip shrink-0" aria-pressed={i === 0}>
            {name}
          </button>
        ))}
      </div>
      <div className="mt-4 flex-1 space-y-3 overflow-y-auto px-4 pb-4">
        {DEMO_CHAT.map((m) => (
          <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
            <div
              className="max-w-[80%] rounded-[1.15rem] px-3.5 py-2.5"
              style={{
                background: m.mine ? "var(--dl-accent)" : "var(--dl-surface)",
                color: m.mine ? "var(--dl-accent-ink)" : "var(--dl-ink)",
                border: m.mine ? "none" : "1px solid var(--dl-line)",
              }}
            >
              {m.mine ? null : (
                <p className="mb-0.5 text-xs font-semibold opacity-70">{m.who}</p>
              )}
              <p className="text-[15px] leading-snug">{m.text}</p>
              <p className="mt-1 text-[11px] opacity-60">{m.time}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="border-t px-4 pt-3" style={{ borderColor: "var(--dl-line)", paddingBottom: "max(0.85rem, env(safe-area-inset-bottom))" }}>
        <div className="flex gap-2">
          <input
            readOnly
            value=""
            placeholder="메시지 적기 (미리보기)"
            className="h-12 flex-1 rounded-full border px-4 text-base outline-none"
            style={{ borderColor: "var(--dl-line)", background: "var(--dl-surface)" }}
          />
          <button type="button" className="dl-btn px-4">
            전송
          </button>
        </div>
      </div>
    </div>
  );
}

/** Operation desk snapshot */
export function OperationScreen({ onBack }: { onBack: () => void }) {
  return (
    <ScreenChrome title="Operation" onBack={onBack}>
      <div className="dl-card p-4">
        <p className="text-sm font-semibold" style={{ color: "var(--dl-muted)" }}>
          오늘 매출
        </p>
        <p className="dl-display mt-1 text-3xl font-black tabular-nums">$4,280</p>
        <div className="mt-4 flex h-28 items-end gap-1.5">
          {[42, 58, 36, 72, 64, 88, 51].map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t-md"
              style={{
                height: `${h}%`,
                background: i === 6 ? "var(--dl-accent)" : "var(--dl-soft)",
              }}
            />
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {DEMO_STORES.map((store) => (
          <button key={store.id} type="button" className="dl-card min-h-24 px-3 py-4 text-left">
            <p className="dl-display font-bold">{store.name}</p>
            <p className="mt-1 text-sm" style={{ color: "var(--dl-muted)" }}>
              마감 입력
            </p>
          </button>
        ))}
        <button type="button" className="dl-card min-h-24 px-3 py-4 text-left" style={{ borderStyle: "dashed" }}>
          <p className="dl-display font-bold">+ 팁·시프트</p>
          <p className="mt-1 text-sm" style={{ color: "var(--dl-muted)" }}>
            빠른 추가
          </p>
        </button>
      </div>
    </ScreenChrome>
  );
}
