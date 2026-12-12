"use client";

import { Download, HardDrive } from "lucide-react";
import { SheetCloseButton, useSheetClose } from "@/src/ui/sheet-controls";

export function AccountSheet({ onClose, onExport }: { onClose: () => void; onExport: () => Promise<void> | void }) {
  const requestClose = useSheetClose(onClose);

  return <div className="modal-layer" role="dialog" aria-modal="true" aria-label="Data and backup settings"><button className="modal-backdrop" onClick={requestClose} aria-label="Close data and backup settings" />
    <section className="bottom-sheet account-sheet">
      <div className="sheet-handle" />
      <div className="sheet-title"><div><h2>Saved on this device</h2></div><SheetCloseButton onClose={requestClose} label="Close data and backup settings" /></div>
      <section className="account-status local">
        <span><HardDrive aria-hidden="true" /></span>
        <div><strong>Browser-only storage</strong><p>Your ShelfCare data stays in this browser. It is not uploaded or shared between devices.</p></div>
      </section>
      <button className="export-data-button" onClick={() => void onExport()}><Download aria-hidden="true" /><span><strong>Export my ShelfCare data</strong><small>Download a portable JSON backup</small></span><span aria-hidden="true">›</span></button>
      <p className="export-note">The export includes only ShelfCare information saved in this browser.</p>
    </section>
  </div>;
}
