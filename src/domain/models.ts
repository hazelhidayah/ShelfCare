export const PRODUCT_CATEGORIES = ["Skincare", "Makeup", "Haircare", "Bodycare", "Suncare"] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export type Product = Readonly<{
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  daysLeft: number;
  expiresOn?: string | null;
  openedOn?: string | null;
  shelfLifeMonths?: number | null;
  remindOnExpiry?: boolean;
  remindAfterOpening?: boolean;
  tone: string;
  icon: string;
  barcode?: string;
  imageId?: string;
  imageUrl: string | null;
  description: string;
  favourite: boolean;
  addedAt: string;
  ingredients: readonly string[];
}>;

export type NewProduct = Readonly<{
  name: string;
  brand: string;
  category: ProductCategory;
  daysLeft: number;
  expiresOn?: string | null;
  openedOn?: string | null;
  shelfLifeMonths?: number | null;
  remindOnExpiry?: boolean;
  remindAfterOpening?: boolean;
  barcode?: string;
  imageBlob?: Blob | null;
  imageUrl?: string | null;
  description?: string;
  ingredients?: readonly string[];
}>;

export type BarcodeMatch = Readonly<{
  barcode: string;
  name: string;
  brand: string;
  category: ProductCategory;
  ingredients: readonly string[];
  imageUrl: string | null;
  description: string;
}>;

export type IngredientFinding = Readonly<{
  ingredient: string;
  level: "info" | "watch";
  reason: string;
}>;

export type RoutineStep = Readonly<{
  id: string;
  name: string;
  instruction: string;
  complete: boolean;
}>;

export type RoutinePeriod = "morning" | "night";

export const MAX_ROUTINE_STEPS = 15;

export type AuthUser = Readonly<{ id: string; email: string | null }>;
export type SignUpResult = Readonly<{ user: AuthUser | null; confirmationRequired: boolean }>;

export type Insight = Readonly<{
  id: string;
  title: string;
  body: string;
  category: "Routine" | "Ingredients" | "Shelf care";
  favourite: boolean;
}>;

export type CalendarProductRef = Readonly<{ id: string; name: string }>;

export type CalendarDay = Readonly<{
  date: string;
  skinStatus: "Calm" | "Glowy" | "Dry" | "Sensitive" | "Unlogged";
  mood: string;
  routineCompleted: number;
  routineTotal: number;
  productsUsed: readonly CalendarProductRef[];
  note: string | null;
  isFuture: boolean;
}>;

export type CalendarCheckIn = Readonly<{
  date: string;
  skinStatus: Exclude<CalendarDay["skinStatus"], "Unlogged">;
  mood: string;
  routineCompleted: number;
  routineTotal: number;
  productsUsed: readonly CalendarProductRef[];
  note: string | null;
}>;
