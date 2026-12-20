import { dailyRepeatXP, localDay, type DistanceUnit, type GameSettings, type GameState, type MassUnit, type RewardEvent } from "./game";

export type Measure = "weightReps" | "bodyweightReps" | "addedReps" | "assistedReps" | "duration" | "cardio";
export type ExerciseField = "weight" | "reps" | "duration" | "distance";
export const exerciseFieldLabel: Record<ExerciseField, string> = { weight: "Вага", reps: "Повтори", duration: "Час", distance: "Відстань" };
export type Exercise = { id: string; title: string; measure: Measure; fields?: ExerciseField[]; category?: string; custom: boolean; archived: boolean; createdAt: string };
export type ProgramEntry = { id: string; exerciseId: string; plannedSets: number; targetWeightKg?: number | null; targetReps?: number | null; targetDurationSec?: number | null; targetDistanceKm?: number | null };
export type TrainingProgram = { id: string; title: string; weekday: number | null; entries: ProgramEntry[]; archived: boolean; createdAt: string };
export type TrainingSet = { id: string; planned: boolean; kind: "warmup" | "work"; completed: boolean; reps: number | null; weightKg: number | null; durationSec: number | null; distanceKm: number | null; comment: string };
export type SessionEntry = { id: string; exerciseId: string; title: string; measure: Measure; fields?: ExerciseField[]; category?: string; plannedSets: number; sets: TrainingSet[] };
export type TrainingSession = { id: string; programId: string | null; linkedQuestId: string | null; title: string; status: "draft" | "active" | "completed" | "cancelled"; startedAt: string; completedAt: string | null; revision: number; correctedAt: string | null; entries: SessionEntry[] };

const KG_IN_LB = 2.2046226218;
const KM_IN_MI = 0.6213711922;
export function displayMass(kg: number, unit: MassUnit): number { return Number((unit === "lb" ? kg * KG_IN_LB : kg).toFixed(2)); }
export function canonicalMass(value: number, unit: MassUnit): number { return Number((unit === "lb" ? value / KG_IN_LB : value).toFixed(5)); }
export function displayDistance(km: number, unit: DistanceUnit): number { return Number((unit === "mi" ? km * KM_IN_MI : km).toFixed(2)); }
export function canonicalDistance(value: number, unit: DistanceUnit): number { return Number((unit === "mi" ? value / KM_IN_MI : value).toFixed(5)); }

export const builtInExercises: Exercise[] = [
  { id: "builtin:squat", title: "Присідання зі штангою", category: "Ноги", measure: "weightReps", custom: false, archived: false, createdAt: "" },
  { id: "builtin:bench", title: "Жим лежачи", category: "Груди", measure: "weightReps", custom: false, archived: false, createdAt: "" },
  { id: "builtin:deadlift", title: "Станова тяга", category: "Спина", measure: "weightReps", custom: false, archived: false, createdAt: "" },
  { id: "builtin:pullup", title: "Підтягування", category: "Спина", measure: "bodyweightReps", custom: false, archived: false, createdAt: "" },
  { id: "builtin:pushup", title: "Відтискання", category: "Груди", measure: "bodyweightReps", custom: false, archived: false, createdAt: "" },
  { id: "builtin:plank", title: "Планка", category: "Кор", measure: "duration", custom: false, archived: false, createdAt: "" },
  { id: "builtin:run", title: "Біг", category: "Кардіо", measure: "cardio", custom: false, archived: false, createdAt: "" },
];

export const measureLabel: Record<Measure, string> = {
  weightReps: "Вага × повтори", bodyweightReps: "Власна вага × повтори",
  addedReps: "Додаткова вага × повтори", assistedReps: "Допомога × повтори",
  duration: "Тривалість", cardio: "Кардіо",
};

export function fieldsForMeasure(measure: Measure): ExerciseField[] {
  if (measure === "weightReps" || measure === "addedReps" || measure === "assistedReps") return ["weight", "reps"];
  if (measure === "bodyweightReps") return ["reps"];
  return measure === "duration" ? ["duration"] : ["duration", "distance"];
}
export function measureForFields(fields: ExerciseField[]): Measure {
  if (fields.includes("weight")) return "weightReps";
  if (fields.includes("reps")) return "bodyweightReps";
  return fields.includes("distance") ? "cardio" : "duration";
}
export function entryFields(entry: Pick<SessionEntry, "measure" | "fields">): ExerciseField[] {
  return entry.fields ?? fieldsForMeasure(entry.measure);
}
export function entryLabel(entry: Pick<SessionEntry, "measure" | "fields">): string {
  return entry.fields ? entry.fields.map((field) => exerciseFieldLabel[field]).join(" · ") : measureLabel[entry.measure];
}

