"use client";

import { useState } from "react";
import { IngredientFinding, Product } from "@/src/domain/models";
import { IngredientService } from "@/src/services/contracts";
import { SheetCloseButton, useSheetClose } from "@/src/ui/sheet-controls";
import { addMonths, localDateInputValue } from "@/src/domain/product-life";

function downloadCalendarReminder(product: Product) {
  const dates = [
    product.remindOnExpiry && product.expiresOn ? { date: product.expiresOn, title: `${product.name} printed expiry` } : null,
    product.remindAfterOpening && product.openedOn && product.shelfLifeMonths ? { date: addMonths(product.openedOn, product.shelfLifeMonths), title: `${product.name} use-after-opening date` } : null,
  ].filter((entry): entry is { date: string; title: string } => Boolean(entry));
  if (!dates.length) return;
  const escape = (value: string) => value.replaceAll("\\", "\\\\").replaceAll(",", "\\,").replaceAll(";", "\\;").replaceAll("\n", "\\n");
  const events = dates.map(({ date, title }, index) => `BEGIN:VEVENT\r\nUID:${product.id}-${index}@shelfcare\r\nDTSTAMP:${new Date().toISOString().replaceAll(/[-:]/g, "").replace(/\.\d{3}/, "")}\r\nDTSTART;VALUE=DATE:${date.replaceAll("-", "")}\r\nSUMMARY:${escape(title)}\r\nDESCRIPTION:${escape(`Check ${product.brand} ${product.name}. Reminder created with ShelfCare.`)}\r\nBEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:${escape(title)}\r\nTRIGGER:-PT15H\r\nEND:VALARM\r\nEND:VEVENT`).join("\r\n");
  const blob = new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//ShelfCare//Expiry reminders//EN\r\nCALSCALE:GREGORIAN\r\n${events}\r\nEND:VCALENDAR\r\n`], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href = url; link.download = `${product.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-reminders.ics`; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ProductDetailsSheet({ product, ingredients, onClose, onNotice, onUpdate }: { product: Product; ingredients: IngredientService; onClose: () => void; onNotice: (message: string) => void; onUpdate: (changes: Partial<Pick<Product, "openedOn" | "expiresOn" | "shelfLifeMonths" | "remindOnExpiry" | "remindAfterOpening">>) => Promise<void> }) {
  const [findings, setFindings] = useState<readonly IngredientFinding[] | null>(null);
  const [calendarConsent, setCalendarConsent] = useState(false);
  const [calendarMessage, setCalendarMessage] = useState("");
  const requestClose = useSheetClose(onClose);
  const analyze = async () => {
    if (product.ingredients.length === 0) { onNotice("No ingredient list is saved for this product yet"); return; }
    const result = await ingredients.analyze(product.ingredients); if (result.ok) setFindings(result.value); else onNotice(result.error.message);
  };
  const handoffCalendar = () => {
    if (!calendarConsent) { setCalendarMessage("Please confirm before ShelfCare creates and downloads a calendar reminder file."); return; }
    downloadCalendarReminder(product);
    setCalendarConsent(false);
    setCalendarMessage("Calendar file downloaded. Open it and confirm import in your calendar app.");
  };
  return <div className="modal-layer" role="dialog" aria-modal="true" aria-label={`${product.name} details`}><button className="modal-backdrop" onClick={requestClose} aria-label="Close product details" />
    <section className="bottom-sheet detail-sheet"><div className="sheet-handle" /><SheetCloseButton onClose={requestClose} label="Close product details" /><h2>{product.name}</h2><p>{product.brand} · {product.category}</p><p className="detail-description">{product.description}</p>
      <div className="product-life-panel"><strong>Product life</strong><label>Printed expiry date<input type="date" value={product.expiresOn ?? ""} onChange={(event) => void onUpdate({ expiresOn: event.target.value || null })} /></label><label>Use within after opening (months)<input type="number" min="1" max="60" value={product.shelfLifeMonths ?? ""} onChange={(event) => void onUpdate({ shelfLifeMonths: Number(event.target.value) || null })} /></label><label>Opened on<input type="date" value={product.openedOn ?? ""} onChange={(event) => void onUpdate({ openedOn: event.target.value || null })} /></label><button type="button" className="scan-button" onClick={() => void onUpdate({ openedOn: localDateInputValue() })}>Mark opened today</button><p>{product.openedOn ? `Use-after-opening date: ${product.shelfLifeMonths ? addMonths(product.openedOn, product.shelfLifeMonths) : "set shelf life above"}.` : "Not opened yet."}</p><label className="reminder-choice"><input type="checkbox" checked={product.remindOnExpiry ?? false} onChange={(event) => void onUpdate({ remindOnExpiry: event.target.checked })} disabled={!product.expiresOn} /> Reminder for printed expiry</label><label className="reminder-choice"><input type="checkbox" checked={product.remindAfterOpening ?? false} onChange={(event) => void onUpdate({ remindAfterOpening: event.target.checked })} disabled={!product.openedOn || !product.shelfLifeMonths} /> Reminder for opened shelf life</label><label className="reminder-choice"><input type="checkbox" checked={calendarConsent} onChange={(event) => setCalendarConsent(event.target.checked)} /> I agree to create and download a calendar file for importing into my calendar app</label><button type="button" className="scan-button" disabled={!((product.remindOnExpiry && product.expiresOn) || (product.remindAfterOpening && product.openedOn && product.shelfLifeMonths))} onClick={handoffCalendar}>Download calendar reminder</button>{calendarMessage && <small role="status">{calendarMessage}</small>}<small>ShelfCare does not access your calendar directly. You choose whether to import the downloaded file. Calendar alerts are managed by your calendar app.</small></div>
      <div className="detail-actions"><button onClick={analyze}>Review ingredients</button></div>
      {findings && <div className="ingredient-results"><h3>Ingredient notes</h3>{findings.map((item) => <div key={item.ingredient} className={item.level}><strong>{item.ingredient}</strong><small>{item.reason}</small></div>)}</div>}
    </section></div>;
}
