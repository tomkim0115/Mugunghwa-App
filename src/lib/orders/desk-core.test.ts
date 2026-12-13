import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PIN_MAX_FAILS,
  PIN_WINDOW_MS,
  DESK_MAX_AGE_SEC,
  canInvoice,
  canOperate,
  canOwn,
  canStore,
  createPinThrottle,
  deskToken,
  deviceToken,
  newDeviceId,
  pinMatches,
  pinMatchesDesk,
  readDeskToken,
  readDeviceToken,
} from "./desk-core.ts";

const KEY = "k".repeat(64);
const OTHER = "o".repeat(64);

test("wrong passcode is rejected, correct passcode matches", () => {
  assert.equal(pinMatches("0000", "1234"), false);
  assert.equal(pinMatches("12345", "1234"), false);
  assert.equal(pinMatches("", "1234"), false);
  assert.equal(pinMatches("1234", "1234"), true);
});

test("no configured passcode never unlocks", () => {
  assert.equal(pinMatches("1234", null), false);
  assert.equal(pinMatches("", ""), false);
});

test("operation uses its own passcode when set; otherwise falls back to HQ", () => {
  const hq = "aaaa";
  const op = "bbbb";
  assert.equal(pinMatchesDesk("operation", op, hq, op), true);
  assert.equal(pinMatchesDesk("operation", hq, hq, op), false);
  assert.equal(pinMatchesDesk("owner", hq, hq, op), true);
  assert.equal(pinMatchesDesk("owner", op, hq, op), false);
  assert.equal(pinMatchesDesk("invoice", hq, hq, op), true);
  // Unset operation passcode -> same as HQ (no lockout on older deploys).
  assert.equal(pinMatchesDesk("operation", hq, hq, null), true);
  assert.equal(pinMatchesDesk("operation", op, hq, null), false);
});

test("lockout after max failures within the window, then expires", () => {
  const t = createPinThrottle();
  const now = 1_000_000;
  for (let i = 0; i < PIN_MAX_FAILS - 1; i++) t.fail("ip", now);
  assert.equal(t.allowed("ip", now), true);
  t.fail("ip", now);
  assert.equal(t.allowed("ip", now), false);
  assert.equal(t.allowed("other-ip", now), true);
  assert.equal(t.allowed("ip", now + PIN_WINDOW_MS + 1), true);
});

test("successful unlock clears the failure counter", () => {
  const t = createPinThrottle();
  for (let i = 0; i < PIN_MAX_FAILS; i++) t.fail("ip");
  assert.equal(t.allowed("ip"), false);
  t.clear("ip");
  assert.equal(t.allowed("ip"), true);
});

test("device id cookie round-trips only with a valid signature", () => {
  const id = newDeviceId();
  const tok = deviceToken(id, KEY);
  assert.equal(readDeviceToken(tok, KEY), id);
  assert.equal(readDeviceToken(tok, OTHER), null);
  assert.equal(readDeviceToken(id + ".forged", KEY), null);
  assert.equal(readDeviceToken(undefined, KEY), null);
});

test("owner desk cookie unlocks owner-only checks for the same browser", () => {
  const now = Date.now();
  const tok = deskToken({ role: "owner", sub: "dev1" }, KEY, now);
  const desk = readDeskToken(tok, KEY, "dev1", now);
  assert.ok(desk);
  assert.equal(canOwn(desk), true);
  assert.equal(canStore(desk, "s1"), true);
  assert.equal(canInvoice(desk), true);
  assert.equal(canOperate(desk), true);
  // Bound to the browser that unlocked it.
  assert.equal(readDeskToken(tok, KEY, "dev2", now), null);
  // Forged or re-signed with another key is rejected.
  assert.equal(readDeskToken(tok, OTHER, "dev1", now), null);
  const [body] = tok.split(".");
  const tampered = Buffer.from(JSON.stringify({ role: "owner", sub: "dev1", exp: now + 1e9 })).toString("base64url");
  assert.notEqual(tampered, body);
  assert.equal(readDeskToken(tampered + "." + tok.split(".")[1], KEY, "dev1", now), null);
});

test("desk cookie expires after 12 hours", () => {
  const now = Date.now();
  const tok = deskToken({ role: "owner", sub: "dev1" }, KEY, now);
  assert.ok(readDeskToken(tok, KEY, "dev1", now + DESK_MAX_AGE_SEC * 1000 - 1));
  assert.equal(readDeskToken(tok, KEY, "dev1", now + DESK_MAX_AGE_SEC * 1000 + 1), null);
});

test("no desk cookie means owner calls (backup, settings) are rejected", () => {
  const desk = readDeskToken(undefined, KEY, "dev1");
  assert.equal(desk, null);
  assert.equal(canOwn(desk), false);
  assert.equal(canStore(desk, "s1"), false);
  assert.equal(canInvoice(desk), false);
  assert.equal(canOperate(desk), false);
});

test("manager store entry (no code) allows only that store's order flow", () => {
  const tok = deskToken({ role: "manager", storeId: "s1", sub: "dev1" }, KEY);
  const desk = readDeskToken(tok, KEY, "dev1");
  assert.ok(desk);
  assert.equal(canStore(desk, "s1"), true);
  assert.equal(canStore(desk, "s2"), false);
  assert.equal(canOwn(desk), false);
  assert.equal(canInvoice(desk), false);
  assert.equal(canOperate(desk), false);
});

test("invoice and operation roles stay separate", () => {
  const inv = readDeskToken(deskToken({ role: "invoice", sub: "d" }, KEY), KEY, "d");
  const op = readDeskToken(deskToken({ role: "operation", sub: "d" }, KEY), KEY, "d");
  assert.equal(canInvoice(inv), true);
  assert.equal(canOperate(inv), false);
  assert.equal(canOperate(op), true);
  assert.equal(canInvoice(op), false);
  assert.equal(canOwn(inv) || canOwn(op), false);
});
