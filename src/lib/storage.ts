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
  if (!isRecord(data) || (data.version !== 1 && data.version !== 2 && data.version !== 3)) {
    throw new Error("Невідома версія резервної копії.");
  }
  if (data.profile !== null && (!isRecord(data.profile) || !isString(data.profile.name) || !isString(data.profile.vision))) {
    throw new Error("У файлі пошкоджено профіль.");
  }
  if (!isList(data.quests, (item) => isString(item.id) && isString(item.title) && isString(item.difficulty) && isNumber(item.priority) && isNumber(item.completionNumber)) ||
      !isList(data.templates, (item) => isString(item.id) && isString(item.title) && isString(item.repeatRule) && Array.isArray(item.weekdays)) ||
      !isList(data.occurrences, (item) => isString(item.id) && isString(item.templateId) && isString(item.day) && isString(item.title)) ||
      !isList(data.goals, (item) => isString(item.id) && isString(item.title) && typeof item.archived === "boolean") ||
      !isList(data.milestones, (item) => isString(item.id) && isString(item.goalId) && isString(item.title) && typeof item.archived === "boolean") ||
      !isList(data.events, (item) => isString(item.id) && isString(item.sourceKey) && isNumber(item.xpDelta) && isNumber(item.goldDelta)
        && (data.version !== 3 || (isRecord(item.skillDeltas) && Object.values(item.skillDeltas).every(isNumber))))) {
    throw new Error("Файл не відповідає структурі Life RPG.");
  }
  const sourceKeys = (data.events as RecordValue[]).map((item) => item.sourceKey);
  if (new Set(sourceKeys).size !== sourceKeys.length) throw new Error("У файлі повторюються записи нагород.");
  if (data.version >= 2 &&
      (!isList(data.rewards, (item) => isString(item.id) && isString(item.title) && isNumber(item.cost) && Number(item.cost) > 0 && typeof item.archived === "boolean") ||
       !isList(data.redemptions, (item) => isString(item.id) && isString(item.rewardId) && isString(item.title) && isNumber(item.cost)))) {
    throw new Error("У файлі пошкоджено дані нагород.");
  }
  if (data.version === 3 && !isList(data.skills, (item) => isString(item.id) && isString(item.title) && typeof item.archived === "boolean")) {
    throw new Error("У файлі пошкоджено дані навичок.");
  }
  const migrateQuest = (item: RecordValue) => ({
    ...item,
    archived: item.archived === true,
    skillId: isString(item.skillId) ? item.skillId : null,
    goalId: isString(item.goalId) ? item.goalId : null,
  });
  return {
    ...data,
    version: 3,
    quests: (data.quests as RecordValue[]).map(migrateQuest),
    templates: (data.templates as RecordValue[]).map(migrateQuest),
    occurrences: (data.occurrences as RecordValue[]).map(migrateQuest),
    events: (data.events as RecordValue[]).map((item) => ({
      ...item,
      skillDeltas: isRecord(item.skillDeltas) ? item.skillDeltas : {},
    })),
    rewards: data.version === 1 ? [] : data.rewards,
    redemptions: data.version === 1 ? [] : data.redemptions,
    skills: data.version === 3 ? data.skills : [],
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
