import assert from "node:assert/strict";
import { test } from "node:test";
import { deadlineStatus, nextDeadlineAt } from "./deadline.ts";

test("before Wednesday 9pm uses that Wednesday", () => {
  // 2026-12-16 is Wednesday
  const now = new Date(2026, 11, 16, 15, 0, 0);
  const at = nextDeadlineAt(now);
  assert.equal(at.getFullYear(), 2026);
  assert.equal(at.getMonth(), 11);
  assert.equal(at.getDate(), 16);
  assert.equal(at.getHours(), 21);
});

test("after Wednesday 9pm jumps to Sunday", () => {
  const now = new Date(2026, 11, 16, 21, 5, 0);
  const at = nextDeadlineAt(now);
  assert.equal(at.getDay(), 0);
  assert.equal(at.getHours(), 21);
});

test("deadlineStatus marks urgent under one hour", () => {
  const now = new Date(2026, 11, 16, 20, 30, 0);
  const status = deadlineStatus(now);
  assert.equal(status.urgent, true);
  assert.equal(status.overdue, false);
  assert.match(status.labelKo, /마감까지/);
});

test("deadlineStatus overdue after 9pm on order day", () => {
  const now = new Date(2026, 11, 16, 21, 1, 0);
  const status = deadlineStatus(now);
  assert.equal(status.overdue, true);
  assert.match(status.labelKo, /마감/);
});
