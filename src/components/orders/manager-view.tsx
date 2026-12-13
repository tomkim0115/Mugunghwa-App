import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { CycleBar } from "@/components/orders/cycle-bar";
import { getBoard, saveStoreOrder } from "@/lib/orders/api";
import { cleanQty } from "@/lib/orders/format";
import type { Board } from "@/lib/orders/types";
import { hasVendor, ALS_COMPANIES, MUGUNG_COMPANIES } from "@/lib/orders/types";
import { cn } from "@/lib/cn";
import { useBack } from "@/components/orders/back";

type LineDraft = { qty: number; note: string };
type Draft = { memo: string; lines: Record<string, LineDraft> };

function toDraft(board: Board, storeId: string): Draft {
  const lines: Record<string, LineDraft> = {};
  for (const line of board.lines) {
    if (line.storeId !== storeId || line.qty <= 0) continue;
    lines[line.itemId] = { qty: line.qty, note: line.note };
  }
  const memo = board.submissions.find((row) => row.storeId === storeId)?.memo ?? "";
  return { memo, lines };
}

function sameLines(a: Draft["lines"], b: Draft["lines"]) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    const left = a[key];
    const right = b[key];
    if ((left?.qty ?? 0) !== (right?.qty ?? 0) || (left?.note ?? "") !== (right?.note ?? "")) return false;
  }
  return true;
}

function payloadOf(draft: Draft) {
  return Object.entries(draft.lines)
    .filter(([, line]) => line.qty > 0)
    .map(([itemId, line]) => ({ itemId, qty: line.qty, note: line.note }));
}

function formatWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${date.getMonth() + 1}/${date.getDate()} ${hh}:${mm}`;
}

function ListSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      <div className="h-8 w-28 rounded-full bg-surface" />
      <div className="h-64 rounded-2xl border border-line bg-surface" />
    </div>
  );
}

export function ManagerView({
  storeId,
  storeName,
  date,
  onChangeDate,
  onRegisterFlush,
  onLeave,
}: {
  storeId: string;
  storeName: string;
  date: string;
  onChangeDate: (next: string) => void;
  onRegisterFlush: (fn: () => Promise<void>) => void;
  onLeave: () => void;
}) {
  useBack(onLeave);
  const queryClient = useQueryClient();
  const getBoardFn = useServerFn(getBoard);
  const saveFn = useServerFn(saveStoreOrder);
  const query = useQuery({
    queryKey: ["board", date],
    queryFn: () => getBoardFn({ data: { date } }),
    refetchInterval: 20000,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
  });
  const esRef = useRef(false);
  esRef.current = (query.data?.stores.find((store) => store.id === storeId)?.brand ?? "mugunghwa") === "als";

  const [draft, setDraft] = useState<Draft | null>(null);
  const [queryText, setQueryText] = useState("");
  const [filledOnly, setFilledOnly] = useState(false);
  const [jetroOnly, setJetroOnly] = useState(false);
  const [vendorOnly, setVendorOnly] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const scope = `${storeId}:${date}`;
  const [scopeSeen, setScopeSeen] = useState(scope);
  const dirty = useRef(false);
  const draftRef = useRef<Draft | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chain = useRef<Promise<void>>(Promise.resolve());

  if (scopeSeen !== scope) {
    setScopeSeen(scope);
    dirty.current = false;
    setSending(false);
    if (timer.current) clearTimeout(timer.current);
    setDraft(query.data ? toDraft(query.data, storeId) : null);
  } else if (query.data && !draft && !dirty.current) {
    setDraft(toDraft(query.data, storeId));
  }
  draftRef.current = draft;

  useEffect(() => {
    if (!query.data || dirty.current) return;
    const next = toDraft(query.data, storeId);
    setDraft((current) => {
      if (!current) return next;
      if (current.memo === next.memo && sameLines(current.lines, next.lines)) return current;
      return next;
    });
  }, [query.data, storeId]);

  const enqueue = (snapshot: Draft, submit: boolean) => {
    const run = chain.current
      .catch(() => undefined)
      .then(async () => {
        await saveFn({
          data: {
            date,
            storeId,
            memo: snapshot.memo,
            submit,
            lines: payloadOf(snapshot),
          },
        });
        dirty.current = draftRef.current !== snapshot;
        if (submit) await queryClient.invalidateQueries({ queryKey: ["board", date] });
        return true;
      })
      .catch((error: unknown) => {
        toast(error instanceof Error ? error.message : esRef.current ? "No se pudo guardar." : "저장하지 못했습니다.");
        return false;
      });
    chain.current = run.then(() => undefined);
    return run;
  };

  const schedule = () => {
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const snapshot = draftRef.current;
      if (snapshot) void enqueue(snapshot, false);
    }, 450);
  };

  useEffect(() => {
    onRegisterFlush(async () => {
      if (timer.current) clearTimeout(timer.current);
      const snapshot = draftRef.current;
      if (!snapshot || !dirty.current) return;
      await enqueue(snapshot, false);
    });
  }, [date, storeId, onRegisterFlush]);

  const updateDraft = (recipe: (prev: Draft) => Draft) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = recipe(prev);
      draftRef.current = next;
      return next;
    });
    schedule();
  };

  const bump = (itemId: string, delta: number) => {
    updateDraft((prev) => {
      const current = prev.lines[itemId] ?? { qty: 0, note: "" };
      return {
        ...prev,
        lines: { ...prev.lines, [itemId]: { ...current, qty: cleanQty(current.qty + delta) } },
      };
    });
  };

  const setQty = (itemId: string, raw: string) => {
    const qty = raw.trim() === "" ? 0 : cleanQty(Number(raw));
    updateDraft((prev) => {
      const current = prev.lines[itemId] ?? { qty: 0, note: "" };
      return { ...prev, lines: { ...prev.lines, [itemId]: { ...current, qty } } };
    });
  };

  const board = query.data;
  const submission = board?.submissions.find((row) => row.storeId === storeId) ?? null;
  const filledCount = draft ? payloadOf(draft).length : 0;

  const storeBrand = board?.stores.find((store) => store.id === storeId)?.brand ?? "mugunghwa";
  const catalogItems = board?.items.filter((item) => (item.brand || "mugunghwa") === storeBrand) ?? [];
  const waitingCatalog = storeBrand !== "mugunghwa" && catalogItems.length === 0;

  const groups = useMemo(() => {
    if (!board || !draft) return [];
    const q = queryText.trim().toLowerCase();
    const items = board.items
      .filter((item) => {
        if ((item.brand || "mugunghwa") !== storeBrand) return false;
        const line = draft.lines[item.id];
        const visible = item.active || (line?.qty ?? 0) > 0;
        if (!visible) return false;
        if (filledOnly && (line?.qty ?? 0) <= 0) return false;
        if (jetroOnly && !item.jetro) return false;
        if (vendorOnly && !hasVendor(item.vendor, vendorOnly)) return false;
        if (q && !item.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    if (items.length === 0) return [];
    return [{ supplier: { id: "all", name: "", sortOrder: 0 }, items }];
  }, [board, draft, queryText, filledOnly, jetroOnly, vendorOnly, storeBrand]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [queryText, filledOnly, jetroOnly, vendorOnly, storeId, date]);

  const send = async () => {
    if (timer.current) clearTimeout(timer.current);
    const snapshot = draftRef.current;
    if (!snapshot || sending) return;
    setSending(true);
    const count = payloadOf(snapshot).length;
    const ok = await enqueue(snapshot, true);
    setSending(false);
    if (!ok) return;
    toast(
      esRef.current
        ? count > 0
          ? "Pedido enviado."
          : "Enviado sin pedido."
        : count > 0
          ? "사장님께 보냈습니다."
          : "필요 없음으로 보냈습니다.",
    );
  };

  const resolvedName = board?.stores.find((store) => store.id === storeId)?.name ?? storeName;
  const es = storeBrand === "als";
  const sendLabel = es
    ? filledCount === 0
      ? "Enviar sin pedido"
      : submission?.submittedAt
        ? "Reenviar"
        : "Enviar"
    : filledCount === 0
      ? "필요 없음으로 보내기"
      : submission?.submittedAt
        ? "다시 보내기"
        : "보내기";

  const chip = (on: boolean) =>
    cn(
      "h-9 shrink-0 rounded-full px-3.5 text-sm font-medium active:opacity-80",
      on ? "bg-primary text-primary-ink" : "border border-line bg-surface",
    );

  return (
    <div>
      <div className="sticky top-0 z-20 border-b border-line bg-bg px-5 pb-3 pt-3">
        <div className="flex items-center justify-between lg:hidden">
          <p className="text-xl font-semibold tracking-tight">{resolvedName}</p>
          <button type="button" onClick={onLeave} className="h-9 shrink-0 rounded-full bg-primary px-3 text-sm font-semibold text-primary-ink">
            {es ? "Atrás" : "뒤로가기"}
          </button>
        </div>
        <div className="mt-3 lg:mt-0">
          <CycleBar date={date} onChange={onChangeDate} lang={es ? "es" : "ko"} />
        </div>
        {waitingCatalog ? null : (
        <>
        <label className="mt-2.5 flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4">
          <Search className="size-4 text-muted" />
          <input
            value={queryText}
            onChange={(event) => setQueryText(event.target.value)}
            placeholder={es ? "Buscar" : "품목 찾기"}
            className="w-full bg-transparent text-base outline-none placeholder:text-muted"
          />
        </label>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <button
            type="button"
            aria-pressed={!filledOnly && !jetroOnly && !vendorOnly}
            onClick={() => {
              setFilledOnly(false);
              setJetroOnly(false);
              setVendorOnly(null);
            }}
            className={chip(!filledOnly && !jetroOnly && !vendorOnly)}
          >
            {es ? "Todo" : "전체"}
          </button>
          <button
            type="button"
            aria-pressed={filledOnly}
            onClick={() => setFilledOnly((value) => !value)}
            className={chip(filledOnly)}
          >
            {es ? "Solo pedidos" : "담은 것만"}
          </button>
          {(es ? ALS_COMPANIES : MUGUNG_COMPANIES).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === "Jetro" ? jetroOnly : vendorOnly === name}
              onClick={() => {
                if (name === "Jetro") {
                  setJetroOnly((value) => !value);
                  setVendorOnly(null);
                  return;
                }
                setVendorOnly((current) => (current === name ? null : name));
                setJetroOnly(false);
              }}
              className={chip(name === "Jetro" ? jetroOnly : vendorOnly === name)}
            >
              {name}
            </button>
          ))}
        </div>
        </>
        )}
      </div>

      <div className="px-5 pb-32 pt-4">
        {submission?.submittedAt ? (
          <p className="mb-4 text-sm text-pine">
            {es
              ? `Enviado ${formatWhen(submission.submittedAt)}. Si cambias la cantidad, vuelve a enviar.`
              : `${formatWhen(submission.submittedAt)}에 보냈습니다. 수량을 고치면 다시 보내 주세요.`}
          </p>
        ) : null}
        {!draft || !board ? (
          query.isError ? (
            <div className="rounded-2xl border border-line bg-surface p-5">
              <p className="font-medium">{es ? "No se pudo abrir." : "장부를 열지 못했습니다."}</p>
              <p className="mt-1 text-sm text-muted">{es ? "Inténtalo de nuevo." : "다시 열어 주세요."}</p>
              <button type="button" onClick={() => void query.refetch()} className="mt-4 h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-ink">
                {es ? "Reintentar" : "다시 시도"}
              </button>
            </div>
          ) : (
            <ListSkeleton />
          )
        ) : (
          <>
            {waitingCatalog ? (
              <p className="mt-10 text-center text-sm text-muted">{es ? "Preparando la lista." : "품목 목록을 준비 중입니다."}</p>
            ) : groups.length === 0 ? (
              <p className="mt-6 text-sm text-muted">{es ? "No hay artículos." : "찾는 품목이 없습니다."}</p>
            ) : (
              <div className="space-y-5">
                {groups.map((group) => (
                  <section key={group.supplier.id} className="scroll-mt-56">
                    <div className="rounded-2xl border border-line bg-surface px-3">
                      {group.items.map((item) => {
                        const qty = draft.lines[item.id]?.qty ?? 0;
                        return (
                          <div key={item.id} className="flex items-center gap-2 border-b border-line py-2.5 last:border-b-0">
                            <p className="min-w-0 flex-1 font-medium leading-snug">{item.name}</p>
                            <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              aria-label={es ? `Bajar ${item.name}` : `${item.name} 수량 줄이기`}
                              disabled={qty <= 0}
                              onClick={() => bump(item.id, -1)}
                              className="grid size-10 place-items-center rounded-full bg-bg text-lg text-muted active:opacity-70 disabled:opacity-40"
                            >
                              −
                            </button>
                            <input
                              aria-label={es ? `Cantidad de ${item.name}` : `${item.name} 수량`}
                              inputMode="decimal"
                              value={qty === 0 ? "0" : String(qty)}
                              onChange={(event) => setQty(item.id, event.target.value)}
                              onFocus={(event) => event.currentTarget.select()}
                              className="w-8 bg-transparent text-center text-base tabular-nums outline-none"
                            />
                            <button
                              type="button"
                              aria-label={es ? `Subir ${item.name}` : `${item.name} 수량 늘리기`}
                              onClick={() => bump(item.id, 1)}
                              className="grid size-10 place-items-center rounded-full bg-primary text-lg text-primary-ink active:opacity-80"
                            >
                              +
                            </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}

            {waitingCatalog ? null : (
            <label className="mt-6 block">
              <span className="text-sm font-medium">{es ? "Nota" : "매장 메모"}</span>
              <textarea
                value={draft?.memo ?? ""}
                onChange={(event) => updateDraft((prev) => ({ ...prev, memo: event.target.value.slice(0, 120) }))}
                placeholder={es ? "Escribe una nota" : "추가 요청 사항을 적어주세요"}
                rows={3}
                className="mt-2 w-full resize-none rounded-2xl border border-line bg-surface px-4 py-3 text-base outline-none placeholder:text-muted"
              />
            </label>
            )}
          </>
        )}
      </div>

      {waitingCatalog ? null : (
      <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-line bg-surface lg:left-sidebar">
        <div className="bar-pad mx-auto flex w-full max-w-xl items-center gap-3 px-5 pt-3">
          <p className="min-w-14 text-sm text-muted">
            {es ? "Artículos" : "담은 품목"}
            <span className="mt-0.5 block text-xl font-semibold tabular-nums text-ink">{filledCount}</span>
          </p>
          <button
            type="button"
            disabled={!draft || sending}
            onClick={() => void send()}
            className="h-12 flex-1 rounded-full bg-primary text-base font-semibold text-primary-ink disabled:opacity-40"
          >
            {sendLabel}
          </button>
        </div>
      </div>
      )}
    </div>
  );
}
