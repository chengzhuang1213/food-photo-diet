import AsyncStorage from "@react-native-async-storage/async-storage";
import { DailyTotals, FoodRecord } from "./types";

const STORAGE_KEY = "food-photo-diet-records-v1";

export function formatDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function getRecords(): Promise<FoodRecord[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveRecord(record: FoodRecord): Promise<void> {
  const records = await getRecords();
  const nextRecords = [record, ...records];
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextRecords));
}

export async function getRecordsByDate(date: string): Promise<FoodRecord[]> {
  const records = await getRecords();
  return records.filter((record) => record.date === date);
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
