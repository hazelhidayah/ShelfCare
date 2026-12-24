import { err, ok, Result } from "@/src/core/result";
import { NewProduct, Product, PRODUCT_CATEGORIES } from "@/src/domain/models";
import { VersionedStorage } from "@/src/platform/versioned-storage";
import { readDatabaseImage, readDatabaseRecord, writeDatabaseImage } from "@/src/platform/shelfcare-database";
import { ProductTrackingService } from "@/src/services/contracts";
import { isProductList } from "./guards";

const legacyBarrierImage = "https://images.unsplash.com/photo-1570194065650-d99fb4bedf0a?auto=format&fit=crop&w=500&q=80";
const barrierImage = "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=500&q=80";

const seedProducts: Product[] = [
  { id: "cosrx-snail", name: "Snail 96 Essence", brand: "COSRX", category: "Skincare", daysLeft: 12, tone: "blue", icon: "S", imageUrl: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=500&q=80", description: "Lightweight hydrating essence with snail mucin.", favourite: true, addedAt: "2026-07-31T08:30:00Z", ingredients: ["Snail secretion filtrate", "Betaine", "Panthenol", "Allantoin"] },
  { id: "rare-blush", name: "Soft Pinch Blush", brand: "Rare Beauty", category: "Makeup", daysLeft: 21, tone: "coral", icon: "R", imageUrl: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=500&q=80", description: "Weightless liquid blush with a soft radiant finish.", favourite: false, addedAt: "2026-07-29T11:00:00Z", ingredients: ["Dimethicone", "Silica", "Iron oxides"] },
  { id: "innisfree-uv", name: "Daily UV Defense", brand: "Innisfree", category: "Suncare", daysLeft: 68, tone: "yellow", icon: "I", imageUrl: "https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=500&q=80", description: "Daily lightweight facial sunscreen.", favourite: true, addedAt: "2026-07-25T09:10:00Z", ingredients: ["Zinc oxide", "Niacinamide", "Green tea extract"] },
  { id: "krave-barrier", name: "Barrier Cream", brand: "KraveBeauty", category: "Skincare", daysLeft: 94, tone: "green", icon: "K", imageUrl: barrierImage, description: "Comforting moisturiser for a compromised skin barrier.", favourite: false, addedAt: "2026-07-22T17:40:00Z", ingredients: ["Water", "Glycerin", "Ceramide NP", "Squalane"] },
  { id: "ouai-mask", name: "Fine Hair Mask", brand: "OUAI", category: "Haircare", daysLeft: 120, tone: "lilac", icon: "O", imageUrl: "https://images.unsplash.com/photo-1526947425960-945c6e72858f?auto=format&fit=crop&w=500&q=80", description: "Light conditioning treatment for fine hair.", favourite: false, addedAt: "2026-07-18T12:00:00Z", ingredients: ["Water", "Shea butter", "Hydrolyzed keratin", "Fragrance"] },
  { id: "necessaire-lotion", name: "The Body Lotion", brand: "Nécessaire", category: "Bodycare", daysLeft: 145, tone: "green", icon: "N", imageUrl: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=500&q=80", description: "Fast-absorbing daily body moisturiser.", favourite: false, addedAt: "2026-07-14T07:50:00Z", ingredients: ["Water", "Niacinamide", "Jojoba oil", "Peptides"] },
];

const knownIngredients = new Map(seedProducts.map((product) => [product.id, product.ingredients]));
const knownBarcodeIngredients = new Map([["8809572890474", ["Water", "Glycerin", "Squalane", "Fragrance"]]]);

function repairMissingKnownIngredients(products: readonly Product[]): { products: Product[]; changed: boolean } {
  let changed = false;
  const repaired = products.map((product) => {
    const ingredients = knownIngredients.get(product.id) ?? (product.barcode ? knownBarcodeIngredients.get(product.barcode) : undefined);
    if (product.ingredients.length > 0 || !ingredients?.length) return product;
    changed = true;
    return { ...product, ingredients: [...ingredients] };
  });
  return { products: repaired, changed };
}

export class LocalProductTrackingService implements ProductTrackingService {
  private readonly storage = new VersionedStorage("shelflife.products.v5", 5, seedProducts.map((product) => ({ ...product, expiresOn: null, openedOn: null, shelfLifeMonths: null, remindOnExpiry: false, remindAfterOpening: false })), isProductList);
  private readonly imageUrls = new Map<string, string>();

  private async migrateImages(products: readonly Product[]): Promise<Product[]> {
    const migrated: Product[] = [];
    for (const product of products) {
      if (!product.imageUrl?.startsWith("data:image/")) { migrated.push(product); continue; }
      try {
        const imageId = `product-image-${product.id}`;
        const blob = await (await fetch(product.imageUrl)).blob();
        await writeDatabaseImage(imageId, blob);
        migrated.push({ ...product, imageId, imageUrl: null });
      } catch {
        migrated.push(product);
      }
    }
    return migrated;
  }

  private async hydrateImages(products: readonly Product[]): Promise<Product[]> {
    return Promise.all(products.map(async (product) => {
      if (!product.imageId || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return product;
      let imageUrl = this.imageUrls.get(product.imageId);
      if (!imageUrl) {
        const blob = await readDatabaseImage(product.imageId);
        if (!blob) return { ...product, imageUrl: null };
        imageUrl = URL.createObjectURL(blob);
        this.imageUrls.set(product.imageId, imageUrl);
      }
      return { ...product, imageUrl };
    }));
  }

  private async migrateLegacy() {
    if (typeof window === "undefined" || await this.storage.exists()) return;
    try {
      const versionFour = JSON.parse(await readDatabaseRecord("shelflife.products.v4") ?? "null") as { data?: unknown } | null;
      if (versionFour && isProductList(versionFour.data)) {
        await this.storage.write(versionFour.data.map((product) => ({ ...product, expiresOn: null, openedOn: null, shelfLifeMonths: null, remindOnExpiry: false, remindAfterOpening: false })));
        return;
      }
      const versionThree = JSON.parse(await readDatabaseRecord("shelflife.products.v3") ?? "null") as { data?: unknown } | null;
      if (versionThree && isProductList(versionThree.data)) {
        await this.storage.write(await this.migrateImages(versionThree.data));
        return;
      }
      const parsed = JSON.parse(await readDatabaseRecord("shelflife.products") ?? "null") as { data?: unknown } | null;
      if (!parsed || !Array.isArray(parsed.data)) return;
      const migrated = parsed.data.filter((item): item is Omit<Product, "ingredients"> => typeof item === "object" && item !== null && "id" in item && "name" in item).map((item) => ({ ...item, ingredients: [] }));
      if (isProductList(migrated)) await this.storage.write(await this.migrateImages(migrated));
    } catch { /* Keep the safe seed shelf when legacy data is malformed. */ }
  }

  async list(): Promise<Result<readonly Product[]>> {
    await this.migrateLegacy();
    const products = await this.storage.read();
    if (!products.ok) return products;
    const ingredientRepair = repairMissingKnownIngredients(products.value);
    let storedProducts = ingredientRepair.products;
    const hasLegacyBarrierImage = storedProducts.some((product) => product.imageUrl === legacyBarrierImage);
    if (ingredientRepair.changed || hasLegacyBarrierImage) {
      const updated = await this.storage.write(storedProducts.map((product) => product.imageUrl === legacyBarrierImage ? { ...product, imageUrl: barrierImage } : product));
      if (!updated.ok) return updated;
      storedProducts = updated.value;
    }
    return ok(await this.hydrateImages(storedProducts));
  }

  async add(input: NewProduct): Promise<Result<Product>> {
    await this.migrateLegacy();
    const name = input.name.trim();
    const brand = input.brand.trim();
    if (!name || !brand || !PRODUCT_CATEGORIES.includes(input.category) || !Number.isFinite(input.daysLeft) || input.daysLeft < 1) return err("validation", "Check the product name, brand, category, and expiry.");
    const existing = await this.storage.read();
    if (!existing.ok) return existing;
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${name}`;
    let imageId: string | undefined;
    if (input.imageBlob) {
      imageId = `product-image-${id}`;
      try { await writeDatabaseImage(imageId, input.imageBlob); }
      catch (cause) { return err("storage", "Your product photo could not be saved on this device.", true, cause); }
    }
    const product: Product = { name, brand, category: input.category, daysLeft: input.daysLeft, expiresOn: input.expiresOn ?? null, openedOn: input.openedOn ?? null, shelfLifeMonths: input.shelfLifeMonths ?? null, remindOnExpiry: input.remindOnExpiry ?? false, remindAfterOpening: input.remindAfterOpening ?? false, barcode: input.barcode, imageId, id, tone: "lilac", icon: brand.slice(0, 1).toUpperCase(), imageUrl: imageId ? null : input.imageUrl ?? null, description: input.description?.trim() || `${input.category} product by ${brand}.`, favourite: false, addedAt: new Date().toISOString(), ingredients: input.ingredients ?? [] };
    const saved = await this.storage.write([product, ...existing.value]);
    return saved.ok ? ok((await this.hydrateImages([product]))[0]) : saved;
  }

  async setFavourite(productId: string, favourite: boolean): Promise<Result<Product>> {
    await this.migrateLegacy();
    const existing = await this.storage.read();
    if (!existing.ok) return existing;
    const product = existing.value.find((item) => item.id === productId);
    if (!product) return err("not_found", "That product is no longer on your shelf.");
    const updated = { ...product, favourite };
    const saved = await this.storage.write(existing.value.map((item) => item.id === productId ? updated : item));
    return saved.ok ? ok((await this.hydrateImages([updated]))[0]) : saved;
  }

  async update(productId: string, changes: Partial<Pick<Product, "openedOn" | "expiresOn" | "shelfLifeMonths" | "remindOnExpiry" | "remindAfterOpening" | "ingredients">>): Promise<Result<Product>> {
    await this.migrateLegacy();
    const current = await this.storage.read();
    if (!current.ok) return current;
    const product = current.value.find((item) => item.id === productId);
    if (!product) return err("not_found", "That product is no longer on your shelf.");
    const updated = { ...product, ...changes };
    const saved = await this.storage.write(current.value.map((item) => item.id === productId ? updated : item));
    return saved.ok ? ok((await this.hydrateImages([updated]))[0]) : saved;
  }
}
