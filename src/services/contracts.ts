import { Result } from "@/src/core/result";
import { AuthUser, BarcodeMatch, CalendarCheckIn, CalendarDay, IngredientFinding, Insight, NewProduct, Product, RoutinePeriod, RoutineStep, SignUpResult } from "@/src/domain/models";

export interface AuthenticationService {
  readonly configured: boolean;
  subscribe(listener: (user: AuthUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<Result<AuthUser>>;
  signUp(email: string, password: string, redirectTo: string): Promise<Result<SignUpResult>>;
  sendPasswordReset(email: string, redirectTo: string): Promise<Result<void>>;
  updatePassword(password: string): Promise<Result<void>>;
  signOut(): Promise<Result<void>>;
}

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
  auth: AuthenticationService;
  products: ProductTrackingService;
  barcode: BarcodeService;
  ingredients: IngredientService;
  routines: RoutineService;
  insights: InsightService;
  calendar: CalendarService;
}>;
