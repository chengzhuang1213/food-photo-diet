import { Nutrition } from "./types";

const mockFoods: Nutrition[] = [
  {
    foodName: "Chicken breast salad",
    estimatedGrams: 320,
    calories: 385,
    sugarGrams: 7,
    proteinGrams: 38,
    carbsGrams: 24,
    fatGrams: 14,
    confidence: "medium"
  },
  {
    foodName: "Tomato beef rice",
    estimatedGrams: 420,
    calories: 610,
    sugarGrams: 9,
    proteinGrams: 31,
    carbsGrams: 78,
    fatGrams: 18,
    confidence: "medium"
  },
  {
    foodName: "Yogurt fruit bowl",
    estimatedGrams: 280,
    calories: 295,
    sugarGrams: 28,
    proteinGrams: 16,
    carbsGrams: 42,
    fatGrams: 7,
    confidence: "medium"
  }
];

export async function mockAnalyzeFoodImage(imageUri: string): Promise<Nutrition> {
  await new Promise((resolve) => setTimeout(resolve, 800));
  const index = Math.abs(imageUri.length) % mockFoods.length;
  return mockFoods[index];
}
