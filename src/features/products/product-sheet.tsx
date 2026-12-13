"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { BarcodeMatch, NewProduct, PRODUCT_CATEGORIES } from "@/src/domain/models";
import Image from "next/image";
import { SheetCloseButton, useSheetClose } from "@/src/ui/sheet-controls";
import { prepareImageBlob } from "@/src/platform/image-file";

export function ProductSheet({ prefill, onClose, onAdd, onScan }: { prefill: BarcodeMatch | null; onClose: () => void; onAdd: (product: NewProduct) => Promise<void>; onScan: () => void }) {
  const [imageUrl, setImageUrl] = useState<string | null>(prefill?.imageUrl ?? null);
  const [imageBlob, setImageBlob] = useState<Blob | null>(null);
  const [dirty, setDirty] = useState(false);
  const [imageError, setImageError] = useState("");
  const [processingImage, setProcessingImage] = useState(false);
  const requestClose = useSheetClose(onClose, dirty);
  const blobPreviewUrl = useMemo(() => imageBlob ? URL.createObjectURL(imageBlob) : null, [imageBlob]);
  useEffect(() => () => { if (blobPreviewUrl) URL.revokeObjectURL(blobPreviewUrl); }, [blobPreviewUrl]);
  const previewUrl = blobPreviewUrl ?? imageUrl;
  const switchToBarcode = () => {
    if (dirty && !window.confirm("Discard these product details and enter a barcode instead?")) return;
    onScan();
  };
  const loadImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setProcessingImage(true);
    setImageError("");
    try {
      setImageBlob(await prepareImageBlob(file, { maxBytes: 10 * 1024 * 1024, maxDimension: 1024 }));
      setImageUrl(null);
      setDirty(true);
    } catch (cause) {
      setImageError(cause instanceof Error ? cause.message : "This image could not be prepared.");
    } finally {
      setProcessingImage(false);
    }
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await onAdd({
      name: String(form.get("name") ?? ""), brand: String(form.get("brand") ?? ""),
      category: String(form.get("category")) as NewProduct["category"], daysLeft: form.get("expiresOn") ? Math.max(1, Math.ceil((new Date(`${String(form.get("expiresOn"))}T00:00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000)) : 3650,
      expiresOn: String(form.get("expiresOn") ?? "") || null,
      shelfLifeMonths: Number(form.get("shelfLifeMonths")) || null,
      openedOn: String(form.get("openedOn") ?? "") || null,
      remindOnExpiry: form.get("remindOnExpiry") === "on",
      remindAfterOpening: form.get("remindAfterOpening") === "on",
      barcode: prefill?.barcode, imageBlob, imageUrl, description: String(form.get("description") ?? ""), ingredients: prefill?.ingredients ?? [],
    });
  };
  return <div className="modal-layer" role="dialog" aria-modal="true" aria-label="Add a product">
    <button className="modal-backdrop" onClick={requestClose} aria-label="Close product form" />
    <section className="bottom-sheet"><div className="sheet-handle" /><SheetCloseButton onClose={requestClose} label="Close product form" /><form onSubmit={submit} onChange={() => setDirty(true)}>
      <h2>{prefill ? "Review product details" : "Add to your shelf"}</h2><p>{prefill ? "Check the match before saving it to your shelf." : "Add the details that help you track freshness and routines."}</p>
      <div className="product-image-input">{previewUrl ? <Image src={previewUrl} alt="Product preview" width={76} height={76} unoptimized /> : <span>Product image</span>}<label><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void loadImage(event)} disabled={processingImage} />{processingImage ? "Preparing photo…" : previewUrl ? "Change photo" : "Upload photo"}</label></div>
      {imageError && <p className="inline-error" role="alert">{imageError}</p>}
      <label>Product name<input required name="name" defaultValue={prefill?.name} placeholder="e.g. Water Sleeping Mask" /></label>
      <label>Brand<input required name="brand" defaultValue={prefill?.brand} placeholder="e.g. Laneige" /></label>
      <label>Description<textarea name="description" rows={2} defaultValue={prefill?.description ?? ""} placeholder="Texture, finish, purpose…" /></label>
      <div className="form-row"><label>Category<select name="category" defaultValue={prefill?.category}>{PRODUCT_CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label><label>Expiry date<input name="expiresOn" type="date" /></label></div>
      <div className="form-row"><label>Shelf life after opening (months)<input name="shelfLifeMonths" type="number" min="1" max="60" placeholder="e.g. 6" /></label><label>Opened on<input name="openedOn" type="date" /></label></div>
      <label className="reminder-choice"><input name="remindOnExpiry" type="checkbox" /> Add expiry reminder to my calendar</label>
      <label className="reminder-choice"><input name="remindAfterOpening" type="checkbox" /> Remind me when opened shelf life ends</label>
      <div className="sheet-actions"><button type="button" className="scan-button" onClick={switchToBarcode}>Enter barcode instead</button><button className="primary-button" type="submit" disabled={processingImage}>Add product</button></div>
    </form></section>
  </div>;
}
