export type Nutrition = {
  foodName: string;
  estimatedGrams: number;
  calories: number;
  sugarGrams: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  confidence: "low" | "medium" | "high";
};

export type FoodRecord = Nutrition & {
  id: string;
  date: string;
  imageUri: string;
  createdAt: string;
};

export type DailyTotals = {
  calories: number;
  sugarGrams: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
};

export type AnalyzedFood = {
  name: string;
  estimatedGrams: number;
  calories: number;
  sugarGrams: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  confidence: "low" | "medium" | "high";
};

export type FoodAnalysis = {
  foods: AnalyzedFood[];
  total: DailyTotals;
  notes: string;
};
