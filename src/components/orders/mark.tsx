import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

const mask: CSSProperties = {
  WebkitMaskImage: "url(/mugunghwa-mark.png)",
  maskImage: "url(/mugunghwa-mark.png)",
  WebkitMaskRepeat: "no-repeat",
  maskRepeat: "no-repeat",
  WebkitMaskPosition: "center",
  maskPosition: "center",
  WebkitMaskSize: "contain",
  maskSize: "contain",
};

export function BrandLockup({
  tone = "paper",
  markClass,
  align = "start",
}: {
  tone?: "paper" | "crimson";
  markClass?: string;
  align?: "start" | "center";
}) {
  const onCrimson = tone === "crimson";
  return (
    <div className={cn("flex flex-col", align === "center" ? "items-center text-center" : "items-start", onCrimson ? "text-primary-ink" : "text-primary")}>
      <span
        aria-hidden
        className={cn("block bg-current", markClass ?? "h-20 w-20")}
        style={mask}
      />
      <p className="mt-4 font-display text-3xl font-bold leading-none tracking-tight">Mugunghwa</p>
    </div>
  );
}
