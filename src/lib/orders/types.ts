export type Store = { id: string; name: string; sortOrder: number; brand: string };

export type Supplier = { id: string; name: string; sortOrder: number };

export type Item = {
  id: string;
  supplierId: string;
  name: string;
  unit: string;
  sortOrder: number;
  active: boolean;
  jetro: boolean;
  vendor: string | null;
  brand: string;
};

export const VENDORS = ["SJ", "Wang", "Bizzup", "Woosung", "Woobo", "Aju", "JFC", "Catermap"] as const;

export const ALS_COMPANIES = ["Costco", "Jetro", "Cash&Carry", "SJ", "US Food", "GMS", "Charcoal", "Catermap"] as const;

export const MUGUNG_COMPANIES = ["Jetro", ...VENDORS] as const;

export function hasVendor(value: string | null, vendor: string) {
  if (!value) return false;
  return value.split(",").some((name) => name.trim() === vendor);
}

export type Line = { itemId: string; storeId: string; qty: number; note: string };

export type Submission = { storeId: string; memo: string; submittedAt: string | null };

export type SupplierOrder = { supplierId: string; orderedAt: string | null };

export type Board = {
  date: string;
  stores: Store[];
  suppliers: Supplier[];
  items: Item[];
  lines: Line[];
  submissions: Submission[];
  supplierOrders: SupplierOrder[];
};

export const FALLBACK_STORES: Store[] = [
  { id: "s1", name: "El Cerrito", sortOrder: 1, brand: "mugunghwa" },
  { id: "s2", name: "Oakland", sortOrder: 2, brand: "mugunghwa" },
  { id: "s3", name: "Castro Valley", sortOrder: 3, brand: "mugunghwa" },
  { id: "s4", name: "Al's Big Burger", sortOrder: 4, brand: "als" },
];
