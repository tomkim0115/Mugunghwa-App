import { createHmac, timingSafeEqual } from "node:crypto";
import { getCookie, getRequest, setCookie } from "@tanstack/react-start/server";

const COOKIE = "mugunghwa_desk";
const MAX_AGE_SEC = 12 * 60 * 60;

export type DeskRole = "owner" | "manager" | "invoice" | "operation";

export type DeskSession = {
  role: DeskRole;
  storeId?: string;
  sub: string;
  exp: number;
};

export class ForbiddenError extends Error {
  readonly status = 403;
  constructor(message = "권한이 없습니다.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

function signingKey() {
  return (
    process.env.BETTER_AUTH_SECRET?.trim() ||
    process.env.GROK_AUTH_CLIENT_SECRET?.trim() ||
    "mugunghwa-dev-desk"
  );
}

function ownerPin() {
  return process.env.ORDERS_OWNER_PIN?.trim() || "4140";
}

function sign(body: string) {
  return createHmac("sha256", signingKey()).update(body).digest("base64url");
}

function cookieSecure() {
  const request = getRequest();
  const url = request?.url ?? "";
  return url.startsWith("https://");
}

function writeCookie(value: string, maxAge: number) {
  setCookie(COOKIE, value, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    maxAge,
  });
}

export function setDesk(session: Omit<DeskSession, "exp">) {
  const payload: DeskSession = { ...session, exp: Date.now() + MAX_AGE_SEC * 1000 };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  writeCookie(`${body}.${sign(body)}`, MAX_AGE_SEC);
}

export function clearDesk() {
  writeCookie("", 0);
}

export function readDesk(userId: string): DeskSession | null {
  const raw = getCookie(COOKIE);
  if (!raw) return null;
  const dot = raw.lastIndexOf(".");
  if (dot < 1) return null;
  const body = raw.slice(0, dot);
  const given = raw.slice(dot + 1);
  const expected = sign(body);
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as DeskSession;
    if (parsed.sub !== userId || parsed.exp < Date.now()) return null;
    if (parsed.role !== "owner" && parsed.role !== "manager" && parsed.role !== "invoice" && parsed.role !== "operation") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function pinMatches(pin: string) {
  const expected = ownerPin();
  const a = Buffer.from(pin);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function requireDesk(userId: string): DeskSession {
  const desk = readDesk(userId);
  if (!desk) throw new ForbiddenError();
  return desk;
}

export function requireOwner(userId: string) {
  const desk = requireDesk(userId);
  if (desk.role !== "owner") throw new ForbiddenError();
  return desk;
}

export function requireStoreAccess(userId: string, storeId: string) {
  const desk = requireDesk(userId);
  if (desk.role === "owner") return desk;
  if (desk.role === "manager" && desk.storeId === storeId) return desk;
  throw new ForbiddenError();
}

export function requireInvoiceAccess(userId: string) {
  const desk = requireDesk(userId);
  if (desk.role === "owner" || desk.role === "invoice") return desk;
  throw new ForbiddenError();
}

export function requireOperationAccess(userId: string, storeId?: string) {
  const desk = requireDesk(userId);
  if (desk.role === "owner" || desk.role === "operation") return desk;
  if (storeId && desk.role === "manager" && desk.storeId === storeId) return desk;
  throw new ForbiddenError();
}
