import { createMiddleware } from "@tanstack/react-start";

/**
 * Server-function middleware for the order desks. Supplies `context.userId` as
 * the anonymous per-browser id (signed httpOnly cookie) instead of a Grok
 * sign-in, and rejects scripted cross-site requests. Role checks live in
 * `desk.server.ts` (requireOwner, requireStoreAccess, ...).
 */
export const deviceMiddleware = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { assertSameSiteRequest } = await import("@/lib/auth/isolation.server");
  const { deviceId } = await import("@/lib/orders/desk.server");
  assertSameSiteRequest();
  return next({ context: { userId: deviceId() } });
});
