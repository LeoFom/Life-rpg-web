import { dailyRepeatXP, localDay, type GameState, type RewardEvent } from "./game";

export type Measure = "weightReps" | "bodyweightReps" | "addedReps" | "assistedReps" | "duration" | "cardio";
export type Exercise = { id: string; title: string; measure: Measure; custom: boolean; archived: boolean; createdAt: string };
export type ProgramEntry = { id: string; exerciseId: string; plannedSets: number };
export type TrainingProgram = { id: string; title: string; weekday: number | null; entries: ProgramEntry[]; archived: boolean; createdAt: string };
export type TrainingSet = { id: string; planned: boolean; kind: "warmup" | "work"; completed: boolean; reps: number | null; weightKg: number | null; durationSec: number | null; distanceKm: number | null; comment: string };
export type SessionEntry = { id: string; exerciseId: string; title: string; measure: Measure; plannedSets: number; sets: TrainingSet[] };
export type TrainingSession = { id: string; programId: string | null; title: string; status: "draft" | "active" | "completed" | "cancelled"; startedAt: string; completedAt: string | null; entries: SessionEntry[] };

export const builtInExercises: Exercise[] = [
  { id: "builtin:squat", title: "Присідання зі штангою", measure: "weightReps", custom: false, archived: false, createdAt: "" },
  { id: "builtin:bench", title: "Жим лежачи", measure: "weightReps", custom: false, archived: false, createdAt: "" },
  { id: "builtin:deadlift", title: "Станова тяга", measure: "weightReps", custom: false, archived: false, createdAt: "" },
  { id: "builtin:pullup", title: "Підтягування", measure: "bodyweightReps", custom: false, archived: false, createdAt: "" },
  { id: "builtin:pushup", title: "Відтискання", measure: "bodyweightReps", custom: false, archived: false, createdAt: "" },
  { id: "builtin:plank", title: "Планка", measure: "duration", custom: false, archived: false, createdAt: "" },
  { id: "builtin:run", title: "Біг", measure: "cardio", custom: false, archived: false, createdAt: "" },
];

export const measureLabel: Record<Measure, string> = {
  weightReps: "Вага × повтори", bodyweightReps: "Власна вага × повтори",
  addedReps: "Додаткова вага × повтори", assistedReps: "Допомога × повтори",
  duration: "Тривалість", cardio: "Кардіо",
};

