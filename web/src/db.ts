import { DailyTotals, FoodRecord } from "./types";

const DB_NAME = "diet-photo-log";
const DB_VERSION = 1;
const STORE_NAME = "records";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
      store.createIndex("date", "date", { unique: false });
      store.createIndex("createdAt", "createdAt", { unique: false });
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveRecord(record: FoodRecord): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getRecords(): Promise<FoodRecord[]> {
  const db = await openDatabase();
  const records = await new Promise<FoodRecord[]>((resolve, reject) => {
    const request = db.transaction(STORE_NAME).objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result as FoodRecord[]);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getRecordsByDate(date: string): Promise<FoodRecord[]> {
  const db = await openDatabase();
  const records = await new Promise<FoodRecord[]>((resolve, reject) => {
    const request = db
      .transaction(STORE_NAME)
      .objectStore(STORE_NAME)
      .index("date")
      .getAll(date);
    request.onsuccess = () => resolve(request.result as FoodRecord[]);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getAvailableDates(): Promise<string[]> {
  const records = await getRecords();
  return Array.from(new Set(records.map((record) => record.date))).sort((a, b) =>
    b.localeCompare(a)
  );
}

export function calculateTotals(records: FoodRecord[]): DailyTotals {
  return records.reduce(
    (totals, record) => ({
      calories: totals.calories + record.calories,
      sugarGrams: totals.sugarGrams + record.sugarGrams,
      proteinGrams: totals.proteinGrams + record.proteinGrams,
      carbsGrams: totals.carbsGrams + record.carbsGrams,
      fatGrams: totals.fatGrams + record.fatGrams
    }),
    { calories: 0, sugarGrams: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0 }
  );
}

export function formatDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
