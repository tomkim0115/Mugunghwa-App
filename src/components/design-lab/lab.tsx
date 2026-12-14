import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { DIRECTIONS, type DesignDirection } from "./directions";
import {
  ChatScreen,
  HomeScreen,
  HqScreen,
  OperationScreen,
  StoreScreen,
} from "./screens";
import "./design-lab.css";

export type LabScreen = "home" | "store" | "hq" | "chat" | "operation";

const SCREEN_LABEL: Record<LabScreen, string> = {
  home: "홈·게이트",
  store: "매장 발주",
  hq: "본사 업체",
  chat: "채팅",
  operation: "Operation",
};

function applyTokens(el: HTMLElement | null, direction: DesignDirection | undefined) {
  if (!el || !direction) return;
  for (const [key, value] of Object.entries(direction.tokens)) {
    el.style.setProperty(key, value);
  }
  el.style.setProperty("--dl-font-display", direction.fonts.display);
  el.style.setProperty("--dl-font-body", direction.fonts.body);
}

function DirectionShell({
  direction,
  screen,
  onScreen,
}: {
  direction: DesignDirection;
  screen: LabScreen;
  onScreen: (s: LabScreen) => void;
}) {
  return (
    <div
      className="dl-root"
      data-theme={direction.id}
      ref={(node) => applyTokens(node, direction)}
    >
      <div
        className="sticky top-0 z-50 border-b px-3 py-2"
        style={{ borderColor: "var(--dl-line)", background: "color-mix(in srgb, var(--dl-bg) 92%, transparent)", backdropFilter: "blur(12px)" }}
      >
        <div className="mx-auto flex max-w-[390px] items-center justify-between gap-2">
          <Link to="/design" className="text-xs font-semibold" style={{ color: "var(--dl-muted)" }}>
            ← 방향 목록
          </Link>
          <p className="truncate text-xs font-bold">{direction.nameKo}</p>
        </div>
        <div className="mx-auto mt-2 flex max-w-[390px] gap-1 overflow-x-auto [scrollbar-width:none]">
          {(Object.keys(SCREEN_LABEL) as LabScreen[]).map((key) => (
            <button
              key={key}
              type="button"
              className="dl-chip shrink-0 text-xs"
              aria-pressed={screen === key}
              onClick={() => onScreen(key)}
            >
              {SCREEN_LABEL[key]}
            </button>
          ))}
        </div>
      </div>

      {screen === "home" ? <HomeScreen onOpen={(s) => onScreen(s as LabScreen)} /> : null}
      {screen === "store" ? (
        <StoreScreen onBack={() => onScreen("home")} onOpenHq={() => onScreen("hq")} />
      ) : null}
      {screen === "hq" ? <HqScreen onBack={() => onScreen("home")} /> : null}
      {screen === "chat" ? <ChatScreen onBack={() => onScreen("home")} /> : null}
      {screen === "operation" ? <OperationScreen onBack={() => onScreen("home")} /> : null}
    </div>
  );
}

export function DesignLabHub() {
  return (
    <div className="dl-root min-h-screen px-4 py-8">
      <div className="mx-auto max-w-lg">
        <p className="text-sm font-semibold" style={{ color: "var(--dl-muted)" }}>
          무궁화 발주 · Design Lab
        </p>
        <h1 className="dl-display mt-2 text-3xl font-black leading-tight">시각 방향 3가지</h1>
        <p className="mt-2 text-[15px] leading-relaxed" style={{ color: "var(--dl-muted)" }}>
          휴대폰이 주 화면입니다. 각 방향을 열어 홈·발주·본사·채팅·Operation을 만져 보세요. 지난
          발주 담기·즐겨찾기·스와이프 수량·마감 진행도 들어 있습니다. 실제 장부·PIN은 건드리지
          않습니다.
        </p>
        <div className="mt-8 space-y-4">
          {DIRECTIONS.map((direction, index) => (
            <Link
              key={direction.id}
              to="/design/$direction"
              params={{ direction: direction.slug }}
              className="dl-card block p-5 transition hover:translate-y-[-1px]"
              style={{
                background: direction.tokens["--dl-surface"],
                color: direction.tokens["--dl-ink"],
                borderColor: direction.tokens["--dl-line"],
              }}
            >
              <p className="text-xs font-bold tracking-wide" style={{ color: direction.tokens["--dl-accent"] }}>
                방향 {index + 1}
                {direction.id === "editorial-pass" ? " · 추천" : ""}
              </p>
              <h2
                className="mt-1 text-2xl font-black"
                style={{ fontFamily: direction.fonts.display }}
              >
                {direction.nameKo}
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed" style={{ color: direction.tokens["--dl-muted"] }}>
                {direction.blurbKo}
              </p>
              <div className="dl-hub-swatch">
                {["--dl-bg", "--dl-surface", "--dl-accent", "--dl-ok", "--dl-ink"].map((key) => (
                  <span key={key} style={{ background: direction.tokens[key] }} />
                ))}
              </div>
              <p className="mt-3 text-xs leading-relaxed" style={{ color: direction.tokens["--dl-muted"] }}>
                참고: {direction.references.slice(0, 5).join(" · ")}
                {direction.references.length > 5 ? " …" : ""}
              </p>
              <p className="mt-2 text-xs font-semibold" style={{ color: direction.tokens["--dl-accent"] }}>
                {direction.fitKo}
              </p>
            </Link>
          ))}
        </div>
        <p className="mt-8 text-xs leading-relaxed" style={{ color: "var(--dl-muted)" }}>
          레퍼런스 전체: Project docs의 design-references.md · 기능 제안: interaction-upgrades.md
        </p>
      </div>
    </div>
  );
}

export function DesignLabDirection({ slug }: { slug: string }) {
  const direction = useMemo(
    () => DIRECTIONS.find((d) => d.slug === slug || d.id === slug),
    [slug],
  );
  const [screen, setScreen] = useState<LabScreen>("home");

  if (!direction) {
    return (
      <div className="dl-root grid min-h-screen place-items-center px-5">
        <div className="text-center">
          <p className="dl-display text-2xl font-bold">방향을 찾지 못했습니다</p>
          <Link to="/design" className="mt-4 inline-block text-sm font-semibold underline">
            목록으로
          </Link>
        </div>
      </div>
    );
  }

  return <DirectionShell direction={direction} screen={screen} onScreen={setScreen} />;
}