export function allExercises(state: GameState): Exercise[] { return [...builtInExercises, ...state.exercises].filter((item) => !item.archived); }
export function newTrainingSet(planned = false): TrainingSet {
  return { id: crypto.randomUUID(), planned, kind: "work", completed: false, reps: null, weightKg: null, durationSec: null, distanceKm: null, comment: "" };
}
export function validTrainingSet(set: TrainingSet, measure: Measure): boolean {
  if (!set.completed) return false;
  const validReps = Number.isInteger(set.reps) && (set.reps ?? 0) > 0;
  const validWeight = set.weightKg !== null && Number.isFinite(set.weightKg) && set.weightKg >= 0;
  const validDuration = set.durationSec !== null && Number.isInteger(set.durationSec) && set.durationSec > 0;
  const validDistance = set.distanceKm !== null && Number.isFinite(set.distanceKm) && set.distanceKm > 0;
  if (measure === "weightReps" || measure === "addedReps" || measure === "assistedReps") return validReps && validWeight;
  if (measure === "bodyweightReps") return validReps;
  if (measure === "duration") return validDuration;
  return validDuration || validDistance;
}
export function completedWorkSets(session: TrainingSession): number {
  return session.entries.reduce((sum, entry) => sum + entry.sets.filter((set) => set.kind === "work" && validTrainingSet(set, entry.measure)).length, 0);
}
export function plannedWorkSets(session: TrainingSession): number {
  return session.entries.reduce((sum, entry) => sum + Math.min(entry.plannedSets, entry.sets.filter((set) => set.planned && set.kind === "work" && validTrainingSet(set, entry.measure)).length), 0);
}
export function personalRecord(state: GameState, exerciseId: string): { label: string; value: string } | null {
  const exercise = [...builtInExercises, ...state.exercises].find((item) => item.id === exerciseId);
  if (!exercise || exercise.measure === "assistedReps") return null;
  const sets = state.sessions.filter((session) => session.status === "completed")
    .flatMap((session) => session.entries.filter((entry) => entry.exerciseId === exerciseId && entry.measure === exercise.measure))
    .flatMap((entry) => entry.sets.filter((set) => set.kind === "work" && validTrainingSet(set, exercise.measure)));
  if (!sets.length) return null;
  if (exercise.measure === "weightReps" || exercise.measure === "addedReps") return { label: "Найбільша вага в робочому підході", value: `${Math.max(...sets.map((set) => set.weightKg ?? 0))} кг` };
  if (exercise.measure === "bodyweightReps") return { label: "Найбільше повторів в одному підході", value: `${Math.max(...sets.map((set) => set.reps ?? 0))}` };
  if (exercise.measure === "duration") return { label: "Найдовший робочий підхід", value: `${Math.max(...sets.map((set) => set.durationSec ?? 0))} с` };
  const distances = sets.map((set) => set.distanceKm ?? 0);
  return Math.max(...distances) > 0 ? { label: "Найдовша дистанція", value: `${Math.max(...distances)} км` }
    : { label: "Найдовша активність", value: `${Math.max(...sets.map((set) => set.durationSec ?? 0))} с` };
}
export function startTraining(state: GameState, programId: string | null): GameState {
  if (state.sessions.some((session) => session.status === "draft" || session.status === "active")) return state;
  const program = state.programs.find((item) => item.id === programId && !item.archived);
  if (programId && !program) return state;
  const exercises = [...builtInExercises, ...state.exercises];
  const session: TrainingSession = {
    id: crypto.randomUUID(), programId: program?.id ?? null, title: program?.title ?? "Вільне тренування",
    status: "draft", startedAt: new Date().toISOString(), completedAt: null,
    entries: (program?.entries ?? []).flatMap((item) => {
      const exercise = exercises.find((candidate) => candidate.id === item.exerciseId);
      return exercise ? [{ id: crypto.randomUUID(), exerciseId: exercise.id, title: exercise.title, measure: exercise.measure, plannedSets: item.plannedSets, sets: Array.from({ length: item.plannedSets }, () => newTrainingSet(true)) }] : [];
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
  const base = Math.min(90, 30 + 5 * plannedWorkSets(session));
  const xp = Math.min(base, Math.max(0, 200 - dailyRepeatXP(state.events, day)));
  const event: RewardEvent = { id: crypto.randomUUID(), sourceKey: key, kind: "training", day, occurredAt: now.toISOString(), xpDelta: xp, goldDelta: Math.floor(xp / 10), questId: null, ruleVersion: 1, skillDeltas: {} };
  return { ...state, sessions: state.sessions.map((item) => item.id === sessionId ? { ...item, status: "completed", completedAt: now.toISOString() } : item), events: [...state.events, event] };
}
export function cancelTraining(state: GameState, sessionId: string): GameState {
  const session = state.sessions.find((item) => item.id === sessionId);
  if (!session || session.status === "cancelled") return state;
  const original = state.events.find((event) => event.sourceKey === `training:${sessionId}`);
  const undoKey = `undo:training:${sessionId}`;
  const undo: RewardEvent | null = original && !state.events.some((event) => event.sourceKey === undoKey)
    ? { ...original, id: crypto.randomUUID(), sourceKey: undoKey, kind: "trainingUndo", occurredAt: new Date().toISOString(), xpDelta: -original.xpDelta, goldDelta: -original.goldDelta } : null;
  return { ...state, sessions: state.sessions.map((item) => item.id === sessionId ? { ...item, status: "cancelled" } : item), events: undo ? [...state.events, undo] : state.events };
}
