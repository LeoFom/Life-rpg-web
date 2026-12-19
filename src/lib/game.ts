export type Difficulty = "easy" | "normal" | "hard";
export type RepeatRule = "once" | "daily" | "weekdays";
import type { Exercise, TrainingProgram, TrainingSession } from "./training";
export type MassUnit = "kg" | "lb";
export type DistanceUnit = "km" | "mi";
export type GameSettings = { massUnit: MassUnit; distanceUnit: DistanceUnit };
export type JournalKind = "note" | "win" | "lesson" | "reflection";
export type JournalEntry = { id: string; day: string; kind: JournalKind; text: string; archived: boolean; createdAt: string; updatedAt: string };

export type Profile = {
  name: string;
  vision: string;
  createdAt: string;
};

export type Quest = {
  id: string;
  title: string;
  detail: string;
  difficulty: Difficulty;
  priority: number;
  createdAt: string;
  dueAt: string | null;
  completedAt: string | null;
  completionNumber: number;
  lastRewardKey: string | null;
  archived: boolean;
  skillId: string | null;
  goalId: string | null;
};

export type QuestTemplate = {
  id: string;
  title: string;
  detail: string;
  difficulty: Difficulty;
  priority: number;
  repeatRule: Exclude<RepeatRule, "once">;
  weekdays: number[];
  startDay: string;
  archived: boolean;
  createdAt: string;
  skillId: string | null;
  goalId: string | null;
};

export type Occurrence = Quest & {
  templateId: string;
  day: string;
};

export type Goal = {
  id: string;
  title: string;
  motivation: string;
  outcome: string;
  archived: boolean;
  createdAt: string;
};

export type Milestone = {
  id: string;
  goalId: string;
  title: string;
  completedAt: string | null;
  archived: boolean;
  createdAt: string;
};

export type RewardEvent = {
  id: string;
  sourceKey: string;
  kind: "onboarding" | "quest" | "questUndo" | "purchase" | "training" | "trainingCorrection" | "trainingUndo";
  day: string;
  occurredAt: string;
  xpDelta: number;
  goldDelta: number;
  questId: string | null;
  ruleVersion: 1;
  skillDeltas: Record<string, number>;
};

export type Skill = { id: string; title: string; archived: boolean; createdAt: string };

export type PersonalReward = {
  id: string;
  title: string;
  description: string;
  cost: number;
  archived: boolean;
  createdAt: string;
};

export type Redemption = {
  id: string;
  rewardId: string;
  title: string;
  cost: number;
  redeemedAt: string;
  usedAt: string | null;
};

export type GameState = {
  version: 6;
  profile: Profile | null;
  quests: Quest[];
  templates: QuestTemplate[];
  occurrences: Occurrence[];
  goals: Goal[];
  milestones: Milestone[];
  events: RewardEvent[];
  rewards: PersonalReward[];
  redemptions: Redemption[];
  skills: Skill[];
  exercises: Exercise[];
  programs: TrainingProgram[];
  sessions: TrainingSession[];
  settings: GameSettings;
  journal: JournalEntry[];
  restDays: string[];
};

export const emptyGame = (): GameState => ({
  version: 6,
  profile: null,
  quests: [],
  templates: [],
  occurrences: [],
  goals: [],
  milestones: [],
  events: [],
  rewards: [],
  redemptions: [],
  skills: [],
  exercises: [],
  programs: [],
  sessions: [],
  settings: { massUnit: "kg", distanceUnit: "km" },
  journal: [],
  restDays: [],
});

