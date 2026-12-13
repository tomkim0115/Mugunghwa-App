import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { deviceMiddleware } from "@/lib/orders/device-middleware";

const TABLE_NAME = /^[a-z_][a-z0-9_]*$/;

type Json = null | string | number | boolean | Json[] | { [key: string]: Json };

function jsonRows(value: unknown): Json[] {
  return JSON.parse(JSON.stringify(value)) as Json[];
}

/** Read every public table. Does not insert, update, or delete. */
export const exportBackup = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => {
    const result = z.object({}).safeParse(input ?? {});
    if (!result.success) throw new Error("백업을 받지 못했습니다.");
    return result.data;
  })
  .handler(async ({ context }) => {
    const { requireOwner } = await import("@/lib/orders/desk.server");
    requireOwner(context.userId);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const tables = await sql<{ table_name: string }>`
      select table_name
      from information_schema.tables
      where table_schema = 'public' and table_type = 'BASE TABLE' and table_name <> '_migrations'
      order by table_name
    `;
    const data: Record<string, Json[]> = {};
    for (const table of tables) {
      const name = table.table_name;
      if (!TABLE_NAME.test(name)) continue;
      const rows = await sql.query(`select * from "${name}"`);
      data[name] = jsonRows(rows);
    }
    return {
      exportedAt: new Date().toISOString(),
      tables: data,
    };
  });
