import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ClipboardList, Delete, MessageCircle, Package, Receipt, Store } from "lucide-react";
import { BrandLockup } from "@/components/orders/mark";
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
      <div className="flex -translate-y-4 flex-col items-center text-primary">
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
        <span aria-hidden className="mt-6 h-px w-8 bg-current opacity-70" />
        <p className="mt-4 pl-[0.38em] font-serif text-base leading-none font-semibold tracking-[0.38em] uppercase">
          Mugunghwa
        </p>
      </div>
      <div className="mt-12 grid w-full max-w-sm grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setLock(true)}
          className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-[1.4rem] border border-primary bg-primary-soft px-3"
        >
          <span className="grid size-12 place-items-center rounded-full bg-primary text-primary-ink">
            <ClipboardList className="size-5" />
          </span>
          <span className="font-serif text-[15px]">Operation</span>
        </button>
        <button
          type="button"
          onClick={() => onPick("inventory")}
          className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-[1.4rem] border border-[#e4d3ae] bg-surface px-3"
        >
          <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
            <Package className="size-5" />
          </span>
          <span className="font-serif text-[15px]">Inventory</span>
        </button>
        <button
          type="button"
          onClick={() => onPick("news")}
          className="col-span-2 flex min-h-24 flex-col items-center justify-center gap-2 rounded-[1.4rem] border border-[#e4d3ae] bg-surface px-3"
        >
          <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
            <MessageCircle className="size-5" />
          </span>
          <span className="font-serif text-[15px]">News Chat Room</span>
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
        <div className="mb-6 flex justify-end lg:hidden">
          <button
            type="button"
            onClick={onBack}
            className="h-9 shrink-0 rounded-full bg-primary px-3 text-sm font-semibold text-primary-ink"
          >
            뒤로가기
          </button>
        </div>
      ) : null}
      <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
        <div className="lg:hidden">
          <BrandLockup align="center" markClass="h-20 w-20" />
        </div>
        <p className="mt-5 text-[15px] font-medium leading-7 text-ink lg:mt-0">
          매주 수요일 일요일
          <br />
          오후 9시까지 주문 받습니다
        </p>
        <p className="mt-3 inline-flex rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary">
          {dateLabel ? `이번 발주 · ${dateLabel}` : "수요일 · 일요일"}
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
          className="pin-key h-9 shrink-0 rounded-full bg-primary px-3 text-sm font-semibold text-primary-ink"
        >
          뒤로가기
        </button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center">
        <p className="font-serif text-[1.65rem] leading-none tracking-tight text-primary">
          Passcode
        </p>
        <div className={cn("mt-8 flex justify-center gap-5", wrong && "pin-shake")}>
          {[0, 1, 2, 3].map((index) => (
            <span
              key={index}
              className={cn(
                "size-2.5 rounded-full border border-primary/70",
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
                className="pin-key grid size-[4.6rem] place-items-center rounded-full border border-primary/25 font-serif text-[1.65rem] text-ink"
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
        "flex min-h-[4.25rem] w-full items-center gap-4 rounded-2xl border px-4 py-3 text-left",
        emphasis ? "border-primary bg-primary-soft" : "border-line bg-surface",
        busy && "opacity-60",
      )}
    >
      <span
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-full",
          emphasis ? "bg-primary text-primary-ink" : "bg-primary-soft text-primary",
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 font-semibold">{title}</span>
    </button>
  );
}
