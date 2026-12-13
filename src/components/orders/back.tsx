import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";

type BackFn = () => void;

const BackCtx = createContext<{
  push: (fn: BackFn) => () => void;
  current: () => BackFn | null;
} | null>(null);

export function BackProvider({ children }: { children: ReactNode }) {
  const stack = useRef<BackFn[]>([]);
  const api = useRef({
    push: (fn: BackFn) => {
      stack.current.push(fn);
      return () => {
        stack.current = stack.current.filter((item) => item !== fn);
      };
    },
    current: () => stack.current[stack.current.length - 1] ?? null,
  });
  return <BackCtx.Provider value={api.current}>{children}</BackCtx.Provider>;
}

export function useBack(handler: BackFn) {
  const ctx = useContext(BackCtx);
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!ctx) return;
    return ctx.push(() => ref.current());
  }, [ctx]);
}

export function useBackAction() {
  return useContext(BackCtx)?.current ?? (() => null);
}
