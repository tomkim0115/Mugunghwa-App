import { useEffect, useRef, useState, type PointerEvent } from "react";
import { cn } from "@/lib/cn";

function haptic() {
  try {
    navigator.vibrate?.(8);
  } catch {
    /* ignore */
  }
}

export function QtyStepper({
  qty,
  onDelta,
  onType,
  incLabel,
  decLabel,
  qtyLabel,
}: {
  qty: number;
  onDelta: (delta: number) => void;
  onType: (raw: string) => void;
  incLabel: string;
  decLabel: string;
  qtyLabel: string;
}) {
  const qtyRef = useRef(qty);
  qtyRef.current = qty;
  const timers = useRef({ hold: 0, repeat: 0 });
  const holdGen = useRef(0);
  const onDeltaRef = useRef(onDelta);
  onDeltaRef.current = onDelta;
  const [held, setHeld] = useState<"inc" | "dec" | null>(null);
  const [popping, setPopping] = useState(false);

  const stopHold = () => {
    holdGen.current += 1;
    window.clearTimeout(timers.current.hold);
    window.clearInterval(timers.current.repeat);
    timers.current.hold = 0;
    timers.current.repeat = 0;
    setHeld(null);
  };

  useEffect(() => {
    const t = timers.current;
    const onUp = () => stopHold();
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      holdGen.current += 1;
      window.clearTimeout(t.hold);
      window.clearInterval(t.repeat);
    };
  }, []);

  const bump = (delta: number) => {
    if (delta < 0 && qtyRef.current <= 0) return false;
    onDeltaRef.current(delta);
    setPopping(false);
    window.requestAnimationFrame(() => setPopping(true));
    return true;
  };

  const startHold = (which: "inc" | "dec", event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* capture is optional */
    }
    stopHold();
    const delta = which === "inc" ? 1 : -1;
    setHeld(which);
    haptic();
    if (!bump(delta)) {
      setHeld(null);
      return;
    }
    const gen = holdGen.current;
    let ticks = 0;
    timers.current.hold = window.setTimeout(() => {
      if (holdGen.current !== gen) return;
      const pulse = () => {
        if (holdGen.current !== gen) return;
        if (!bump(delta)) stopHold();
        ticks += 1;
        if (ticks === 10 && timers.current.repeat) {
          window.clearInterval(timers.current.repeat);
          timers.current.repeat = window.setInterval(pulse, 80);
        }
      };
      timers.current.repeat = window.setInterval(pulse, 140);
    }, 450);
  };

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        aria-label={decLabel}
        disabled={qty <= 0}
        onPointerDown={(event) => startHold("dec", event)}
        onContextMenu={(event) => event.preventDefault()}
        className={cn(
          "qty-btn grid size-12 place-items-center rounded-full bg-bg text-xl text-muted",
          held === "dec" && "qty-btn-held",
        )}
      >
        −
      </button>
      <span className={cn("qty-figure inline-flex w-9 justify-center", popping && "qty-pop")}>
        <input
          aria-label={qtyLabel}
          inputMode="decimal"
          value={qty === 0 ? "0" : String(qty)}
          onChange={(event) => onType(event.target.value)}
          onFocus={(event) => event.currentTarget.select()}
          className="w-9 bg-transparent text-center text-lg font-semibold tabular-nums outline-none"
        />
      </span>
      <button
        type="button"
        aria-label={incLabel}
        onPointerDown={(event) => startHold("inc", event)}
        onContextMenu={(event) => event.preventDefault()}
        className={cn(
          "qty-btn grid size-12 place-items-center rounded-full bg-primary text-xl text-primary-ink",
          held === "inc" && "qty-btn-held",
        )}
      >
        +
      </button>
    </div>
  );
}
