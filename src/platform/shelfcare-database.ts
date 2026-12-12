export const SHELFCARE_STORAGE_PREFIX = "shelflife.";

const DATABASE_NAME = "shelfcare";
const DATABASE_VERSION = 2;
const RECORD_STORE = "records";
const IMAGE_STORE = "images";
const LOCAL_STORAGE_MIGRATION_KEY = "__meta.local-storage-migrated.v1";

type StoredRecord = Readonly<{ key: string; value: string }>;
type StoredImage = Readonly<{ id: string; blob: Blob }>;
type DatabaseMigration = (database: IDBDatabase) => void;

const DATABASE_MIGRATIONS: Readonly<Record<number, DatabaseMigration>> = {
  1: (database) => {
    if (!database.objectStoreNames.contains(RECORD_STORE)) database.createObjectStore(RECORD_STORE, { keyPath: "key" });
  },
  2: (database) => {
    if (!database.objectStoreNames.contains(IMAGE_STORE)) database.createObjectStore(IMAGE_STORE, { keyPath: "id" });
  },
};

let databasePromise: Promise<IDBDatabase> | null = null;
let migrationPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  databasePromise ??= new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = (event) => {
      const oldVersion = (event as IDBVersionChangeEvent).oldVersion;
      for (let version = oldVersion + 1; version <= DATABASE_VERSION; version += 1) {
        DATABASE_MIGRATIONS[version]?.(request.result);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("ShelfCare database could not be opened."));
    request.onblocked = () => reject(new Error("ShelfCare database upgrade was blocked."));
  });
  return databasePromise;
}

function completeTransaction(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("ShelfCare database transaction failed."));
    transaction.onabort = () => reject(transaction.error ?? new Error("ShelfCare database transaction was cancelled."));
  });
}

async function migrateLocalStorage(database: IDBDatabase): Promise<IDBDatabase> {
  const existingMarker = await new Promise<StoredRecord | undefined>((resolve, reject) => {
    const transaction = database.transaction(RECORD_STORE, "readonly");
    const request = transaction.objectStore(RECORD_STORE).get(LOCAL_STORAGE_MIGRATION_KEY);
    request.onsuccess = () => resolve(request.result as StoredRecord | undefined);
    request.onerror = () => reject(request.error ?? new Error("ShelfCare migration state could not be read."));
  });
  if (existingMarker) return database;

  const legacyEntries: StoredRecord[] = [];
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key?.startsWith(SHELFCARE_STORAGE_PREFIX)) continue;
    const value = window.localStorage.getItem(key);
    if (value !== null) legacyEntries.push({ key, value });
  }

  const transaction = database.transaction(RECORD_STORE, "readwrite");
  const store = transaction.objectStore(RECORD_STORE);
  for (const record of legacyEntries) store.put(record);
  store.put({ key: LOCAL_STORAGE_MIGRATION_KEY, value: new Date().toISOString() });
  await completeTransaction(transaction);

  for (const record of legacyEntries) window.localStorage.removeItem(record.key);
  return database;
}

async function readyDatabase(): Promise<IDBDatabase> {
  migrationPromise ??= openDatabase().then(migrateLocalStorage);
  return migrationPromise;
}

export async function readDatabaseRecord(key: string): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const database = await readyDatabase();
    const fallbackValue = window.localStorage.getItem(key);
    if (fallbackValue !== null) return fallbackValue;
    return await new Promise<string | null>((resolve, reject) => {
      const transaction = database.transaction(RECORD_STORE, "readonly");
      const request = transaction.objectStore(RECORD_STORE).get(key);
      request.onsuccess = () => resolve((request.result as StoredRecord | undefined)?.value ?? null);
      request.onerror = () => reject(request.error ?? new Error("ShelfCare data could not be read."));
    });
  } catch {
    return window.localStorage.getItem(key);
  }
}

export async function writeDatabaseRecord(key: string, value: string): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const database = await readyDatabase();
    const transaction = database.transaction(RECORD_STORE, "readwrite");
    transaction.objectStore(RECORD_STORE).put({ key, value });
    await completeTransaction(transaction);
    window.localStorage.removeItem(key);
  } catch {
    window.localStorage.setItem(key, value);
  }
}

export async function listShelfCareRecords(): Promise<Record<string, string>> {
  if (typeof window === "undefined") return {};
  const fallbackRecords: Record<string, string> = {};
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key?.startsWith(SHELFCARE_STORAGE_PREFIX)) continue;
    const value = window.localStorage.getItem(key);
    if (value !== null) fallbackRecords[key] = value;
  }
  try {
    const database = await readyDatabase();
    const records = await new Promise<StoredRecord[]>((resolve, reject) => {
      const transaction = database.transaction(RECORD_STORE, "readonly");
      const request = transaction.objectStore(RECORD_STORE).getAll();
      request.onsuccess = () => resolve(request.result as StoredRecord[]);
      request.onerror = () => reject(request.error ?? new Error("ShelfCare records could not be listed."));
    });
    return {
      ...Object.fromEntries(records.filter(({ key }) => key.startsWith(SHELFCARE_STORAGE_PREFIX)).map(({ key, value }) => [key, value])),
      ...fallbackRecords,
    };
  } catch {
    return fallbackRecords;
  }
}

export async function writeDatabaseImage(id: string, blob: Blob): Promise<void> {
  if (typeof window === "undefined") throw new Error("Product images can only be saved in the browser.");
  const database = await readyDatabase();
  const transaction = database.transaction(IMAGE_STORE, "readwrite");
  transaction.objectStore(IMAGE_STORE).put({ id, blob } satisfies StoredImage);
  await completeTransaction(transaction);
}

export async function readDatabaseImage(id: string): Promise<Blob | null> {
  if (typeof window === "undefined") return null;
  try {
    const database = await readyDatabase();
    return await new Promise<Blob | null>((resolve, reject) => {
      const request = database.transaction(IMAGE_STORE, "readonly").objectStore(IMAGE_STORE).get(id);
      request.onsuccess = () => {
        const value = request.result as StoredImage | undefined;
        resolve(value?.blob instanceof Blob ? value.blob : null);
      };
      request.onerror = () => reject(request.error ?? new Error("ShelfCare image could not be read."));
    });
  } catch {
    return null;
  }
}

export async function listDatabaseImages(): Promise<readonly StoredImage[]> {
  if (typeof window === "undefined") return [];
  try {
    const database = await readyDatabase();
    return await new Promise<StoredImage[]>((resolve, reject) => {
      const request = database.transaction(IMAGE_STORE, "readonly").objectStore(IMAGE_STORE).getAll();
      request.onsuccess = () => resolve((request.result as StoredImage[]).filter((image) => image.blob instanceof Blob));
      request.onerror = () => reject(request.error ?? new Error("ShelfCare images could not be listed."));
    });
  } catch {
    return [];
  }
}
