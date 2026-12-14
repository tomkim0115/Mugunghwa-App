import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Store, X } from "lucide-react";
import { toast } from "sonner";
import { addInvoice, deleteInvoice, invoiceCounts, listInvoices } from "@/lib/orders/api";
import { FALLBACK_STORES, VENDORS, type Store as StoreRow } from "@/lib/orders/types";
import { useBack } from "@/components/orders/back";

const COMPANIES = ["Jetro", ...VENDORS];

async function compressPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const max = 1400;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("사진을 처리하지 못했습니다.");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.72);
}

const WEEK = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

function dayKey(iso: string) {
  const date = new Date(iso);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function dayLabel(iso: string) {
  const date = new Date(iso);
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${WEEK[date.getDay()]}`;
}

type CountRow = { storeId: string; company: string; count: number };

export function InvoiceView({
  stores = FALLBACK_STORES,
  onLeave,
}: {
  stores?: StoreRow[];
  onLeave: () => void;
}) {
  const countsFn = useServerFn(invoiceCounts);
  const counts = useQuery({
    queryKey: ["invoice-counts"],
    queryFn: () => countsFn({ data: {} }),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
  });
  const [storeId, setStoreId] = useState<string | null>(null);
  const [company, setCompany] = useState<string | null>(null);
  const store = stores.find((item) => item.id === storeId) ?? null;
  const title = company ?? store?.name ?? "Invoice";

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [storeId, company]);

  const back = () => {
    if (company) setCompany(null);
    else if (store) setStoreId(null);
    else onLeave();
  };
  useBack(back);

  return (
    <div className={company ? "px-5 pb-32 pt-3" : "px-5 pb-16 pt-3"}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-xl font-semibold tracking-tight">{title}</p>
        <button
          type="button"
          onClick={back}
          className="h-9 shrink-0 rounded-full bg-primary px-3 text-sm font-semibold text-primary-ink lg:hidden"
        >
          뒤로가기
        </button>
      </div>
      <div className="mt-6">
        {store && company ? (
          <StoreInvoices store={store} company={company} />
        ) : store ? (
          <CompanyList store={store} counts={counts.data} onOpen={setCompany} />
        ) : (
          <StoreList stores={stores} counts={counts.data} onOpen={setStoreId} />
        )}
      </div>
    </div>
  );
}

function StoreList({
  stores,
  counts,
  onOpen,
}: {
  stores: StoreRow[];
  counts?: CountRow[];
  onOpen: (storeId: string) => void;
}) {
  const countOf = (id: string) =>
    counts?.filter((row) => row.storeId === id && row.company).reduce((sum, row) => sum + row.count, 0) ?? 0;

  return (
    <div className="flex flex-col gap-3">
      {stores.map((store) => (
        <button
          key={store.id}
          type="button"
          onClick={() => onOpen(store.id)}
          className="flex min-h-[4.25rem] w-full items-center gap-4 rounded-2xl border border-line bg-surface px-4 py-3 text-left"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
            <Store className="size-5" />
          </span>
          <span className="min-w-0 flex-1 font-semibold">{store.name}</span>
          <span className="w-6 text-right text-sm tabular-nums text-muted">{countOf(store.id) || ""}</span>
        </button>
      ))}
    </div>
  );
}

function CompanyList({
  store,
  counts,
  onOpen,
}: {
  store: StoreRow;
  counts?: CountRow[];
  onOpen: (company: string) => void;
}) {
  const countOf = (company: string) =>
    counts?.find((row) => row.storeId === store.id && row.company === company)?.count ?? 0;

  return (
    <div className="flex flex-col gap-3">
      {COMPANIES.map((company) => (
        <button
          key={company}
          type="button"
          onClick={() => onOpen(company)}
          className="flex min-h-14 w-full items-center rounded-2xl border border-line bg-surface px-4 text-left"
        >
          <span className="min-w-0 flex-1 font-semibold">{company}</span>
          <span className="w-6 text-right text-sm tabular-nums text-muted">{countOf(company) || ""}</span>
        </button>
      ))}
    </div>
  );
}

function StoreInvoices({ store, company }: { store: StoreRow; company: string }) {
  const queryClient = useQueryClient();
  const listFn = useServerFn(listInvoices);
  const addFn = useServerFn(addInvoice);
  const deleteFn = useServerFn(deleteInvoice);
  const query = useQuery({
    queryKey: ["invoices", store.id, company],
    queryFn: () => listFn({ data: { storeId: store.id, company } }),
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    placeholderData: (previous) => previous,
  });
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const open = query.data?.find((photo) => photo.id === openId) ?? null;
  const groups = useMemo(() => {
    const map = new Map<string, { key: string; label: string; photos: NonNullable<typeof query.data> }>();
    for (const photo of query.data ?? []) {
      const key = dayKey(photo.createdAt);
      const group = map.get(key);
      if (group) group.photos.push(photo);
      else map.set(key, { key, label: dayLabel(photo.createdAt), photos: [photo] });
    }
    return [...map.values()];
  }, [query.data]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["invoices", store.id, company] });
    await queryClient.invalidateQueries({ queryKey: ["invoice-counts"] });
  };

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0 || busy) return;
    setBusy(true);
    try {
      for (const file of [...files].slice(0, 8)) {
        const image = await compressPhoto(file);
        await addFn({ data: { storeId: store.id, company, image } });
      }
      await refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : "사진을 올리지 못했습니다.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setOpenId((current) => (current === id ? null : current));
    queryClient.setQueryData<typeof query.data>(["invoices", store.id, company], (current) =>
      current?.filter((photo) => photo.id !== id),
    );
    try {
      await deleteFn({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["invoice-counts"] });
    } catch (error) {
      await refresh();
      toast(error instanceof Error ? error.message : "사진을 지우지 못했습니다.");
    }
  };

  return (
    <>
      <div className="-mt-6 space-y-7">
        {groups.map((group) => (
          <section key={group.key}>
            <h2 className="mb-3 font-display text-lg font-bold leading-none">{group.label}</h2>
            <div className="grid grid-cols-2 gap-3">
              {group.photos.map((photo) => (
                <div key={photo.id} className="relative">
                  <button type="button" onClick={() => setOpenId(photo.id)} className="block w-full">
                    <img
                      src={photo.image}
                      alt=""
                      decoding="async"
                      className="aspect-[3/4] w-full rounded-2xl bg-surface object-cover"
                    />
                  </button>
                  <button
                    type="button"
                    aria-label="사진 삭제"
                    onClick={() => void remove(photo.id)}
                    className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-ink/70 text-surface"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="fixed right-0 bottom-0 left-0 z-30 bg-bg lg:left-sidebar">
        <div className="bar-pad mx-auto w-full max-w-xl px-5 pt-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="h-12 w-full rounded-full bg-primary text-base font-semibold text-primary-ink disabled:opacity-40"
          >
            {busy ? "올리는 중" : "사진 올리기"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(event) => {
              void upload(event.target.files);
              event.target.value = "";
            }}
          />
        </div>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4" onClick={() => setOpenId(null)}>
          <img src={open.image} alt="" className="max-h-full max-w-full rounded-2xl object-contain" />
        </div>
      ) : null}
    </>
  );
}
