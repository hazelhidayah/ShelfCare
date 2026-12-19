import { listDatabaseImages, listShelfCareRecords } from "@/src/platform/shelfcare-database";

async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return `data:${blob.type || "application/octet-stream"};base64,${window.btoa(binary)}`;
}

export async function exportShelfCareData(): Promise<number> {
  const data: Record<string, unknown> = {};
  const records = await listShelfCareRecords();
  for (const [key, raw] of Object.entries(records)) {
    // Device push credentials are local-only and must never be copied into a backup.
    if (key.startsWith("shelflife.push.")) continue;
    try { data[key] = JSON.parse(raw); } catch { data[key] = raw; }
  }

  const images = Object.fromEntries(await Promise.all((await listDatabaseImages()).map(async ({ id, blob }) => [id, await blobToDataUrl(blob)])));
  const backup = { app: "ShelfCare", exportedAt: new Date().toISOString(), formatVersion: 2, data, images };
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `shelfcare-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  return Object.keys(data).length;
}
