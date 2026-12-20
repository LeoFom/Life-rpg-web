import { emptyGame, type GameState } from "./game";

const STORAGE_KEY = "life-rpg-web:v1";
const MAX_BACKUP_SIZE = 10_000_000;

type RecordValue = Record<string, unknown>;
const isRecord = (value: unknown): value is RecordValue => typeof value === "object" && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isList = (value: unknown, valid: (entry: RecordValue) => boolean): boolean =>
  Array.isArray(value) && value.every((entry) => isRecord(entry) && valid(entry));

export function parseGame(raw: string): GameState {
  if (raw.length > MAX_BACKUP_SIZE) throw new Error("Файл резервної копії завеликий.");
  let data: unknown;
  try { data = JSON.parse(raw); }
  catch { throw new Error("Файл не містить коректний JSON."); }
  if (!isRecord(data) || (data.version !== 1 && data.version !== 2 && data.version !== 3 && data.version !== 4 && data.version !== 5 && data.version !== 6)) {
    throw new Error("Невідома версія резервної копії.");
  }
  const version = data.version;
  if (data.profile !== null && (!isRecord(data.profile) || !isString(data.profile.name) || !isString(data.profile.vision))) {
    throw new Error("У файлі пошкоджено профіль.");
  }
  if (!isList(data.quests, (item) => isString(item.id) && isString(item.title) && isString(item.difficulty) && isNumber(item.priority) && isNumber(item.completionNumber)) ||
      !isList(data.templates, (item) => isString(item.id) && isString(item.title) && isString(item.repeatRule) && Array.isArray(item.weekdays)) ||
      !isList(data.occurrences, (item) => isString(item.id) && isString(item.templateId) && isString(item.day) && isString(item.title)) ||
      !isList(data.goals, (item) => isString(item.id) && isString(item.title) && typeof item.archived === "boolean") ||
      !isList(data.milestones, (item) => isString(item.id) && isString(item.goalId) && isString(item.title) && typeof item.archived === "boolean") ||
      !isList(data.events, (item) => isString(item.id) && isString(item.sourceKey) && isNumber(item.xpDelta) && isNumber(item.goldDelta)
        && (Number(data.version) < 3 || (isRecord(item.skillDeltas) && Object.values(item.skillDeltas).every(isNumber))))) {
    throw new Error("Файл не відповідає структурі Life RPG.");
  }
  const sourceKeys = (data.events as RecordValue[]).map((item) => item.sourceKey);
  if (new Set(sourceKeys).size !== sourceKeys.length) throw new Error("У файлі повторюються записи нагород.");
  if (data.version >= 2 &&
      (!isList(data.rewards, (item) => isString(item.id) && isString(item.title) && isNumber(item.cost) && Number(item.cost) > 0 && typeof item.archived === "boolean") ||
       !isList(data.redemptions, (item) => isString(item.id) && isString(item.rewardId) && isString(item.title) && isNumber(item.cost)))) {
    throw new Error("У файлі пошкоджено дані нагород.");
  }
  if (data.version >= 3 && !isList(data.skills, (item) => isString(item.id) && isString(item.title) && typeof item.archived === "boolean")) {
    throw new Error("У файлі пошкоджено дані навичок.");
  }
  const measure = (value: unknown) => ["weightReps", "bodyweightReps", "addedReps", "assistedReps", "duration", "cardio"].includes(String(value));
  const exerciseFields = (value: unknown) => Array.isArray(value) && value.length > 0 && new Set(value).size === value.length && value.every((field) => typeof field === "string" && ["weight", "reps", "duration", "distance"].includes(field));
  const setValid = (item: RecordValue) => isString(item.id) && typeof item.planned === "boolean" && ["warmup", "work"].includes(String(item.kind)) && typeof item.completed === "boolean"
    && (item.reps === null || (Number.isInteger(item.reps) && Number(item.reps) >= 0))
    && (item.durationSec === null || (Number.isInteger(item.durationSec) && Number(item.durationSec) >= 0))
    && [item.weightKg, item.distanceKm].every((value) => value === null || (isNumber(value) && value >= 0)) && isString(item.comment);
  if (data.version >= 4 && (
    !isList(data.exercises, (item) => isString(item.id) && isString(item.title) && measure(item.measure) && (item.fields === undefined || exerciseFields(item.fields)) && (item.category === undefined || isString(item.category)) && typeof item.archived === "boolean") ||
    !isList(data.programs, (item) => isString(item.id) && isString(item.title) && typeof item.archived === "boolean"
      && (item.weekday === null || (Number.isInteger(item.weekday) && Number(item.weekday) >= 0 && Number(item.weekday) <= 6))
      && isList(item.entries, (entry) => isString(entry.id) && isString(entry.exerciseId) && Number.isInteger(entry.plannedSets) && Number(entry.plannedSets) >= 1 && Number(entry.plannedSets) <= 20
        && (entry.targetWeightKg === undefined || entry.targetWeightKg === null || (isNumber(entry.targetWeightKg) && entry.targetWeightKg >= 0))
        && (entry.targetReps === undefined || entry.targetReps === null || (Number.isInteger(entry.targetReps) && Number(entry.targetReps) > 0))
        && (entry.targetDurationSec === undefined || entry.targetDurationSec === null || (Number.isInteger(entry.targetDurationSec) && Number(entry.targetDurationSec) > 0))
        && (entry.targetDistanceKm === undefined || entry.targetDistanceKm === null || (isNumber(entry.targetDistanceKm) && entry.targetDistanceKm > 0)))) ||
    !isList(data.sessions, (item) => isString(item.id) && isString(item.title) && ["draft", "active", "completed", "cancelled"].includes(String(item.status))
      && (data.version === 4 || item.linkedQuestId === null || isString(item.linkedQuestId))
      && (version < 6 || (Number.isInteger(item.revision) && Number(item.revision) >= 0 && (item.correctedAt === null || isString(item.correctedAt))))
      && isList(item.entries, (entry) => isString(entry.id) && isString(entry.exerciseId) && isString(entry.title) && measure(entry.measure) && (entry.fields === undefined || exerciseFields(entry.fields)) && (entry.category === undefined || isString(entry.category))
        && Number.isInteger(entry.plannedSets) && Number(entry.plannedSets) >= 0 && isList(entry.sets, setValid)))
  )) throw new Error("У файлі пошкоджено дані тренувань.");
  if (data.version >= 5 && (!isRecord(data.settings) || !["kg", "lb"].includes(String(data.settings.massUnit)) || !["km", "mi"].includes(String(data.settings.distanceUnit)))) {
    throw new Error("У файлі пошкоджено налаштування одиниць.");
  }
  const isDay = (value: unknown): value is string => isString(value) && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  if (data.version === 6 && (
    !isList(data.journal, (item) => isString(item.id) && isDay(item.day) && ["note", "win", "lesson", "reflection"].includes(String(item.kind)) && isString(item.text) && typeof item.archived === "boolean" && isString(item.createdAt) && isString(item.updatedAt)) ||
    !Array.isArray(data.restDays) || !data.restDays.every(isDay) || new Set(data.restDays).size !== data.restDays.length
  )) throw new Error("У файлі пошкоджено календар або щоденник.");
  const migrateQuest = (item: RecordValue) => ({
    ...item,
    archived: item.archived === true,
    skillId: isString(item.skillId) ? item.skillId : null,
    goalId: isString(item.goalId) ? item.goalId : null,
  });
  return {
    ...data,
    version: 6,
    quests: (data.quests as RecordValue[]).map(migrateQuest),
    templates: (data.templates as RecordValue[]).map(migrateQuest),
    occurrences: (data.occurrences as RecordValue[]).map(migrateQuest),
    events: (data.events as RecordValue[]).map((item) => ({
      ...item,
      skillDeltas: isRecord(item.skillDeltas) ? item.skillDeltas : {},
    })),
    rewards: data.version === 1 ? [] : data.rewards,
    redemptions: data.version === 1 ? [] : data.redemptions,
    skills: data.version >= 3 ? data.skills : [],
    exercises: data.version >= 4 ? data.exercises : [],
    programs: data.version >= 4 ? data.programs : [],
    sessions: data.version >= 4 ? (data.sessions as RecordValue[]).map((item) => ({ ...item, linkedQuestId: version === 4 ? null : item.linkedQuestId, revision: version < 6 ? 0 : item.revision, correctedAt: version < 6 ? null : item.correctedAt })) : [],
    settings: data.version >= 5 ? data.settings : { massUnit: "kg", distanceUnit: "km" },
    journal: data.version === 6 ? data.journal : [],
    restDays: data.version === 6 ? data.restDays : [],
  } as GameState;
}

export function loadGame(): GameState {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? parseGame(raw) : emptyGame();
}

export function saveGame(game: GameState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
}

export function exportGame(game: GameState): void {
  const blob = new Blob([JSON.stringify(game, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `life-rpg-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
