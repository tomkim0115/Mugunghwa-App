import { useEffect, useState } from "react";
import { deadlineStatus } from "@/lib/orders/deadline";
import { cn } from "@/lib/cn";

export function DeadlineBanner({
  className,
  compact,
}: {
  className?: string;
  compact?: boolean;
}) {
  const [status, setStatus] = useState(() => deadlineStatus());

  useEffect(() => {
    const tick = () => setStatus(deadlineStatus());
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className={cn(
        "rounded-[1.25rem] px-4 py-3",
        status.overdue || status.urgent ? "bg-primary text-primary-ink" : "bg-primary-soft text-primary",
        className,
      )}
      role="status"
    >
      <p className={cn("font-medium opacity-90", compact ? "text-xs" : "text-sm")}>발주 마감</p>
      <p
        className={cn(
          "font-display font-bold leading-snug tracking-tight",
          compact ? "mt-0.5 text-lg" : "mt-1 text-[1.35rem]",
        )}
      >
        {status.labelKo}
      </p>
    </div>
  );
}
