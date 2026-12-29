import { ServiceContainer } from "./contracts";
import { createAuthenticationService } from "./remote/supabase-auth-service";
import { LocalBarcodeService } from "./local/barcode-service";
import { LocalCalendarService } from "./local/calendar-service";
import { LocalIngredientService } from "./local/ingredient-service";
import { LocalInsightService } from "./local/insight-service";
import { LocalProductTrackingService } from "./local/product-service";
import { LocalRoutineService } from "./local/routine-service";

// Composition root: the only place that knows concrete implementations.
export function createServiceContainer(): ServiceContainer {
  return Object.freeze({
    auth: createAuthenticationService(),
    products: new LocalProductTrackingService(),
    barcode: new LocalBarcodeService(),
    ingredients: new LocalIngredientService(),
    routines: new LocalRoutineService(),
    insights: new LocalInsightService(),
    calendar: new LocalCalendarService(),
  });
}
