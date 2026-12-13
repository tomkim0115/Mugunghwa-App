import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { deviceMiddleware } from "@/lib/orders/device-middleware";
import { assertOrderDate } from "@/lib/orders/dates";
import type { Board, Item, Line, Store, Submission, Supplier, SupplierOrder } from "@/lib/orders/types";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const idSchema = z.string().trim().min(1).max(80);
const nameSchema = z.string().trim().min(1).max(24);

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error("입력값을 확인해 주세요.");
  return result.data;
}

function asNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function asText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  return String(value);
}

function asBool(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}

function cleanQty(n: number): number {
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(999, Math.round(n * 10) / 10);
}

async function ensureCycle(date: string) {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  await sql`insert into cycles (id, order_date) values (${date}, ${date}::date) on conflict (id) do nothing`;
  return sql;
}

async function readBoard(date: string): Promise<Board> {
  assertOrderDate(date);
  const sql = await ensureCycle(date);
  const stores = await sql<{ id: string; name: string; sort_order: unknown; brand: string }>`
    select id, name, sort_order, brand from stores order by sort_order, name
  `;
  const suppliers = await sql<{ id: string; name: string; sort_order: unknown }>`
    select id, name, sort_order from suppliers order by sort_order, name
  `;
  const items = await sql<{
    id: string;
    supplier_id: string;
    name: string;
    unit: string;
    sort_order: unknown;
    active: unknown;
    jetro: unknown;
    vendor: unknown;
    brand: string;
  }>`
    select id, supplier_id, name, unit, sort_order, active, jetro, vendor, brand from items order by sort_order, name
  `;
  const lines = await sql<{ item_id: string; store_id: string; qty: unknown; note: string }>`
    select item_id, store_id, qty, note from line_requests where cycle_id = ${date} and qty > 0
  `;
  const submissions = await sql<{ store_id: string; memo: string; submitted_at: string | null }>`
    select store_id, memo,
      to_char(submitted_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as submitted_at
    from submissions where cycle_id = ${date}
  `;
  const supplierOrders = await sql<{ supplier_id: string; ordered_at: string | null }>`
    select supplier_id,
      to_char(ordered_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ordered_at
    from supplier_orders where cycle_id = ${date}
  `;

  return {
    date,
    stores: stores.map(
      (row): Store => ({ id: row.id, name: row.name, sortOrder: asNumber(row.sort_order), brand: row.brand || "mugunghwa" }),
    ),
    suppliers: suppliers.map(
      (row): Supplier => ({ id: row.id, name: row.name, sortOrder: asNumber(row.sort_order) }),
    ),
    items: items.map(
      (row): Item => ({
        id: row.id,
        supplierId: row.supplier_id,
        name: row.name,
        unit: row.unit,
        sortOrder: asNumber(row.sort_order),
        active: asBool(row.active),
        jetro: asBool(row.jetro),
        vendor: asText(row.vendor) || null,
        brand: row.brand || "mugunghwa",
      }),
    ),
    lines: lines.map(
      (row): Line => ({
        itemId: row.item_id,
        storeId: row.store_id,
        qty: asNumber(row.qty),
        note: asText(row.note),
      }),
    ),
    submissions: submissions.map(
      (row): Submission => ({
        storeId: row.store_id,
        memo: asText(row.memo),
        submittedAt: row.submitted_at ? asText(row.submitted_at) : null,
      }),
    ),
    supplierOrders: supplierOrders.map(
      (row): SupplierOrder => ({
        supplierId: row.supplier_id,
        orderedAt: row.ordered_at ? asText(row.ordered_at) : null,
      }),
    ),
  };
}

export const getBoard = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(z.object({ date: ymd }), input))
  .handler(async ({ data }) => readBoard(data.date));

const saveSchema = z.object({
  date: ymd,
  storeId: idSchema,
  memo: z.string().max(120),
  submit: z.boolean(),
  lines: z
    .array(
      z.object({
        itemId: idSchema,
        qty: z.number().finite().min(0).max(999),
        note: z.string().max(80),
      }),
    )
    .max(200),
});

