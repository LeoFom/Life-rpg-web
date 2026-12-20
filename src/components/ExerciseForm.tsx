"use client";

import { useState, type FormEvent } from "react";
import { ModalShell } from "./Forms";
import { exerciseFieldLabel, fieldsForMeasure, type Exercise, type ExerciseField } from "@/lib/training";

export type ExerciseInput = { title: string; category: string; fields: ExerciseField[] };
const fieldOptions: ExerciseField[] = ["weight", "reps", "duration", "distance"];

export function ExerciseForm({ initial, categories, onSave, onClose }: {
  initial?: Exercise;
  categories: string[];
  onSave: (input: ExerciseInput) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [fields, setFields] = useState<ExerciseField[]>(initial?.fields ?? (initial ? fieldsForMeasure(initial.measure) : ["weight", "reps"]));
  const [error, setError] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    if (!fields.length) { setError("Обери хоча б один показник для підходу."); return; }
    onSave({ title: title.trim(), category: category.trim() || "Власні", fields });
  }
  return <ModalShell title={initial ? "Редагувати вправу" : "Нова вправа"} onClose={onClose}>
    <form className="space-y-4" onSubmit={submit}>
      <label className="block text-sm text-muted">Назва вправи<input className="field mt-2" required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Наприклад, Випади" /></label>
      <label className="block text-sm text-muted">Категорія · обери або введи свою<input className="field mt-2" list="exercise-categories" maxLength={48} value={category} onChange={(event) => setCategory(event.target.value)} placeholder="Наприклад, Ноги" /></label>
      <datalist id="exercise-categories">{[...new Set(["Силові", "Кардіо", "Мобільність", ...categories])].map((item) => <option key={item} value={item} />)}</datalist>
      <fieldset><legend className="mb-2 text-sm font-medium text-muted">Що записувати в підході</legend><div className="grid grid-cols-2 gap-2">{fieldOptions.map((field) => <label key={field} className="flex min-h-11 items-center gap-2 rounded-xl bg-raised px-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-mint" checked={fields.includes(field)} onChange={(event) => { setError(""); setFields((current) => event.target.checked ? [...current, field] : current.filter((item) => item !== field)); }} />{exerciseFieldLabel[field]}</label>)}</div></fieldset>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="submit" className="action w-full">{initial ? "Зберегти вправу" : "Створити вправу"}</button>
    </form>
  </ModalShell>;
}
