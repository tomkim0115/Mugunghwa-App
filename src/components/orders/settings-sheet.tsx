import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { X } from "lucide-react";
import { toast } from "sonner";
import { addItem, addSupplier, renameItem, renameStores, setItemActive } from "@/lib/orders/api";
import type { Board } from "@/lib/orders/types";

export function SettingsSheet({ board, onClose }: { board: Board; onClose: () => void }) {
  const queryClient = useQueryClient();
  const renameFn = useServerFn(renameStores);
  const addSupplierFn = useServerFn(addSupplier);
  const addItemFn = useServerFn(addItem);
  const activeFn = useServerFn(setItemActive);
  const renameItemFn = useServerFn(renameItem);
  const [names, setNames] = useState(() => Object.fromEntries(board.stores.map((store) => [store.id, store.name])));
  const [itemNames, setItemNames] = useState(() => Object.fromEntries(board.items.map((item) => [item.id, item.name])));
  const [supplierName, setSupplierName] = useState("");
  const [itemSupplier, setItemSupplier] = useState(board.suppliers[0]?.id ?? "");
  const [itemName, setItemName] = useState("");
  const [itemUnit, setItemUnit] = useState("BOX");
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["board"] });
  };

  const run = async (job: () => Promise<void>, ok: string) => {
    setBusy(true);
    try {
      await job();
      await refresh();
      toast(ok);
    } catch (error) {
      toast(error instanceof Error ? error.message : "저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label="장부 설정">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <h2 className="font-serif text-xl">장부 설정</h2>
        <button type="button" onClick={onClose} aria-label="닫기" className="grid size-11 place-items-center rounded-full border border-line bg-surface">
          <X className="size-5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-5">
        <section>
          <h3 className="text-sm font-semibold">매장 이름</h3>
          <div className="mt-3 space-y-2">
            {board.stores.map((store) => (
              <input
                key={store.id}
                value={names[store.id] ?? ""}
                maxLength={24}
                onChange={(event) => setNames((prev) => ({ ...prev, [store.id]: event.target.value }))}
                className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-base outline-none"
              />
            ))}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await renameFn({
                  data: {
                    stores: board.stores.map((store) => ({ id: store.id, name: (names[store.id] ?? "").trim() })),
                  },
                });
              }, "매장 이름을 저장했습니다.")
            }
            className="mt-3 h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-ink disabled:opacity-40"
          >
            이름 저장
          </button>
        </section>

        <section className="mt-8">
          <h3 className="text-sm font-semibold">업체 추가</h3>
          <div className="mt-3 flex gap-2">
            <input
              value={supplierName}
              maxLength={24}
              onChange={(event) => setSupplierName(event.target.value)}
              placeholder="업체 이름"
              className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 text-base outline-none placeholder:text-muted"
            />
            <button
              type="button"
              disabled={busy || supplierName.trim().length === 0}
              onClick={() =>
                void run(async () => {
                  await addSupplierFn({ data: { name: supplierName.trim() } });
                  setSupplierName("");
                }, "업체를 추가했습니다.")
              }
              className="h-12 rounded-full bg-primary px-4 text-sm font-semibold text-primary-ink disabled:opacity-40"
            >
              추가
            </button>
          </div>
        </section>

        <section className="mt-8">
          <h3 className="text-sm font-semibold">품목 추가</h3>
          <div className="mt-3 space-y-2">
            <select
              value={itemSupplier}
              onChange={(event) => setItemSupplier(event.target.value)}
              className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-base"
            >
              {board.suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                value={itemName}
                maxLength={24}
                onChange={(event) => setItemName(event.target.value)}
                placeholder="품목"
                className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 text-base outline-none placeholder:text-muted"
              />
              <input
                value={itemUnit}
                maxLength={8}
                onChange={(event) => setItemUnit(event.target.value)}
                placeholder="단위"
                aria-label="단위"
                className="h-12 w-20 rounded-xl border border-line bg-surface px-3 text-base outline-none"
              />
            </div>
            <button
              type="button"
              disabled={busy || itemName.trim().length === 0 || itemUnit.trim().length === 0 || !itemSupplier}
              onClick={() =>
                void run(async () => {
                  await addItemFn({
                    data: { supplierId: itemSupplier, name: itemName.trim(), unit: itemUnit.trim() },
                  });
                  setItemName("");
                }, "품목을 추가했습니다.")
              }
              className="h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-ink disabled:opacity-40"
            >
              품목 추가
            </button>
          </div>
        </section>

        <section className="mt-8">
          <h3 className="text-sm font-semibold">품목 이름</h3>
          <p className="mt-1 text-sm text-muted">El Cerrito, Oakland, Castro Valley가 같은 목록을 씁니다. 이름을 고치고 칸 밖을 누르면 저장됩니다. 숨기면 매장 목록에서 빠지고, 이미 담긴 수량은 남습니다.</p>
          <div className="mt-3 space-y-5">
            {board.suppliers.map((supplier) => {
              const items = board.items.filter((item) => item.supplierId === supplier.id && (item.brand || "mugunghwa") === "mugunghwa");
              if (items.length === 0) return null;
              return (
                <div key={supplier.id}>
                  <p className="text-sm font-medium">{supplier.name}</p>
                  <ul className="mt-2 overflow-hidden rounded-2xl border border-line bg-surface">
                    {items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 border-b border-line px-3 py-2 last:border-b-0">
                        <input
                          value={itemNames[item.id] ?? item.name}
                          maxLength={48}
                          aria-label={`${item.name} 이름`}
                          onChange={(event) => setItemNames((prev) => ({ ...prev, [item.id]: event.target.value }))}
                          onBlur={(event) => {
                            const next = event.currentTarget.value.trim();
                            if (!next || next === item.name) {
                              setItemNames((prev) => ({ ...prev, [item.id]: item.name }));
                              return;
                            }
                            void run(async () => {
                              await renameItemFn({ data: { itemId: item.id, name: next } });
                              setItemNames((prev) => ({ ...prev, [item.id]: next }));
                            }, "품목 이름을 저장했습니다.");
                          }}
                          className={`h-10 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 text-sm outline-none focus:border-line focus:bg-bg ${item.active ? "" : "text-muted"}`}
                        />
                        <span className="shrink-0 text-sm text-muted">{item.unit}</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void run(
                              () => activeFn({ data: { itemId: item.id, active: !item.active } }).then(() => undefined),
                              item.active ? "품목을 숨겼습니다." : "품목을 다시 켰습니다.",
                            )
                          }
                          className="h-10 shrink-0 rounded-full border border-line px-3 text-sm"
                        >
                          {item.active ? "숨기기" : "다시 쓰기"}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
