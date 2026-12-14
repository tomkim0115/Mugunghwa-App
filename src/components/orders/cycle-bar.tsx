import { useEffect, useMemo, useRef } from "react";
import { cycleChoices, cycleRelation, longLabel, shortLabel } from "@/lib/orders/dates";
import { cn } from "@/lib/cn";

export function CycleBar({
  date,
  onChange,
  lang = "ko",
}: {
  date: string;
  onChange: (next: string) => void;
  lang?: "ko" | "es";
}) {
  const choices = useMemo(() => cycleChoices(new Date()), []);
  const relation = cycleRelation(date);
  const scroller = useRef<HTMLDivElement>(null);
  const selectedChip = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const box = scroller.current;
    const chip = selectedChip.current;
    if (!box || !chip) return;
    const left = chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2;
    box.scrollTo({ left: Math.max(0, left) });
  }, [date, choices]);

  return (
    <div>
      <div ref={scroller} className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {choices.map((choice) => {
          const selected = choice === date;
          return (
            <button
              key={choice}
              ref={selected ? selectedChip : undefined}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(choice)}
              className={cn(
                "h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold",
                selected ? "bg-primary text-primary-ink" : "border border-line bg-surface text-ink",
              )}
            >
              {shortLabel(choice, lang)}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-3">
        <h1 className="font-display text-xl font-bold leading-none">{longLabel(date, lang)}</h1>
        <p className="shrink-0 text-sm text-muted">
          {lang === "es"
            ? relation === "이번"
              ? "Este pedido"
              : relation === "다음"
                ? "Próximo"
                : "Anterior"
            : relation === "이번"
              ? "이번 발주"
              : relation === "다음"
                ? "다음 발주"
                : "지난 발주"}
        </p>
      </div>
    </div>
  );
}
