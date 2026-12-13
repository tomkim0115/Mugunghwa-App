const DEADLINE_HOUR = 21;
const ZONE = "America/Los_Angeles";
const WEEKDAY: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export type DeadlineKind = "open" | "closed";

export type DeadlineStatus = {
  kind: DeadlineKind;
  weekday: 0 | 3;
  nextWeekday: 0 | 3;
  remainingMs: number;
  urgent: boolean;
};

export type PacificParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
};

export function pacificParts(date: Date): PacificParts {
  const bag = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: ZONE,
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: Number(bag.hour),
    minute: Number(bag.minute),
    second: Number(bag.second),
    weekday: WEEKDAY[bag.weekday ?? ""] ?? 0,
  };
}

export function fromPacificWall(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute = 0,
  second = 0,
): Date {
  const wanted = Date.UTC(year, month - 1, day, hour, minute, second);
  const asUtc = (instant: number) => {
    const parts = pacificParts(new Date(instant));
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  };
  const first = wanted - (asUtc(wanted) - wanted);
  const drift = asUtc(first) - first;
  return new Date(drift ? wanted - drift : first);
}

function isOrderDay(day: number): day is 0 | 3 {
  return day === 0 || day === 3;
}

function addCalendarDays(parts: PacificParts, offset: number): Date {
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + offset));
  return fromPacificWall(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
    DEADLINE_HOUR,
  );
}

export function nextDeadlineAt(now: Date): Date {
  const parts = pacificParts(now);
  const todayNine = fromPacificWall(parts.year, parts.month, parts.day, DEADLINE_HOUR);
  if (isOrderDay(parts.weekday) && now.getTime() < todayNine.getTime()) return todayNine;
  for (let offset = 1; offset <= 7; offset += 1) {
    const candidate = addCalendarDays(parts, offset);
    if (isOrderDay(pacificParts(candidate).weekday)) return candidate;
  }
  return addCalendarDays(parts, 7);
}

export function deadlineStatus(now = new Date()): DeadlineStatus {
  const parts = pacificParts(now);
  const todayNine = fromPacificWall(parts.year, parts.month, parts.day, DEADLINE_HOUR);
  if (isOrderDay(parts.weekday) && now.getTime() >= todayNine.getTime()) {
    const next = nextDeadlineAt(now);
    const nextWeekday = (pacificParts(next).weekday === 0 ? 0 : 3) as 0 | 3;
    return {
      kind: "closed",
      weekday: parts.weekday,
      nextWeekday,
      remainingMs: 0,
      urgent: false,
    };
  }
  const deadline = nextDeadlineAt(now);
  const weekday = (pacificParts(deadline).weekday === 0 ? 0 : 3) as 0 | 3;
  const remainingMs = Math.max(0, deadline.getTime() - now.getTime());
  return {
    kind: "open",
    weekday,
    nextWeekday: weekday === 0 ? 3 : 0,
    remainingMs,
    urgent: remainingMs > 0 && remainingMs <= 60 * 60 * 1000,
  };
}

export function weekdayLong(day: 0 | 3, lang: "ko" | "es" = "ko"): string {
  if (lang === "es") return day === 0 ? "domingo" : "miércoles";
  return day === 0 ? "일요일" : "수요일";
}

export function formatRemaining(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  if (days > 0) {
    return hours > 0 ? `${days}일 ${hours}시간` : `${days}일`;
  }
  if (hours > 0) return `${hours}시간 ${mins}분`;
  return `${Math.max(1, mins)}분`;
}

export function deadlineHeadline(status: DeadlineStatus, lang: "ko" | "es" = "ko"): string {
  if (status.kind === "closed") {
    const next = weekdayLong(status.nextWeekday, lang);
    return lang === "es" ? `Pedido cerrado · próximo ${next}` : `이번 발주 마감 · 다음 ${next}`;
  }
  const day = weekdayLong(status.weekday, lang);
  const left = formatRemaining(status.remainingMs);
  if (lang === "es") return `Hasta el cierre del ${day}: ${left}`;
  return `${day} 마감까지 ${left}`;
}