export const saveStoreOrder = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(saveSchema, input))
  .handler(async ({ data, context }) => {
    const { requireStoreAccess } = await import("@/lib/orders/desk.server");
    requireStoreAccess(context.userId, data.storeId);
    assertOrderDate(data.date);
    const sql = await ensureCycle(data.date);
    const stores = await sql<{ id: string }>`select id from stores where id = ${data.storeId}`;
    if (stores.length === 0) throw new Error("매장을 찾을 수 없습니다.");

    const merged = new Map<string, { qty: number; note: string }>();
    for (const line of data.lines) {
      const qty = cleanQty(line.qty);
      if (qty <= 0) continue;
      merged.set(line.itemId, { qty, note: line.note.trim().slice(0, 80) });
    }
    const itemIds = [...merged.keys()];
    if (itemIds.length > 0) {
      const found = await sql<{ id: string }>`select id from items where id = any(${itemIds}::text[])`;
      if (found.length !== itemIds.length) throw new Error("품목을 찾을 수 없습니다.");
      const values: unknown[] = [];
      const chunks: string[] = [];
      let i = 0;
      for (const [itemId, line] of merged) {
        const base = i * 6;
        chunks.push(`($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, now())`);
        values.push(crypto.randomUUID(), data.date, data.storeId, itemId, line.qty, line.note);
        i += 1;
      }
      await sql.query(
        `insert into line_requests (id, cycle_id, store_id, item_id, qty, note, updated_at)
         values ${chunks.join(", ")}
         on conflict (cycle_id, store_id, item_id)
         do update set qty = excluded.qty, note = excluded.note, updated_at = now()`,
        values,
      );
    }

    if (itemIds.length === 0) {
      await sql`delete from line_requests where cycle_id = ${data.date} and store_id = ${data.storeId}`;
    } else {
      await sql`delete from line_requests where cycle_id = ${data.date} and store_id = ${data.storeId} and not (item_id = any(${itemIds}::text[]))`;
    }

    const memo = data.memo.trim().slice(0, 120);
    if (data.submit) {
      await sql`
        insert into submissions (cycle_id, store_id, memo, submitted_at)
        values (${data.date}, ${data.storeId}, ${memo}, now())
        on conflict (cycle_id, store_id)
        do update set memo = excluded.memo, submitted_at = now()
      `;
    } else {
      await sql`
        insert into submissions (cycle_id, store_id, memo, submitted_at)
        values (${data.date}, ${data.storeId}, ${memo}, null)
        on conflict (cycle_id, store_id)
        do update set memo = excluded.memo
      `;
    }
    return { ok: true as const };
  });

export const setSupplierOrdered = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) =>
    parse(z.object({ date: ymd, supplierId: idSchema, ordered: z.boolean() }), input),
  )
  .handler(async ({ data, context }) => {
    const { requireOwner } = await import("@/lib/orders/desk.server");
    requireOwner(context.userId);
    assertOrderDate(data.date);
    const sql = await ensureCycle(data.date);
    const suppliers = await sql<{ id: string }>`select id from suppliers where id = ${data.supplierId}`;
    if (suppliers.length === 0) throw new Error("업체를 찾을 수 없습니다.");
    if (data.ordered) {
      await sql`
        insert into supplier_orders (cycle_id, supplier_id, ordered_at)
        values (${data.date}, ${data.supplierId}, now())
        on conflict (cycle_id, supplier_id)
        do update set ordered_at = now()
      `;
    } else {
      await sql`
        insert into supplier_orders (cycle_id, supplier_id, ordered_at)
        values (${data.date}, ${data.supplierId}, null)
        on conflict (cycle_id, supplier_id)
        do update set ordered_at = null
      `;
    }
    return { ok: true as const };
  });

