import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ClipboardList, Delete, MessageCircle, Package, Receipt, Store } from "lucide-react";
import { BrandLockup } from "@/components/orders/mark";
import { DeadlineBanner } from "@/components/orders/deadline-banner";
import { FALLBACK_STORES, type Store as StoreRow } from "@/lib/orders/types";
import { enterInvoice, enterOperation, enterStore, unlockOwner } from "@/lib/orders/desk";
import type { Who } from "@/lib/orders/who";
import { cn } from "@/lib/cn";
import { useBack } from "@/components/orders/back";

export function ModePick({
  onPick,
}: {
  onPick: (mode: "operation" | "inventory" | "news") => void;
}) {
  const [lock, setLock] = useState(false);
  const enterOperationFn = useServerFn(enterOperation);
  if (lock) {
    return (
      <PinLock
        onCancel={() => setLock(false)}
        onUnlock={async (pin) => {
          await enterOperationFn({ data: { pin } });
          setLock(false);
          onPick("operation");
        }}
      />
    );
  }
  return (
    <div className="flex min-h-[calc(100dvh-6.5rem)] flex-col items-center justify-center px-5 pb-16">
      <div className="flex -translate-y-2 flex-col items-center text-primary">
        <span
          aria-hidden
          className="block h-32 w-32 bg-current"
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
        <p className="mt-3 pl-[0.28em] font-display text-base leading-none font-bold tracking-[0.32em] uppercase">
          Mugunghwa
        </p>
      </div>

      <DeadlineBanner className="mt-8 w-full max-w-sm" />

      <div className="mt-8 grid w-full max-w-sm grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setLock(true)}
          className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-[1.45rem] border border-primary/40 bg-primary-soft px-3 shadow-[0_18px_40px_rgba(0,0,0,0.25)]"
        >
          <span className="grid size-14 place-items-center rounded-full bg-primary text-primary-ink">
            <ClipboardList className="size-6" />
          </span>
          <span className="font-display text-[1.05rem] font-bold">Operation</span>
        </button>
        <button
          type="button"
          onClick={() => onPick("inventory")}
          className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-[1.45rem] border border-line bg-surface px-3 shadow-[0_18px_40px_rgba(0,0,0,0.25)]"
        >
          <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
            <Package className="size-6" />
          </span>
          <span className="font-display text-[1.05rem] font-bold">Inventory</span>
        </button>
        <button
          type="button"
          onClick={() => onPick("news")}
          className="col-span-2 flex min-h-28 flex-col items-center justify-center gap-2 rounded-[1.45rem] border border-line bg-surface px-3 shadow-[0_18px_40px_rgba(0,0,0,0.25)]"
        >
          <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
            <MessageCircle className="size-6" />
          </span>
          <span className="font-display text-[1.05rem] font-bold">News Chat Room</span>
          <span className="text-sm text-muted">매장 소식 · 사진</span>
        </button>
      </div>
    </div>
  );
}

export function Gate({
  dateLabel,
  stores = FALLBACK_STORES,
  onPick,
  onBack,
}: {
  date: string | null;
  dateLabel: string | null;
  stores?: StoreRow[];
  onPick: (who: Who) => void;
  onBack?: () => void;
}) {
  const [lock, setLock] = useState<"owner" | "invoice" | null>(null);
  const enterStoreFn = useServerFn(enterStore);
  const enterInvoiceFn = useServerFn(enterInvoice);
  const unlockOwnerFn = useServerFn(unlockOwner);
  useBack(() => {
    if (lock) setLock(null);
    else onBack?.();
  });
  if (lock) {
    return (
      <PinLock
        onCancel={() => setLock(null)}
        onUnlock={async (pin) => {
          if (lock === "owner") await unlockOwnerFn({ data: { pin } });
          else await enterInvoiceFn({ data: { pin } });
          const next = lock;
          setLock(null);
          onPick(next === "owner" ? { kind: "owner" } : { kind: "invoice" });
        }}
      />
    );
  }

  return (
    <div className="px-5 pb-16 pt-3">
      {onBack ? (
        <div className="mb-5 flex justify-end lg:hidden">
          <button
            type="button"
            onClick={onBack}
            className="h-10 shrink-0 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-ink"
          >
            뒤로가기
          </button>
        </div>
      ) : null}
      <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
        <div className="lg:hidden">
          <BrandLockup align="center" markClass="h-20 w-20" />
        </div>
        <DeadlineBanner className="mt-5 w-full max-w-md lg:mt-0" />
        <p className="mt-4 text-[15px] font-medium leading-7 text-muted">
          매주 수요일 · 일요일 오후 9시까지
          {dateLabel ? (
            <>
              <br />
              <span className="text-ink">이번 발주 · {dateLabel}</span>
            </>
          ) : null}
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-3">
        <RoleCard
          title="Headquarter"
          emphasis
          icon={<ClipboardList className="size-5" />}
          onClick={() => setLock("owner")}
        />
        {stores.map((store) => (
          <RoleCard
            key={store.id}
            title={store.name}
            icon={<Store className="size-5" />}
            onClick={() => {
              void enterStoreFn({ data: { storeId: store.id } }).then(() =>
                onPick({ kind: "manager", storeId: store.id }),
              );
            }}
          />
        ))}
        <RoleCard
          title="Invoice"
          icon={<Receipt className="size-5" />}
          onClick={() => setLock("invoice")}
        />
      </div>
    </div>
  );
}

