import { isOrderWeekday, nextOrderDay, toYmd, weekdayChar } from "./dates.ts";

const DEADLINE_HOUR = 21;

function atNine(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), DEADLINE_HOUR, 0, 0, 0);
}

/** Next Wed/Sun 9pm deadline relative to `now`. If today is an order day before 9pm, that is it. */
export function nextDeadlineAt(now = new Date()): Date {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (isOrderWeekday(today)) {
    const due = atNine(today);
    if (now.getTime() < due.getTime()) return due;
  }
  const next = nextOrderDay(today, false);
  return atNine(next);
}

export type DeadlineStatus = {
  at: Date;
  ymd: string;
  weekdayKo: string;
  remainingMs: number;
  overdue: boolean;
  /** e.g. "일요일 마감까지 3시간 12분" or "이번 발주 마감 · 다음 수요일" */
  labelKo: string;
  urgent: boolean;
};

function formatRemain(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}일 ${hours}시간`;
  if (hours > 0) return `${hours}시간 ${mins}분`;
  return `${mins}분`;
}

export function deadlineStatus(now = new Date()): DeadlineStatus {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (isOrderWeekday(today)) {
    const dueToday = atNine(today);
    if (now.getTime() >= dueToday.getTime()) {
      const next = nextOrderDay(today, false);
      const at = atNine(next);
      const ymd = toYmd(at);
      return {
        at,
        ymd,
        weekdayKo: weekdayChar(ymd),
        remainingMs: at.getTime() - now.getTime(),
        overdue: true,
        urgent: false,
        labelKo: `이번 발주 마감 · 다음 ${weekdayChar(toYmd(next))}요일`,
      };
    }
  }

  const at = nextDeadlineAt(now);
  const ymd = toYmd(at);
  const weekdayKo = weekdayChar(ymd);
  const remainingMs = at.getTime() - now.getTime();
  const urgent = remainingMs <= 60 * 60 * 1000;
  return {
    at,
    ymd,
    weekdayKo,
    remainingMs,
    overdue: false,
    urgent,
    labelKo: `${weekdayKo}요일 마감까지 ${formatRemain(remainingMs)}`,
  };
}
