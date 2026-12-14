import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Download, Settings } from "lucide-react";
import { toast } from "sonner";
import { CycleBar } from "@/components/orders/cycle-bar";
import { DeadlineBanner } from "@/components/orders/deadline-banner";
import { SettingsSheet } from "@/components/orders/settings-sheet";
import { getBoard } from "@/lib/orders/api";
import { exportBackup } from "@/lib/orders/backup";
import { formatQty, formatSupplierOrder, type OrderRow } from "@/lib/orders/format";
import { messageDate } from "@/lib/orders/dates";
import type { Board, Item } from "@/lib/orders/types";
import { hasVendor, ALS_COMPANIES, MUGUNG_COMPANIES } from "@/lib/orders/types";
import { cn } from "@/lib/cn";
import { useBack } from "@/components/orders/back";

function rowsMatching(
  board: Board,
  match: (item: Item) => boolean,
  storeId: string | null,
  vendor: string | null,
): OrderRow[] {
  const rank = new Map(board.stores.map((store) => [store.id, store.sortOrder]));
  const rows: OrderRow[] = [];
  for (const item of board.items) {
    if (!match(item)) continue;
    if (vendor && !hasVendor(item.vendor, vendor)) continue;
    const parts = board.lines
      .filter(
        (line) => line.itemId === item.id && line.qty > 0 && (!storeId || line.storeId === storeId),
      )
      .sort((a, b) => (rank.get(a.storeId) ?? 0) - (rank.get(b.storeId) ?? 0))
      .map((line) => ({
        storeName: board.stores.find((store) => store.id === line.storeId)?.name ?? "매장",
        qty: line.qty,
        note: line.note,
      }));
    if (parts.length === 0) continue;
    rows.push({
      name: item.name,
      unit: item.unit,
      total: Math.round(parts.reduce((sum, part) => sum + part.qty, 0) * 10) / 10,
      parts,
    });
  }
  return rows;
}

function boardGroups(
  board: Board,
  storeId: string | null,
  vendor: string | null,
  companies: readonly string[],
) {
  const rowsFor = (name: string) =>
    name === "Jetro"
      ? rowsMatching(board, (item) => item.jetro, storeId, null)
      : rowsMatching(board, (item) => !item.jetro, storeId, name);
  if (vendor) {
    const rows = rowsFor(vendor);
    return {
      groups: rows.length ? [{ supplier: { id: vendor, name: vendor, sortOrder: 0 }, rows }] : [],
      jetro: [] as { rows: OrderRow[] }[],
    };
  }
  const groups = companies.flatMap((name, index) => {
    const rows = rowsFor(name);
    return rows.length > 0 ? [{ supplier: { id: name, name, sortOrder: index }, rows }] : [];
  });
  const rest = rowsMatching(board, (item) => !item.jetro && !item.vendor, storeId, null);
  if (rest.length > 0)
    groups.push({
      supplier: { id: "rest", name: "업체 없음", sortOrder: groups.length },
      rows: rest,
    });
  return { groups, jetro: [] as { rows: OrderRow[] }[] };
}

function partText(row: OrderRow, filtered: boolean) {
  if (filtered)
    return row.parts
      .filter((part) => part.note)
      .map((part) => part.note)
      .join(" · ");
  return row.parts
    .map((part) => `${part.storeName} ${formatQty(part.qty)}${part.note ? ` ${part.note}` : ""}`)
    .join(" · ");
}

function storeTone(board: Board, storeId: string) {
  const submission = board.submissions.find((row) => row.storeId === storeId);
  const count = board.lines.filter((line) => line.storeId === storeId && line.qty > 0).length;
  if (submission?.submittedAt) {
    return {
      label: count > 0 ? `보냄 ${count}` : "필요 없음",
      tone: "sent" as const,
      state: count > 0 ? `보냄 ${count}품목` : "보냄 · 추가 없음",
    };
  }
  if (count > 0)
    return { label: `작성 중 ${count}`, tone: "draft" as const, state: `작성 중 ${count}품목` };
  return { label: "대기", tone: "wait" as const, state: "아직" };
}

