import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Calendar, Plus, X } from "lucide-react";
import { getClose, getOperationMonth, getStoreTips, saveClose, type CloseReport, type ShiftRow } from "@/lib/orders/operation";
import { FALLBACK_STORES } from "@/lib/orders/types";
import { useBack } from "@/components/orders/back";

const FILLS = ["#C6A15B", "#A07A56", "#6E7F74", "#8E4E3A"];

function niceMax(n: number) {
  if (n <= 0) return 1000;
  const power = 10 ** Math.floor(Math.log10(n));
  const step = power / 2;
  return Math.ceil(n / step) * step;
}

function todayYmd() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function monthOf(ymd: string) {
  return ymd.slice(0, 7);
}

function shiftMonth(month: string, delta: number) {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(year, mon - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function daysInMonth(month: string) {
  const [year, mon] = month.split("-").map(Number);
  return new Date(year, mon, 0).getDate();
}

function buildDays(
  month: string,
  points: { storeId: string; date: string; sales: number; active?: boolean }[],
  storeIds: string[],
) {
  const allowed = new Set(storeIds);
  return Array.from({ length: daysInMonth(month) }, (_, index) => {
    const date = `${month}-${String(index + 1).padStart(2, "0")}`;
    const byStore: Record<string, number> = {};
    for (const id of storeIds) byStore[id] = 0;
    let active = false;
    for (const point of points) {
      if (point.date !== date || !allowed.has(point.storeId)) continue;
      byStore[point.storeId] = (byStore[point.storeId] ?? 0) + point.sales;
      if (point.active) active = true;
    }
    return {
      date,
      byStore,
      total: Object.values(byStore).reduce((sum, value) => sum + value, 0),
      active,
    };
  });
}

function money(n: number) {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function shortMoney(n: number) {
  if (n >= 1000) {
    const k = n / 1000;
    const text = k >= 10 ? String(Math.round(k)) : k.toFixed(1).replace(/\.0$/, "");
    return `$${text}k`;
  }
  return `$${Math.round(n)}`;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function weekday(ymd: string) {
  const [year, month, day] = ymd.split("-").map(Number);
  return WEEKDAYS[new Date(year, month - 1, day).getDay()];
}

function koDay(ymd: string) {
  return `${Number(ymd.slice(5, 7))}월 ${Number(ymd.slice(8))}일`;
}

function monthCells(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const lead = new Date(year, mon - 1, 1).getDay();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= daysInMonth(month); day += 1) {
    cells.push(`${month}-${String(day).padStart(2, "0")}`);
  }
  return cells;
}

function num(raw: string) {
  const n = Number(String(raw).replace(/,/g, ""));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100) / 100;
}

function groupMoney(raw: string) {
  if (!raw) return "";
  const clean = raw.replace(/[^\d.]/g, "");
  const [whole, frac] = clean.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return frac !== undefined ? `${grouped}.${frac.slice(0, 2)}` : grouped;
}

function fmtMoney(value: number) {
  if (!value) return "";
  return (Math.round(value * 100) / 100).toFixed(2);
}

function cents(value: number) {
  return Math.round(value * 100) / 100;
}

type NumKey =
  | "card"
  | "cash"
  | "delivery"
  | "lunchCard"
  | "lunchCash"
  | "lunchService"
  | "dinnerCard"
  | "dinnerCash"
  | "dinnerService";

type TipTriple = { card: string; cash: string; service: string };
type LiveFields = {
  card: string;
  cash: string;
  delivery: string;
  lunchTip: TipTriple;
  dinnerTip: TipTriple;
  complaint: string;
  note: string;
  shifts: ShiftRow[];
};

const emptyTip = (): TipTriple => ({ card: "", cash: "", service: "" });

function liveNumber(live: LiveFields, key: NumKey) {
  if (key === "card") return live.card;
  if (key === "cash") return live.cash;
  if (key === "delivery") return live.delivery;
  if (key === "lunchCard") return live.lunchTip.card;
  if (key === "lunchCash") return live.lunchTip.cash;
  if (key === "lunchService") return live.lunchTip.service;
  if (key === "dinnerCard") return live.dinnerTip.card;
  if (key === "dinnerCash") return live.dinnerTip.cash;
  return live.dinnerTip.service;
}

type TipKind = "classic" | "banchan" | "all";

function tipKind(storeId: string): TipKind {
  if (storeId === "s4") return "all";
  return "banchan";
}

function shiftParts(total: number, storeId: string, shift: "lunch" | "dinner", withBanchan: boolean) {
  const kind = tipKind(storeId);
  const parts = tipSplit(total, kind === "all" ? "classic" : kind, withBanchan);
  if (storeId === "s2" && shift === "lunch") {
    return { ...parts, server: parts.server + parts.manager, manager: 0 };
  }
  return parts;
}

function decorateShifts(live: LiveFields, storeId: string): ShiftRow[] {
  const kind = tipKind(storeId);
  const lunch = {
    card: num(live.lunchTip.card),
    cash: num(live.lunchTip.cash),
    service: num(live.lunchTip.service),
  };
  const dinner = {
    card: num(live.dinnerTip.card),
    cash: num(live.dinnerTip.cash),
    service: num(live.dinnerTip.service),
  };
  const lunchTotal = lunch.card + lunch.cash + lunch.service;
  const dinnerTotal = dinner.card + dinner.cash + dinner.service;
  const lunchHasBanchan = kind === "banchan" && live.shifts.some((row) => row.area === "boh" && row.shift === "lunch");
  const dinnerHasBanchan = kind === "banchan" && live.shifts.some((row) => row.area === "boh" && row.shift === "dinner");
  const lunchParts = shiftParts(lunchTotal, storeId, "lunch", lunchHasBanchan);
  const dinnerParts = shiftParts(dinnerTotal, storeId, "dinner", dinnerHasBanchan);
  const lunchPool = kind === "all" ? lunchTotal : lunchParts.server;
  const dinnerPool = kind === "all" ? dinnerTotal : dinnerParts.server;
  const lunchBanchan = lunchParts.banchan;
  const dinnerBanchan = dinnerParts.banchan;
  const lunchShares = splitByHours(
    lunchPool,
    live.shifts.filter((row) => row.area === "foh" && row.shift === "lunch"),
  );
  const dinnerShares = splitByHours(
    dinnerPool,
    live.shifts.filter((row) => row.area === "foh" && row.shift === "dinner"),
  );
  const lunchBanchanShares = splitEvenly(
    lunchBanchan,
    live.shifts.filter((row) => row.area === "boh" && row.shift === "lunch"),
  );
  const dinnerBanchanShares = splitEvenly(
    dinnerBanchan,
    live.shifts.filter((row) => row.area === "boh" && row.shift === "dinner"),
  );
  return live.shifts.map((row) => {
    if (row.area === "foh") {
      const share = (row.shift === "lunch" ? lunchShares : dinnerShares)[row.id] ?? 0;
      return { ...row, tip: cents(share) };
    }
    if (row.area === "boh" && kind === "banchan") {
      const share = (row.shift === "lunch" ? lunchBanchanShares : dinnerBanchanShares)[row.id] ?? 0;
      return { ...row, tip: cents(share) };
    }
    return { ...row, tip: cents(row.tip) };
  });
}

function meaningfulShifts(rows: ShiftRow[]) {
  return rows;
}

function sameShiftRows(left: ShiftRow[], right: ShiftRow[]) {
  const a = meaningfulShifts(left);
  const b = meaningfulShifts(right);
  if (a.length !== b.length) return false;
  return a.every((row, index) => {
    const other = b[index];
    return (
      row.id === other.id &&
      row.area === other.area &&
      row.shift === other.shift &&
      row.name.trim() === other.name.trim() &&
      cents(row.hours) === cents(other.hours) &&
      cents(row.tip) === cents(other.tip)
    );
  });
}

function MoneyBox({
  label,
  value,
  onValue,
  onFocusChange,
  onCommit,
}: {
  label: string;
  value: string;
  onValue: (next: string) => void;
  onFocusChange: (focused: boolean) => void;
  onCommit: () => void;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (!focused) setDraft(value);
  }, [focused, value]);
  const shown = focused ? groupMoney(draft) : value === "" ? "" : groupMoney(fmtMoney(num(value)));
  return (
    <label className="rounded-[1.1rem] border border-line bg-surface px-2 py-2.5">
      <span className="block text-center text-[12px] text-muted">{label}</span>
      <span className="mt-1 flex h-10 items-center justify-center">
        <span className="font-display text-lg text-primary">$</span>
        <input
          inputMode="decimal"
          value={shown}
          placeholder="0.00"
          onFocus={() => {
            setDraft(value);
            setFocused(true);
            onFocusChange(true);
          }}
          onBlur={() => {
            const formatted = draft.trim() === "" ? "" : num(draft).toFixed(2);
            setFocused(false);
            onFocusChange(false);
            onValue(formatted);
            onCommit();
          }}
          onChange={(event) => {
            const clean = event.target.value.replace(/[^\d.]/g, "");
            const [whole, frac] = clean.split(".");
            const next = frac !== undefined ? `${whole}.${frac.slice(0, 2)}` : whole;
            setDraft(next);
            onValue(next);
          }}
          style={{ width: `${Math.max(shown.length, 4)}ch` }}
          className="bg-transparent text-left font-display text-lg tabular-nums text-ink outline-none placeholder:text-muted"
        />
      </span>
    </label>
  );
}

function tipSplit(total: number, kind: TipKind = "classic", withBanchan = true) {
  const cents = Math.round(total * 100);
  if (kind === "banchan" && withBanchan) {
    const server = Math.round(cents * 0.65);
    const banchan = Math.round(cents * 0.1);
    const manager = Math.round(cents * 0.05);
    const kitchen = cents - server - banchan - manager;
    return { server: server / 100, banchan: banchan / 100, manager: manager / 100, kitchen: kitchen / 100 };
  }
  const server = Math.round(cents * 0.75);
  const manager = Math.round(cents * 0.05);
  const kitchen = cents - server - manager;
  return { server: server / 100, banchan: 0, manager: manager / 100, kitchen: kitchen / 100 };
}

function splitEvenly(pool: number, rows: { id: string }[]) {
  const shares: Record<string, number> = {};
  if (rows.length === 0 || pool <= 0) return shares;
  const total = Math.round(pool * 100);
  const each = Math.floor(total / rows.length);
  let used = 0;
  rows.forEach((row, index) => {
    if (index === rows.length - 1) {
      shares[row.id] = (total - used) / 100;
      return;
    }
    used += each;
    shares[row.id] = each / 100;
  });
  return shares;
}

function splitByHours(pool: number, rows: { id: string; hours: number }[]) {
  const working = rows.filter((row) => row.hours > 0);
  const totalHours = working.reduce((sum, row) => sum + row.hours, 0);
  const shares: Record<string, number> = {};
  if (totalHours <= 0 || pool <= 0) return shares;
  const cents = Math.round(pool * 100);
  let used = 0;
  working.forEach((row, index) => {
    if (index === working.length - 1) {
      shares[row.id] = (cents - used) / 100;
      return;
    }
    const share = Math.round((cents * row.hours) / totalHours);
    used += share;
    shares[row.id] = share / 100;
  });
  return shares;
}

export function OperationView({
  storeId,
  onOpenStore,
  onCloseStore,
  onLeave,
}: {
  storeId: string | null;
  onOpenStore: (storeId: string) => void;
  onCloseStore: () => void;
  onLeave: () => void;
}) {
  const [month, setMonth] = useState(() => monthOf(todayYmd()));
  const [picked, setPicked] = useState(todayYmd);
  const storeName = [...FALLBACK_STORES].find((store) => store.id === storeId)?.name;
  const leftStore = useRef(storeId);
  useBack(() => {
    if (storeId) onCloseStore();
    else onLeave();
  });

  useEffect(() => {
    if (leftStore.current && !storeId) {
      const today = todayYmd();
      setPicked(today);
      setMonth(monthOf(today));
    }
    leftStore.current = storeId;
  }, [storeId]);

  const chooseDate = (next: string) => {
    setPicked(next);
    setMonth(monthOf(next));
  };

  if (storeId) {
    return (
      <CloseForm
        storeId={storeId}
        storeName={storeName ?? "매장"}
        date={picked}
        onDate={chooseDate}
        onBack={onCloseStore}
      />
    );
  }

  return (
    <OperationHome
      month={month}
      picked={picked}
      onMonth={(next, anchor) => {
        setMonth(next);
        setPicked((current) => {
          if (anchor) return anchor;
          if (current.startsWith(next)) return current;
          return next === monthOf(todayYmd()) ? todayYmd() : `${next}-01`;
        });
      }}
      onPick={setPicked}
      onOpenStore={onOpenStore}
      onLeave={onLeave}
    />
  );
}

function OperationHome({
  month,
  picked,
  onMonth,
  onPick,
  onOpenStore,
  onLeave,
}: {
  month: string;
  picked: string;
  onMonth: (month: string, anchor?: string) => void;
  onPick: (date: string) => void;
  onOpenStore: (storeId: string) => void;
  onLeave: () => void;
}) {
  const getMonth = useServerFn(getOperationMonth);
  const prevMonth = shiftMonth(month, -1);
  const nextMonth = shiftMonth(month, 1);
  const query = useQuery({
    queryKey: ["operation-month", month],
    queryFn: () => getMonth({ data: { month } }),
  });
  const prevQuery = useQuery({
    queryKey: ["operation-month", prevMonth],
    queryFn: () => getMonth({ data: { month: prevMonth } }),
  });
  const nextQuery = useQuery({
    queryKey: ["operation-month", nextMonth],
    queryFn: () => getMonth({ data: { month: nextMonth } }),
  });
  const stores = query.data?.stores?.length ? query.data.stores : FALLBACK_STORES;
  const series = useMemo(() => {
    const ids = stores.map((store) => store.id);
    return [
      ...buildDays(prevMonth, prevQuery.data?.points ?? [], ids),
      ...buildDays(month, query.data?.points ?? [], ids),
      ...buildDays(nextMonth, nextQuery.data?.points ?? [], ids),
    ];
  }, [month, nextMonth, nextQuery.data?.points, prevMonth, prevQuery.data?.points, query.data?.points, stores]);
  const monthDays = series.filter((day) => day.date.startsWith(month));
  const peak = Math.max(0, ...monthDays.flatMap((day) => stores.map((store) => day.byStore[store.id] ?? 0)));
  const totals = stores.map((store) => ({
    ...store,
    total: monthDays.reduce((sum, day) => sum + (day.byStore[store.id] ?? 0), 0),
  }));
  const busiest = Math.max(1, ...totals.map((store) => store.total));
  const [year, mon] = month.split("-");
  const label = `${year}년 ${Number(mon)}월`;
  const selected = series.find((day) => day.date === picked) ?? monthDays[0];
  const scale = peak <= 0 ? 0 : niceMax(peak);

  return (
    <div className="px-5 pt-4 pb-16">
      <div className="flex items-start justify-between">
        <div className="text-primary">
          <p className="font-display text-[1.65rem] leading-none tracking-tight">Operation</p>
          <span className="mt-3 block h-px w-8 bg-current opacity-70" />
        </div>
        <button
          type="button"
          onClick={onLeave}
          className="h-10 shrink-0 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-ink lg:hidden"
        >
          뒤로가기
        </button>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button type="button" onClick={() => onMonth(shiftMonth(month, -1))} className="h-9 rounded-full px-3 text-sm font-medium tracking-wide text-primary">
          이전
        </button>
        <p className="font-display text-xl tracking-tight text-ink">{label}</p>
        <button type="button" onClick={() => onMonth(shiftMonth(month, 1))} className="h-9 rounded-full px-3 text-sm font-medium tracking-wide text-primary">
          다음
        </button>
      </div>

      <div className="mt-4 rounded-[1.4rem] border border-line bg-surface px-4 pt-5 pb-4 shadow-[0_18px_40px_rgba(0,0,0,0.28)]">
        {selected ? (
          <>
            <p className="font-display text-[15px] text-muted">
              {koDay(selected.date)} ({weekday(selected.date)})
            </p>
            <div className="mt-3 flex flex-col gap-2.5">
              {stores.map((store, index) => (
                <div key={store.id} className="flex items-baseline justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2 font-display text-[15px] text-ink">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: FILLS[index % FILLS.length] }} />
                    <span className="truncate">{store.name}</span>
                  </span>
                  <span className="shrink-0 font-display text-lg tabular-nums text-ink">{money(selected.byStore[store.id] ?? 0)}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}
        <SalesChart
          series={series}
          stores={stores}
          selected={selected?.date ?? picked}
          scale={scale}
          onPick={onPick}
          onCross={(ymd) => onMonth(ymd.slice(0, 7), ymd)}
          onFocus={(ymd) => {
            if (ymd.slice(0, 7) !== month) onMonth(ymd.slice(0, 7), ymd);
            else if (ymd !== picked) onPick(ymd);
          }}
        />
      </div>

      <div className="mt-5 flex flex-col gap-2.5">
        {totals.map((store, index) => (
          <button
            key={store.id}
            type="button"
            onClick={() => onOpenStore(store.id)}
            className="rounded-[1.2rem] border border-line bg-surface px-4 py-3.5 text-left"
          >
            <span className="flex items-center justify-between">
              <span className="font-display text-[17px]">{store.name}</span>
            </span>
            <span className="mt-3.5 block h-2.5 overflow-hidden rounded-full bg-[#f4ecdc]">
              <span
                className="block h-full rounded-full"
                style={{ width: `${store.total <= 0 ? 0 : Math.max(8, (store.total / busiest) * 100)}%`, background: FILLS[index % FILLS.length] }}
              />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function SalesChart({
  series,
  stores,
  selected,
  rangeFrom,
  rangeTo,
  scale,
  onPick,
  onFocus,
  palette = FILLS,
}: {
  series: { date: string; byStore: Record<string, number>; total: number; active?: boolean }[];
  stores: { id: string; name: string }[];
  selected: string;
  rangeFrom?: string;
  rangeTo?: string;
  scale: number;
  onPick: (date: string) => void;
  onCross?: (date: string) => void;
  onFocus?: (date: string) => void;
  palette?: string[];
}) {
  const barW = 7;
  const barGap = 3;
  const slot = 18 + stores.length * (barW + barGap);
  const plotH = 148;
  const padT = 16;
  const padB = 46;
  const width = series.length * slot + 8;
  const height = padT + plotH + padB;
  const axis = scale <= 0 ? [0, 0, 0] : [scale, scale / 2, 0];
  const frame = useRef<HTMLDivElement>(null);
  const trackRef = useRef({ dates: [] as string[], pos: 0 });
  const seen = useRef(selected);
  const quiet = useRef(false);
  const muteUntil = useRef(0);
  const focusRef = useRef(onFocus);
  const seriesRef = useRef(series);
  focusRef.current = onFocus;
  seriesRef.current = series;
  const ignoreClick = useRef(false);

  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const dates = series.map((day) => day.date);
    const prev = trackRef.current;
    const frameW = el.clientWidth;
    const limit = Math.max(0, width - frameW);
    const indexAt = (scrollPos: number, count: number) =>
      Math.min(Math.max(count - 1, 0), Math.max(0, Math.floor((scrollPos + frameW / 2) / slot)));
    const anchor = prev.dates.length ? prev.dates[indexAt(prev.pos, prev.dates.length)] : "";
    const anchorIndex = anchor ? dates.indexOf(anchor) : -1;
    const selectedIndex = Math.max(0, dates.indexOf(selected));
    const target = Math.min(limit, Math.max(0, selectedIndex * slot + slot / 2 - frameW / 2));
    const jump = (left: number) => {
      muteUntil.current = performance.now() + 80;
      el.scrollLeft = left;
    };
    const datesChanged = prev.dates.length !== dates.length || prev.dates.some((date, index) => date !== dates[index]);
    if (quiet.current && anchorIndex >= 0) {
      quiet.current = false;
      const oldIndex = prev.dates.indexOf(anchor);
      if (oldIndex >= 0 && oldIndex !== anchorIndex) jump(prev.pos + (anchorIndex - oldIndex) * slot);
    } else if (!prev.dates.length || selected !== seen.current || datesChanged) {
      quiet.current = false;
      jump(target);
    }
    trackRef.current = { dates, pos: el.scrollLeft };
    seen.current = selected;
  }, [selected, series, slot, width]);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let startLeft = 0;
    const remember = () => {
      trackRef.current.pos = el.scrollLeft;
    };
    const finish = () => {
      remember();
      if (performance.now() < muteUntil.current) return;
      const days = seriesRef.current;
      if (!days.length) return;
      const index = Math.min(days.length - 1, Math.max(0, Math.floor((el.scrollLeft + el.clientWidth / 2) / slot)));
      const date = days[index]?.date;
      if (!date || date === seen.current) return;
      quiet.current = true;
      seen.current = date;
      focusRef.current?.(date);
    };
    const onTouchStart = () => {
      startLeft = el.scrollLeft;
    };
    const onTouchEnd = () => {
      if (Math.abs(el.scrollLeft - startLeft) > 4) ignoreClick.current = true;
    };
    el.addEventListener("scroll", remember, { passive: true });
    el.addEventListener("scrollend", finish);
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      el.removeEventListener("scroll", remember);
      el.removeEventListener("scrollend", finish);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
    };
  }, [slot]);

  return (
    <div className="mt-4 flex">
      <div className="flex w-12 shrink-0 flex-col justify-between pr-1.5 text-right text-[10px] leading-none tabular-nums text-muted" style={{ height: plotH, marginTop: padT }}>
        {axis.map((tick, index) => (
          <span key={index}>{shortMoney(tick)}</span>
        ))}
      </div>
      <div ref={frame} className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ WebkitOverflowScrolling: "touch", touchAction: "manipulation" }}>
        <svg width={width} height={height} role="img" aria-label="매장별 매상" style={{ transform: "translateZ(0)" }}>
          {axis.map((tick, index) => {
            const y = padT + plotH - (scale <= 0 ? (index === 2 ? 0 : index === 0 ? 1 : 0.5) : tick / scale) * plotH;
            return <line key={index} x1={0} x2={width} y1={y} y2={y} stroke="#eadcc0" strokeDasharray={index === 2 ? undefined : "2 4"} />;
          })}
          {series.map((day, index) => {
            const x = index * slot;
            const lo = rangeFrom && rangeTo ? (rangeFrom <= rangeTo ? rangeFrom : rangeTo) : selected;
            const hi = rangeFrom && rangeTo ? (rangeFrom <= rangeTo ? rangeTo : rangeFrom) : selected;
            const on = day.date >= lo && day.date <= hi;
            const groupW = stores.length * barW + (stores.length - 1) * barGap;
            const groupX = x + (slot - groupW) / 2;
            return (
              <g
                key={day.date}
                data-day={day.date}
                onClick={() => {
                  if (ignoreClick.current) {
                    ignoreClick.current = false;
                    return;
                  }
                  onPick(day.date);
                }}
              >
                {on ? <rect x={x + 1} y={4} width={slot - 2} height={height - 6} rx="8" fill="#f3e6c8" /> : null}
                <rect x={x} y={0} width={slot} height={height} fill="transparent" />
                {stores.map((store, storeIndex) => {
                  const value = day.byStore[store.id] ?? 0;
                  const barH = scale <= 0 || value <= 0 ? 0 : (value / scale) * plotH;
                  return (
                    <rect
                      key={store.id}
                      x={groupX + storeIndex * (barW + barGap)}
                      y={padT + plotH - barH}
                      width={barW}
                      height={Math.max(barH, value > 0 ? 2 : 0)}
                      rx="2"
                      fill={palette[storeIndex % palette.length]}
                    />
                  );
                })}
                <text x={x + slot / 2} y={padT + plotH + 16} textAnchor="middle" fill={on ? "#241c12" : "#8a7b68"} fontSize="11" fontFamily="Pretendard, sans-serif" fontWeight={on ? 700 : 500}>
                  {Number(day.date.slice(8))}
                </text>
                <text x={x + slot / 2} y={padT + plotH + 30} textAnchor="middle" fill={on ? "#7d5c22" : "#a89880"} fontSize="10" fontFamily="Pretendard, sans-serif">
                  {weekday(day.date)}
                </text>
                {day.active ? <circle cx={x + slot / 2} cy={padT + plotH + 40} r="2.2" fill={on ? "#7d5c22" : "#C6A15B"} /> : null}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function CloseForm({
  storeId,
  storeName,
  date,
  onDate,
  onBack,
}: {
  storeId: string;
  storeName: string;
  date: string;
  onDate: (date: string) => void;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const getCloseFn = useServerFn(getClose);
  const saveFn = useServerFn(saveClose);
  const query = useQuery({
    queryKey: ["close", storeId, date],
    queryFn: () => getCloseFn({ data: { storeId, date } }),
  });
  const [card, setCard] = useState("");
  const [cash, setCash] = useState("");
  const [delivery, setDelivery] = useState("");
  const [lunchTip, setLunchTip] = useState<TipTriple>(emptyTip);
  const [dinnerTip, setDinnerTip] = useState<TipTriple>(emptyTip);
  const [complaint, setComplaint] = useState("");
  const [note, setNote] = useState("");
  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [hourText, setHourText] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<"saved" | "saving" | "dirty" | "error">("saved");
  const [errorText, setErrorText] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownKey = useRef("");
  const readyRef = useRef(false);
  const flightRef = useRef<Promise<boolean> | null>(null);
  const forceLeaveRef = useRef(false);
  const focusedRef = useRef(new Set<string>());
  const conflictRef = useRef(new Set<string>());
  const shiftDirtyRef = useRef(false);
  const shiftBaseRef = useRef<ShiftRow[]>([]);
  const serverRef = useRef<CloseReport | null>(null);
  const pendingRef = useRef<{
    numbers: Partial<Record<NumKey, { base: number; next: number }>>;
    note?: { base: string; next: string };
    complaint?: { base: string; next: string };
  }>({ numbers: {} });
  const ctxRef = useRef({ storeId, date });
  const liveRef = useRef<LiveFields>({
    card: "",
    cash: "",
    delivery: "",
    lunchTip: emptyTip(),
    dinnerTip: emptyTip(),
    complaint: "",
    note: "",
    shifts: [],
  });
  ctxRef.current = { storeId, date };
  liveRef.current = { card, cash, delivery, lunchTip, dinnerTip, complaint, note, shifts };

  const hasPending = () =>
    Object.keys(pendingRef.current.numbers).length > 0 ||
    Boolean(pendingRef.current.note) ||
    Boolean(pendingRef.current.complaint) ||
    shiftDirtyRef.current;

  const publish = (patch: Partial<LiveFields>) => {
    liveRef.current = { ...liveRef.current, ...patch };
  };

  const markNumber = (key: NumKey, raw: string) => {
    const next = cents(num(raw));
    const current = pendingRef.current.numbers[key];
    const base = cents(serverRef.current ? serverRef.current[key] : 0);
    if (!current) {
      if (base === next) return;
      pendingRef.current.numbers[key] = { base, next };
    } else {
      current.next = next;
      if (current.base === next) delete pendingRef.current.numbers[key];
    }
    conflictRef.current.delete(key);
  };

  const refreshShifts = () => {
    if (!shiftDirtyRef.current) shiftBaseRef.current = (serverRef.current?.shifts ?? []).map((row) => ({ ...row }));
    const changed = !sameShiftRows(shiftBaseRef.current, decorateShifts(liveRef.current, storeId));
    shiftDirtyRef.current = changed;
    if (changed) conflictRef.current.delete("shifts");
    return changed;
  };

  const poke = () => {
    setErrorText("");
    if (hasPending() || conflictRef.current.size > 0) {
      setPhase("dirty");
      schedule();
      return;
    }
    setPhase("saved");
  };

  const editMoney = (key: NumKey, raw: string, patch: Partial<LiveFields>) => {
    publish(patch);
    markNumber(key, raw);
    if (key === "lunchCard" || key === "lunchCash" || key === "lunchService" || key === "dinnerCard" || key === "dinnerCash" || key === "dinnerService") {
      refreshShifts();
    }
    poke();
  };

  const editShifts = (next: ShiftRow[]) => {
    publish({ shifts: next });
    setShifts(next);
    refreshShifts();
    poke();
  };

  const editNote = (next: string) => {
    publish({ note: next });
    setNote(next);
    const base = serverRef.current?.note ?? "";
    const slot = pendingRef.current.note;
    if (!slot) {
      if (base !== next) pendingRef.current.note = { base, next };
    } else {
      slot.next = next;
      if (slot.base === next) delete pendingRef.current.note;
    }
    conflictRef.current.delete("note");
    poke();
  };

  const adopt = (report: CloseReport) => {
    const next: LiveFields = {
      card: fmtMoney(report.card),
      cash: fmtMoney(report.cash),
      delivery: fmtMoney(report.delivery),
      lunchTip: {
        card: fmtMoney(report.lunchCard),
        cash: fmtMoney(report.lunchCash),
        service: fmtMoney(report.lunchService),
      },
      dinnerTip: {
        card: fmtMoney(report.dinnerCard),
        cash: fmtMoney(report.dinnerCash),
        service: fmtMoney(report.dinnerService),
      },
      complaint: report.complaint,
      note: report.note,
      shifts: report.shifts.map((row) => ({ ...row })),
    };
    liveRef.current = next;
    serverRef.current = report;
    pendingRef.current = { numbers: {} };
    conflictRef.current = new Set();
    shiftDirtyRef.current = false;
    shiftBaseRef.current = report.shifts.map((row) => ({ ...row }));
    setCard(next.card);
    setCash(next.cash);
    setDelivery(next.delivery);
    setLunchTip(next.lunchTip);
    setDinnerTip(next.dinnerTip);
    setComplaint(next.complaint);
    setNote(next.note);
    setShifts(next.shifts);
    setHourText({});
    setPhase("saved");
    setErrorText("");
    readyRef.current = true;
    setReady(true);
  };

  const blankReport = () => {
    const next: LiveFields = {
      card: "",
      cash: "",
      delivery: "",
      lunchTip: emptyTip(),
      dinnerTip: emptyTip(),
      complaint: "",
      note: "",
      shifts: [],
    };
    liveRef.current = next;
    serverRef.current = null;
    pendingRef.current = { numbers: {} };
    conflictRef.current = new Set();
    shiftDirtyRef.current = false;
    shiftBaseRef.current = [];
    setCard("");
    setCash("");
    setDelivery("");
    setLunchTip(emptyTip());
    setDinnerTip(emptyTip());
    setComplaint("");
    setNote("");
    setShifts([]);
    setHourText({});
    readyRef.current = false;
    setReady(false);
    setPhase("saved");
    setErrorText("");
  };

  const rememberMonth = (report: CloseReport, savedStore: string, savedDate: string) => {
    const salesValue = cents(report.card + report.cash + report.delivery);
    const active =
      salesValue > 0 ||
      report.lunchCard + report.lunchCash + report.lunchService > 0 ||
      report.dinnerCard + report.dinnerCash + report.dinnerService > 0 ||
      report.complaint.trim() !== "" ||
      report.note.trim() !== "" ||
      report.shifts.some((row) => row.name.trim() || row.hours > 0 || row.tip > 0);
    queryClient.setQueryData(
      ["operation-month", monthOf(savedDate)],
      (old: { stores: { id: string; name: string }[]; points: { storeId: string; date: string; sales: number; active?: boolean }[] } | undefined) => {
        if (!old) return old;
        const points = old.points.filter((point) => !(point.storeId === savedStore && point.date === savedDate));
        if (active) points.push({ storeId: savedStore, date: savedDate, sales: salesValue, active: true });
        return { ...old, points };
      },
    );
  };

  const absorb = (
    ctx: { storeId: string; date: string },
    report: CloseReport,
    changes: {
      numbers: Partial<Record<NumKey, { base: number; next: number }>>;
      note?: { base: string; next: string };
      complaint?: { base: string; next: string };
      shifts?: { base: ShiftRow[]; next: ShiftRow[] };
    },
  ) => {
    queryClient.setQueryData(["close", ctx.storeId, ctx.date], report);
    rememberMonth(report, ctx.storeId, ctx.date);
    void queryClient.invalidateQueries({ queryKey: ["operation-month", monthOf(ctx.date)] });
    void queryClient.invalidateQueries({ queryKey: ["store-tips", ctx.storeId, monthOf(ctx.date)] });
    if (ctxRef.current.storeId !== ctx.storeId || ctxRef.current.date !== ctx.date) return;
    serverRef.current = report;
    const keys: NumKey[] = ["card", "cash", "delivery", "lunchCard", "lunchCash", "lunchService", "dinnerCard", "dinnerCash", "dinnerService"];
    for (const key of keys) {
      const change = changes.numbers[key];
      if (!change) continue;
      const serverVal = cents(report[key]);
      const sent = cents(change.next);
      const liveVal = cents(num(liveNumber(liveRef.current, key)));
      if (serverVal === sent) {
        conflictRef.current.delete(key);
        if (liveVal === sent) delete pendingRef.current.numbers[key];
        else pendingRef.current.numbers[key] = { base: serverVal, next: liveVal };
      } else {
        delete pendingRef.current.numbers[key];
        conflictRef.current.add(key);
      }
    }
    for (const key of ["note", "complaint"] as const) {
      const change = changes[key];
      if (!change) continue;
      const serverVal = report[key];
      const liveVal = key === "note" ? liveRef.current.note : liveRef.current.complaint;
      if (serverVal === change.next) {
        conflictRef.current.delete(key);
        if (liveVal === change.next) delete pendingRef.current[key];
        else pendingRef.current[key] = { base: serverVal, next: liveVal };
      } else {
        delete pendingRef.current[key];
        conflictRef.current.add(key);
      }
    }
    if (changes.shifts) {
      const liveShifts = decorateShifts(liveRef.current, storeId);
      if (sameShiftRows(report.shifts, changes.shifts.next) && sameShiftRows(liveShifts, changes.shifts.next)) {
        shiftDirtyRef.current = false;
        conflictRef.current.delete("shifts");
      } else if (!sameShiftRows(report.shifts, changes.shifts.next)) {
        shiftDirtyRef.current = false;
        conflictRef.current.add("shifts");
      } else {
        shiftDirtyRef.current = true;
        conflictRef.current.delete("shifts");
      }
      shiftBaseRef.current = report.shifts.map((row) => ({ ...row }));
    }
    const live = liveRef.current;
    const nextLive: LiveFields = {
      ...live,
      lunchTip: { ...live.lunchTip },
      dinnerTip: { ...live.dinnerTip },
    };
    const takeNumber = (key: NumKey, current: string, value: number) => {
      if (conflictRef.current.has(key) || focusedRef.current.has(key) || pendingRef.current.numbers[key]) return current;
      return fmtMoney(value);
    };
    nextLive.card = takeNumber("card", live.card, report.card);
    nextLive.cash = takeNumber("cash", live.cash, report.cash);
    nextLive.delivery = takeNumber("delivery", live.delivery, report.delivery);
    nextLive.lunchTip = {
      card: takeNumber("lunchCard", live.lunchTip.card, report.lunchCard),
      cash: takeNumber("lunchCash", live.lunchTip.cash, report.lunchCash),
      service: takeNumber("lunchService", live.lunchTip.service, report.lunchService),
    };
    nextLive.dinnerTip = {
      card: takeNumber("dinnerCard", live.dinnerTip.card, report.dinnerCard),
      cash: takeNumber("dinnerCash", live.dinnerTip.cash, report.dinnerCash),
      service: takeNumber("dinnerService", live.dinnerTip.service, report.dinnerService),
    };
    if (!conflictRef.current.has("note") && !focusedRef.current.has("note") && !pendingRef.current.note) nextLive.note = report.note;
    if (!conflictRef.current.has("complaint") && !pendingRef.current.complaint) nextLive.complaint = report.complaint;
    if (!conflictRef.current.has("shifts") && !shiftDirtyRef.current && !focusedRef.current.has("shifts")) {
      nextLive.shifts = report.shifts.map((row) => ({ ...row }));
    }
    liveRef.current = nextLive;
    setCard(nextLive.card);
    setCash(nextLive.cash);
    setDelivery(nextLive.delivery);
    setLunchTip(nextLive.lunchTip);
    setDinnerTip(nextLive.dinnerTip);
    setNote(nextLive.note);
    setComplaint(nextLive.complaint);
    setShifts(nextLive.shifts);
    const dirty = hasPending() || conflictRef.current.size > 0;
    setPhase(dirty ? "dirty" : "saved");
    if (!dirty) setErrorText("");
  };

  const buildChanges = () => {
    const live = liveRef.current;
    const numbers: Partial<Record<NumKey, { base: number; next: number }>> = {};
    const keys = Object.keys(pendingRef.current.numbers) as NumKey[];
    for (const key of keys) {
      const slot = pendingRef.current.numbers[key];
      if (!slot) continue;
      slot.next = cents(num(liveNumber(live, key)));
      if (slot.base === slot.next) {
        delete pendingRef.current.numbers[key];
        continue;
      }
      numbers[key] = { base: slot.base, next: slot.next };
    }
    let noteChange = pendingRef.current.note;
    if (noteChange) {
      noteChange = { ...noteChange, next: live.note };
      if (noteChange.base === noteChange.next) {
        delete pendingRef.current.note;
        noteChange = undefined;
      } else pendingRef.current.note = noteChange;
    }
    let complaintChange = pendingRef.current.complaint;
    if (complaintChange) {
      complaintChange = { ...complaintChange, next: live.complaint };
      if (complaintChange.base === complaintChange.next) {
        delete pendingRef.current.complaint;
        complaintChange = undefined;
      } else pendingRef.current.complaint = complaintChange;
    }
    const tipTouched = Boolean(numbers.lunchCard || numbers.lunchCash || numbers.lunchService || numbers.dinnerCard || numbers.dinnerCash || numbers.dinnerService);
    if (tipTouched && !shiftDirtyRef.current) refreshShifts();
    let shiftsChange: { base: ShiftRow[]; next: ShiftRow[] } | undefined;
    if (shiftDirtyRef.current) {
      const next = meaningfulShifts(decorateShifts(live, storeId)).map((row) => ({ ...row, name: row.name.trim() }));
      if (!sameShiftRows(shiftBaseRef.current, next)) {
        shiftsChange = { base: shiftBaseRef.current.map((row) => ({ ...row })), next };
      } else shiftDirtyRef.current = false;
    }
    return { numbers, note: noteChange, complaint: complaintChange, shifts: shiftsChange };
  };

  const flush = async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!readyRef.current) return true;
    if (flightRef.current) {
      const ok = await flightRef.current;
      if (!ok) return false;
      return flush();
    }
    const changes = buildChanges();
    const payload = {
      ...changes.numbers,
      ...(changes.note ? { note: changes.note } : {}),
      ...(changes.complaint ? { complaint: changes.complaint } : {}),
      ...(changes.shifts ? { shifts: changes.shifts } : {}),
    };
    if (Object.keys(payload).length === 0) {
      setPhase(conflictRef.current.size ? "dirty" : "saved");
      return conflictRef.current.size === 0;
    }
    const ctx = ctxRef.current;
    const baseRevision = serverRef.current?.revision ?? 0;
    setPhase("saving");
    const job = (async () => {
      try {
        const result = await saveFn({ data: { storeId: ctx.storeId, date: ctx.date, baseRevision, changes: payload } });
        absorb(ctx, result.report, changes);
        return true;
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        setPhase("error");
        setErrorText(
          message.includes("입력값")
            ? "입력값을 확인해 주세요. 화면의 숫자는 그대로 두었습니다."
            : message.includes("겹쳤")
              ? message
              : "저장하지 못했습니다. 입력한 값은 그대로 두었습니다.",
        );
        return false;
      }
    })();
    flightRef.current = job;
    try {
      return await job;
    } finally {
      flightRef.current = null;
    }
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;

  function schedule() {
    if (!readyRef.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void flushRef.current();
    }, 200);
  }

  useEffect(() => {
    const hide = () => {
      void flushRef.current();
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") hide();
    };
    window.addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  useEffect(() => {
    if (!query.data) return;
    const key = `${storeId}:${date}`;
    if (shownKey.current === key) return;
    shownKey.current = key;
    adopt(query.data);
  }, [query.data, storeId, date]);

  const blocked = async () => {
    const ok = await flush();
    if ((!ok || conflictRef.current.size > 0) && !forceLeaveRef.current) {
      forceLeaveRef.current = true;
      return true;
    }
    forceLeaveRef.current = false;
    return false;
  };

  const changeDate = async (next: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(next) || next === date) return;
    if (await blocked()) return;
    const cached = queryClient.getQueryData<CloseReport>(["close", storeId, next]);
    if (cached) {
      shownKey.current = `${storeId}:${next}`;
      adopt(cached);
    } else {
      shownKey.current = "";
      blankReport();
    }
    onDate(next);
  };

  const leave = async () => {
    if (await blocked()) return;
    onBack();
  };

  const changeServer = (id: string, patch: Partial<ShiftRow>) => {
    editShifts(liveRef.current.shifts.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const month = monthOf(date);
  const prevMonth = shiftMonth(month, -1);
  const nextMonth = shiftMonth(month, 1);
  const getMonth = useServerFn(getOperationMonth);
  const monthQuery = useQuery({
    queryKey: ["operation-month", month],
    queryFn: () => getMonth({ data: { month } }),
  });
  const prevMonthQuery = useQuery({
    queryKey: ["operation-month", prevMonth],
    queryFn: () => getMonth({ data: { month: prevMonth } }),
  });
  const nextMonthQuery = useQuery({
    queryKey: ["operation-month", nextMonth],
    queryFn: () => getMonth({ data: { month: nextMonth } }),
  });
  const getTips = useServerFn(getStoreTips);
  const tipsQuery = useQuery({
    queryKey: ["store-tips", storeId, month],
    queryFn: () => getTips({ data: { storeId, month } }),
  });
  const colorIndex = Math.max(0, FALLBACK_STORES.findIndex((store) => store.id === storeId));
  const color = FILLS[colorIndex % FILLS.length];
  const store = { id: storeId, name: storeName };
  const series = useMemo(
    () => [
      ...buildDays(prevMonth, prevMonthQuery.data?.points ?? [], [storeId]),
      ...buildDays(month, monthQuery.data?.points ?? [], [storeId]),
      ...buildDays(nextMonth, nextMonthQuery.data?.points ?? [], [storeId]),
    ],
    [month, monthQuery.data?.points, nextMonth, nextMonthQuery.data?.points, prevMonth, prevMonthQuery.data?.points, storeId],
  );
  const peak = Math.max(0, ...series.filter((day) => day.date.startsWith(month)).map((day) => day.total));
  const scale = peak <= 0 ? 0 : niceMax(peak);
  const [year, mon] = month.split("-");
  const label = `${year}년 ${Number(mon)}월`;
  const activeDays = useMemo(() => {
    const days = new Set<string>();
    for (const point of monthQuery.data?.points ?? []) {
      if (point.storeId === storeId && point.active) days.add(point.date);
    }
    return days;
  }, [monthQuery.data?.points, storeId]);
  const confirmed = ready ? query.data : undefined;
  const serverSales = confirmed ? cents(confirmed.card + confirmed.cash + confirmed.delivery) : 0;
  const serverTips = confirmed
    ? cents(
        confirmed.lunchCard +
          confirmed.lunchCash +
          confirmed.lunchService +
          confirmed.dinnerCard +
          confirmed.dinnerCash +
          confirmed.dinnerService,
      )
    : 0;
  const statusLabel = phase === "saving" ? "저장 중" : phase === "error" ? "저장 실패" : phase === "dirty" ? "서버 확인 전" : "저장됨";
  const statusClass = phase === "saved" ? "text-muted" : phase === "saving" ? "text-primary" : "text-[#8e2f2a]";

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [span, setSpan] = useState<{ from: string; to: string } | null>(null);
  const [awaitingEnd, setAwaitingEnd] = useState(false);
  const rangeFrom = span?.from ?? date;
  const rangeTo = span?.to ?? date;
  const lo = rangeFrom <= rangeTo ? rangeFrom : rangeTo;
  const hi = rangeFrom <= rangeTo ? rangeTo : rangeFrom;
  const shownSales = series.reduce((sum, day) => (day.date >= lo && day.date <= hi ? sum + day.total : sum), 0);
  const shownSalesLabel = lo === hi ? `${Number(lo.slice(8))}일 매상` : "기간 매상";
  const rangeLabel = lo === hi ? `${koDay(lo)} (${weekday(lo)})` : `${koDay(lo)} – ${koDay(hi)}`;
  const rangeSums = (() => {
    const part = () => ({ card: 0, cash: 0, service: 0, server: 0, banchan: 0, manager: 0, kitchen: 0 });
    const sales = { card: 0, cash: 0, delivery: 0 };
    const lunch = part();
    const dinner = part();
    const crew = {
      lunch: new Map<string, { hours: number; tip: number }>(),
      dinner: new Map<string, { hours: number; tip: number }>(),
    };
    const addPart = (bucket: ReturnType<typeof part>, card: number, cash: number, service: number, shift: "lunch" | "dinner", withBanchan: boolean) => {
      const split = shiftParts(card + cash + service, storeId, shift, withBanchan);
      bucket.card += card;
      bucket.cash += cash;
      bucket.service += service;
      bucket.server += split.server;
      bucket.banchan += split.banchan;
      bucket.manager += split.manager;
      bucket.kitchen += split.kitchen;
    };
    const addPerson = (shift: "lunch" | "dinner", name: string, hours: number, tip: number) => {
      const current = crew[shift].get(name) ?? { hours: 0, tip: 0 };
      crew[shift].set(name, {
        hours: Math.round((current.hours + hours) * 100) / 100,
        tip: current.tip + tip,
      });
    };
    const start = Number(lo.slice(8));
    const end = Number(hi.slice(8));
    for (let day = start; day <= end; day += 1) {
      const ymd = `${month}-${String(day).padStart(2, "0")}`;
      if (ymd === date) {
        const source = query.data;
        if (source) {
          sales.card += source.card;
          sales.cash += source.cash;
          sales.delivery += source.delivery;
          addPart(lunch, source.lunchCard, source.lunchCash, source.lunchService, "lunch", source.shifts.some((row) => row.area === "boh" && row.shift === "lunch"));
          addPart(dinner, source.dinnerCard, source.dinnerCash, source.dinnerService, "dinner", source.shifts.some((row) => row.area === "boh" && row.shift === "dinner"));
          for (const row of source.shifts) {
            if (row.area !== "foh" && row.area !== "boh") continue;
            const name = row.name.trim();
            if (!name) continue;
            addPerson(row.shift, name, row.hours, row.tip);
          }
        }
        continue;
      }
      const saved = tipsQuery.data?.days.find((row) => row.date === ymd);
      const savedPeople = (tipsQuery.data?.servers ?? []).filter((row) => row.date === ymd);
      if (saved) {
        sales.card += saved.card;
        sales.cash += saved.cash;
        sales.delivery += saved.delivery;
        addPart(lunch, saved.lunchCard, saved.lunchCash, saved.lunchService, "lunch", savedPeople.some((row) => row.area === "boh" && row.shift === "lunch"));
        addPart(dinner, saved.dinnerCard, saved.dinnerCash, saved.dinnerService, "dinner", savedPeople.some((row) => row.area === "boh" && row.shift === "dinner"));
      }
      for (const row of savedPeople) {
        if (!row.name.trim()) continue;
        addPerson(row.shift, row.name, row.hours, row.tip);
      }
    }
    const listed = (shift: "lunch" | "dinner") =>
      [...crew[shift].entries()]
        .map(([name, value]) => ({ name, ...value }))
        .sort((a, b) => b.tip - a.tip || a.name.localeCompare(b.name));
    return {
      sales,
      lunch,
      dinner,
      manager: lunch.manager + dinner.manager,
      crew: { lunch: listed("lunch"), dinner: listed("dinner") },
    };
  })();

  const pickCalendarDay = (ymd: string) => {
    if (!awaitingEnd || !span) {
      setSpan({ from: ymd, to: ymd });
      setAwaitingEnd(true);
    } else {
      setSpan(ymd < span.from ? { from: ymd, to: span.from } : { from: span.from, to: ymd });
      setAwaitingEnd(false);
      setCalendarOpen(false);
    }
    if (ymd !== date) changeDate(ymd);
  };

  const goMonth = (delta: number) => {
    const nextMonth = shiftMonth(month, delta);
    const maxDay = daysInMonth(nextMonth);
    const nextDay = String(Math.min(Number(date.slice(8)), maxDay)).padStart(2, "0");
    setSpan(null);
    setAwaitingEnd(false);
    changeDate(`${nextMonth}-${nextDay}`);
  };

  return (
    <div className="px-5 pt-4 pb-[45vh]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-primary">
          <p className="truncate font-display text-[1.65rem] leading-none tracking-tight">{storeName}</p>
          <span className="mt-3 block h-px w-8 bg-current opacity-70" />
        </div>
        <button
          type="button"
          onClick={leave}
          className="h-10 shrink-0 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-ink lg:hidden"
        >
          뒤로가기
        </button>
      </div>

      <div className="mt-6 rounded-[1.4rem] border border-line bg-surface px-4 pt-5 pb-4 shadow-[0_18px_40px_rgba(0,0,0,0.28)]">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[11px] font-medium text-primary">{shownSalesLabel}</p>
            <p className="mt-2 font-display text-[2rem] leading-none tabular-nums text-ink">{money(shownSales)}</p>
          </div>
          <p className="flex items-center gap-2 pb-1 font-display text-sm text-ink">
            <span className="h-2 w-2 rounded-full" style={{ background: color }} />
            {storeName}
          </p>
        </div>
        <SalesChart
          series={series}
          stores={[store]}
          selected={date}
          rangeFrom={lo}
          rangeTo={hi}
          scale={scale}
          palette={[color]}
          onPick={(ymd) => {
            setSpan(null);
            setAwaitingEnd(false);
            setCalendarOpen(false);
            changeDate(ymd);
          }}
        />
      </div>

      <section className="mt-5 overflow-hidden rounded-[1.4rem] border border-line bg-surface">
        <div className="h-1.5 bg-[#C6A15B]" />
        <div className="px-3 py-4">
          <button
            type="button"
            onClick={() => setCalendarOpen((open) => !open)}
            className="flex w-full items-center justify-between text-left"
          >
            <span>
              <span className="block text-[11px] font-medium text-primary">날짜</span>
              <span className="mt-1 block font-display text-2xl leading-none text-ink">{rangeLabel}</span>
              {ready ? <span className={`mt-1 block text-[12px] font-medium ${statusClass}`}>{statusLabel}</span> : null}
              {phase === "error" ? <span className="mt-1 block text-[12px] leading-snug text-[#8e2f2a]">{errorText}</span> : null}
              {ready && phase !== "saved" && phase !== "error" && confirmed ? (
                <span className="mt-1 block text-[11px] text-muted">
                  서버 매상 {money(serverSales)} · 팁 {money(serverTips)}
                </span>
              ) : null}
            </span>
            <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-ink">
              <Calendar className="size-4" />
            </span>
          </button>
          {calendarOpen ? (
            <div className="mt-4 border-t border-[#eadcc0] pt-3">
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => goMonth(-1)} className="h-9 rounded-full px-3 text-sm font-medium tracking-wide text-primary">
                  이전
                </button>
                <p className="font-display text-xl tracking-tight text-ink">{label}</p>
                <button type="button" onClick={() => goMonth(1)} className="h-9 rounded-full px-3 text-sm font-medium tracking-wide text-primary">
                  다음
                </button>
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
              {WEEKDAYS.map((name) => (
                <span key={name}>{name}</span>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-7 gap-1">
              {monthCells(month).map((ymd, index) => {
                if (!ymd) return <span key={`e-${index}`} />;
                const inside = ymd >= lo && ymd <= hi;
                const edge = ymd === lo || ymd === hi;
                const marked = activeDays.has(ymd);
                return (
                  <button
                    key={ymd}
                    type="button"
                    onClick={() => pickCalendarDay(ymd)}
                    className={`flex h-9 flex-col items-center justify-center rounded-full text-sm tabular-nums ${edge ? "bg-primary font-semibold text-primary-ink" : inside ? "bg-primary-soft text-ink" : "text-ink"}`}
                  >
                    <span className="leading-none">{Number(ymd.slice(8))}</span>
                    <span className={`mt-0.5 size-1 rounded-full ${marked ? (edge ? "bg-primary-ink" : "bg-primary") : "bg-transparent"}`} />
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-center text-xs text-muted">{awaitingEnd ? "끝 날짜를 누르세요" : "시작 날짜를 누르세요"}</p>
            </div>
          ) : null}
        </div>
      </section>

      {lo !== hi ? (
        <>
          <section className="mt-4 overflow-hidden rounded-[1.4rem] border border-line bg-surface">
            <div className="h-1.5 bg-[#C6A15B]" />
            <div className="px-4 py-4">
            <div className="grid grid-cols-[1fr_5.5rem] items-baseline">
              <p className="text-base font-medium text-ink">매상 합계</p>
              <p className="text-right text-[12px] text-muted">합계</p>
            </div>
            <div className="mt-3 grid grid-cols-[1fr_5.5rem] gap-y-2.5 text-sm">
              {(
                [
                  ["카드", rangeSums.sales.card],
                  ["현금", rangeSums.sales.cash],
                  ["배달", rangeSums.sales.delivery],
                ] as const
              ).map(([label, amount]) => (
                <div key={label} className="contents">
                  <span>{label}</span>
                  <span className="text-right font-display tabular-nums">{money(amount)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-[1fr_5.5rem] border-t border-[#eadcc0] pt-3 text-sm">
              <span>합계</span>
              <span className="text-right font-display tabular-nums">{money(rangeSums.sales.card + rangeSums.sales.cash + rangeSums.sales.delivery)}</span>
            </div>
            </div>
          </section>
          <section className="mt-4 overflow-hidden rounded-[1.4rem] border border-line bg-primary-soft/60">
            <div className="h-1.5 bg-[#6E5A3C]" />
            <div className="px-4 py-4">
            <div className="grid grid-cols-[1fr_4.5rem_5.5rem] items-baseline">
              <p className="text-base font-medium text-ink">팁 합계</p>
              <p className="text-right text-[12px] text-muted">시간</p>
              <p className="text-right text-[12px] text-muted">팁</p>
            </div>
            <div className="mt-3 flex flex-col gap-2.5">
              {(() => {
                const merged = new Map<string, { hours: number; tip: number }>();
                for (const row of [...rangeSums.crew.lunch, ...rangeSums.crew.dinner]) {
                  const current = merged.get(row.name) ?? { hours: 0, tip: 0 };
                  merged.set(row.name, {
                    hours: Math.round((current.hours + row.hours) * 100) / 100,
                    tip: current.tip + row.tip,
                  });
                }
                return [...merged.entries()]
                  .map(([name, value]) => ({ name, ...value }))
                  .sort((a, b) => b.tip - a.tip || a.name.localeCompare(b.name));
              })().map((row) => (
                <div key={row.name} className="grid grid-cols-[1fr_4.5rem_5.5rem] items-baseline text-sm">
                  <span className="truncate font-display">{row.name}</span>
                  <span className="text-right tabular-nums text-muted">{row.hours}</span>
                  <span className="text-right font-display tabular-nums">{money(row.tip)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-[1fr_4.5rem_5.5rem] gap-y-2 border-t border-[#eadcc0] pt-3 text-sm">
              {storeId === "s4" ? (
                <>
                  <span>합계</span>
                  <span />
                  <span className="text-right font-display tabular-nums">
                    {money(rangeSums.lunch.card + rangeSums.lunch.cash + rangeSums.lunch.service + rangeSums.dinner.card + rangeSums.dinner.cash + rangeSums.dinner.service)}
                  </span>
                </>
              ) : tipKind(storeId) === "banchan" ? (
                <>
                  <span>서버</span>
                  <span />
                  <span className="text-right font-display tabular-nums">{money(rangeSums.lunch.server + rangeSums.dinner.server)}</span>
                  <span>반찬</span>
                  <span />
                  <span className="text-right font-display tabular-nums">{money(rangeSums.lunch.banchan + rangeSums.dinner.banchan)}</span>
                  <span>매니저</span>
                  <span />
                  <span className="text-right font-display tabular-nums">{money(rangeSums.manager)}</span>
                  <span>주방</span>
                  <span />
                  <span className="text-right font-display tabular-nums">{money(rangeSums.lunch.kitchen + rangeSums.dinner.kitchen)}</span>
                </>
              ) : (
                <>
              <span>서버</span>
              <span />
              <span className="text-right font-display tabular-nums">{money(rangeSums.lunch.server + rangeSums.dinner.server)}</span>
              <span>매니저</span>
              <span />
              <span className="text-right font-display tabular-nums">{money(rangeSums.manager)}</span>
              <span>주방</span>
              <span />
              <span className="text-right font-display tabular-nums">{money(rangeSums.lunch.kitchen + rangeSums.dinner.kitchen)}</span>
                </>
              )}
            </div>
            </div>
          </section>
        </>
      ) : (
        <>
      <section className="mt-5 overflow-hidden rounded-[1.4rem] border border-line bg-surface">
        <div className="h-1.5 bg-[#C6A15B]" />
        <div className="px-3 py-4">
        <div className="flex items-baseline justify-between px-1">
          <p className="text-base font-medium text-ink">매상</p>
          <span className="text-right">
            <p className="font-display text-2xl tabular-nums text-ink">{money(num(card) + num(cash) + num(delivery))}</p>
            {ready && phase !== "saved" ? <p className={`text-[11px] font-medium ${statusClass}`}>{statusLabel}</p> : null}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {(
            [
              ["카드", "card", card, setCard],
              ["현금", "cash", cash, setCash],
              ["배달", "delivery", delivery, setDelivery],
            ] as const
          ).map(([label, key, value, setValue]) => (
            <MoneyBox
              key={label}
              label={label}
              value={value}
              onFocusChange={(focused) => {
                if (focused) focusedRef.current.add(key);
                else focusedRef.current.delete(key);
              }}
              onCommit={() => {
                void flushRef.current();
              }}
              onValue={(next) => {
                setValue(next);
                editMoney(key, next, { [key]: next });
              }}
            />
          ))}
        </div>
        </div>
      </section>

      <div className="mt-4 flex flex-col gap-4">
        {(
          [
            ["점심", "lunch", lunchTip, setLunchTip],
            ["저녁", "dinner", dinnerTip, setDinnerTip],
          ] as const
        ).map(([label, shift, tip]) => {
          const total = num(tip.card) + num(tip.cash) + num(tip.service);
          const kind = tipKind(storeId);
          const oaklandLunch = storeId === "s2" && shift === "lunch";
          const rows = shifts
            .filter((row) => row.shift === shift && (kind === "banchan" || row.area === "foh"))
            .sort((a, b) => (a.area === b.area ? 0 : a.area === "foh" ? -1 : 1));
          const hasBanchan = rows.some((row) => row.area === "boh");
          const parts = shiftParts(total, storeId, shift, hasBanchan);
          const serverShares = splitByHours(
            kind === "all" ? total : parts.server,
            rows.filter((row) => row.area === "foh"),
          );
          const banchanShares = kind === "banchan" ? splitEvenly(parts.banchan, rows.filter((row) => row.area === "boh")) : {};
          return (
            <section key={shift} className={`overflow-hidden rounded-[1.4rem] border border-line ${shift === "lunch" ? "bg-primary-soft/40" : "bg-primary-soft/60"}`}>
              <div className={`h-1.5 ${shift === "lunch" ? "bg-[#A07A56]" : "bg-[#6E5A3C]"}`} />
              <div className="px-3 py-4">
              <div className="flex items-baseline justify-between px-1">
                <p className="text-base font-medium text-ink">{label} 팁</p>
                <p className="font-display text-2xl tabular-nums text-ink">{money(total)}</p>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(
                  [
                    ["카드", "card"],
                    ["현금", "cash"],
                    ["서비스차지", "service"],
                  ] as const
                ).map(([name, key]) => {
                  const field = `${shift}${key[0].toUpperCase()}${key.slice(1)}` as NumKey;
                  return (
                    <MoneyBox
                      key={key}
                      label={name}
                      value={tip[key]}
                      onFocusChange={(focused) => {
                        if (focused) focusedRef.current.add(field);
                        else focusedRef.current.delete(field);
                      }}
                      onCommit={() => {
                        void flushRef.current();
                      }}
                      onValue={(next) => {
                        const tipNext = { ...tip, [key]: next };
                        if (shift === "lunch") setLunchTip(tipNext);
                        else setDinnerTip(tipNext);
                        editMoney(field, next, shift === "lunch" ? { lunchTip: tipNext } : { dinnerTip: tipNext });
                      }}
                    />
                  );
                })}
              </div>
              {kind === "all" ? null : (
              <div className={`mt-2 grid gap-2 ${kind === "banchan" && !oaklandLunch ? "grid-cols-2" : "grid-cols-3"}`}>
                {(kind === "banchan"
                  ? oaklandLunch
                    ? [
                        [hasBanchan ? "서버 70%" : "서버 80%", parts.server],
                        [hasBanchan ? "반찬 10%" : "반찬 0%", parts.banchan],
                        ["주방 20%", parts.kitchen],
                      ]
                    : [
                        [hasBanchan ? "서버 65%" : "서버 75%", parts.server],
                        [hasBanchan ? "반찬 10%" : "반찬 0%", parts.banchan],
                        ["매니저 5%", parts.manager],
                        ["주방 20%", parts.kitchen],
                      ]
                  : [
                      ["서버 75%", parts.server],
                      ["매니저 5%", parts.manager],
                      ["주방 20%", parts.kitchen],
                    ]
                ).map(([name, amount]) => (
                  <div key={name} className="rounded-[1.1rem] border border-line bg-surface px-2 py-3 text-center">
                    <p className="text-[12px] text-muted">{name}</p>
                    <p className="mt-1 font-display text-lg tabular-nums">{money(amount as number)}</p>
                  </div>
                ))}
              </div>
              )}
              <div className="mt-4 flex flex-col gap-3">
                {(
                  [
                    { area: "foh" as const, title: storeId === "s4" ? "직원" : "서버", action: storeId === "s4" ? "직원 추가" : "서버 추가", hint: "시간으로 나눔" },
                    ...(kind === "banchan" ? [{ area: "boh" as const, title: "반찬", action: "반찬 추가", hint: "똑같이 나눔" }] : []),
                  ]
                ).map((group) => {
                  const people = rows.filter((row) => row.area === group.area);
                  return (
                    <div key={group.area}>
                      <div className="flex items-center justify-between gap-3 px-1">
                        <p className="text-sm text-muted">
                          {group.title}
                          <span className="ml-1.5 text-xs">{group.hint}</span>
                        </p>
                        <button
                          type="button"
                          onClick={() => editShifts([...liveRef.current.shifts, { id: crypto.randomUUID(), area: group.area, shift, name: "", hours: 0, tip: 0 }])}
                          className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-primary px-3 text-sm font-semibold text-primary-ink"
                        >
                          <Plus className="size-3.5" />
                          {group.action}
                        </button>
                      </div>
                      {people.length > 0 ? (
                        <div className="mt-2 flex flex-col gap-2">
                          {people.map((row) => (
                            <div key={row.id} className="flex items-center gap-2 rounded-[1.1rem] border border-line bg-surface px-3 py-2">
                              <input
                                value={row.name}
                                placeholder={row.area === "boh" ? "반찬 이름" : storeId === "s4" ? "이름" : "서버 이름"}
                                onChange={(event) => changeServer(row.id, { name: event.target.value })}
                                className="min-w-0 flex-1 bg-transparent font-display text-base outline-none placeholder:text-muted"
                              />
                              <label className="flex shrink-0 items-center gap-1 text-[12px] text-muted">
                                <input
                                  inputMode="decimal"
                                  value={hourText[row.id] ?? (row.hours ? String(row.hours) : "")}
                                  placeholder="0"
                                  onChange={(event) => {
                                    const clean = event.target.value.replace(/[^\d.]/g, "");
                                    const [whole, frac] = clean.split(".");
                                    const text = frac !== undefined ? `${whole}.${frac.slice(0, 2)}` : whole;
                                    setHourText((current) => ({ ...current, [row.id]: text }));
                                    changeServer(row.id, { hours: num(text) });
                                  }}
                                  className="h-9 w-12 rounded-xl bg-bg text-center font-display text-base text-ink tabular-nums outline-none"
                                />
                                시간
                              </label>
                              <span className="w-[4.4rem] shrink-0 text-right font-display text-sm tabular-nums">{money((row.area === "boh" ? banchanShares : serverShares)[row.id] ?? 0)}</span>
                              <button
                                type="button"
                                aria-label="삭제"
                                onClick={() => editShifts(liveRef.current.shifts.filter((item) => item.id !== row.id))}
                                className="grid size-8 shrink-0 place-items-center text-muted"
                              >
                                <X className="size-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              </div>
            </section>
          );
        })}
      </div>
      <label className="mt-4 block overflow-hidden rounded-[1.4rem] border border-line bg-surface">
        <span className="block px-4 pt-4 text-sm font-medium text-ink">운영 메모</span>
        <textarea
          value={note}
          onChange={(event) => editNote(event.target.value)}
          rows={3}
          placeholder="마감 메모"
          className="m-3 w-[calc(100%-1.5rem)] resize-none rounded-[1.1rem] border border-line bg-surface px-4 py-3 text-base outline-none placeholder:text-muted"
        />
      </label>
        </>
      )}
    </div>
  );
}
