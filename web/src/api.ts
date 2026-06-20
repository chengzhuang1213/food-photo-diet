import { FoodAnalysis } from "./types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

export async function analyzeFoodImage(file: File): Promise<FoodAnalysis> {
  const dataUrl = await fileToDataUrl(file);
  const imageBase64 = dataUrl.split(",")[1];

  if (!imageBase64) {
    throw new Error("Could not read image data.");
  }

  const response = await fetch(`${API_BASE_URL}/api/analyze-food`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      imageBase64,
      mimeType: file.type || "image/jpeg"
    })
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error ?? "Food analysis failed.");
  }

  return payload as FoodAnalysis;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
