export type Confidence = "low" | "medium" | "high";

export type AnalyzedFood = {
  name: string;
  estimatedGrams: number;
  calories: number;
  sugarGrams: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  confidence: Confidence;
};

export type FoodAnalysis = {
  foods: AnalyzedFood[];
  total: DailyTotals;
  notes: string;
};

export type FoodRecord = AnalyzedFood & {
  id: string;
  date: string;
  imageDataUrl: string;
  createdAt: string;
  notes: string;
};

export type DailyTotals = {
  calories: number;
  sugarGrams: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
};