export function localDay(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createGame(name: string, vision: string, firstQuest: string): GameState {
  const now = new Date().toISOString();
  const game = emptyGame();
  game.profile = { name: name.trim(), vision: vision.trim(), createdAt: now };
  game.events = [{
    id: crypto.randomUUID(),
    sourceKey: "onboarding:v1",
    kind: "onboarding",
    day: localDay(),
    occurredAt: now,
    xpDelta: 50,
    goldDelta: 5,
    questId: null,
    ruleVersion: 1,
    skillDeltas: {},
  }];
  if (firstQuest.trim()) {
    game.quests = [newQuest({ title: firstQuest, detail: "", difficulty: "normal", priority: 1, dueAt: null, skillId: null, goalId: null })];
  }
  return game;
}

export type QuestInput = {
  title: string;
  detail: string;
  difficulty: Difficulty;
  priority: number;
  dueAt: string | null;
  skillId: string | null;
  goalId: string | null;
};

export function newQuest(input: QuestInput): Quest {
  return {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    detail: input.detail.trim(),
    difficulty: input.difficulty,
    priority: input.priority,
    dueAt: input.dueAt,
    createdAt: new Date().toISOString(),
    completedAt: null,
    completionNumber: 0,
    lastRewardKey: null,
    archived: false,
    skillId: input.skillId,
    goalId: input.goalId,
  };
}

export function newTemplate(input: QuestInput, repeatRule: "daily" | "weekdays", weekdays: number[]): QuestTemplate {
  return {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    detail: input.detail.trim(),
    difficulty: input.difficulty,
    priority: input.priority,
    repeatRule,
    weekdays,
    startDay: localDay(),
    archived: false,
    createdAt: new Date().toISOString(),
    skillId: input.skillId,
    goalId: input.goalId,
  };
}

export function ensureTodayOccurrences(state: GameState, now = new Date()): GameState {
  const day = localDay(now);
  const added: Occurrence[] = [];
  for (const template of state.templates) {
    if (template.archived || template.startDay > day) continue;
    if (template.repeatRule === "weekdays" && !template.weekdays.includes(now.getDay())) continue;
    if (state.occurrences.some((item) => item.templateId === template.id && item.day === day)) continue;
    added.push({
      id: crypto.randomUUID(),
      title: template.title,
      detail: template.detail,
      difficulty: template.difficulty,
      priority: template.priority,
      createdAt: now.toISOString(),
      dueAt: null,
      completedAt: null,
      completionNumber: 0,
      lastRewardKey: null,
      archived: false,
      skillId: template.skillId,
      goalId: template.goalId,
      templateId: template.id,
      day,
    });
  }
  return added.length ? { ...state, occurrences: [...state.occurrences, ...added] } : state;
}

export type QuestItem = { kind: "once" | "recurring"; quest: Quest | Occurrence };

export function todayQuests(state: GameState, day = localDay()): QuestItem[] {
  const oneOffs = state.quests.filter((quest) => !quest.archived).map((quest) => ({ kind: "once" as const, quest }));
  const recurring = state.occurrences
    .filter((quest) => quest.day === day)
    .map((quest) => ({ kind: "recurring" as const, quest }));
  return [...oneOffs, ...recurring].sort((a, b) =>
    b.quest.priority - a.quest.priority || a.quest.createdAt.localeCompare(b.quest.createdAt));
}

export function questXP(difficulty: Difficulty): number {
  return difficulty === "easy" ? 10 : difficulty === "hard" ? 50 : 25;
}

export function dailyRepeatXP(events: RewardEvent[], day: string): number {
  return events.filter((event) => event.day === day && ["quest", "questUndo", "training", "trainingCorrection", "trainingUndo"].includes(event.kind))
    .reduce((sum, event) => sum + event.xpDelta, 0);
}

export function wallet(events: RewardEvent[]) {
  return {
    totalXP: Math.max(0, events.reduce((sum, event) => sum + event.xpDelta, 0)),
    gold: events.reduce((sum, event) => sum + event.goldDelta, 0),
  };
}

export function requiredXP(level: number): number {
  if (level < 1 || level > 99) return 0;
  return Math.round((500 + 20 * Math.pow(level - 1, 1.5)) / 10) * 10;
}

export function levelProgress(totalXP: number) {
  let spent = 0;
  for (let level = 1; level <= 99; level += 1) {
    const required = requiredXP(level);
    if (totalXP < spent + required) {
      return { level, currentXP: totalXP - spent, requiredXP: required, fraction: (totalXP - spent) / required };
    }
    spent += required;
  }
  return { level: 99, currentXP: requiredXP(99), requiredXP: requiredXP(99), fraction: 1 };
}

export function rankFor(level: number): string {
  const ranks = ["Новачок", "Шукач", "Учень", "Воїн", "Стратег", "Майстер", "Ветеран", "Чемпіон", "Герой", "Легенда"];
  return ranks[Math.min(9, Math.floor(level / 10))];
}

export function completeQuest(state: GameState, item: QuestItem): GameState {
  if (item.quest.completedAt) return state;
  const now = new Date().toISOString();
  const day = localDay();
  const nextNumber = item.quest.completionNumber + 1;
  const sourceKey = `quest:${item.quest.id}:${nextNumber}`;
  if (state.events.some((event) => event.sourceKey === sourceKey)) return state;
  const used = dailyRepeatXP(state.events, day);
  const awardedXP = Math.min(questXP(item.quest.difficulty), Math.max(0, 200 - used));
  const gold = Math.floor(awardedXP / 10);
  const updated = {
    ...item.quest,
    completedAt: now,
    completionNumber: nextNumber,
    lastRewardKey: sourceKey,
  };
  const event: RewardEvent = {
    id: crypto.randomUUID(), sourceKey, kind: "quest", day, occurredAt: now,
    xpDelta: awardedXP, goldDelta: gold, questId: item.quest.id, ruleVersion: 1,
    skillDeltas: item.quest.skillId ? { [item.quest.skillId]: awardedXP } : {},
  };
  return item.kind === "once"
    ? { ...state, quests: state.quests.map((quest) => quest.id === item.quest.id ? updated : quest), events: [...state.events, event] }
    : { ...state, occurrences: state.occurrences.map((quest) => quest.id === item.quest.id ? { ...quest, ...updated } : quest), events: [...state.events, event] };
}

export function undoQuest(state: GameState, item: QuestItem): GameState {
  const key = item.quest.lastRewardKey;
  if (!item.quest.completedAt || !key) return state;
  const original = state.events.find((event) => event.sourceKey === key);
  if (!original) return state;
  if (original.kind === "training") return state;
  const undoKey = `undo:${key}`;
  const event: RewardEvent = {
    ...original,
    id: crypto.randomUUID(),
    sourceKey: undoKey,
    kind: "questUndo",
    occurredAt: new Date().toISOString(),
    xpDelta: -original.xpDelta,
    goldDelta: -original.goldDelta,
    skillDeltas: Object.fromEntries(Object.entries(original.skillDeltas).map(([id, xp]) => [id, -xp])),
  };
  const events = state.events.some((candidate) => candidate.sourceKey === undoKey)
    ? state.events : [...state.events, event];
  const updated = { ...item.quest, completedAt: null, lastRewardKey: null };
  return item.kind === "once"
    ? { ...state, quests: state.quests.map((quest) => quest.id === item.quest.id ? updated : quest), events }
    : { ...state, occurrences: state.occurrences.map((quest) => quest.id === item.quest.id ? { ...quest, ...updated } : quest), events };
}

export function goalProgress(state: GameState, goalId: string) {
  const active = state.milestones.filter((item) => item.goalId === goalId && !item.archived);
  const completed = active.filter((item) => item.completedAt !== null).length;
  return { completed, total: active.length, fraction: active.length ? completed / active.length : 0 };
}

export function redeemReward(state: GameState, rewardId: string): GameState {
  const reward = state.rewards.find((item) => item.id === rewardId && !item.archived);
  if (!reward || !Number.isInteger(reward.cost) || reward.cost <= 0 || wallet(state.events).gold < reward.cost) return state;
  const now = new Date().toISOString();
  const redemption: Redemption = {
    id: crypto.randomUUID(), rewardId, title: reward.title, cost: reward.cost,
    redeemedAt: now, usedAt: null,
  };
  const event: RewardEvent = {
    id: crypto.randomUUID(), sourceKey: `purchase:${redemption.id}`, kind: "purchase",
    day: localDay(), occurredAt: now, xpDelta: 0, goldDelta: -reward.cost,
    questId: null, ruleVersion: 1,
    skillDeltas: {},
  };
  return { ...state, redemptions: [...state.redemptions, redemption], events: [...state.events, event] };
}

export function skillProgress(state: GameState, skillId: string) {
  const xp = Math.max(0, state.events.reduce((sum, event) => sum + (event.skillDeltas[skillId] ?? 0), 0));
  let spent = 0;
  for (let level = 1; level <= 99; level += 1) {
    const required = Math.round((150 + 10 * Math.pow(level - 1, 1.3)) / 10) * 10;
    if (xp < spent + required) return { level, currentXP: xp - spent, requiredXP: required, totalXP: xp, fraction: (xp - spent) / required };
    spent += required;
  }
  return { level: 100, currentXP: 0, requiredXP: 0, totalXP: xp, fraction: 1 };
}
