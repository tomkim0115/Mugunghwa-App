import { useEffect, useState } from "react";
import { deadlineHeadline, deadlineStatus } from "@/lib/orders/deadline";
import { cn } from "@/lib/cn";

export function DeadlineBanner({
  lang = "ko",
  size = "lg",
  className,
}: {
  lang?: "ko" | "es";
  size?: "lg" | "sm";
  className?: string;
}) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);

  const status = deadlineStatus(now ?? new Date(0));
  const ready = Boolean(now);
  const closed = ready && status.kind === "closed";
  const urgent = ready && status.urgent;
  const text = ready
    ? deadlineHeadline(status, lang)
    : lang === "es"
      ? "Miércoles y domingo a las 9 p.m."
      : "매주 수요일·일요일 오후 9시까지";

  return (
    <p
      className={cn(
        "font-semibold tracking-tight",
        size === "lg" ? "text-[1.35rem] leading-snug" : "text-base leading-snug",
        closed ? "text-muted" : urgent ? "text-[#5a3f12]" : "text-primary",
        className,
      )}
    >
      {text}
    </p>
  );
}
