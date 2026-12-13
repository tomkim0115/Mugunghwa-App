import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const monthId = z.string().regex(/^\d{4}-\d{2}$/);

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error("입력값을 확인해 주세요.");
  return result.data;
}

function asBool(value: unknown) {
  return value === true || value === "t" || value === "true" || value === 1 || value === "1";
}

function asNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "bigint") return Number(value);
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

function asDate(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const iso = value.toISOString();
    if (iso.endsWith("T00:00:00.000Z")) return iso.slice(0, 10);
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${value.getFullYear()}-${month}-${day}`;
  }
  const match = asText(value).match(/(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
}

function money(n: number) {
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100) / 100;
}

export type ShiftRow = {
  id: string;
  area: "foh" | "boh";
  shift: "lunch" | "dinner";
  name: string;
  hours: number;
  tip: number;
};

export type CloseReport = {
  sales: number;
  card: number;
  cash: number;
  delivery: number;
  tipCard: number;
  tipCash: number;
  tipService: number;
  lunchCard: number;
  lunchCash: number;
  lunchService: number;
  dinnerCard: number;
  dinnerCash: number;
  dinnerService: number;
  complaint: string;
  note: string;
  shifts: ShiftRow[];
  revision: number;
};

export type MonthPoint = {
  date: string;
  byStore: Record<string, number>;
};

const shiftSchema = z.object({
  id: z.string().trim().min(1).max(80),
  area: z.enum(["foh", "boh"]),
  name: z.string().trim().max(40),
  shift: z.enum(["lunch", "dinner"]),
  hours: z.number().finite().min(0).max(24),
  tip: z.number().finite().min(0).max(100000),
});

const numChange = z.object({
  base: z.number().finite().min(0).max(10000000),
  next: z.number().finite().min(0).max(10000000),
});

const textChange = z.object({
  base: z.string().max(2000),
  next: z.string().max(2000),
});

const fieldsSchema = {
  card: numChange.optional(),
  cash: numChange.optional(),
  delivery: numChange.optional(),
  lunchCard: numChange.optional(),
  lunchCash: numChange.optional(),
  lunchService: numChange.optional(),
  dinnerCard: numChange.optional(),
  dinnerCash: numChange.optional(),
  dinnerService: numChange.optional(),
  complaint: textChange.optional(),
  note: textChange.optional(),
  shifts: z
    .object({
      base: z.array(shiftSchema).max(80),
      next: z.array(shiftSchema).max(80),
    })
    .optional(),
};

const saveSchema = z.object({
  storeId: z.string().trim().min(1).max(40),
  date: ymd,
  baseRevision: z.number().int().min(0).max(1_000_000_000),
  changes: z.object(fieldsSchema),
});

type SaveInput = z.infer<typeof saveSchema>;
type NumKey = "card" | "cash" | "delivery" | "lunchCard" | "lunchCash" | "lunchService" | "dinnerCard" | "dinnerCash" | "dinnerService";

const NUM_KEYS: NumKey[] = [
  "card",
  "cash",
  "delivery",
  "lunchCard",
  "lunchCash",
  "lunchService",
  "dinnerCard",
  "dinnerCash",
  "dinnerService",
];

type Fields = {
  card: number;
  cash: number;
  delivery: number;
  lunchCard: number;
  lunchCash: number;
  lunchService: number;
  dinnerCard: number;
  dinnerCash: number;
  dinnerService: number;
  complaint: string;
  note: string;
  shifts: ShiftRow[];
};

function emptyFields(): Fields {
  return {
    card: 0,
    cash: 0,
    delivery: 0,
    lunchCard: 0,
    lunchCash: 0,
    lunchService: 0,
    dinnerCard: 0,
    dinnerCash: 0,
    dinnerService: 0,
    complaint: "",
    note: "",
    shifts: [],
  };
}

function normalizeShifts(rows: ShiftRow[]): ShiftRow[] {
  return rows
    .map((row) => {
      const hours = money(row.hours);
      const shift = row.shift === "lunch" ? "lunch" : "dinner";
      return {
        id: row.id,
        area: row.area,
        shift,
        name: row.name.trim(),
        hours,
        tip: money(row.tip),
      } as const;
    });
}

function sameShifts(left: ShiftRow[], right: ShiftRow[]) {
  const a = normalizeShifts(left);
  const b = normalizeShifts(right);
  if (a.length !== b.length) return false;
  return a.every((row, index) => {
    const other = b[index];
    return (
      row.id === other.id &&
      row.area === other.area &&
      row.shift === other.shift &&
      row.name === other.name &&
      row.hours === other.hours &&
      row.tip === other.tip
    );
  });
}

function sameFields(left: Fields, right: Fields) {
  if (left.complaint !== right.complaint || left.note !== right.note) return false;
  if (!sameShifts(left.shifts, right.shifts)) return false;
  return NUM_KEYS.every((key) => money(left[key]) === money(right[key]));
}

function isBlank(fields: Fields) {
  return sameFields(fields, emptyFields());
}

type ReportRow = {
  sales: unknown;
  card_sales: unknown;
  cash_sales: unknown;
  delivery_sales: unknown;
  tip_card: unknown;
  tip_cash: unknown;
  tip_service: unknown;
  tip_lunch_card: unknown;
  tip_lunch_cash: unknown;
  tip_lunch_service: unknown;
  tip_dinner_card: unknown;
  tip_dinner_cash: unknown;
  tip_dinner_service: unknown;
  complaint: string;
  note: string;
  revision: unknown;
};

type ShiftDb = {
  id: string;
  area: string;
  staff_name: string;
  hours: unknown;
  lunch_hours: unknown;
  dinner_hours: unknown;
  shift: string;
  tip: unknown;
};

function mapShifts(shifts: ShiftDb[]): ShiftRow[] {
  return shifts
    .filter((row) => row.area === "foh" || row.area === "boh")
    .map((row) => {
      const lunch = asNumber(row.lunch_hours);
      const dinner = asNumber(row.dinner_hours);
      const shift = row.shift === "lunch" || (row.shift !== "dinner" && lunch > 0 && dinner === 0) ? "lunch" : "dinner";
      const hours = asNumber(row.hours) || (shift === "lunch" ? lunch : dinner);
      return {
        id: row.id,
        area: row.area as "foh" | "boh",
        shift,
        name: asText(row.staff_name),
        hours,
        tip: asNumber(row.tip),
      } as const;
    });
}

function fieldsFrom(report: ReportRow, shifts: ShiftDb[]): Fields {
  return {
    card: money(asNumber(report.card_sales)),
    cash: money(asNumber(report.cash_sales)),
    delivery: money(asNumber(report.delivery_sales)),
    lunchCard: money(asNumber(report.tip_lunch_card)),
    lunchCash: money(asNumber(report.tip_lunch_cash)),
    lunchService: money(asNumber(report.tip_lunch_service)),
    dinnerCard: money(asNumber(report.tip_dinner_card)),
    dinnerCash: money(asNumber(report.tip_dinner_cash)),
    dinnerService: money(asNumber(report.tip_dinner_service)),
    complaint: asText(report.complaint),
    note: asText(report.note),
    shifts: mapShifts(shifts),
  };
}

function toReport(fields: Fields, revision: number, legacySales = 0): CloseReport {
  const card = money(fields.card);
  const cash = money(fields.cash);
  const delivery = money(fields.delivery);
  const lunchCard = money(fields.lunchCard);
  const lunchCash = money(fields.lunchCash);
  const lunchService = money(fields.lunchService);
  const dinnerCard = money(fields.dinnerCard);
  const dinnerCash = money(fields.dinnerCash);
  const dinnerService = money(fields.dinnerService);
  return {
    sales: card + cash + delivery || legacySales,
    card,
    cash,
    delivery,
    tipCard: money(lunchCard + dinnerCard),
    tipCash: money(lunchCash + dinnerCash),
    tipService: money(lunchService + dinnerService),
    lunchCard,
    lunchCash,
    lunchService,
    dinnerCard,
    dinnerCash,
    dinnerService,
    complaint: fields.complaint,
    note: fields.note,
    shifts: normalizeShifts(fields.shifts),
    revision,
  };
}

function emptyReport(): CloseReport {
  return toReport(emptyFields(), 0);
}

type SqlClient = <T = Record<string, unknown>>(strings: TemplateStringsArray, ...values: unknown[]) => Promise<T[]>;

async function readReport(sql: SqlClient, id: string) {
  const reports = await sql<ReportRow>`
    select sales, card_sales, cash_sales, delivery_sales,
      tip_card, tip_cash, tip_service,
      tip_lunch_card, tip_lunch_cash, tip_lunch_service,
      tip_dinner_card, tip_dinner_cash, tip_dinner_service,
      complaint, note, revision
    from close_reports
    where id = ${id}
  `;
  return reports[0] ?? null;
}

async function lockReport(sql: SqlClient, id: string) {
  const reports = await sql<ReportRow>`
    select sales, card_sales, cash_sales, delivery_sales,
      tip_card, tip_cash, tip_service,
      tip_lunch_card, tip_lunch_cash, tip_lunch_service,
      tip_dinner_card, tip_dinner_cash, tip_dinner_service,
      complaint, note, revision
    from close_reports
    where id = ${id}
    for update
  `;
  return reports[0] ?? null;
}

async function readShifts(sql: SqlClient, id: string) {
  return sql<ShiftDb>`
    select id, area, staff_name, hours, lunch_hours, dinner_hours, shift, tip
    from close_shifts
    where report_id = ${id}
    order by sort_order, staff_name
  `;
}

async function loadReport(sql: SqlClient, id: string, lock: boolean): Promise<CloseReport | null> {
  const report = lock ? await lockReport(sql, id) : await readReport(sql, id);
  if (!report) return null;
  const shifts = await readShifts(sql, id);
  return toReport(fieldsFrom(report, shifts), asNumber(report.revision), asNumber(report.sales));
}

function mergeChanges(server: Fields, serverRevision: number, data: SaveInput) {
  const revOk = serverRevision === data.baseRevision;
  const value: Fields = { ...server, shifts: server.shifts.map((row) => ({ ...row })) };
  let conflict = false;
  for (const key of NUM_KEYS) {
    const change = data.changes[key];
    if (!change) continue;
    const serverVal = money(server[key]);
    const base = money(change.base);
    const next = money(change.next);
    if (revOk || serverVal === base || serverVal === next) value[key] = next;
    else conflict = true;
  }
  for (const key of ["complaint", "note"] as const) {
    const change = data.changes[key];
    if (!change) continue;
    if (revOk || server[key] === change.base || server[key] === change.next) value[key] = change.next.trim();
    else conflict = true;
  }
  if (data.changes.shifts) {
    const next = normalizeShifts(data.changes.shifts.next);
    const base = normalizeShifts(data.changes.shifts.base);
    const current = normalizeShifts(server.shifts);
    if (revOk || sameShifts(current, base) || sameShifts(current, next)) value.shifts = next;
    else conflict = true;
  }
  return { value, conflict };
}

async function writeReport(sql: SqlClient, id: string, storeId: string, date: string, fields: Fields, revision: number) {
  const card = money(fields.card);
  const cash = money(fields.cash);
  const delivery = money(fields.delivery);
  const lunchCard = money(fields.lunchCard);
  const lunchCash = money(fields.lunchCash);
  const lunchService = money(fields.lunchService);
  const dinnerCard = money(fields.dinnerCard);
  const dinnerCash = money(fields.dinnerCash);
  const dinnerService = money(fields.dinnerService);
  const sales = money(card + cash + delivery);
  const tipCard = money(lunchCard + dinnerCard);
  const tipCash = money(lunchCash + dinnerCash);
  const tipService = money(lunchService + dinnerService);
  const rows = await sql<{ id: string }>`
    update close_reports set
      sales = ${sales},
      card_sales = ${card},
      cash_sales = ${cash},
      delivery_sales = ${delivery},
      tip_card = ${tipCard},
      tip_cash = ${tipCash},
      tip_service = ${tipService},
      tip_lunch_card = ${lunchCard},
      tip_lunch_cash = ${lunchCash},
      tip_lunch_service = ${lunchService},
      tip_dinner_card = ${dinnerCard},
      tip_dinner_cash = ${dinnerCash},
      tip_dinner_service = ${dinnerService},
      complaint = ${fields.complaint},
      note = ${fields.note},
      revision = ${revision}
    where id = ${id} and revision = ${revision - 1}
    returning id
  `;
  return rows.length > 0;
}

async function insertReport(sql: SqlClient, id: string, storeId: string, date: string, fields: Fields) {
  const card = money(fields.card);
  const cash = money(fields.cash);
  const delivery = money(fields.delivery);
  const lunchCard = money(fields.lunchCard);
  const lunchCash = money(fields.lunchCash);
  const lunchService = money(fields.lunchService);
  const dinnerCard = money(fields.dinnerCard);
  const dinnerCash = money(fields.dinnerCash);
  const dinnerService = money(fields.dinnerService);
  const sales = money(card + cash + delivery);
  const rows = await sql<{ id: string }>`
    insert into close_reports (
      id, store_id, work_date, sales, card_sales, cash_sales, delivery_sales,
      tip_card, tip_cash, tip_service,
      tip_lunch_card, tip_lunch_cash, tip_lunch_service,
      tip_dinner_card, tip_dinner_cash, tip_dinner_service,
      complaint, note, revision
    )
    values (
      ${id}, ${storeId}, ${date}::date, ${sales}, ${card}, ${cash}, ${delivery},
      ${money(lunchCard + dinnerCard)}, ${money(lunchCash + dinnerCash)}, ${money(lunchService + dinnerService)},
      ${lunchCard}, ${lunchCash}, ${lunchService},
      ${dinnerCard}, ${dinnerCash}, ${dinnerService},
      ${fields.complaint}, ${fields.note}, 1
    )
    on conflict (id) do nothing
    returning id
  `;
  return rows.length > 0;
}

async function replaceShifts(sql: SqlClient, id: string, shifts: ShiftRow[]) {
  const rows = normalizeShifts(shifts);
  await sql`delete from close_shifts where report_id = ${id}`;
  for (const [index, row] of rows.entries()) {
    const lunch = row.shift === "lunch" ? row.hours : 0;
    const dinner = row.shift === "dinner" ? row.hours : 0;
    await sql`
      insert into close_shifts (id, report_id, area, staff_name, hours, lunch_hours, dinner_hours, tip, sort_order, shift)
      values (${row.id}, ${id}, ${row.area}, ${row.name}, ${row.hours}, ${lunch}, ${dinner}, ${row.tip}, ${index}, ${row.shift})
    `;
  }
}

const saveChains = new Map<string, Promise<unknown>>();

function enqueueSave<T>(id: string, run: () => Promise<T>): Promise<T> {
  const previous = saveChains.get(id) ?? Promise.resolve();
  const next = previous.then(run, run);
  const tracked = next.finally(() => {
    if (saveChains.get(id) === tracked) saveChains.delete(id);
  });
  saveChains.set(id, tracked);
  return next;
}

export const getOperationMonth = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parse(z.object({ month: monthId }), input))
  .handler(async ({ data, context }) => {
    const { requireOperationAccess } = await import("@/lib/orders/desk.server");
    requireOperationAccess(context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const stores = await sql<{ id: string; name: string }>`
      select id, name from stores where brand in ('mugunghwa', 'als') order by sort_order, name
    `;
    const rows = await sql<{ store_id: string; work_date: unknown; sales: unknown; active: unknown }>`
      select store_id, to_char(work_date, 'YYYY-MM-DD') as work_date, sales::text as sales,
        (
          card_sales <> 0 or cash_sales <> 0 or delivery_sales <> 0
          or tip_lunch_card <> 0 or tip_lunch_cash <> 0 or tip_lunch_service <> 0
          or tip_dinner_card <> 0 or tip_dinner_cash <> 0 or tip_dinner_service <> 0
          or complaint <> '' or note <> ''
          or exists (
            select 1 from close_shifts s
            where s.report_id = close_reports.id
              and (s.staff_name <> '' or s.hours <> 0 or s.tip <> 0)
          )
        ) as active
      from close_reports
      where to_char(work_date, 'YYYY-MM') = ${data.month}
    `;
    return {
      stores: stores.map((store) => ({ id: store.id, name: store.name })),
      points: rows.flatMap((row) => {
        const date = asDate(row.work_date);
        if (!date.startsWith(data.month)) return [];
        return [{ storeId: row.store_id, date, sales: asNumber(row.sales), active: asBool(row.active) }];
      }),
    };
  });

export const getClose = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parse(z.object({ storeId: z.string().min(1).max(40), date: ymd }), input))
  .handler(async ({ data, context }): Promise<CloseReport> => {
    const { requireOperationAccess } = await import("@/lib/orders/desk.server");
    requireOperationAccess(context.userId, data.storeId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const loaded = await loadReport(sql, `${data.storeId}:${data.date}`, false);
    return loaded ?? emptyReport();
  });

export const saveClose = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parse(saveSchema, input))
  .handler(async ({ data, context }) => {
    const { requireOperationAccess } = await import("@/lib/orders/desk.server");
    requireOperationAccess(context.userId, data.storeId);
    const { withSqlTransaction } = await import("@/lib/db");
    const id = `${data.storeId}:${data.date}`;
    return enqueueSave(id, () =>
      withSqlTransaction(async (sql) => {
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const current = await loadReport(sql, id, true);
          const serverFields = current
            ? {
                card: current.card,
                cash: current.cash,
                delivery: current.delivery,
                lunchCard: current.lunchCard,
                lunchCash: current.lunchCash,
                lunchService: current.lunchService,
                dinnerCard: current.dinnerCard,
                dinnerCash: current.dinnerCash,
                dinnerService: current.dinnerService,
                complaint: current.complaint,
                note: current.note,
                shifts: current.shifts,
              }
            : emptyFields();
          const serverRevision = current?.revision ?? 0;
          const merged = mergeChanges(serverFields, serverRevision, data);
          if (!current) {
            if (isBlank(merged.value)) return { ok: true as const, conflict: merged.conflict, report: emptyReport() };
            const inserted = await insertReport(sql, id, data.storeId, data.date, merged.value);
            if (!inserted) continue;
            if (merged.value.shifts.length) await replaceShifts(sql, id, merged.value.shifts);
            const report = await loadReport(sql, id, false);
            return { ok: true as const, conflict: merged.conflict, report: report ?? emptyReport() };
          }
          if (sameFields(serverFields, merged.value)) {
            return { ok: true as const, conflict: merged.conflict, report: current };
          }
          const wrote = await writeReport(sql, id, data.storeId, data.date, merged.value, serverRevision + 1);
          if (!wrote) continue;
          if (!sameShifts(serverFields.shifts, merged.value.shifts)) await replaceShifts(sql, id, merged.value.shifts);
          const report = await loadReport(sql, id, false);
          return { ok: true as const, conflict: merged.conflict, report: report ?? current };
        }
        throw new Error("저장이 겹쳤습니다. 입력은 그대로 두고 다시 시도해 주세요.");
      }),
    );
  });

export const getStoreTips = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parse(z.object({ storeId: z.string().min(1).max(40), month: monthId }), input))
  .handler(async ({ data, context }) => {
    const { requireOperationAccess } = await import("@/lib/orders/desk.server");
    requireOperationAccess(context.userId, data.storeId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const days = await sql<{
      work_date: unknown;
      card: unknown;
      cash: unknown;
      delivery: unknown;
      lunch_card: unknown;
      lunch_cash: unknown;
      lunch_service: unknown;
      dinner_card: unknown;
      dinner_cash: unknown;
      dinner_service: unknown;
    }>`
      select to_char(work_date, 'YYYY-MM-DD') as work_date,
        card_sales::text as card,
        cash_sales::text as cash,
        delivery_sales::text as delivery,
        tip_lunch_card::text as lunch_card,
        tip_lunch_cash::text as lunch_cash,
        tip_lunch_service::text as lunch_service,
        tip_dinner_card::text as dinner_card,
        tip_dinner_cash::text as dinner_cash,
        tip_dinner_service::text as dinner_service
      from close_reports
      where store_id = ${data.storeId}
        and to_char(work_date, 'YYYY-MM') = ${data.month}
    `;
    const servers = await sql<{
      work_date: unknown;
      area: string;
      staff_name: string;
      shift: string;
      hours: unknown;
      tip: unknown;
    }>`
      select to_char(r.work_date, 'YYYY-MM-DD') as work_date, s.area, s.staff_name, s.shift, s.hours::text as hours, s.tip::text as tip
      from close_shifts s
      join close_reports r on r.id = s.report_id
      where r.store_id = ${data.storeId}
        and to_char(r.work_date, 'YYYY-MM') = ${data.month}
        and s.area in ('foh', 'boh')
    `;
    return {
      days: days.flatMap((row) => {
        const date = asDate(row.work_date);
        if (!date.startsWith(data.month)) return [];
        return [
          {
            date,
            card: asNumber(row.card),
            cash: asNumber(row.cash),
            delivery: asNumber(row.delivery),
            lunchCard: asNumber(row.lunch_card),
            lunchCash: asNumber(row.lunch_cash),
            lunchService: asNumber(row.lunch_service),
            dinnerCard: asNumber(row.dinner_card),
            dinnerCash: asNumber(row.dinner_cash),
            dinnerService: asNumber(row.dinner_service),
          },
        ];
      }),
      servers: servers.flatMap((row) => {
        const date = asDate(row.work_date);
        if (!date.startsWith(data.month)) return [];
        return [
          {
            date,
            name: asText(row.staff_name),
            area: row.area === "boh" ? ("boh" as const) : ("foh" as const),
            shift: row.shift === "lunch" ? ("lunch" as const) : ("dinner" as const),
            hours: asNumber(row.hours),
            tip: asNumber(row.tip),
          },
        ];
      }),
    };
  });
