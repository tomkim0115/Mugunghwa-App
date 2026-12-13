import { useRef, type ReactNode } from "react";

export function PageTurn({ dir, children }: { dir: "forward" | "back"; children: ReactNode }) {
  const locked = useRef(dir);
  return (
    <div className={locked.current === "back" ? "page-in-back" : "page-in-forward"}>{children}</div>
  );
}
