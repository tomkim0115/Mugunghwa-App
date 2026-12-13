import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { BrandLockup } from "@/components/orders/mark";
import { BackProvider, useBackAction } from "@/components/orders/back";

const STEPS = [
  "매장에서 필요한 수량만 담습니다.",
  "사장님 화면에 업체별로 합쳐집니다.",
  "주문 문구를 복사해 업체에 보냅니다.",
];

export function Frame({
  children,
  whoLabel,
  onSwitch,
}: {
  children: ReactNode;
  whoLabel?: string;
  onSwitch?: () => void;
}) {
  return (
    <BackProvider>
      <FrameBody whoLabel={whoLabel} onSwitch={onSwitch}>
        {children}
      </FrameBody>
    </BackProvider>
  );
}

function FrameBody({
  children,
  whoLabel,
  onSwitch,
}: {
  children: ReactNode;
  whoLabel?: string;
  onSwitch?: () => void;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const under = useRef<HTMLDivElement>(null);
  const currentBack = useBackAction();
  const backRef = useRef(onSwitch);
  backRef.current = onSwitch;
  const readBack = useRef(currentBack);
  readBack.current = currentBack;
  const parked = useRef(false);

  useLayoutEffect(() => {
    if (!parked.current) return;
    parked.current = false;
    const node = sheet.current;
    if (!node) return;
    node.style.transition = "none";
    node.style.transform = "";
  });

  useEffect(() => {
    const node = sheet.current;
    if (!node) return;
    const edge = node.parentElement?.querySelector<HTMLElement>("[data-back-edge]");
    if (!edge) return;
    let startX = 0;
    let startY = 0;
    let dx = 0;
    let speed = 0;
    let mode: "none" | "x" | "y" = "none";
    let dragging = false;
    let width = node.clientWidth || window.innerWidth;
    let frame = 0;
    let pointer = -1;
    const samples: { x: number; t: number }[] = [];
    const place = (x: number) => {
      const shown = Math.max(0, x);
      node.style.transform = shown ? `translate3d(${shown}px,0,0)` : "";
      const back = under.current;
      if (back) back.style.transform = `translate3d(${(Math.min(1, shown / width) - 1) * 48}px,0,0)`;
    };
    const note = (x: number, t: number) => {
      const prev = samples[samples.length - 1];
      samples.push({ x, t });
      if (samples.length > 6) samples.shift();
      if (!prev) return;
      const dt = t - prev.t;
      if (dt < 4) return;
      const instant = (x - prev.x) / dt;
      speed = speed * 0.35 + instant * 0.65;
    };
    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };
    const coast = (from: number, to: number, velocity: number, done?: () => void) => {
      stop();
      const dist = to - from;
      const pace = Math.max(1.15, Math.abs(velocity));
      const ms = Math.min(240, Math.max(120, Math.abs(dist) / pace));
      const begun = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - begun) / ms);
        const eased = 1 - (1 - t) ** 3;
        place(from + dist * eased);
        if (t < 1) frame = requestAnimationFrame(step);
        else {
          place(to);
          done?.();
        }
      };
      frame = requestAnimationFrame(step);
    };
    const onStart = (event: PointerEvent) => {
      if (event.pointerType === "mouse" || !event.isPrimary) return;
      const go = readBack.current() ?? backRef.current;
      if (!go) return;
      stop();
      dragging = true;
      mode = "none";
      dx = 0;
      speed = 0;
      pointer = event.pointerId;
      width = node.clientWidth || window.innerWidth;
      startX = event.clientX;
      startY = event.clientY;
      samples.length = 0;
      note(startX, performance.now());
      node.style.transition = "none";
      edge.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== pointer) return;
      const points = event.getCoalescedEvents?.() ?? [event];
      let x = event.clientX;
      let y = event.clientY;
      const now = performance.now();
      if (points.length > 1) {
        const step = points.length > 1 ? 16 / points.length : 16;
        points.forEach((point, index) => {
          note(point.clientX, now - (points.length - 1 - index) * step);
          x = point.clientX;
          y = point.clientY;
        });
      } else {
        note(x, now);
      }
      const movedX = x - startX;
      const movedY = y - startY;
      if (mode === "none") {
        if (Math.abs(movedX) < 4 && Math.abs(movedY) < 4) return;
        mode = movedX > 0 && Math.abs(movedX) > Math.abs(movedY) * 0.85 ? "x" : "y";
        if (mode === "y") {
          dragging = false;
          edge.releasePointerCapture(pointer);
        }
      }
      if (mode !== "x") return;
      event.preventDefault();
      dx = Math.max(0, movedX);
      place(dx);
    };
    const onEnd = (event: PointerEvent) => {
      if (event.pointerId !== pointer) return;
      if (edge.hasPointerCapture(pointer)) edge.releasePointerCapture(pointer);
      pointer = -1;
      if (!dragging || mode !== "x") {
        dragging = false;
        mode = "none";
        place(0);
        return;
      }
      dragging = false;
      mode = "none";
      const go = readBack.current() ?? backRef.current;
      if (go && (dx > width * 0.28 || (dx > 24 && speed > 0.28))) {
        coast(dx, width, Math.max(speed, 0.35), () => {
          const next = readBack.current() ?? backRef.current;
          if (!next) {
            place(0);
            return;
          }
          parked.current = true;
          place(width);
          next();
          window.setTimeout(() => {
            if (!parked.current) return;
            parked.current = false;
            node.style.transition = "none";
            place(0);
          }, 80);
        });
        return;
      }
      coast(dx, 0, speed);
    };
    edge.addEventListener("pointerdown", onStart);
    edge.addEventListener("pointermove", onMove, { passive: false });
    edge.addEventListener("pointerup", onEnd);
    edge.addEventListener("pointercancel", onEnd);
    return () => {
      stop();
      edge.removeEventListener("pointerdown", onStart);
      edge.removeEventListener("pointermove", onMove);
      edge.removeEventListener("pointerup", onEnd);
      edge.removeEventListener("pointercancel", onEnd);
    };
  }, [Boolean(onSwitch)]);

  return (
    <div className="min-h-screen bg-bg text-ink">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-sidebar flex-col justify-between bg-primary px-8 py-10 text-primary-ink lg:flex">
        <div>
          <BrandLockup tone="crimson" markClass="h-16 w-16" />
          <ol className="mt-10 space-y-4">
            {STEPS.map((step, index) => (
              <li key={step} className="flex gap-3 text-sm leading-6">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-ink/15 text-xs font-semibold">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <p className="text-sm leading-6 text-primary-ink/85">
            수요일 · 일요일
            <br />
            오후 9시까지
          </p>
          {whoLabel ? <p className="mt-1 font-medium">{whoLabel}</p> : null}
          {onSwitch ? (
            <button
              type="button"
              onClick={onSwitch}
              className="mt-4 h-11 rounded-full bg-primary-ink/15 px-4 text-base font-medium"
            >
              뒤로가기
            </button>
          ) : null}
        </div>
      </aside>
      <div className="h-1.5 bg-primary lg:hidden" />
      <div className="lg:pl-sidebar">
        <div className="relative mx-auto min-h-screen w-full max-w-xl">
          <div ref={under} aria-hidden className="pointer-events-none absolute inset-0 bg-[#e6dfd0]" />
          <div ref={sheet} className="relative min-h-screen bg-bg will-change-transform shadow-[-18px_0_32px_rgba(28,23,18,0.08)]">
            {children}
            {onSwitch ? (
              <div
                data-back-edge
                className="absolute inset-y-0 left-0 z-[60] w-6"
                style={{ touchAction: "none" }}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
