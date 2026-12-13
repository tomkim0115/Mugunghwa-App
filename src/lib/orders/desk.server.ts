import { randomBytes } from "node:crypto";
import { getCookie, getRequest, setCookie } from "@tanstack/react-start/server";
import { env } from "@/lib/env.server";
import {
  DESK_MAX_AGE_SEC,
  DEVICE_MAX_AGE_SEC,
  canInvoice,
  canOperate,
  canOwn,
  canStore,
  createPinThrottle,
  deskToken,
  deviceToken,
  newDeviceId,
  pinMatchesDesk,
  readDeskToken,
  readDeviceToken,
  type DeskRole,
  type DeskSession,
} from "@/lib/orders/desk-core";

export type { DeskRole, DeskSession };

const COOKIE = "mugunghwa_desk";
const DEVICE_COOKIE = "mugunghwa_device";

export class ForbiddenError extends Error {
  readonly status = 403;
  constructor(message = "권한이 없습니다.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

const globalDesk = globalThis as typeof globalThis & {
  __mugunghwaDeskSecret__?: string;
  __mugunghwaPinThrottle__?: ReturnType<typeof createPinThrottle>;
  __mugunghwaDeviceId__?: WeakMap<Request, string>;
};

function throttle() {
  globalDesk.__mugunghwaPinThrottle__ ??= createPinThrottle();
  return globalDesk.__mugunghwaPinThrottle__;
}

function databaseConfigured() {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function signingKey() {
  const secret = env("BETTER_AUTH_SECRET");
  if (secret) return secret;
  if (databaseConfigured()) {
    throw new ForbiddenError();
  }
  globalDesk.__mugunghwaDeskSecret__ ??= randomBytes(32).toString("hex");
  return globalDesk.__mugunghwaDeskSecret__;
}

function ownerPin() {
  return env("ORDERS_OWNER_PIN") ?? null;
}

function operationPin() {
  return env("ORDERS_OPERATION_PIN") ?? null;
}

function cookieSecure() {
  const request = getRequest();
  const url = request?.url ?? "";
  return url.startsWith("https://");
}

function writeCookie(name: string, value: string, maxAge: number) {
  setCookie(name, value, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    maxAge,
  });
}

/**
 * Anonymous per-browser id from a signed httpOnly cookie, issued on first use.
 * Stands in for a signed-in user id so desk cookies are bound to one browser.
 */
export function deviceId(): string {
  const request = getRequest();
  globalDesk.__mugunghwaDeviceId__ ??= new WeakMap();
  const cached = request ? globalDesk.__mugunghwaDeviceId__.get(request) : undefined;
  if (cached) return cached;
  const key = signingKey();
  let id = readDeviceToken(getCookie(DEVICE_COOKIE), key);
  if (!id) {
    id = newDeviceId();
    writeCookie(DEVICE_COOKIE, deviceToken(id, key), DEVICE_MAX_AGE_SEC);
  }
  if (request) globalDesk.__mugunghwaDeviceId__.set(request, id);
  return id;
}

export function setDesk(session: Omit<DeskSession, "exp">) {
  writeCookie(COOKIE, deskToken(session, signingKey()), DESK_MAX_AGE_SEC);
}

export function clearDesk() {
  writeCookie(COOKIE, "", 0);
}

export function readDesk(userId: string): DeskSession | null {
  let key: string;
  try {
    key = signingKey();
  } catch {
    return null;
  }
  return readDeskToken(getCookie(COOKIE), key, userId);
}

// Lockout is keyed by client IP, not by the anonymous device id, so clearing
// cookies does not reset the failed-attempt counter.
function throttleKey() {
  const request = getRequest();
  return request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function assertPinAllowed(_userId: string) {
  if (!throttle().allowed(throttleKey())) {
    throw new Error("잠시 후 다시 시도해 주세요.");
  }
}

export function recordPinFail(_userId: string) {
  throttle().fail(throttleKey());
}

export function clearPinFails(_userId: string) {
  throttle().clear(throttleKey());
}

/** HQ / Invoice passcode (`ORDERS_OWNER_PIN`). */
export function pinMatches(pin: string) {
  return pinMatchesDesk("owner", pin, ownerPin(), operationPin());
}

/**
 * Operation desk passcode. Uses `ORDERS_OPERATION_PIN` when set; otherwise the
 * HQ passcode so existing deploys are not locked out.
 */
export function pinMatchesOperation(pin: string) {
  return pinMatchesDesk("operation", pin, ownerPin(), operationPin());
}

export function requireDesk(userId: string): DeskSession {
  const desk = readDesk(userId);
  if (!desk) throw new ForbiddenError();
  return desk;
}

export function requireOwner(userId: string) {
  const desk = requireDesk(userId);
  if (!canOwn(desk)) throw new ForbiddenError();
  return desk;
}

export function requireStoreAccess(userId: string, storeId: string) {
  const desk = requireDesk(userId);
  if (!canStore(desk, storeId)) throw new ForbiddenError();
  return desk;
}

export function requireInvoiceAccess(userId: string) {
  const desk = requireDesk(userId);
  if (!canInvoice(desk)) throw new ForbiddenError();
  return desk;
}

export function requireOperationAccess(userId: string) {
  const desk = requireDesk(userId);
  if (!canOperate(desk)) throw new ForbiddenError();
  return desk;
}