export function OwnerView({
  date,
  onChangeDate,
  onLeave,
}: {
  date: string;
  onChangeDate: (next: string) => void;
  onLeave: () => void;
}) {
  const getBoardFn = useServerFn(getBoard);
  const exportBackupFn = useServerFn(exportBackup);
  const [backingUp, setBackingUp] = useState(false);
  const query = useQuery({
    queryKey: ["board", date],
    queryFn: () => getBoardFn({ data: { date } }),
    refetchInterval: 15000,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
  });
  const [settings, setSettings] = useState(false);
  const [packet, setPacket] = useState<string | null>(null);
  const [storeFilter, setStoreFilter] = useState<string | null>(null);
  const [vendorFilter, setVendorFilter] = useState<string | null>(null);
  const [copied, setCopied] = useState<string[]>([]);
  const [copiedFor, setCopiedFor] = useState(date);
  if (copiedFor !== date) {
    setCopiedFor(date);
    setCopied([]);
  }
  useBack(() => {
    if (packet) setPacket(null);
    else if (settings) setSettings(false);
    else onLeave();
  });
  const raw = query.data;
  const activeBrand = raw?.stores.find((store) => store.id === storeFilter)?.brand ?? "mugunghwa";
  const companies = activeBrand === "als" ? ALS_COMPANIES : MUGUNG_COMPANIES;
  const board = useMemo(
    () =>
      raw
        ? {
            ...raw,
            items: raw.items.filter((item) => (item.brand || "mugunghwa") === activeBrand),
          }
        : undefined,
    [raw, activeBrand],
  );

  const view = useMemo(
    () =>
      board ? boardGroups(board, storeFilter, vendorFilter, companies) : { groups: [], jetro: [] },
    [board, storeFilter, vendorFilter, companies],
  );
  const groups = view.groups;
  const jetro = view.jetro;
  const copiedSet = new Set(copied);
  const stacked = [...groups].sort((a, b) => {
    const ac = copiedSet.has(a.supplier.name) ? 1 : 0;
    const bc = copiedSet.has(b.supplier.name) ? 1 : 0;
    if (ac !== bc) return ac - bc;
    return a.supplier.sortOrder - b.supplier.sortOrder;
  });

  const markCopied = (names: string[]) => {
    setCopied((current) => [...new Set([...current, ...names])]);
  };

  const downloadBackup = async () => {
    if (backingUp) return;
    setBackingUp(true);
    try {
      const backup = await exportBackupFn({ data: {} });
      const file = new Blob([JSON.stringify(backup)], { type: "application/json" });
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      const stamp = backup.exportedAt.slice(0, 10);
      link.href = url;
      link.download = `mugunghwa-backup-${stamp}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast("데이터 백업을 내려받았습니다.");
    } catch {
      toast("백업을 받지 못했습니다.");
    } finally {
      setBackingUp(false);
    }
  };

  const copyText = async (text: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(ok);
      return true;
    } catch {
      setPacket(text);
      return false;
    }
  };

  const sendText = async (text: string, name: string) => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `${name} 주문`, text });
        markCopied([name]);
        toast(`${name} 주문을 보냈습니다.`);
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    const ok = await copyText(
      text,
      `${name} 주문을 복사했습니다. 카톡이나 문자에 붙여 넣어 주세요.`,
    );
    if (ok) markCopied([name]);
  };

  const copySupplier = (name: string, rows: OrderRow[]) => {
    const text = formatSupplierOrder({ dateLabel: messageDate(date), supplierName: name, rows });
    void copyText(text, `${name} 주문을 복사했습니다.`).then((ok) => {
      if (ok) markCopied([name]);
    });
  };

  const copyAll = () => {
    if (!board) return;
    const dateLabel = messageDate(date);
    const stores = storeFilter
      ? board.stores.filter((store) => store.id === storeFilter)
      : board.stores;
    if (vendorFilter) {
      const rows = groups.flatMap((group) => group.rows);
      void copyText(
        formatSupplierOrder({ dateLabel, supplierName: vendorFilter, rows }),
        `${vendorFilter} 주문을 복사했습니다.`,
      );
      return;
    }
    const chunks: string[] = [];
    for (const name of companies) {
      const rows =
        name === "Jetro"
          ? rowsMatching(board, (item) => item.jetro, storeFilter, null)
          : rowsMatching(board, (item) => !item.jetro, storeFilter, name);
      if (rows.length > 0)
        chunks.push(formatSupplierOrder({ dateLabel, supplierName: name, rows }));
    }
    const rest = rowsMatching(board, (item) => !item.jetro && !item.vendor, storeFilter, null);
    if (rest.length > 0)
      chunks.push(formatSupplierOrder({ dateLabel, supplierName: "업체 없음", rows: rest }));
    const storeName = stores[0]?.name ?? "매장";
    const names = vendorFilter ? [vendorFilter] : groups.map((group) => group.supplier.name);
    void copyText(
      chunks.join("\n\n────────\n\n") ||
        `[${activeBrand === "als" ? "Al's Big Burger" : "Mugunghwa"}] ${dateLabel}\n\n요청한 품목이 없습니다.`,
      storeFilter ? `${storeName} 주문을 복사했습니다.` : "업체별 주문을 모두 복사했습니다.",
    ).then((ok) => {
      if (ok) markCopied(names);
    });
  };

  const shownCount =
    groups.reduce((sum, group) => sum + group.rows.length, 0) +
    jetro.reduce((sum, kind) => sum + kind.rows.length, 0);
  const vendorChip = (name: string) => {
    const on = vendorFilter === name;
    return (
      <button
        key={name}
        type="button"
        aria-pressed={on}
        onClick={() => setVendorFilter((current) => (current === name ? null : name))}
        className={cn(
          "h-9 shrink-0 rounded-full px-3.5 text-sm font-medium active:opacity-80",
          on ? "bg-primary text-primary-ink" : "border border-line bg-surface",
        )}
      >
        {name}
      </button>
    );
  };

  const copyProgress = stacked.length === 0 ? 0 : copied.filter((n) => stacked.some((g) => g.supplier.name === n)).length / stacked.length;

  return (
    <div>
      <div className="px-5 pb-32 pt-3">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="min-w-0 font-display text-2xl font-bold tracking-tight">Headquarter</p>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSettings(true)}
              className="grid size-10 place-items-center rounded-full border border-line bg-surface"
              aria-label="품목과 매장 이름"
            >
              <Settings className="size-4" />
            </button>
            <button
              type="button"
              onClick={onLeave}
              className="h-10 shrink-0 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-ink lg:hidden"
            >
              뒤로가기
            </button>
          </div>
        </div>
        <DeadlineBanner compact className="mb-3" />
        <button
          type="button"
          onClick={() => void downloadBackup()}
          disabled={backingUp}
          className="mb-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface text-sm font-semibold disabled:opacity-60"
        >
          <Download className="size-4" />
          {backingUp ? "백업 받는 중" : "데이터 백업 다운로드"}
        </button>
        <CycleBar date={date} onChange={onChangeDate} />

        {!board ? (
          query.isError ? (
            <div className="mt-6 rounded-2xl border border-line bg-surface p-5">
              <p className="font-medium">장부를 열지 못했습니다.</p>
              <button
                type="button"
                onClick={() => void query.refetch()}
                className="mt-4 h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-ink"
              >
                다시 시도
              </button>
            </div>
          ) : (
            <div className="mt-6 space-y-3" aria-hidden="true">
              <div className="h-24 rounded-2xl border border-line bg-surface" />
              <div className="h-40 rounded-2xl border border-line bg-surface" />
            </div>
          )
        ) : (
          <>
            <div className="mt-4">
              <div className="progress-track mb-2">
                <span style={{ width: `${Math.max(6, copyProgress * 100)}%` }} />
              </div>
              <p className="text-sm text-muted">
                업체 보내기 {copied.filter((n) => stacked.some((g) => g.supplier.name === n)).length}/
                {stacked.length || 0}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              {board.stores.map((store) => {
                const tone = storeTone(board, store.id);
                const selected = storeFilter === store.id;
                const memo = board.submissions.find((row) => row.storeId === store.id)?.memo ?? "";
                return (
                  <button
                    key={store.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      const next = storeFilter === store.id ? null : store.id;
                      const nextBrand = next ? store.brand : "mugunghwa";
                      const allowed: readonly string[] =
                        nextBrand === "als" ? ALS_COMPANIES : MUGUNG_COMPANIES;
                      if (vendorFilter && !allowed.includes(vendorFilter)) setVendorFilter(null);
                      setStoreFilter(next);
                    }}
                    className={cn(
                      "min-h-24 rounded-[1.25rem] px-2 py-3 text-center shadow-[0_12px_28px_rgba(0,0,0,0.2)]",
                      tone.tone === "sent" && "bg-pine-soft text-pine",
                      tone.tone === "draft" && "bg-primary-soft text-primary",
                      tone.tone === "wait" && "border border-line bg-surface text-muted",
                      selected && "ring-2 ring-primary",
                    )}
                  >
                    <span className="block text-sm font-semibold leading-tight">{store.name}</span>
                    <span className="mt-1 block text-xs leading-4">{tone.label}</span>
                    {memo ? <span className="mt-1 block truncate text-xs">{memo}</span> : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">{companies.map(vendorChip)}</div>

            {shownCount === 0 ? (
              <div className="mt-8 rounded-[1.35rem] border border-line bg-surface px-5 py-10 text-center">
                <p className="font-display text-xl font-bold">아직 담긴 주문이 없어요</p>
                <p className="mt-2 text-sm text-muted">매장에서 수량을 담으면 여기에 모입니다.</p>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {stacked.map((group) => {
                  const done = copiedSet.has(group.supplier.name);
                  const orderText = formatSupplierOrder({
                    dateLabel: messageDate(date),
                    supplierName: group.supplier.name,
                    rows: group.rows,
                  });
                  return (
                    <section
                      key={group.supplier.id}
                      className={cn(
                        "rounded-[1.35rem] border bg-surface shadow-[0_18px_40px_rgba(0,0,0,0.28)]",
                        done ? "border-pine success-burst" : "border-line",
                      )}
                    >
                      <header className="border-b border-line px-4 py-3">
                        <div className="flex items-center gap-2">
                          <h2 className="min-w-0 flex-1 truncate font-display text-xl font-bold">
                            {group.supplier.name}
                          </h2>
                          {done ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-pine-soft px-2.5 py-1 text-sm font-medium text-pine">
                              <Check className="size-4" strokeWidth={2.5} />
                              복사함
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => copySupplier(group.supplier.name, group.rows)}
                            className="h-12 flex-1 rounded-full bg-primary text-sm font-semibold text-primary-ink"
                          >
                            복사
                          </button>
                          <button
                            type="button"
                            onClick={() => void sendText(orderText, group.supplier.name)}
                            className="h-12 flex-[1.4] rounded-full border border-line bg-bg text-sm font-semibold"
                          >
                            카톡·문자로 보내기
                          </button>
                        </div>
                      </header>
                      <ul>
                        {group.rows.map((row) => {
                          const detail = partText(row, Boolean(storeFilter));
                          return (
                            <li
                              key={row.name}
                              className="border-b border-line px-4 py-3 last:border-b-0"
                            >
                              <div className="flex items-baseline justify-between gap-3">
                                <p className="min-w-0 font-medium leading-snug">{row.name}</p>
                                <p className="shrink-0 font-semibold tabular-nums">
                                  {formatQty(row.total)}
                                </p>
                              </div>
                              {detail ? <p className="mt-1 text-sm text-muted">{detail}</p> : null}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md lg:left-sidebar">
        <div className="bar-pad mx-auto flex w-full max-w-xl items-center gap-3 px-5 pt-3">
          <p className="min-w-16 text-sm text-muted">품목 {shownCount}</p>
          <button
            type="button"
            disabled={!board || shownCount === 0}
            onClick={copyAll}
            className="h-14 flex-1 rounded-full bg-primary text-base font-semibold text-primary-ink disabled:opacity-40"
          >
            {vendorFilter
              ? `${vendorFilter} 주문 복사`
              : storeFilter
                ? `${board?.stores.find((store) => store.id === storeFilter)?.name ?? "매장"} 주문 복사`
                : "업체별 주문 전부 복사"}
          </button>
        </div>
      </div>

      {settings && raw ? <SettingsSheet board={raw} onClose={() => setSettings(false)} /> : null}
      {packet ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl bg-surface p-4">
            <h2 className="font-semibold">길게 눌러 복사해 주세요</h2>
            <textarea
              readOnly
              value={packet}
              className="mt-3 h-48 w-full rounded-xl border border-line p-3 text-sm"
            />
            <button
              type="button"
              onClick={() => setPacket(null)}
              className="mt-3 h-11 w-full rounded-full bg-ink text-sm font-semibold text-surface"
            >
              닫기
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