export const renameStores = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) =>
    parse(
      z.object({
        stores: z.array(z.object({ id: idSchema, name: nameSchema })).min(1).max(12),
      }),
      input,
    ),
  )
  .handler(async ({ data, context }) => {
    const { requireOwner } = await import("@/lib/orders/desk.server");
    requireOwner(context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    for (const store of data.stores) {
      const name = store.name.trim();
      const updated = await sql<{ id: string }>`
        update stores set name = ${name} where id = ${store.id} returning id
      `;
      if (updated.length === 0) throw new Error("매장을 찾을 수 없습니다.");
    }
    return { ok: true as const };
  });

export const addSupplier = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(z.object({ name: nameSchema }), input))
  .handler(async ({ data, context }) => {
    const { requireOwner } = await import("@/lib/orders/desk.server");
    requireOwner(context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const name = data.name.trim();
    const dup = await sql<{ id: string }>`select id from suppliers where name = ${name}`;
    if (dup.length > 0) throw new Error("이미 있는 업체입니다.");
    const next = await sql<{ n: unknown }>`select coalesce(max(sort_order), 0) + 1 as n from suppliers`;
    const id = `v-${crypto.randomUUID()}`;
    await sql`insert into suppliers (id, name, sort_order) values (${id}, ${name}, ${asNumber(next[0]?.n)})`;
    return { ok: true as const, id };
  });

export const addItem = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) =>
    parse(
      z.object({
        supplierId: idSchema,
        name: nameSchema,
        unit: z.string().trim().min(1).max(8),
      }),
      input,
    ),
  )
  .handler(async ({ data, context }) => {
    const { requireOwner } = await import("@/lib/orders/desk.server");
    requireOwner(context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const suppliers = await sql<{ id: string }>`select id from suppliers where id = ${data.supplierId}`;
    if (suppliers.length === 0) throw new Error("업체를 찾을 수 없습니다.");
    const name = data.name.trim();
    const unit = data.unit.trim();
    const dup = await sql<{ id: string }>`
      select id from items where supplier_id = ${data.supplierId} and name = ${name} and active = true
    `;
    if (dup.length > 0) throw new Error("그 업체에 이미 있는 품목입니다.");
    const next = await sql<{ n: unknown }>`select coalesce(max(sort_order), 0) + 1 as n from items`;
    const id = `i-${crypto.randomUUID()}`;
    await sql`
      insert into items (id, supplier_id, name, unit, sort_order, active)
      values (${id}, ${data.supplierId}, ${name}, ${unit}, ${asNumber(next[0]?.n)}, true)
    `;
    return { ok: true as const, id };
  });

export const renameItem = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(z.object({ itemId: idSchema, name: z.string().trim().min(1).max(48) }), input))
  .handler(async ({ data, context }) => {
    const { requireOwner } = await import("@/lib/orders/desk.server");
    requireOwner(context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const name = data.name.trim();
    const rows = await sql<{ supplier_id: string }>`select supplier_id from items where id = ${data.itemId}`;
    const item = rows[0];
    if (!item) throw new Error("품목을 찾을 수 없습니다.");
    const dup = await sql<{ id: string }>`
      select id from items
      where supplier_id = ${item.supplier_id} and name = ${name} and id <> ${data.itemId} and active = true
    `;
    if (dup.length > 0) throw new Error("그 업체에 이미 있는 품목입니다.");
    const updated = await sql<{ id: string }>`
      update items set name = ${name} where id = ${data.itemId} returning id
    `;
    if (updated.length === 0) throw new Error("품목을 찾을 수 없습니다.");
    return { ok: true as const };
  });

export const setItemActive = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(z.object({ itemId: idSchema, active: z.boolean() }), input))
  .handler(async ({ data, context }) => {
    const { requireOwner } = await import("@/lib/orders/desk.server");
    requireOwner(context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const updated = await sql<{ id: string }>`
      update items set active = ${data.active} where id = ${data.itemId} returning id
    `;
    if (updated.length === 0) throw new Error("품목을 찾을 수 없습니다.");
    return { ok: true as const };
  });

const imageSchema = z.string().trim().min(32).max(1_800_000).startsWith("data:image/");
const companySchema = z.string().trim().min(1).max(40);

export const listInvoices = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(z.object({ storeId: idSchema, company: companySchema }), input))
  .handler(async ({ data, context }) => {
    const { requireInvoiceAccess } = await import("@/lib/orders/desk.server");
    requireInvoiceAccess(context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{ id: string; created_at: string; image: string }>`
      select id, image,
        to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
      from invoices
      where store_id = ${data.storeId} and company = ${data.company}
      order by created_at desc
    `;
    return rows.map((row) => ({ id: row.id, createdAt: asText(row.created_at), image: asText(row.image) }));
  });

export const invoiceCounts = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(z.object({}).optional(), input ?? {}))
  .handler(async ({ context }) => {
    const { requireInvoiceAccess } = await import("@/lib/orders/desk.server");
    requireInvoiceAccess(context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{ store_id: string; company: string | null; n: unknown }>`
      select store_id, company, count(*) as n from invoices group by store_id, company
    `;
    return rows.map((row) => ({
      storeId: row.store_id,
      company: asText(row.company),
      count: asNumber(row.n),
    }));
  });

export const addInvoice = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) =>
    parse(z.object({ storeId: idSchema, company: companySchema, image: imageSchema }), input),
  )
  .handler(async ({ data, context }) => {
    const { requireInvoiceAccess } = await import("@/lib/orders/desk.server");
    requireInvoiceAccess(context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const stores = await sql<{ id: string }>`select id from stores where id = ${data.storeId}`;
    if (stores.length === 0) throw new Error("매장을 찾을 수 없습니다.");
    const id = crypto.randomUUID();
    await sql`
      insert into invoices (id, store_id, company, image)
      values (${id}, ${data.storeId}, ${data.company}, ${data.image})
    `;
    return { ok: true as const, id };
  });

export const deleteInvoice = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(z.object({ id: idSchema }), input))
  .handler(async ({ data, context }) => {
    const { requireInvoiceAccess } = await import("@/lib/orders/desk.server");
    requireInvoiceAccess(context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await sql`delete from invoices where id = ${data.id}`;
    return { ok: true as const };
  });
