import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function SwipeRow({
  children,
  onSwipeRight,
  onSwipeLeft,
  rightHint,
  leftHint,
}: {
  children: ReactNode;
  onSwipeRight?: () => void;
  onSwipeLeft?: () => void;
  rightHint?: string;
  leftHint?: string;
}) {
  const [dx, setDx] = useState(0);
  const start = useRef({ x: 0, y: 0, mode: "none" as "none" | "x" | "y" });

  return (
    <div
      className={cn("order-row flex items-center gap-2 border-b border-line py-3 last:border-b-0", dx !== 0 && "order-row-swipe")}
      style={{ transform: dx ? `translate3d(${dx}px,0,0)` : undefined }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button, input, textarea, a")) return;
        start.current = { x: e.clientX, y: e.clientY, mode: "none" };
      }}
      onPointerMove={(e) => {
        if (start.current.mode === "none" && start.current.x === 0 && start.current.y === 0) return;
        const mx = e.clientX - start.current.x;
        const my = e.clientY - start.current.y;
        if (start.current.mode === "none") {
          if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
          start.current.mode = Math.abs(mx) > Math.abs(my) * 1.15 ? "x" : "y";
          if (start.current.mode === "y") {
            start.current = { x: 0, y: 0, mode: "none" };
            setDx(0);
            return;
          }
        }
        if (start.current.mode !== "x") return;
        setDx(Math.max(-88, Math.min(88, mx)));
      }}
      onPointerUp={() => {
        if (dx > 52) onSwipeRight?.();
        else if (dx < -52) onSwipeLeft?.();
        setDx(0);
        start.current = { x: 0, y: 0, mode: "none" };
      }}
      onPointerCancel={() => {
        setDx(0);
        start.current = { x: 0, y: 0, mode: "none" };
      }}
    >
      {rightHint ? (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 flex w-20 items-center justify-center text-xs font-bold text-pine"
          style={{ opacity: dx > 18 ? 1 : 0 }}
        >
          {rightHint}
        </div>
      ) : null}
      {leftHint ? (
        <div
          className="pointer-events-none absolute inset-y-0 right-0 flex w-20 items-center justify-center text-xs font-bold text-primary"
          style={{ opacity: dx < -18 ? 1 : 0 }}
        >
          {leftHint}
        </div>
      ) : null}
      {children}
    </div>
  );
}
