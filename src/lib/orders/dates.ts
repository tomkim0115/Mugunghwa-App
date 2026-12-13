const WEEK = ["일", "월", "화", "수", "목", "금", "토"] as const;
const WEEK_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEK_ES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;
const MONTH_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function toYmd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function isOrderWeekday(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 3;
}

export function nextOrderDay(from: Date, includeToday = true): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  if (!includeToday) d.setDate(d.getDate() + 1);
  while (!isOrderWeekday(d)) d.setDate(d.getDate() + 1);
  return d;
}

export function defaultCycle(today = new Date()): string {
  return toYmd(nextOrderDay(today, true));
}

export function shiftOrderDay(ymd: string, steps: number): string {
  const d = parseYmd(ymd);
  const dir = steps >= 0 ? 1 : -1;
  let left = Math.abs(steps);
  while (left > 0) {
    d.setDate(d.getDate() + dir);
    if (isOrderWeekday(d)) left -= 1;
  }
  return toYmd(d);
}

export function cycleChoices(today = new Date()): string[] {
  const current = defaultCycle(today);
  return [-3, -2, -1, 0, 1].map((step) => (step === 0 ? current : shiftOrderDay(current, step)));
}

export function weekdayChar(ymd: string): string {
  return WEEK[parseYmd(ymd).getDay()] ?? "";
}

export function shortLabel(ymd: string, lang: "ko" | "es" = "ko"): string {
  const d = parseYmd(ymd);
  const week = lang === "es" ? WEEK_ES[d.getDay()] : weekdayChar(ymd);
  return `${d.getMonth() + 1}/${d.getDate()} ${week}`;
}

export function longLabel(ymd: string, lang: "ko" | "es" = "ko"): string {
  const d = parseYmd(ymd);
  if (lang === "es") {
    return `${d.getDate()} de ${MONTH_ES[d.getMonth()]}`;
  }
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${weekdayChar(ymd)}요일`;
}

export function messageDate(ymd: string): string {
  const d = parseYmd(ymd);
  return `${d.getMonth() + 1}/${d.getDate()} (${WEEK_EN[d.getDay()]})`;
}

export function cycleRelation(ymd: string, today = new Date()): "이번" | "다음" | "지난" {
  const current = defaultCycle(today);
  if (ymd === current) return "이번";
  return ymd > current ? "다음" : "지난";
}

export function assertOrderDate(ymd: string): void {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) throw new Error("날짜가 올바르지 않습니다.");
  const y = Number(match[1]);
  const mo = Number(match[2]);
  const d = Number(match[3]);
  if (y < 2024 || y > 2100) throw new Error("날짜가 올바르지 않습니다.");
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    throw new Error("날짜가 올바르지 않습니다.");
  }
  const day = dt.getUTCDay();
  if (day !== 0 && day !== 3) {
    throw new Error("발주일은 수요일이나 일요일만 가능합니다.");
  }
}
