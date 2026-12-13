import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

const idSchema = z.string().trim().min(1).max(80);

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error("입력값을 확인해 주세요.");
  return result.data;
}

export const unlockOwner = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parse(z.object({ pin: z.string().min(1).max(12) }), input))
  .handler(async ({ data, context }) => {
    const { pinMatches, setDesk } = await import("@/lib/orders/desk.server");
    if (!pinMatches(data.pin)) throw new Error("비밀번호가 올바르지 않습니다.");
    setDesk({ role: "owner", sub: context.userId });
    return { ok: true as const };
  });

export const enterStore = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => parse(z.object({ storeId: idSchema }), input))
  .handler(async ({ data, context }) => {
    const { getSql } = await import("@/lib/db");
    const { setDesk } = await import("@/lib/orders/desk.server");
    const sql = await getSql();
    const stores = await sql<{ id: string }>`select id from stores where id = ${data.storeId}`;
    if (stores.length === 0) throw new Error("매장을 찾을 수 없습니다.");
    setDesk({ role: "manager", storeId: data.storeId, sub: context.userId });
    return { ok: true as const };
  });

export const enterInvoice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { setDesk } = await import("@/lib/orders/desk.server");
    setDesk({ role: "invoice", sub: context.userId });
    return { ok: true as const };
  });

export const enterOperation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { setDesk } = await import("@/lib/orders/desk.server");
    setDesk({ role: "operation", sub: context.userId });
    return { ok: true as const };
  });

export const leaveDesk = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async () => {
    const { clearDesk } = await import("@/lib/orders/desk.server");
    clearDesk();
    return { ok: true as const };
  });
