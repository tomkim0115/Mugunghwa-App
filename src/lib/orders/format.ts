export function formatQty(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  if (!Number.isFinite(rounded)) return "0";
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function cleanQty(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(999, Math.round(n * 10) / 10);
}

export type OrderPart = { storeName: string; qty: number; note: string };

export type OrderRow = {
  name: string;
  unit: string;
  total: number;
  parts: OrderPart[];
};

function formatRows(rows: OrderRow[]): string[] {
  return rows.map((row) => {
    const notes = row.parts.map((part) => part.note).filter(Boolean);
    const qty = formatQty(row.total);
    return notes.length > 0 ? `${row.name}  ${qty} (${notes.join(", ")})` : `${row.name}  ${qty}`;
  });
}

function orderHeading(store: string | null): { title: string; place: string | null } {
  if (store === "Al's Big Burger") return { title: "Al's Big Burger", place: "Albany" };
  return { title: "Mugunghwa", place: store };
}

function onlyStore(rows: OrderRow[]): string | null {
  const names = new Set(rows.flatMap((row) => row.parts.map((part) => part.storeName)));
  return names.size === 1 ? ([...names][0] ?? null) : null;
}

export function formatSupplierOrder(input: {
  dateLabel: string;
  supplierName: string;
  rows: OrderRow[];
}): string {
  const store = onlyStore(input.rows);
  const heading = orderHeading(store);
  const lines = [`[${heading.title}] ${input.dateLabel}`];
  if (heading.place) lines.push(heading.place);
  if (input.supplierName) lines.push(input.supplierName);
  lines.push("", ...formatRows(input.rows));
  return lines.join("\n").trim();
}

export function formatJetroOrder(input: {
  dateLabel: string;
  kinds: { name: string; rows: OrderRow[] }[];
}): string {
  const rows = input.kinds.flatMap((kind) => kind.rows);
  const store = onlyStore(rows);
  const heading = orderHeading(store);
  const lines = [`[${heading.title}] ${input.dateLabel}`];
  if (heading.place) lines.push(heading.place);
  lines.push("Jetro · 직접 구매", "");
  for (const kind of input.kinds) {
    if (kind.rows.length === 0) continue;
    lines.push(...formatRows(kind.rows));
  }
  return lines.join("\n").trim();
}

export function formatFullPacket(input: {
  dateLabel: string;
  storeStatus: { name: string; state: string }[];
  suppliers: { supplierName: string; rows: OrderRow[] }[];
  jetro?: { name: string; rows: OrderRow[] }[];
}): string {
  const lines = [
    `[Mugunghwa] ${input.dateLabel}`,
    "",
    "매장",
    ...input.storeStatus.map((store) => `· ${store.name} ${store.state}`),
    "",
  ];
  const suppliers = input.suppliers.filter((supplier) => supplier.rows.length > 0);
  const jetro = (input.jetro ?? []).filter((kind) => kind.rows.length > 0);
  if (suppliers.length === 0 && jetro.length === 0) {
    lines.push("요청한 품목이 없습니다.");
    return lines.join("\n").trim();
  }
  for (const supplier of suppliers) {
    lines.push(...formatRows(supplier.rows));
  }
  if (jetro.length > 0) {
    lines.push("", "Jetro · 직접 구매", "");
    for (const kind of jetro) lines.push(...formatRows(kind.rows));
  }
  return lines.join("\n").trim();
}
