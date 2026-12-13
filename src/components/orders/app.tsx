import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Frame } from "@/components/orders/frame";
import { Gate, ModePick } from "@/components/orders/gate";
import { InvoiceView } from "@/components/orders/invoice-view";
import { ManagerView } from "@/components/orders/manager-view";
import { OwnerView } from "@/components/orders/owner-view";
import { NewsChat } from "@/components/orders/news-chat";
import { OperationView } from "@/components/orders/operation-view";
import { PageTurn } from "@/components/orders/page-turn";
import { getBoard } from "@/lib/orders/api";
import { enterOperation, leaveDesk } from "@/lib/orders/desk";
import { defaultCycle, longLabel } from "@/lib/orders/dates";
import { FALLBACK_STORES } from "@/lib/orders/types";
import { saveWho, type Who } from "@/lib/orders/who";

const splashMask = {
  WebkitMaskImage: "url(/mugunghwa-mark.png)",
  maskImage: "url(/mugunghwa-mark.png)",
  WebkitMaskRepeat: "no-repeat",
  maskRepeat: "no-repeat",
  WebkitMaskPosition: "center",
  maskPosition: "center",
  WebkitMaskSize: "contain",
  maskSize: "contain",
} as const;

export function OrderApp() {
  const [who, setWho] = useState<Who | null>(null);
  const [section, setSection] = useState<"operation" | "inventory" | "news" | null>(null);
  const [opStore, setOpStore] = useState<string | null>(null);
  const [date, setDate] = useState(() => defaultCycle());
  const [splash, setSplash] = useState<"show" | "done">("show");
  const openedAt = useRef(Date.now());
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const registerFlush = useCallback((fn: () => Promise<void>) => {
    flushRef.current = fn;
  }, []);
  const getBoardFn = useServerFn(getBoard);
  const enterOperationFn = useServerFn(enterOperation);
  const leaveDeskFn = useServerFn(leaveDesk);
  const boardQuery = useQuery({
    queryKey: ["board", date],
    enabled: Boolean(date),
    staleTime: 15_000,
    refetchOnWindowFocus: false,
    queryFn: () => getBoardFn({ data: { date: date ?? "" } }),
  });

  useEffect(() => {
    saveWho(null);
  }, []);

  useEffect(() => {
    if (boardQuery.isPending) return;
    const wait = Math.max(0, 520 - (Date.now() - openedAt.current));
    const timer = window.setTimeout(() => setSplash("done"), wait);
    return () => window.clearTimeout(timer);
  }, [boardQuery.isPending]);

  useEffect(() => {
    if (who?.kind !== "manager" || !boardQuery.data) return;
    if (!boardQuery.data.stores.some((store) => store.id === who.storeId)) {
      saveWho(null);
      setWho(null);
    }
  }, [who, boardQuery.data]);

  const leave = () => {
    const flush = flushRef.current;
    flushRef.current = async () => {};
    void flush();
    if (who?.kind === "manager" && who.fromOwner) {
      const owner: Who = { kind: "owner" };
      saveWho(owner);
      setWho(owner);
      return;
    }
    saveWho(null);
    setWho(null);
    void leaveDeskFn();
  };

  const enter = (next: Who) => {
    saveWho(next);
    setWho(next);
  };

  const managerName =
    who?.kind === "manager"
      ? (boardQuery.data?.stores.find((store) => store.id === who.storeId)?.name ??
        FALLBACK_STORES.find((store) => store.id === who.storeId)?.name ??
        "매장")
      : null;
  const whoLabel =
    who?.kind === "owner"
      ? "Headquarter"
      : who?.kind === "invoice"
        ? "Invoice"
        : (managerName ?? undefined);
  const screen = !section
    ? "home"
    : section === "operation"
      ? opStore
        ? `op:${opStore}`
        : "op"
      : section === "news"
        ? "news"
        : !who
          ? "gate"
          : who.kind === "manager"
            ? `store:${who.storeId}`
            : who.kind;
  const depth = !section ? 0 : section === "operation" && opStore ? 2 : who ? 2 : 1;
  const prevDepth = useRef(depth);
  const turn = depth < prevDepth.current ? "back" : "forward";
  prevDepth.current = depth;

  return (
    <>
      {splash === "done" ? null : (
        <div className="fixed inset-0 z-50 grid place-items-center bg-bg">
          <div className="flex -translate-y-10 flex-col items-center text-primary">
            <span
              aria-hidden
              className="block h-[6.75rem] w-[6.75rem] bg-current"
              style={splashMask}
            />
            <span aria-hidden className="mt-[1.35rem] h-px w-7 bg-current opacity-70" />
            <p className="mt-[0.85rem] pl-[0.34em] font-serif text-[0.95rem] leading-none font-semibold tracking-[0.34em] uppercase">
              Mugunghwa
            </p>
          </div>
        </div>
      )}
      <Frame
        whoLabel={whoLabel}
        onSwitch={
          section
            ? () => {
                if (who) leave();
                else if (opStore) setOpStore(null);
                else {
                  setSection(null);
                  void leaveDeskFn();
                }
              }
            : undefined
        }
      >
        <PageTurn key={screen} dir={turn}>
          {!section ? (
            <ModePick
              onPick={(mode) => {
                if (mode === "operation") {
                  void enterOperationFn().then(() => setSection(mode));
                  return;
                }
                setSection(mode);
              }}
            />
          ) : section === "operation" ? (
            <OperationView
              storeId={opStore}
              onOpenStore={setOpStore}
              onCloseStore={() => setOpStore(null)}
              onLeave={() => {
                setOpStore(null);
                setSection(null);
              }}
            />
          ) : section === "news" ? (
            <NewsChat onLeave={() => setSection(null)} />
          ) : !who ? (
            <Gate
              date={date}
              dateLabel={longLabel(date)}
              stores={boardQuery.data?.stores}
              onPick={enter}
              onBack={() => setSection(null)}
            />
          ) : who.kind === "owner" ? (
            <OwnerView date={date} onChangeDate={setDate} onLeave={() => leave()} />
          ) : who.kind === "invoice" ? (
            <InvoiceView
              stores={(boardQuery.data?.stores ?? FALLBACK_STORES).filter(
                (store) => store.brand !== "als",
              )}
              onLeave={() => void leave()}
            />
          ) : (
            <ManagerView
              key={who.storeId}
              storeId={who.storeId}
              storeName={managerName ?? "매장"}
              date={date}
              onChangeDate={setDate}
              onRegisterFlush={registerFlush}
              onLeave={() => leave()}
            />
          )}
        </PageTurn>
      </Frame>
    </>
  );
}
