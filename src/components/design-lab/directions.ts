/**
 * Three visual worlds for /design prototypes.
 * Sourced from docs/design-references.md (Project store).
 */

export type DesignDirectionId = "kitchen-ledger" | "service-board" | "editorial-pass";

export type DesignDirection = {
  id: DesignDirectionId;
  slug: string;
  nameKo: string;
  blurbKo: string;
  references: string[];
  fitKo: string;
  tokens: Record<string, string>;
  fonts: { display: string; body: string };
};

export const DIRECTIONS_PENDING = false;

export const DIRECTIONS: DesignDirection[] = [
  {
    id: "kitchen-ledger",
    slug: "kitchen-ledger",
    nameKo: "주방 장부",
    blurbKo:
      "밝은 한지 바탕에 큰 한글 제목과 넉넉한 여백으로, 긴 품목 목록이 한눈에 읽힙니다. 갈색 무궁화 액센트만 살리고 버튼·수량은 크게 잡아 장갑 낀 손에도 닿기 쉽습니다. 누르면 짧게 튕기고, 검색은 치자마자 줄어드는 손맛입니다.",
    references: [
      "Crouton (ADA 2024 Interaction)",
      "Things 3 (ADA 2017)",
      "(Not Boring) Habits (ADA 2022 Delight)",
      "Raycast",
      "당근",
      "배달의민족 타이포",
      "토스 UI 마이크로카피",
      "Halide Mark II",
    ],
    fitKo: "평일·낮 발주에 가장 익숙하고, 기존 무궁화 베이지 톤을 세련되게 이어 갑니다.",
    fonts: {
      display: '"Black Han Sans", "Noto Serif KR", sans-serif',
      body: '"IBM Plex Sans KR", "Pretendard", sans-serif',
    },
    tokens: {
      "--dl-bg": "#f3ebe0",
      "--dl-surface": "#fffaf3",
      "--dl-ink": "#1c1712",
      "--dl-muted": "#6a5f52",
      "--dl-line": "#e5d7c4",
      "--dl-accent": "#6b4a1e",
      "--dl-accent-ink": "#fff8ef",
      "--dl-soft": "#e8d4ad",
      "--dl-ok": "#2f5a36",
      "--dl-ok-soft": "#e4f0e5",
      "--dl-warn": "#8a4334",
      "--dl-radius": "1.15rem",
      "--dl-shadow": "0 14px 36px rgba(40, 28, 14, 0.08)",
    },
  },
  {
    id: "service-board",
    slug: "service-board",
    nameKo: "마감 전광판",
    blurbKo:
      "저녁 주방처럼 짙은 숯 배경에, 공항 전광판처럼 상태·마감·미전송만 밝게 뜹니다. 숫자는 크게, 액센트는 호박색 한 줄기만 써서 지금 할 일이 바로 보입니다. 카드가 짧게 미끄러지며, 복사·보냄 체크가 스탬프처럼 남습니다.",
    references: [
      "Flighty (ADA 2023 Interaction)",
      "Watch Duty (ADA 2025 Social Impact)",
      "Linear",
      "Stripe",
      "My Japan Railway (D&AD 2024)",
      "Lusion v3 (Awwwards SOTY 2023)",
      "Focus Friend (Play Best 2025)",
      "Halide Mark II",
      "Partiful (Play Best 2024)",
    ],
    fitKo: "수·일 저녁 마감에 강하고, 본사 화면의 ‘아직 안 보낸 업체’가 가장 또렷합니다.",
    fonts: {
      display: '"Outfit", "IBM Plex Sans KR", sans-serif',
      body: '"IBM Plex Sans KR", "Pretendard", sans-serif',
    },
    tokens: {
      "--dl-bg": "#14110f",
      "--dl-surface": "#1f1a17",
      "--dl-ink": "#f4ebe1",
      "--dl-muted": "#a89a8c",
      "--dl-line": "#332b25",
      "--dl-accent": "#e0a04a",
      "--dl-accent-ink": "#1a1208",
      "--dl-soft": "#3a2c1a",
      "--dl-ok": "#7dba86",
      "--dl-ok-soft": "#1e3224",
      "--dl-warn": "#e07a5f",
      "--dl-radius": "1rem",
      "--dl-shadow": "0 18px 40px rgba(0, 0, 0, 0.45)",
    },
  },
  {
    id: "editorial-pass",
    slug: "editorial-pass",
    nameKo: "에디토리얼 패스",
    blurbKo:
      "이터 앱처럼 카드가 화면에 가득 차고, 굵은 제목과 짧은 문장이 브랜드를 먼저 말합니다. 무궁화 홍·먹색을 과감하게 쓰되 정보는 단계로 나눠 Airbnb처럼 부담 없이 넘어갑니다. 담기·보내기 성공은 듀오링고처럼 짧게 축하하고, Rooms처럼 장면 전체가 한 세계로 남습니다.",
    references: [
      "Eater",
      "Imprint (Play Best 2023)",
      "Rooms (ADA 2024 Visuals)",
      "Duolingo (ADA 2023 Delight)",
      "Airbnb (Material/Webby)",
      "Partiful",
      "Lando Norris / OFF+BRAND (Awwwards SOTY 2025)",
      "Cash App Brand Guidelines (Webby 2026)",
      "배달의민족 타이포",
    ],
    fitKo: "브랜드 인상과 ‘어워드급’ 손맛을 가장 크게 보여 주는 방향입니다. (추천)",
    fonts: {
      display: '"Noto Serif KR", "Black Han Sans", serif',
      body: '"IBM Plex Sans KR", "Pretendard", sans-serif',
    },
    tokens: {
      "--dl-bg": "#1a1214",
      "--dl-surface": "#2a1c20",
      "--dl-ink": "#f7efe8",
      "--dl-muted": "#c4a8ad",
      "--dl-line": "#4a3036",
      "--dl-accent": "#c43b4b",
      "--dl-accent-ink": "#fff5f4",
      "--dl-soft": "#4a222a",
      "--dl-ok": "#6fbf8a",
      "--dl-ok-soft": "#1f3328",
      "--dl-warn": "#e8a05a",
      "--dl-radius": "1.45rem",
      "--dl-shadow": "0 22px 50px rgba(0, 0, 0, 0.4)",
    },
  },
];

export function directionBySlug(slug: string) {
  return DIRECTIONS.find((d) => d.slug === slug || d.id === slug);
}
