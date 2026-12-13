import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { deviceMiddleware } from "@/lib/orders/device-middleware";

const authorSchema = z.string().trim().min(1).max(32);
const imageSchema = z.string().trim().min(32).max(1_800_000).startsWith("data:image/");

const sendSchema = z
  .object({
    author: authorSchema,
    body: z.string().trim().max(500).optional(),
    image: imageSchema.optional(),
  })
  .refine((value) => Boolean(value.body) || Boolean(value.image), { message: "empty" });

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error("입력값을 확인해 주세요.");
  return result.data;
}

export type ChatMessage = {
  id: string;
  author: string;
  body: string;
  image: string | null;
  createdAt: string;
};

async function rows() {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const list = await sql<{ id: string; author: string; body: string; image: string | null; created_at: string }>`
    select id, author, body, image,
      to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
    from chat_messages
    order by created_at desc
    limit 200
  `;
  return list.reverse().map(
    (row): ChatMessage => ({
      id: row.id,
      author: row.author,
      body: row.body ?? "",
      image: row.image || null,
      createdAt: row.created_at,
    }),
  );
}

export const listChat = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(z.object({}).optional(), input ?? {}))
  .handler(async () => rows());

export const sendChat = createServerFn({ method: "POST" })
  .middleware([deviceMiddleware])
  .validator((input: unknown) => parse(sendSchema, input))
  .handler(async ({ data }) => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const id = crypto.randomUUID();
    await sql`
      insert into chat_messages (id, author, body, image)
      values (${id}, ${data.author}, ${data.body ?? ""}, ${data.image ?? null})
    `;
    return rows();
  });
