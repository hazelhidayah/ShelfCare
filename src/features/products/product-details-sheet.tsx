"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Download, Pencil } from "lucide-react";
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

export function ProductDetailsSheet({ product, ingredients, onClose, onNotice, onUpdate }: { product: Product; ingredients: IngredientService; onClose: () => void; onNotice: (message: string) => void; onUpdate: (changes: Partial<Pick<Product, "openedOn" | "expiresOn" | "shelfLifeMonths" | "remindOnExpiry" | "remindAfterOpening" | "ingredients">>) => Promise<boolean> }) {
  const [findings, setFindings] = useState<readonly IngredientFinding[] | null>(null);
  const [showIngredientPage, setShowIngredientPage] = useState(false);
  const [editingIngredients, setEditingIngredients] = useState(false);
  const [ingredientDraft, setIngredientDraft] = useState("");
  const [savingIngredients, setSavingIngredients] = useState(false);
  const [showCalendarConsent, setShowCalendarConsent] = useState(false);
  const [calendarMessage, setCalendarMessage] = useState("");
  const requestClose = useSheetClose(onClose, editingIngredients && ingredientDraft !== product.ingredients.join("\n"));
  const draftIngredientCount = ingredientDraft.split("\n").map((item) => item.trim()).filter(Boolean).length;
  const genericDescription = `${product.category} product by ${product.brand}.`;
  const hasGenericDescription = product.description.trim() === genericDescription;
  const analyze = async () => {
    setShowIngredientPage(true);
    setFindings(null);
    if (product.ingredients.length === 0) return;
    const result = await ingredients.analyze(product.ingredients); if (result.ok) { setFindings(result.value); setShowIngredientPage(true); } else onNotice(result.error.message);
  };
  const handoffCalendar = () => {
    downloadCalendarReminder(product);
    setShowCalendarConsent(false);
    setCalendarMessage("Calendar file downloaded. Open it and confirm import in your calendar app.");
  };
  const saveIngredients = async () => {
    const nextIngredients = ingredientDraft.split("\n").map((item) => item.trim()).filter(Boolean);
    setSavingIngredients(true);
    const saved = await onUpdate({ ingredients: nextIngredients });
    if (saved) {
      setEditingIngredients(false);
      if (nextIngredients.length) {
        const result = await ingredients.analyze(nextIngredients);
        setFindings(result.ok ? result.value : null);
      } else setFindings(null);
    }
    setSavingIngredients(false);
  };
  return <div className="modal-layer" role="dialog" aria-modal="true" aria-label={`${product.name} details`}><button className="modal-backdrop" onClick={requestClose} aria-label="Close product details" />
    <section className="bottom-sheet detail-sheet"><div className="sheet-handle" /><SheetCloseButton onClose={requestClose} label={showIngredientPage ? "Close ingredient notes" : "Close product details"} />{showIngredientPage ? <div className="ingredient-page"><button type="button" className="ingredient-back-button" onClick={() => setShowIngredientPage(false)}><ArrowLeft size={18} aria-hidden="true" />Back to product</button><h2>Ingredient notes</h2><p className="ingredient-page-subtitle">{product.name} · {product.brand}</p><section className="ingredient-list-editor"><div className="ingredient-list-editor-heading"><div><span className="card-kicker">INGREDIENT LIST</span><p>{product.ingredients.length ? `${product.ingredients.length} ingredients saved` : "No ingredient list saved yet"}</p></div><button type="button" className="ingredient-edit-button" onClick={() => { setIngredientDraft(product.ingredients.join("\n")); setEditingIngredients(true); }}><Pencil size={15} aria-hidden="true" />{product.ingredients.length ? "Edit list" : "Add list"}</button></div>{editingIngredients && <div className="ingredient-editor-form"><label htmlFor="product-ingredients">Ingredients, one per line</label><textarea id="product-ingredients" value={ingredientDraft} onChange={(event) => setIngredientDraft(event.target.value)} placeholder={"Water\nGlycerin\nNiacinamide"} rows={6} /><small aria-live="polite">{draftIngredientCount} {draftIngredientCount === 1 ? "ingredient" : "ingredients"} in this list. Save to update the ingredient notes.</small><div className="ingredient-editor-actions"><button type="button" className="ingredient-editor-cancel" onClick={() => setEditingIngredients(false)} disabled={savingIngredients}>Cancel</button><button type="button" className="ingredient-editor-save" onClick={() => void saveIngredients()} disabled={savingIngredients}>{savingIngredients ? "Saving…" : "Save ingredients"}</button></div></div>}</section>{!product.ingredients.length && <p className="ingredient-empty-state">Add the ingredient list from the product packaging to see its notes here.</p>}{findings && <section id="ingredient-results" className="ingredient-results" aria-label="Ingredient notes"><header className="ingredient-results-header"><span className="ingredient-results-kicker">PRODUCT NOTES</span><h3>Ingredient overview</h3><p>General notes for the ingredients saved with this product.</p><div className="ingredient-results-summary"><span><strong>{findings.length}</strong> ingredients listed</span><span><strong>{findings.filter((item) => item.level === "watch").length}</strong> notes to review</span></div></header><div className="ingredient-results-list">{findings.map((item, index) => <article key={`${item.ingredient}-${index}`} className={`ingredient-note ${item.level}`}><span className="ingredient-note-index">{String(index + 1).padStart(2, "0")}</span><div className="ingredient-note-copy"><div className="ingredient-note-title"><strong>{item.ingredient}</strong><span className="ingredient-note-badge">{item.level === "watch" ? "Worth noting" : "General note"}</span></div><p>{item.reason}</p></div></article>)}</div><small className="ingredient-results-footnote">These general notes are a starting point, not a personalized safety assessment.</small></section>}</div> : <>
      <h2>{product.name}</h2><p className="detail-meta">{product.brand} · {product.category}{hasGenericDescription ? ` · ${product.description.trim().replace(/\.$/, "")}` : ""}</p>{!hasGenericDescription && product.description.trim() && <p className="detail-description">{product.description}</p>}
      <div className="product-life-panel"><label>Printed expiry date<input type="date" value={product.expiresOn ?? ""} onChange={(event) => void onUpdate({ expiresOn: event.target.value || null })} /></label><label>Use within after opening (months)<input type="number" min="1" max="60" value={product.shelfLifeMonths ?? ""} onChange={(event) => void onUpdate({ shelfLifeMonths: Number(event.target.value) || null })} /></label><div className="opened-on-row"><label>Opened on<input type="date" value={product.openedOn ?? ""} onChange={(event) => void onUpdate({ openedOn: event.target.value || null })} /></label><button type="button" className="scan-button mark-opened-button" onClick={() => void onUpdate({ openedOn: localDateInputValue() })}>Mark opened today</button></div><p className="opened-life-date">{product.openedOn ? `Use-after-opening date: ${product.shelfLifeMonths ? addMonths(product.openedOn, product.shelfLifeMonths) : "set shelf life above"}.` : "Not opened yet."}</p><label className="reminder-choice"><input type="checkbox" checked={product.remindOnExpiry ?? false} onChange={(event) => void onUpdate({ remindOnExpiry: event.target.checked })} disabled={!product.expiresOn} /> Remind me on the printed expiry date</label><label className="reminder-choice"><input type="checkbox" checked={product.remindAfterOpening ?? false} onChange={(event) => void onUpdate({ remindAfterOpening: event.target.checked })} disabled={!product.openedOn || !product.shelfLifeMonths} /> Remind me when opened shelf life ends</label><button type="button" className="scan-button calendar-download-button" disabled={!((product.remindOnExpiry && product.expiresOn) || (product.remindAfterOpening && product.openedOn && product.shelfLifeMonths))} onClick={() => { setCalendarMessage(""); setShowCalendarConsent(true); }}><Download size={16} aria-hidden="true" />Add reminders to calendar</button>{showCalendarConsent && <div className="calendar-consent" role="group" aria-label="Confirm calendar reminder file"><p>ShelfCare will download a calendar file for the selected dates. You choose whether to import it; ShelfCare won’t access your calendar.</p><button type="button" className="scan-button calendar-confirm-button" onClick={handoffCalendar}>Download calendar file</button><button type="button" className="calendar-cancel-button" onClick={() => setShowCalendarConsent(false)}>Cancel</button></div>}{calendarMessage && <small className="calendar-status" role="status">{calendarMessage}</small>}<small className="calendar-note">Calendar alerts are handled by your calendar app after you import the file. ShelfCare does not access your calendar directly.</small></div>
      <div className="detail-actions"><button onClick={() => void analyze()}><span>View ingredient notes</span><ArrowRight size={18} aria-hidden="true" /></button></div>
      </>}</section></div>;
}
