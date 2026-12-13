import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { deviceMiddleware } from "@/lib/orders/device-middleware";

const idSchema = z.string().trim().min(1).max(80);
const pinSchema = z.object({ pin: z.string().min(1).max(12) });

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error("입력값을 확인해 주세요.");
  return result.data;
}

async function unlockPrivileged(
  userId: string,
  pin: string,
  role: "owner" | "invoice" | "operation",
) {
  const desk = await import("@/lib/orders/desk.server");
  desk.assertPinAllowed(userId);
  const ok =
    role === "operation" ? desk.pinMatchesOperation(pin) : desk.pinMatches(pin);
  if (!ok) {
    desk.recordPinFail(userId);
    throw new Error("비밀번호가 올바르지 않습니다.");
  }
  desk.clearPinFails(userId);
  desk.setDesk({ role, sub: userId });
  return { ok: true as const };
}

export const unlockOwner = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(pinSchema, input))
  .handler(async ({ data, context }) => unlockPrivileged(context.userId, data.pin, "owner"));

export const enterStore = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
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
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(pinSchema, input))
  .handler(async ({ data, context }) => unlockPrivileged(context.userId, data.pin, "invoice"));

export const enterOperation = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(pinSchema, input))
  .handler(async ({ data, context }) => unlockPrivileged(context.userId, data.pin, "operation"));

export const leaveDesk = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .handler(async () => {
    const { clearDesk } = await import("@/lib/orders/desk.server");
    clearDesk();
    return { ok: true as const };
  });
