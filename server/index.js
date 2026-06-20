import cors from "cors";
import "dotenv/config";
import express from "express";

const app = express();
const port = Number(process.env.PORT ?? 3001);
const model = process.env.OPENAI_MODEL ?? "gpt-5.5";

app.use(cors());
app.use(express.json({ limit: "15mb" }));

app.get("/health", (_request, response) => {
  response.json({ ok: true });
});

app.post("/analyze-food", analyzeFoodRoute);
app.post("/api/analyze-food", analyzeFoodRoute);

async function analyzeFoodRoute(request, response) {
  try {
    const { imageBase64, mimeType = "image/jpeg" } = request.body ?? {};
    if (!imageBase64 || typeof imageBase64 !== "string") {
      return response.status(400).json({ error: "imageBase64 is required." });
    }
    if (!process.env.OPENAI_API_KEY) {
      return response.status(500).json({ error: "OPENAI_API_KEY is not configured." });
    }

    const analysis = await analyzeFoodImage({ imageBase64, mimeType });
    return response.json(analysis);
  } catch (error) {
    console.error(error);
    const message = error instanceof Error ? error.message : "Food analysis failed.";
    return response.status(500).json({ error: message });
  }
}

async function analyzeFoodImage({ imageBase64, mimeType }) {
  const openAIResponse = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text:
                "Analyze this food photo for a weight-loss diet log. Estimate visible edible items only. Return grams and nutrients as numbers. If uncertain, lower confidence and explain briefly in notes."
            },
            {
              type: "input_image",
              image_url: `data:${sanitizeMimeType(mimeType)};base64,${imageBase64}`,
              detail: "low"
            }
          ]
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "food_nutrition_analysis",
          strict: true,
          schema: foodAnalysisSchema
        }
      }
    })
  });

  const payload = await openAIResponse.json();
  if (!openAIResponse.ok) {
    const message = payload?.error?.message ?? "OpenAI Responses API request failed.";
    throw new Error(message);
  }

  const outputText = extractOutputText(payload);
  if (typeof outputText !== "string") {
    throw new Error("OpenAI response did not include output_text.");
  }

  return normalizeAnalysis(JSON.parse(outputText));
}

const foodAnalysisSchema = {
  type: "object",
  additionalProperties: false,
  required: ["foods", "total", "notes"],
  properties: {
    foods: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "name",
          "estimatedGrams",
          "calories",
          "sugarGrams",
          "proteinGrams",
          "carbsGrams",
          "fatGrams",
          "confidence"
        ],
        properties: {
          name: { type: "string" },
          estimatedGrams: { type: "number" },
          calories: { type: "number" },
          sugarGrams: { type: "number" },
          proteinGrams: { type: "number" },
          carbsGrams: { type: "number" },
          fatGrams: { type: "number" },
          confidence: { type: "string", enum: ["low", "medium", "high"] }
        }
      }
    },
    total: {
      type: "object",
      additionalProperties: false,
      required: ["calories", "sugarGrams", "proteinGrams", "carbsGrams", "fatGrams"],
      properties: {
        calories: { type: "number" },
        sugarGrams: { type: "number" },
        proteinGrams: { type: "number" },
        carbsGrams: { type: "number" },
        fatGrams: { type: "number" }
      }
    },
    notes: { type: "string" }
  }
};

function normalizeAnalysis(analysis) {
  const foods = analysis.foods.map((food) => ({
    name: String(food.name),
    estimatedGrams: round(food.estimatedGrams),
    calories: round(food.calories),
    sugarGrams: round(food.sugarGrams),
    proteinGrams: round(food.proteinGrams),
    carbsGrams: round(food.carbsGrams),
    fatGrams: round(food.fatGrams),
    confidence: food.confidence
  }));

  return {
    foods,
    total: {
      calories: round(analysis.total.calories),
      sugarGrams: round(analysis.total.sugarGrams),
      proteinGrams: round(analysis.total.proteinGrams),
      carbsGrams: round(analysis.total.carbsGrams),
      fatGrams: round(analysis.total.fatGrams)
    },
    notes: String(analysis.notes)
  };
}

function round(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(number * 10) / 10 : 0;
}

function sanitizeMimeType(value) {
  return /^image\/(jpeg|jpg|png|webp)$/i.test(value) ? value : "image/jpeg";
}

function extractOutputText(payload) {
  if (typeof payload.output_text === "string") {
    return payload.output_text;
  }

  const parts = [];
  for (const item of payload.output ?? []) {
    for (const content of item.content ?? []) {
      if (content.type === "output_text" && typeof content.text === "string") {
        parts.push(content.text);
      }
    }
  }
  return parts.length > 0 ? parts.join("") : undefined;
}

app.listen(port, "0.0.0.0", () => {
  console.log(`Food analysis API running on http://localhost:${port}`);
});
