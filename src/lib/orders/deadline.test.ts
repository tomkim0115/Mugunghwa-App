import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  deadlineHeadline,
  deadlineStatus,
  formatRemaining,
  fromPacificWall,
  nextDeadlineAt,
  pacificParts,
} from "./deadline.ts";

function at(year: number, month: number, day: number, hour: number, minute = 0) {
  return fromPacificWall(year, month, day, hour, minute);
}

describe("nextDeadlineAt", () => {
  it("uses today's 9pm when today is an order day and it is still before 9pm", () => {
    const now = at(2026, 12, 13, 10, 28);
    const next = pacificParts(nextDeadlineAt(now));
    assert.equal(pacificParts(now).weekday, 0);
    assert.equal(next.weekday, 0);
    assert.equal(next.hour, 21);
    assert.equal(next.day, 13);
  });

  it("jumps to Wednesday after Sunday 9pm", () => {
    const next = pacificParts(nextDeadlineAt(at(2026, 12, 13, 21, 1)));
    assert.equal(next.weekday, 3);
    assert.equal(next.hour, 21);
    assert.equal(next.day, 16);
  });

  it("counts from Monday to Wednesday", () => {
    const next = pacificParts(nextDeadlineAt(at(2026, 12, 14, 9, 0)));
    assert.equal(next.weekday, 3);
    assert.equal(next.day, 16);
  });
});

describe("deadlineStatus", () => {
  it("is open and not urgent on Sunday morning", () => {
    const status = deadlineStatus(at(2026, 12, 13, 10, 28));
    assert.equal(status.kind, "open");
    assert.equal(status.weekday, 0);
    assert.equal(status.urgent, false);
    assert.equal(deadlineHeadline(status), "일요일 마감까지 10시간 32분");
  });

  it("turns urgent within the last hour", () => {
    const status = deadlineStatus(at(2026, 12, 16, 20, 30));
    assert.equal(status.kind, "open");
    assert.equal(status.weekday, 3);
    assert.equal(status.urgent, true);
    assert.equal(deadlineHeadline(status), "수요일 마감까지 30분");
  });

  it("closes after 9pm on an order day", () => {
    const status = deadlineStatus(at(2026, 12, 13, 21, 5));
    assert.equal(status.kind, "closed");
    assert.equal(status.nextWeekday, 3);
    assert.equal(deadlineHeadline(status), "이번 발주 마감 · 다음 수요일");
  });

  it("keeps counting down on weekdays after the last close", () => {
    const status = deadlineStatus(at(2026, 12, 14, 11, 0));
    assert.equal(status.kind, "open");
    assert.equal(status.weekday, 3);
    assert.equal(deadlineHeadline(status), "수요일 마감까지 2일 10시간");
  });
});

describe("formatRemaining", () => {
  it("shows at least one minute while time remains", () => {
    assert.equal(formatRemaining(20_000), "1분");
    assert.equal(formatRemaining(90 * 60_000), "1시간 30분");
    assert.equal(formatRemaining(26 * 60 * 60_000), "1일 2시간");
  });
});
