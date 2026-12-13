import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Pure desk-session logic (no framework imports) so it can be unit tested.
 * Sessions are anonymous: each browser gets a random device id in a signed
 * httpOnly cookie, and desk roles are granted by a second signed cookie bound to
 * that id. No Grok sign-in is involved.
 */

export type DeskRole = "owner" | "manager" | "invoice" | "operation";

export type DeskSession = {
  role: DeskRole;
  storeId?: string;
  sub: string;
  exp: number;
};

export const DESK_MAX_AGE_SEC = 12 * 60 * 60;
export const DEVICE_MAX_AGE_SEC = 400 * 24 * 60 * 60;
export const PIN_WINDOW_MS = 10 * 60 * 1000;
export const PIN_MAX_FAILS = 5;

const ROLES: readonly DeskRole[] = ["owner", "manager", "invoice", "operation"];
const DEVICE_ID = /^[A-Za-z0-9_-]{16,64}$/;

export function signBody(body: string, key: string) {
  return createHmac("sha256", key).update(body).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Split "body.sig" and return body when the signature is valid. */
export function verifySigned(raw: string | undefined | null, key: string): string | null {
  if (!raw) return null;
  const dot = raw.lastIndexOf(".");
  if (dot < 1) return null;
  const body = raw.slice(0, dot);
  const given = raw.slice(dot + 1);
  return safeEqual(given, signBody(body, key)) ? body : null;
}

export function newDeviceId() {
  return randomBytes(18).toString("base64url");
}

export function deviceToken(id: string, key: string) {
  return `${id}.${signBody(id, key)}`;
}

export function readDeviceToken(raw: string | undefined | null, key: string): string | null {
  const id = verifySigned(raw, key);
  return id && DEVICE_ID.test(id) ? id : null;
}

export function deskToken(session: Omit<DeskSession, "exp">, key: string, now = Date.now()) {
  const payload: DeskSession = { ...session, exp: now + DESK_MAX_AGE_SEC * 1000 };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${signBody(body, key)}`;
}

export function readDeskToken(
  raw: string | undefined | null,
  key: string,
  sub: string,
  now = Date.now(),
): DeskSession | null {
  const body = verifySigned(raw, key);
  if (!body) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as DeskSession;
    if (parsed.sub !== sub || typeof parsed.exp !== "number" || parsed.exp < now) return null;
    if (!ROLES.includes(parsed.role)) return null;
    if (parsed.role === "manager" && !parsed.storeId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function pinMatches(pin: string, expected: string | null | undefined) {
  if (!expected) return false;
  return safeEqual(pin, expected);
}

/**
 * Which passcode unlocks a privileged desk.
 * - owner / invoice: always the HQ passcode (`ownerPin`).
 * - operation: `operationPin` when set; otherwise the same HQ passcode (safe
 *   fallback so deploys that have not set ORDERS_OPERATION_PIN yet keep working).
 * When `operationPin` is set, the HQ passcode does **not** unlock Operation.
 */
export function pinMatchesDesk(
  desk: "owner" | "invoice" | "operation",
  pin: string,
  ownerPin: string | null | undefined,
  operationPin: string | null | undefined,
) {
  if (desk === "operation") {
    return pinMatches(pin, operationPin ?? ownerPin ?? null);
  }
  return pinMatches(pin, ownerPin);
}

export type PinThrottle = {
  allowed(key: string, now?: number): boolean;
  fail(key: string, now?: number): void;
  clear(key: string): void;
};

export function createPinThrottle(store = new Map<string, { fails: number; until: number }>()): PinThrottle {
  return {
    allowed(key, now = Date.now()) {
      const row = store.get(key);
      return !(row && row.until > now && row.fails >= PIN_MAX_FAILS);
    },
    fail(key, now = Date.now()) {
      const prev = store.get(key);
      if (!prev || prev.until < now) {
        store.set(key, { fails: 1, until: now + PIN_WINDOW_MS });
        return;
      }
      store.set(key, { fails: prev.fails + 1, until: prev.until });
    },
    clear(key) {
      store.delete(key);
    },
  };
}

export const canOwn = (d: DeskSession | null) => d?.role === "owner";
export const canStore = (d: DeskSession | null, storeId: string) =>
  d?.role === "owner" || (d?.role === "manager" && d.storeId === storeId);
export const canInvoice = (d: DeskSession | null) => d?.role === "owner" || d?.role === "invoice";
export const canOperate = (d: DeskSession | null) => d?.role === "owner" || d?.role === "operation";