function PinLock({
  onCancel,
  onUnlock,
}: {
  onCancel: () => void;
  onUnlock: (pin: string) => Promise<void>;
}) {
  const [digits, setDigits] = useState("");
  const [wrong, setWrong] = useState(false);
  const digitsRef = useRef("");
  const wrongRef = useRef(false);
  const busyRef = useRef(false);

  const shake = () => {
    wrongRef.current = true;
    setWrong(true);
    window.setTimeout(() => {
      digitsRef.current = "";
      wrongRef.current = false;
      busyRef.current = false;
      setDigits("");
      setWrong(false);
    }, 280);
  };

  const press = (key: string) => {
    if (wrongRef.current || busyRef.current) return;
    const next = (digitsRef.current + key).slice(0, 4);
    digitsRef.current = next;
    setDigits(next);
    if (next.length < 4) return;
    busyRef.current = true;
    void onUnlock(next).then(
      () => {
        busyRef.current = false;
      },
      () => shake(),
    );
  };

  const erase = () => {
    if (wrongRef.current) return;
    const next = digitsRef.current.slice(0, -1);
    digitsRef.current = next;
    setDigits(next);
  };

  const tap = (event: PointerEvent, action: () => void) => {
    event.preventDefault();
    action();
  };

  return (
    <div className="flex min-h-[calc(100dvh-6.5rem)] flex-col px-6 pt-3 pb-8">
      <div className="flex items-center justify-end">
        <button
          type="button"
          onPointerDown={(event) => tap(event, onCancel)}
          className="pin-key h-10 shrink-0 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-ink"
        >
          뒤로가기
        </button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center">
        <p className="font-display text-[1.75rem] leading-none tracking-tight text-primary">
          Passcode
        </p>
        <div className={cn("mt-8 flex justify-center gap-5", wrong && "pin-shake")}>
          {[0, 1, 2, 3].map((index) => (
            <span
              key={index}
              className={cn(
                "size-3 rounded-full border border-primary/70",
                index < digits.length && "border-primary bg-primary",
              )}
            />
          ))}
        </div>
        <div className="mt-12 grid grid-cols-3 gap-x-7 gap-y-5">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((key) =>
            key === "" ? (
              <span key="gap" />
            ) : key === "del" ? (
              <button
                key="del"
                type="button"
                aria-label="지우기"
                onPointerDown={(event) => tap(event, erase)}
                className="pin-key grid size-[4.6rem] place-items-center rounded-full text-primary"
              >
                <Delete className="size-5" strokeWidth={1.5} />
              </button>
            ) : (
              <button
                key={key}
                type="button"
                onPointerDown={(event) => tap(event, () => press(key))}
                className="pin-key grid size-[4.6rem] place-items-center rounded-full border border-primary/30 font-display text-[1.7rem] text-ink"
              >
                {key}
              </button>
            ),
          )}
        </div>
      </div>
    </div>
  );
}

function RoleCard({
  title,
  icon,
  emphasis,
  busy,
  onClick,
}: {
  title: string;
  icon: ReactNode;
  emphasis?: boolean;
  busy?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-busy={busy || undefined}
      className={cn(
        "flex min-h-[4.75rem] w-full items-center gap-4 rounded-[1.35rem] border px-4 py-3.5 text-left shadow-[0_14px_32px_rgba(0,0,0,0.22)]",
        emphasis ? "border-primary/50 bg-primary-soft" : "border-line bg-surface",
        busy && "opacity-60",
      )}
    >
      <span
        className={cn(
          "grid size-12 shrink-0 place-items-center rounded-full",
          emphasis ? "bg-primary text-primary-ink" : "bg-primary-soft text-primary",
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 font-display text-lg font-bold">{title}</span>
    </button>
  );
}
