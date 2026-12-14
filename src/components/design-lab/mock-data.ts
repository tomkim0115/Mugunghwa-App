/** Synthetic demo data for /design prototypes only — not production board data. */

export type DemoItem = {
  id: string;
  name: string;
  unit: string;
  vendor: string;
  favorite?: boolean;
  lastQty?: number;
  frequent?: boolean;
};

export const DEMO_STORES = [
  { id: "s1", name: "El Cerrito", tone: "sent" as const, label: "보냄 12" },
  { id: "s2", name: "Oakland", tone: "draft" as const, label: "작성 중 8" },
  { id: "s3", name: "Castro Valley", tone: "wait" as const, label: "대기" },
];

export const DEMO_ITEMS: DemoItem[] = [
  { id: "i1", name: "무", unit: "박스", vendor: "Wang", favorite: true, lastQty: 2, frequent: true },
  { id: "i2", name: "대파", unit: "단", vendor: "Wang", favorite: true, lastQty: 5, frequent: true },
  { id: "i3", name: "두부", unit: "모", vendor: "SJ", lastQty: 10, frequent: true },
  { id: "i4", name: "콩나물", unit: "박스", vendor: "SJ", lastQty: 3 },
  { id: "i5", name: "고춧가루", unit: "봉", vendor: "Jetro", lastQty: 1, frequent: true },
  { id: "i6", name: "참기름", unit: "병", vendor: "Jetro" },
  { id: "i7", name: "간장", unit: "통", vendor: "Bizzup", lastQty: 2 },
  { id: "i8", name: "김치", unit: "통", vendor: "Woosung", favorite: true, lastQty: 4 },
];

export const DEMO_CHAT = [
  { id: "c1", who: "Oakland", text: "두부 내일 아침 들어와요", mine: false, time: "오후 6:12" },
  { id: "c2", who: "나", text: "알겠습니다. 대파도 확인했어요.", mine: true, time: "오후 6:14" },
  { id: "c3", who: "El Cerrito", text: "Jetro 주문 보냈어요 ✓", mine: false, time: "오후 6:20" },
];

export const DEMO_VENDORS = [
  {
    name: "Wang",
    lines: ["무 2박스 · El Cerrito 1 · Oakland 1", "대파 5단 · Castro Valley 2 · Oakland 3"],
    copied: false,
  },
  {
    name: "SJ",
    lines: ["두부 10모 · Oakland 6 · El Cerrito 4", "콩나물 3박스 · Castro Valley"],
    copied: true,
  },
  {
    name: "Jetro",
    lines: ["고춧가루 1봉 · El Cerrito"],
    copied: false,
  },
];
