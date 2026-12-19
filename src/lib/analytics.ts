import { localDay, type GameState } from "./game";

export type PeriodKind = "week" | "month";
export type Period = { start: string; end: string; days: string[]; label: string };

export function dateFromDay(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date, 12);
}
export function addDays(day: string, amount: number): string {
  const date = dateFromDay(day);
  date.setDate(date.getDate() + amount);
  return localDay(date);
}
export function periodFor(kind: PeriodKind, offset = 0, today = new Date()): Period {
  const first = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  if (kind === "week") {
    first.setDate(first.getDate() - ((first.getDay() + 6) % 7) + offset * 7);
    const start = localDay(first);
    const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
    return { start, end: days[6], days, label: `${first.toLocaleDateString("uk-UA", { day: "numeric", month: "short" })} — ${dateFromDay(days[6]).toLocaleDateString("uk-UA", { day: "numeric", month: "short", year: "numeric" })}` };
  }
  first.setDate(1);
  first.setMonth(first.getMonth() + offset);
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const start = localDay(first);
  const days = Array.from({ length: count }, (_, index) => addDays(start, index));
  return { start, end: days[count - 1], days, label: first.toLocaleDateString("uk-UA", { month: "long", year: "numeric" }) };
}
export function activityForDay(state: GameState, day: string) {
  const events = state.events.filter((event) => event.day === day);
  const quests = [...state.quests, ...state.occurrences].filter((item) => item.completedAt && localDay(new Date(item.completedAt)) === day);
  const sessions = state.sessions.filter((item) => item.status === "completed" && item.completedAt && localDay(new Date(item.completedAt)) === day);
  const journal = state.journal.filter((item) => item.day === day && !item.archived);
  return { xp: events.reduce((sum, item) => sum + item.xpDelta, 0), gold: events.reduce((sum, item) => sum + item.goldDelta, 0), quests, sessions, journal };
}
export function plannedForDay(state: GameState, day: string) {
  const date = dateFromDay(day);
  const weekday = date.getDay();
  const quests = [
    ...state.quests.filter((item) => !item.archived && !item.completedAt && item.dueAt && localDay(new Date(item.dueAt)) === day).map((item) => item.title),
    ...state.templates.filter((item) => !item.archived && item.startDay <= day && (item.repeatRule === "daily" || item.weekdays.includes(weekday))).map((item) => item.title),
  ];
  const trainings = state.programs.filter((item) => !item.archived && item.weekday === weekday).map((item) => item.title);
  return { quests, trainings };
}
export function periodStats(state: GameState, period: Period) {
  const events = state.events.filter((item) => item.day >= period.start && item.day <= period.end);
  const byDay = Object.fromEntries(period.days.map((day) => [day, 0])) as Record<string, number>;
  const sources = { quests: 0, training: 0, onboarding: 0 };
  const skills: Record<string, number> = {};
  for (const event of events) {
    byDay[event.day] = (byDay[event.day] ?? 0) + event.xpDelta;
    if (event.kind === "quest" || event.kind === "questUndo") sources.quests += event.xpDelta;
    else if (event.kind === "training" || event.kind === "trainingCorrection" || event.kind === "trainingUndo") sources.training += event.xpDelta;
    else if (event.kind === "onboarding") sources.onboarding += event.xpDelta;
    for (const [id, xp] of Object.entries(event.skillDeltas)) skills[id] = (skills[id] ?? 0) + xp;
  }
  const quests = [...state.quests, ...state.occurrences].filter((item) => item.completedAt && localDay(new Date(item.completedAt)) >= period.start && localDay(new Date(item.completedAt)) <= period.end).length;
  const training = state.sessions.filter((item) => item.status === "completed" && item.completedAt && localDay(new Date(item.completedAt)) >= period.start && localDay(new Date(item.completedAt)) <= period.end).length;
  return { xp: events.reduce((sum, item) => sum + item.xpDelta, 0), goldEarned: events.filter((item) => item.kind !== "purchase").reduce((sum, item) => sum + item.goldDelta, 0), goldSpent: -events.filter((item) => item.kind === "purchase").reduce((sum, item) => sum + item.goldDelta, 0), quests, training, byDay, sources, skills };
}
export function groupBars(period: Period, values: Record<string, number>, kind: PeriodKind) {
  if (kind === "week") return period.days.map((day) => ({ label: dateFromDay(day).toLocaleDateString("uk-UA", { weekday: "short" }), value: values[day] ?? 0 }));
  const bars: { label: string; value: number }[] = [];
  for (let index = 0; index < period.days.length; index += 7) {
    const slice = period.days.slice(index, index + 7);
    bars.push({ label: `${dateFromDay(slice[0]).getDate()}–${dateFromDay(slice[slice.length - 1]).getDate()}`, value: slice.reduce((sum, day) => sum + (values[day] ?? 0), 0) });
  }
  return bars;
}
