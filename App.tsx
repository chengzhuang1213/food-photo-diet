import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import {
  calculateTotals,
  formatDateKey,
  getAvailableDates,
  getRecordsByDate,
  saveRecord
} from "./src/storage";
import { AnalyzedFood, FoodAnalysis, FoodRecord, Nutrition } from "./src/types";

const API_BASE_URL = "http://localhost:3001";

type Tab = "today" | "history";
type EditableNutrition = Record<keyof Nutrition, string>;

const blankForm: EditableNutrition = {
  foodName: "",
  estimatedGrams: "",
  calories: "",
  sugarGrams: "",
  proteinGrams: "",
  carbsGrams: "",
  fatGrams: "",
  confidence: "medium"
};

const numberFields: Array<keyof Nutrition> = [
  "estimatedGrams",
  "calories",
  "sugarGrams",
  "proteinGrams",
  "carbsGrams",
  "fatGrams"
];

const fieldLabels: Record<keyof Nutrition, string> = {
  foodName: "Food name",
  estimatedGrams: "Estimated grams",
  calories: "Calories",
  sugarGrams: "Sugar g",
  proteinGrams: "Protein g",
  carbsGrams: "Carbs g",
  fatGrams: "Fat g",
  confidence: "Confidence"
};

export default function App() {
  const today = useMemo(() => formatDateKey(), []);
  const [tab, setTab] = useState<Tab>("today");
  const [todayRecords, setTodayRecords] = useState<FoodRecord[]>([]);
  const [historyRecords, setHistoryRecords] = useState<FoodRecord[]>([]);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState(today);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [form, setForm] = useState<EditableNutrition>(blankForm);
  const [analysisNotes, setAnalysisNotes] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const loadToday = useCallback(async () => {
    setTodayRecords(await getRecordsByDate(today));
  }, [today]);

  const loadHistory = useCallback(async (date: string) => {
    const [dates, records] = await Promise.all([
      getAvailableDates(),
      getRecordsByDate(date)
    ]);
    setAvailableDates(dates);
    setHistoryRecords(records);
  }, []);

  useEffect(() => {
    loadToday();
    loadHistory(selectedDate);
  }, [loadHistory, loadToday, selectedDate]);

  const todayTotals = useMemo(() => calculateTotals(todayRecords), [todayRecords]);
  const historyTotals = useMemo(
    () => calculateTotals(historyRecords),
    [historyRecords]
  );

  async function pickImage() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Photo permission required", "Allow photo access and try again.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.85
    });

    if (result.canceled || !result.assets[0]?.uri) {
      return;
    }

    const asset = result.assets[0];
    setImageUri(asset.uri);
    setAnalysisNotes("");
    await analyzeImage(asset.uri, asset.mimeType ?? inferMimeType(asset.uri));
  }

  async function analyzeImage(uri: string, mimeType: string) {
    setIsAnalyzing(true);
    try {
      const imageBase64 = await new File(uri).base64();
      const response = await fetch(`${API_BASE_URL}/analyze-food`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64, mimeType })
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? "Analysis failed.");
      }

      const analysis = payload as FoodAnalysis;
      const firstFood = analysis.foods[0];
      if (!firstFood) {
        throw new Error("No food was detected. Try another photo.");
      }
      setForm(foodToForm(firstFood));
      setAnalysisNotes(analysis.notes);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Cannot reach API server.";
      Alert.alert("Analysis failed", `${message}\n\nYou can still edit fields manually.`);
      setForm(blankForm);
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function confirmRecord() {
    if (!imageUri) {
      Alert.alert("Choose a photo first", "Pick a food photo before saving.");
      return;
    }
    if (!form.foodName.trim()) {
      Alert.alert("Missing food name", "Enter a food name before saving.");
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date();
      const record: FoodRecord = {
        id: `${now.getTime()}`,
        date: formatDateKey(now),
        imageUri,
        createdAt: now.toISOString(),
        foodName: form.foodName.trim(),
        estimatedGrams: toNumber(form.estimatedGrams),
        calories: toNumber(form.calories),
        sugarGrams: toNumber(form.sugarGrams),
        proteinGrams: toNumber(form.proteinGrams),
        carbsGrams: toNumber(form.carbsGrams),
        fatGrams: toNumber(form.fatGrams),
        confidence: normalizeConfidence(form.confidence)
      };
      await saveRecord(record);
      setImageUri(null);
      setForm(blankForm);
      setAnalysisNotes("");
      await loadToday();
      await loadHistory(selectedDate);
      Alert.alert("Saved", "The food record was saved for today.");
    } finally {
      setIsSaving(false);
    }
  }

  function updateForm(key: keyof Nutrition, value: string) {
    const sanitized = numberFields.includes(key)
      ? value.replace(/[^\d.]/g, "")
      : value;
    setForm((current) => ({ ...current, [key]: sanitized }));
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Text selectable style={styles.title}>
          Diet Photo Log
        </Text>
        <Text selectable style={styles.subtitle}>
          Pick a food photo, analyze it on the backend, then edit before saving.
        </Text>
      </View>

      <View style={styles.tabs}>
        <TabButton active={tab === "today"} label="Today" onPress={() => setTab("today")} />
        <TabButton active={tab === "history"} label="History" onPress={() => setTab("history")} />
      </View>

      {tab === "today" ? (
        <ScrollView contentContainerStyle={styles.content}>
          <TotalPanel title="Today total" totals={todayTotals} />

          <View style={styles.section}>
            <Text selectable style={styles.sectionTitle}>
              New record
            </Text>
            <Pressable style={styles.primaryButton} onPress={pickImage}>
              <Text style={styles.primaryButtonText}>
                {imageUri ? "Choose another photo" : "Choose food photo"}
              </Text>
            </Pressable>

            {imageUri ? <Image source={{ uri: imageUri }} style={styles.preview} /> : null}
            {isAnalyzing ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#1B7F5A" />
                <Text selectable style={styles.mutedText}>
                  Sending image to backend...
                </Text>
              </View>
            ) : null}
            {analysisNotes ? (
              <Text selectable style={styles.notes}>
                {analysisNotes}
              </Text>
            ) : null}

            <NutritionForm form={form} onChange={updateForm} />

            <Pressable
              disabled={isSaving || isAnalyzing}
              style={[
                styles.saveButton,
                (isSaving || isAnalyzing) && styles.disabledButton
              ]}
              onPress={confirmRecord}
            >
              <Text style={styles.saveButtonText}>
                {isSaving ? "Saving..." : "Confirm and save"}
              </Text>
            </Pressable>
          </View>

          <RecordList emptyText="No records today" records={todayRecords} />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.section}>
            <Text selectable style={styles.sectionTitle}>
              Browse by date
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.dateRow}>
                {[today, ...availableDates.filter((date) => date !== today)].map((date) => (
                  <Pressable
                    key={date}
                    style={[
                      styles.dateChip,
                      selectedDate === date && styles.activeDateChip
                    ]}
                    onPress={() => setSelectedDate(date)}
                  >
                    <Text
                      style={[
                        styles.dateChipText,
                        selectedDate === date && styles.activeDateChipText
                      ]}
                    >
                      {date}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>

          <TotalPanel title={`${selectedDate} total`} totals={historyTotals} />
          <RecordList emptyText="No records for this date" records={historyRecords} />
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

function TabButton({
  active,
  label,
  onPress
}: {
  active: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={[styles.tabButton, active && styles.activeTab]} onPress={onPress}>
      <Text style={[styles.tabText, active && styles.activeTabText]}>{label}</Text>
    </Pressable>
  );
}

function TotalPanel({
  title,
  totals
}: {
  title: string;
  totals: ReturnType<typeof calculateTotals>;
}) {
  return (
    <View style={styles.totalPanel}>
      <Text selectable style={styles.sectionTitle}>
        {title}
      </Text>
      <View style={styles.totalGrid}>
        <Metric label="Calories" unit="kcal" value={totals.calories} strong />
        <Metric label="Sugar" unit="g" value={totals.sugarGrams} />
        <Metric label="Protein" unit="g" value={totals.proteinGrams} />
        <Metric label="Carbs" unit="g" value={totals.carbsGrams} />
        <Metric label="Fat" unit="g" value={totals.fatGrams} />
      </View>
    </View>
  );
}

function Metric({
  label,
  unit,
  value,
  strong
}: {
  label: string;
  unit: string;
  value: number;
  strong?: boolean;
}) {
  return (
    <View style={[styles.metric, strong && styles.strongMetric]}>
      <Text selectable style={styles.metricLabel}>
        {label}
      </Text>
      <Text selectable style={styles.metricValue}>
        {Math.round(value)}
        <Text style={styles.metricUnit}> {unit}</Text>
      </Text>
    </View>
  );
}

function NutritionForm({
  form,
  onChange
}: {
  form: EditableNutrition;
  onChange: (key: keyof Nutrition, value: string) => void;
}) {
  return (
    <View style={styles.form}>
      {(Object.keys(fieldLabels) as Array<keyof Nutrition>).map((key) => (
        <View key={key} style={styles.inputGroup}>
          <Text selectable style={styles.inputLabel}>
            {fieldLabels[key]}
          </Text>
          <TextInput
            keyboardType={numberFields.includes(key) ? "decimal-pad" : "default"}
            onChangeText={(value) => onChange(key, value)}
            placeholder={`Enter ${fieldLabels[key]}`}
            placeholderTextColor="#8A948E"
            style={styles.input}
            value={form[key]}
          />
        </View>
      ))}
    </View>
  );
}

function RecordList({
  emptyText,
  records
}: {
  emptyText: string;
  records: FoodRecord[];
}) {
  return (
    <View style={styles.section}>
      <Text selectable style={styles.sectionTitle}>
        Records
      </Text>
      {records.length === 0 ? (
        <Text selectable style={styles.emptyText}>
          {emptyText}
        </Text>
      ) : (
        <View style={styles.recordList}>
          {records.map((record) => (
            <View key={record.id} style={styles.recordCard}>
              <Image source={{ uri: record.imageUri }} style={styles.recordImage} />
              <View style={styles.recordBody}>
                <Text selectable style={styles.recordTitle}>
                  {record.foodName}
                </Text>
                <Text selectable style={styles.recordMeta}>
                  {record.estimatedGrams}g - {record.calories} kcal - {record.confidence}
                </Text>
                <Text selectable style={styles.recordMeta}>
                  Sugar {record.sugarGrams}g - Protein {record.proteinGrams}g
                </Text>
                <Text selectable style={styles.recordMeta}>
                  Carbs {record.carbsGrams}g - Fat {record.fatGrams}g
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function foodToForm(food: AnalyzedFood): EditableNutrition {
  return {
    foodName: food.name,
    estimatedGrams: String(food.estimatedGrams),
    calories: String(food.calories),
    sugarGrams: String(food.sugarGrams),
    proteinGrams: String(food.proteinGrams),
    carbsGrams: String(food.carbsGrams),
    fatGrams: String(food.fatGrams),
    confidence: food.confidence
  };
}

function inferMimeType(uri: string) {
  const lower = uri.toLowerCase();
  if (lower.endsWith(".png")) {
    return "image/png";
  }
  if (lower.endsWith(".webp")) {
    return "image/webp";
  }
  return "image/jpeg";
}

function normalizeConfidence(value: string): Nutrition["confidence"] {
  if (value === "low" || value === "medium" || value === "high") {
    return value;
  }
  return "medium";
}

function toNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F7FAF8",
    paddingTop: 54
  },
  header: {
    paddingHorizontal: 20,
    gap: 6
  },
  title: {
    color: "#17251E",
    fontSize: 28,
    fontWeight: "800"
  },
  subtitle: {
    color: "#5D6B62",
    fontSize: 14,
    lineHeight: 20
  },
  tabs: {
    backgroundColor: "#E8EFEA",
    borderRadius: 12,
    flexDirection: "row",
    gap: 4,
    marginHorizontal: 20,
    marginTop: 18,
    padding: 4
  },
  tabButton: {
    alignItems: "center",
    borderRadius: 9,
    flex: 1,
    paddingVertical: 10
  },
  activeTab: {
    backgroundColor: "#FFFFFF"
  },
  tabText: {
    color: "#5D6B62",
    fontSize: 15,
    fontWeight: "700"
  },
  activeTabText: {
    color: "#1B7F5A"
  },
  content: {
    gap: 16,
    padding: 20,
    paddingBottom: 36
  },
  section: {
    gap: 12
  },
  sectionTitle: {
    color: "#17251E",
    fontSize: 18,
    fontWeight: "800"
  },
  totalPanel: {
    backgroundColor: "#FFFFFF",
    borderColor: "#DDE6E0",
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
    padding: 16
  },
  totalGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
  },
  metric: {
    backgroundColor: "#F4F7F5",
    borderRadius: 12,
    minWidth: "30%",
    padding: 12
  },
  strongMetric: {
    backgroundColor: "#DDF4E9",
    minWidth: "46%"
  },
  metricLabel: {
    color: "#5D6B62",
    fontSize: 12,
    fontWeight: "700"
  },
  metricValue: {
    color: "#17251E",
    fontSize: 20,
    fontVariant: ["tabular-nums"],
    fontWeight: "800",
    marginTop: 4
  },
  metricUnit: {
    color: "#5D6B62",
    fontSize: 12,
    fontWeight: "700"
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: "#1B7F5A",
    borderRadius: 12,
    paddingVertical: 14
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800"
  },
  saveButton: {
    alignItems: "center",
    backgroundColor: "#17251E",
    borderRadius: 12,
    paddingVertical: 14
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800"
  },
  disabledButton: {
    opacity: 0.55
  },
  preview: {
    backgroundColor: "#E8EFEA",
    borderRadius: 14,
    height: 210,
    width: "100%"
  },
  loadingRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10
  },
  mutedText: {
    color: "#5D6B62",
    fontSize: 14
  },
  notes: {
    backgroundColor: "#EEF8F2",
    borderColor: "#CFEBDD",
    borderRadius: 12,
    borderWidth: 1,
    color: "#315844",
    fontSize: 13,
    lineHeight: 19,
    padding: 12
  },
  form: {
    gap: 10
  },
  inputGroup: {
    gap: 6
  },
  inputLabel: {
    color: "#34463B",
    fontSize: 13,
    fontWeight: "800"
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderColor: "#DDE6E0",
    borderRadius: 12,
    borderWidth: 1,
    color: "#17251E",
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12
  },
  dateRow: {
    flexDirection: "row",
    gap: 8,
    paddingRight: 20
  },
  dateChip: {
    backgroundColor: "#E8EFEA",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9
  },
  activeDateChip: {
    backgroundColor: "#1B7F5A"
  },
  dateChipText: {
    color: "#34463B",
    fontSize: 14,
    fontWeight: "800"
  },
  activeDateChipText: {
    color: "#FFFFFF"
  },
  emptyText: {
    backgroundColor: "#FFFFFF",
    borderColor: "#DDE6E0",
    borderRadius: 14,
    borderWidth: 1,
    color: "#5D6B62",
    fontSize: 15,
    padding: 16,
    textAlign: "center"
  },
  recordList: {
    gap: 10
  },
  recordCard: {
    backgroundColor: "#FFFFFF",
    borderColor: "#DDE6E0",
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    padding: 12
  },
  recordImage: {
    backgroundColor: "#E8EFEA",
    borderRadius: 10,
    height: 82,
    width: 82
  },
  recordBody: {
    flex: 1,
    gap: 4,
    justifyContent: "center"
  },
  recordTitle: {
    color: "#17251E",
    fontSize: 16,
    fontWeight: "800"
  },
  recordMeta: {
    color: "#5D6B62",
    fontSize: 13,
    lineHeight: 18
  }
});
