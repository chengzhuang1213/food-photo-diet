import { ChangeEvent, useEffect, useMemo, useState } from "react";
import { analyzeFoodImage, fileToDataUrl } from "./api";
import {
  calculateTotals,
  formatDateKey,
  getAvailableDates,
  getRecordsByDate,
  saveRecord
} from "./db";
import { AnalyzedFood, Confidence, FoodRecord } from "./types";

type Tab = "today" | "history";

const emptyFood: AnalyzedFood = {
  name: "",
  estimatedGrams: 0,
  calories: 0,
  sugarGrams: 0,
  proteinGrams: 0,
  carbsGrams: 0,
  fatGrams: 0,
  confidence: "medium"
};

export function App() {
  const today = useMemo(() => formatDateKey(), []);
  const [tab, setTab] = useState<Tab>("today");
  const [selectedDate, setSelectedDate] = useState(today);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [records, setRecords] = useState<FoodRecord[]>([]);
  const [historyRecords, setHistoryRecords] = useState<FoodRecord[]>([]);
  const [preview, setPreview] = useState("");
  const [notes, setNotes] = useState("");
  const [food, setFood] = useState<AnalyzedFood>(emptyFood);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [message, setMessage] = useState("");

  async function refresh() {
    const [todayRecords, dates, dateRecords] = await Promise.all([
      getRecordsByDate(today),
      getAvailableDates(),
      getRecordsByDate(selectedDate)
    ]);
    setRecords(todayRecords);
    setAvailableDates(dates);
    setHistoryRecords(dateRecords);
  }

  useEffect(() => {
    refresh();
  }, [selectedDate]);

  const todayTotals = useMemo(() => calculateTotals(records), [records]);
  const historyTotals = useMemo(
    () => calculateTotals(historyRecords),
    [historyRecords]
  );

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setMessage("");
    setIsAnalyzing(true);
    setPreview(await fileToDataUrl(file));

    try {
      const analysis = await analyzeFoodImage(file);
      setFood(analysis.foods[0] ?? emptyFood);
      setNotes(analysis.notes);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Analysis failed.";
      setMessage(`${detail} You can still enter the result manually.`);
      setFood(emptyFood);
      setNotes("");
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function handleSave() {
    if (!preview) {
      setMessage("Upload a food photo first.");
      return;
    }
    if (!food.name.trim()) {
      setMessage("Enter a food name before saving.");
      return;
    }

    const now = new Date();
    await saveRecord({
      ...food,
      name: food.name.trim(),
      id: `${now.getTime()}`,
      date: formatDateKey(now),
      createdAt: now.toISOString(),
      imageDataUrl: preview,
      notes
    });

    setPreview("");
    setFood(emptyFood);
    setNotes("");
    setMessage("Saved to today.");
    await refresh();
  }

  function updateFood(key: keyof AnalyzedFood, value: string) {
    setFood((current) => ({
      ...current,
      [key]:
        key === "name" || key === "confidence"
          ? value
          : Number.isFinite(Number(value))
            ? Number(value)
            : 0
    }));
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Food photo MVP</p>
          <h1>Diet Photo Log</h1>
        </div>
        <div className="install-hint">PWA ready</div>
      </header>

      <nav className="tabs" aria-label="Views">
        <button className={tab === "today" ? "active" : ""} onClick={() => setTab("today")}>
          Today
        </button>
        <button
          className={tab === "history" ? "active" : ""}
          onClick={() => setTab("history")}
        >
          History
        </button>
      </nav>

      {tab === "today" ? (
        <>
          <Totals title="Today total" totals={todayTotals} />

          <section className="panel">
            <div className="section-title">
              <h2>Analyze photo</h2>
              {isAnalyzing ? <span>Analyzing...</span> : null}
            </div>

            <label className="upload-box">
              <input accept="image/*" capture="environment" type="file" onChange={handleFileChange} />
              {preview ? <img alt="Selected food" src={preview} /> : <span>Upload food photo</span>}
            </label>

            {message ? <p className="message">{message}</p> : null}
            {notes ? <p className="notes">{notes}</p> : null}

            <FoodEditor food={food} onChange={updateFood} />

            <button className="primary-action" disabled={isAnalyzing} onClick={handleSave}>
              Save record
            </button>
          </section>

          <RecordList emptyText="No records today" records={records} />
        </>
      ) : (
        <>
          <section className="panel">
            <h2>Browse by date</h2>
            <div className="date-strip">
              {[today, ...availableDates.filter((date) => date !== today)].map((date) => (
                <button
                  className={selectedDate === date ? "selected" : ""}
                  key={date}
                  onClick={() => setSelectedDate(date)}
                >
                  {date}
                </button>
              ))}
            </div>
          </section>

          <Totals title={`${selectedDate} total`} totals={historyTotals} />
          <RecordList emptyText="No records for this date" records={historyRecords} />
        </>
      )}
    </main>
  );
}

function FoodEditor({
  food,
  onChange
}: {
  food: AnalyzedFood;
  onChange: (key: keyof AnalyzedFood, value: string) => void;
}) {
  return (
    <div className="editor-grid">
      <label>
        Food
        <input value={food.name} onChange={(event) => onChange("name", event.target.value)} />
      </label>
      <label>
        Grams
        <input
          inputMode="decimal"
          type="number"
          value={food.estimatedGrams}
          onChange={(event) => onChange("estimatedGrams", event.target.value)}
        />
      </label>
      <label>
        Calories
        <input
          inputMode="decimal"
          type="number"
          value={food.calories}
          onChange={(event) => onChange("calories", event.target.value)}
        />
      </label>
      <label>
        Sugar g
        <input
          inputMode="decimal"
          type="number"
          value={food.sugarGrams}
          onChange={(event) => onChange("sugarGrams", event.target.value)}
        />
      </label>
      <label>
        Protein g
        <input
          inputMode="decimal"
          type="number"
          value={food.proteinGrams}
          onChange={(event) => onChange("proteinGrams", event.target.value)}
        />
      </label>
      <label>
        Carbs g
        <input
          inputMode="decimal"
          type="number"
          value={food.carbsGrams}
          onChange={(event) => onChange("carbsGrams", event.target.value)}
        />
      </label>
      <label>
        Fat g
        <input
          inputMode="decimal"
          type="number"
          value={food.fatGrams}
          onChange={(event) => onChange("fatGrams", event.target.value)}
        />
      </label>
      <label>
        Confidence
        <select
          value={food.confidence}
          onChange={(event) => onChange("confidence", event.target.value as Confidence)}
        >
          <option value="low">low</option>
          <option value="medium">medium</option>
          <option value="high">high</option>
        </select>
      </label>
    </div>
  );
}

function Totals({
  title,
  totals
}: {
  title: string;
  totals: ReturnType<typeof calculateTotals>;
}) {
  return (
    <section className="panel totals">
      <h2>{title}</h2>
      <div className="total-grid">
        <Metric label="Calories" unit="kcal" value={totals.calories} />
        <Metric label="Sugar" unit="g" value={totals.sugarGrams} />
        <Metric label="Protein" unit="g" value={totals.proteinGrams} />
        <Metric label="Carbs" unit="g" value={totals.carbsGrams} />
        <Metric label="Fat" unit="g" value={totals.fatGrams} />
      </div>
    </section>
  );
}

function Metric({ label, unit, value }: { label: string; unit: string; value: number }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>
        {Math.round(value)} <small>{unit}</small>
      </strong>
    </div>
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
    <section className="panel">
      <h2>Records</h2>
      {records.length === 0 ? (
        <p className="empty">{emptyText}</p>
      ) : (
        <div className="record-list">
          {records.map((record) => (
            <article className="record-card" key={record.id}>
              <img alt={record.name} src={record.imageDataUrl} />
              <div>
                <h3>{record.name}</h3>
                <p>
                  {record.estimatedGrams}g - {record.calories} kcal - {record.confidence}
                </p>
                <p>
                  Sugar {record.sugarGrams}g - Protein {record.proteinGrams}g
                </p>
                <p>
                  Carbs {record.carbsGrams}g - Fat {record.fatGrams}g
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
