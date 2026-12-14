import { Result } from "@/src/core/result";
import { BarcodeMatch, CalendarCheckIn, CalendarDay, IngredientFinding, Insight, NewProduct, Product, RoutinePeriod, RoutineStep } from "@/src/domain/models";

// Every bounded context owns its contract. UI code never imports an adapter.
export interface ProductTrackingService {
  list(): Promise<Result<readonly Product[]>>;
  add(input: NewProduct): Promise<Result<Product>>;
  setFavourite(productId: string, favourite: boolean): Promise<Result<Product>>;
  update(productId: string, changes: Partial<Pick<Product, "openedOn" | "expiresOn" | "shelfLifeMonths" | "remindOnExpiry" | "remindAfterOpening" | "ingredients">>): Promise<Result<Product>>;
}

export interface BarcodeService {
  lookup(barcode: string): Promise<Result<BarcodeMatch>>;
}

export interface IngredientService {
  analyze(ingredients: readonly string[]): Promise<Result<readonly IngredientFinding[]>>;
}

export interface RoutineService {
  get(period: RoutinePeriod): Promise<Result<readonly RoutineStep[]>>;
  toggle(period: RoutinePeriod, stepId: string): Promise<Result<readonly RoutineStep[]>>;
  replace(period: RoutinePeriod, steps: readonly RoutineStep[]): Promise<Result<readonly RoutineStep[]>>;
}

export interface InsightService {
  getDaily(date: Date): Promise<Result<Insight>>;
  listFavourites(): Promise<Result<readonly Insight[]>>;
  setFavourite(insightId: string, favourite: boolean): Promise<Result<Insight>>;
}

export interface CalendarService {
  getWeek(): Promise<Result<readonly CalendarDay[]>>;
  getDay(date: string): Promise<Result<CalendarDay>>;
  saveCheckIn(input: CalendarCheckIn): Promise<Result<CalendarDay>>;
}

export type ServiceContainer = Readonly<{
  products: ProductTrackingService;
  barcode: BarcodeService;
  ingredients: IngredientService;
  routines: RoutineService;
  insights: InsightService;
  calendar: CalendarService;
}>;