export function allExercises(state: GameState): Exercise[] { return [...builtInExercises, ...state.exercises].filter((item) => !item.archived); }
export function newTrainingSet(planned = false): TrainingSet {
  return { id: crypto.randomUUID(), planned, kind: "work", completed: false, reps: null, weightKg: null, durationSec: null, distanceKm: null, comment: "" };
}
export function plannedTrainingSet(entry: ProgramEntry, exercise: Exercise): TrainingSet {
  const fields = entryFields(exercise);
  return { ...newTrainingSet(true), weightKg: fields.includes("weight") ? entry.targetWeightKg ?? null : null, reps: fields.includes("reps") ? entry.targetReps ?? null : null, durationSec: fields.includes("duration") ? entry.targetDurationSec ?? null : null, distanceKm: fields.includes("distance") ? entry.targetDistanceKm ?? null : null };
}
export function validTrainingSet(set: TrainingSet, entry: Pick<SessionEntry, "measure" | "fields">): boolean {
  if (!set.completed) return false;
  const validReps = Number.isInteger(set.reps) && (set.reps ?? 0) > 0;
  const validWeight = set.weightKg !== null && Number.isFinite(set.weightKg) && set.weightKg >= 0;
  const validDuration = set.durationSec !== null && Number.isInteger(set.durationSec) && set.durationSec > 0;
  const validDistance = set.distanceKm !== null && Number.isFinite(set.distanceKm) && set.distanceKm > 0;
  if (entry.fields) return entry.fields.length > 0 && entry.fields.every((field) => field === "weight" ? validWeight : field === "reps" ? validReps : field === "duration" ? validDuration : validDistance);
  const measure = entry.measure;
  if (measure === "weightReps" || measure === "addedReps" || measure === "assistedReps") return validReps && validWeight;
  if (measure === "bodyweightReps") return validReps;
  if (measure === "duration") return validDuration;
  return validDuration || validDistance;
}
export function completedWorkSets(session: TrainingSession): number {
  return session.entries.reduce((sum, entry) => sum + entry.sets.filter((set) => set.kind === "work" && validTrainingSet(set, entry)).length, 0);
}
export function plannedWorkSets(session: TrainingSession): number {
  return session.entries.reduce((sum, entry) => sum + Math.min(entry.plannedSets, entry.sets.filter((set) => set.planned && set.kind === "work" && validTrainingSet(set, entry)).length), 0);
}
export function personalRecord(state: GameState, exerciseId: string, units: GameSettings): { label: string; value: string } | null {
  const exercise = [...builtInExercises, ...state.exercises].find((item) => item.id === exerciseId);
  if (!exercise || (!exercise.fields && exercise.measure === "assistedReps")) return null;
  const sets = state.sessions.filter((session) => session.status === "completed")
    .flatMap((session) => session.entries.filter((entry) => entry.exerciseId === exerciseId && entry.measure === exercise.measure && JSON.stringify(entry.fields ?? []) === JSON.stringify(exercise.fields ?? [])))
    .flatMap((entry) => entry.sets.filter((set) => set.kind === "work" && validTrainingSet(set, entry)));
  if (!sets.length) return null;
  if (exercise.fields) {
    if (exercise.fields.includes("weight")) return { label: "Найбільша вага", value: `${displayMass(Math.max(...sets.map((set) => set.weightKg ?? 0)), units.massUnit)} ${units.massUnit}` };
    if (exercise.fields.includes("reps")) return { label: "Найбільше повторів", value: `${Math.max(...sets.map((set) => set.reps ?? 0))}` };
    if (exercise.fields.includes("distance")) return { label: "Найдовша дистанція", value: `${displayDistance(Math.max(...sets.map((set) => set.distanceKm ?? 0)), units.distanceUnit)} ${units.distanceUnit}` };
    return { label: "Найдовший підхід", value: `${Math.max(...sets.map((set) => set.durationSec ?? 0))} с` };
  }
  if (exercise.measure === "weightReps" || exercise.measure === "addedReps") return { label: "Найбільша вага в робочому підході", value: `${displayMass(Math.max(...sets.map((set) => set.weightKg ?? 0)), units.massUnit)} ${units.massUnit}` };
  if (exercise.measure === "bodyweightReps") return { label: "Найбільше повторів в одному підході", value: `${Math.max(...sets.map((set) => set.reps ?? 0))}` };
  if (exercise.measure === "duration") return { label: "Найдовший робочий підхід", value: `${Math.max(...sets.map((set) => set.durationSec ?? 0))} с` };
  const distances = sets.map((set) => set.distanceKm ?? 0);
  return Math.max(...distances) > 0 ? { label: "Найдовша дистанція", value: `${displayDistance(Math.max(...distances), units.distanceUnit)} ${units.distanceUnit}` }
    : { label: "Найдовша активність", value: `${Math.max(...sets.map((set) => set.durationSec ?? 0))} с` };
}
export function startTraining(state: GameState, programId: string | null): GameState {
  if (state.sessions.some((session) => session.status === "draft" || session.status === "active")) return state;
  const program = state.programs.find((item) => item.id === programId && !item.archived);
  if (programId && !program) return state;
  const exercises = [...builtInExercises, ...state.exercises];
  const session: TrainingSession = {
    id: crypto.randomUUID(), programId: program?.id ?? null, linkedQuestId: null, title: program?.title ?? "Вільне тренування",
    status: "draft", startedAt: new Date().toISOString(), completedAt: null, revision: 0, correctedAt: null,
    entries: (program?.entries ?? []).flatMap((item) => {
      const exercise = exercises.find((candidate) => candidate.id === item.exerciseId);
      return exercise ? [{ id: crypto.randomUUID(), exerciseId: exercise.id, title: exercise.title, measure: exercise.measure, fields: exercise.fields, category: exercise.category, plannedSets: item.plannedSets, sets: Array.from({ length: item.plannedSets }, () => plannedTrainingSet(item, exercise)) }] : [];
    }),
  };
  return { ...state, sessions: [...state.sessions, session] };
}
export function finishTraining(state: GameState, sessionId: string): GameState {
  const session = state.sessions.find((item) => item.id === sessionId);
  const key = `training:${sessionId}`;
  if (!session || !["draft", "active"].includes(session.status) || completedWorkSets(session) === 0 || state.events.some((event) => event.sourceKey === key)) return state;
  const now = new Date();
  const day = localDay(now);
  const linkedQuest = state.quests.find((item) => item.id === session.linkedQuestId && !item.completedAt && !item.archived)
    ?? state.occurrences.find((item) => item.id === session.linkedQuestId && !item.completedAt && !item.archived);
  const base = Math.min(90, 30 + 5 * plannedWorkSets(session));
  const xp = Math.min(base, Math.max(0, 200 - dailyRepeatXP(state.events, day)));
  const event: RewardEvent = { id: crypto.randomUUID(), sourceKey: key, kind: "training", day, occurredAt: now.toISOString(), xpDelta: xp, goldDelta: Math.floor(xp / 10), questId: linkedQuest?.id ?? null, ruleVersion: 1, skillDeltas: linkedQuest?.skillId ? { [linkedQuest.skillId]: xp } : {} };
  const closeLinkedQuest = <T extends { id: string; completedAt: string | null; completionNumber: number; lastRewardKey: string | null }>(item: T): T =>
    item.id === linkedQuest?.id ? { ...item, completedAt: now.toISOString(), completionNumber: item.completionNumber + 1, lastRewardKey: key } : item;
  return { ...state, quests: state.quests.map(closeLinkedQuest), occurrences: state.occurrences.map(closeLinkedQuest), sessions: state.sessions.map((item) => item.id === sessionId ? { ...item, status: "completed", completedAt: now.toISOString() } : item), events: [...state.events, event] };
}
export function trainingAward(state: GameState, sessionId: string): { xp: number; gold: number } {
  const relevant = state.events.filter((event) => event.sourceKey === `training:${sessionId}` || event.sourceKey.startsWith(`trainingCorrection:${sessionId}:`));
  return { xp: relevant.reduce((sum, event) => sum + event.xpDelta, 0), gold: relevant.reduce((sum, event) => sum + event.goldDelta, 0) };
}
export function correctTraining(state: GameState, draft: TrainingSession): GameState {
  const current = state.sessions.find((item) => item.id === draft.id && item.status === "completed");
  const original = state.events.find((event) => event.sourceKey === `training:${draft.id}`);
  if (!current || !original || current.revision !== draft.revision || completedWorkSets(draft) === 0 || current.entries.length !== draft.entries.length || JSON.stringify(current.entries) === JSON.stringify(draft.entries)) return state;
  const validStructure = current.entries.every((entry, index) => {
    const edited = draft.entries[index];
    const plannedIds = new Set(entry.sets.filter((set) => set.planned).map((set) => set.id));
    const editedIds = edited?.sets.map((set) => set.id) ?? [];
    return edited && entry.id === edited.id && entry.exerciseId === edited.exerciseId && entry.measure === edited.measure && JSON.stringify(entry.fields ?? []) === JSON.stringify(edited.fields ?? []) && entry.plannedSets === edited.plannedSets
      && new Set(editedIds).size === editedIds.length
      && [...plannedIds].every((id) => edited.sets.some((set) => set.id === id && set.planned))
      && edited.sets.every((set) => !set.planned || plannedIds.has(set.id));
  });
  if (!validStructure) return state;
  const sourceKey = `trainingCorrection:${draft.id}:${current.revision + 1}`;
  if (state.events.some((event) => event.sourceKey === sourceKey)) return state;
  const previousBase = Math.min(90, 30 + 5 * plannedWorkSets(current));
  const nextBase = Math.min(90, 30 + 5 * plannedWorkSets(draft));
  const previousAward = trainingAward(state, draft.id).xp;
  const change = nextBase >= previousBase
    ? Math.min(nextBase - previousBase, Math.max(0, 200 - dailyRepeatXP(state.events, original.day)))
    : -Math.min(previousAward, previousBase - nextBase);
  const nextAward = previousAward + change;
  const goldChange = Math.floor(nextAward / 10) - Math.floor(previousAward / 10);
  const now = new Date().toISOString();
  const event: RewardEvent = { id: crypto.randomUUID(), sourceKey, kind: "trainingCorrection", day: original.day, occurredAt: now,
    xpDelta: change, goldDelta: goldChange, questId: original.questId, ruleVersion: 1,
    skillDeltas: Object.fromEntries(Object.keys(original.skillDeltas).map((id) => [id, change])) };
  return { ...state, sessions: state.sessions.map((item) => item.id === draft.id ? { ...item, entries: draft.entries, revision: item.revision + 1, correctedAt: now } : item), events: [...state.events, event] };
}
export function cancelTraining(state: GameState, sessionId: string): GameState {
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session || session.status === "cancelled") return state;
  const original = state.events.find((event) => event.sourceKey === `training:${sessionId}`);
  const awarded = trainingAward(state, sessionId);
  const skillTotals = state.events.filter((event) => event.sourceKey === `training:${sessionId}` || event.sourceKey.startsWith(`trainingCorrection:${sessionId}:`))
    .reduce<Record<string, number>>((totals, event) => { for (const [id, value] of Object.entries(event.skillDeltas)) totals[id] = (totals[id] ?? 0) + value; return totals; }, {});
  const undoKey = `undo:training:${sessionId}`;
  const undo: RewardEvent | null = original && !state.events.some((event) => event.sourceKey === undoKey)
    ? { ...original, id: crypto.randomUUID(), sourceKey: undoKey, kind: "trainingUndo", occurredAt: new Date().toISOString(), xpDelta: -awarded.xp, goldDelta: -awarded.gold, skillDeltas: Object.fromEntries(Object.entries(skillTotals).map(([id, xp]) => [id, -xp])) } : null;
  const reopenLinkedQuest = <T extends { lastRewardKey: string | null; completedAt: string | null }>(item: T): T =>
    item.lastRewardKey === original?.sourceKey ? { ...item, completedAt: null, lastRewardKey: null } : item;
  return { ...state, quests: state.quests.map(reopenLinkedQuest), occurrences: state.occurrences.map(reopenLinkedQuest), sessions: state.sessions.map((item) => item.id === sessionId ? { ...item, status: "cancelled" } : item), events: undo ? [...state.events, undo] : state.events };
}
