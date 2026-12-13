import { Product } from "./models";

export function localDateInputValue(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addMonths(date: string, months: number): string {
  const start = new Date(`${date}T00:00:00`);
  const day = start.getDate();
  start.setDate(1);
  start.setMonth(start.getMonth() + months);
  const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  start.setDate(Math.min(day, lastDay));
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
}

export function productExpiryDate(product: Product): string | null {
  const openedExpiry = product.openedOn && product.shelfLifeMonths ? addMonths(product.openedOn, product.shelfLifeMonths) : null;
  return [product.expiresOn ?? null, openedExpiry].filter((date): date is string => Boolean(date)).sort()[0] ?? null;
}

export function daysUntilProductExpiry(product: Product, today = new Date()): number {
  const expiry = productExpiryDate(product);
  if (!expiry) return product.daysLeft;
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return Math.ceil((new Date(`${expiry}T00:00:00`).getTime() - new Date(`${todayKey}T00:00:00`).getTime()) / 86_400_000);
}
