"use client";

import { activityForDay, dateFromDay, periodFor } from "@/lib/analytics";
import { localDay, type GameState } from "@/lib/game";
import { Icon } from "./Icon";

const dayName = (day: string) => dateFromDay(day).toLocaleDateString("uk-UA", { weekday: "short" }).replace(".", "");

export function WeekActivityStrip({ game }: { game: GameState }) {
  const today = localDay();
  const days = periodFor("week").days;
  return <section aria-label="Активність тижня">
    <h2 className="mb-3 text-[19px] font-semibold">Активність тижня</h2>
    <div className="grid grid-cols-7 gap-1.5">{days.map((day) => {
      const activity = activityForDay(game, day);
      const rest = game.restDays.includes(day);
      const active = activity.quests.length + activity.sessions.length > 0;
      return <div key={day} className="min-w-0 text-center"><span className="mb-2 block text-xs capitalize text-muted">{dayName(day)}</span><div className={`flex h-10 items-center justify-center rounded-xl ${rest ? "bg-raised text-muted" : active ? "bg-[#234237] text-mint" : "bg-surface text-muted"}`} aria-label={`${dateFromDay(day).toLocaleDateString("uk-UA", { day: "numeric", month: "long" })}: ${rest ? "відпочинок" : active ? "є виконані дії" : day > today ? "попереду" : "без записів"}`}><span aria-hidden="true">{rest ? "—" : active ? <Icon name="check" className="h-5 w-5" /> : day === today ? "○" : "·"}</span></div></div>;
    })}</div>
  </section>;
}

export function WeekDayPicker({ selected, onSelect }: { selected: string; onSelect: (day: string) => void }) {
  const days = periodFor("week").days;
  return <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="День тижня">{days.map((day) => <button key={day} type="button" aria-pressed={selected === day} aria-label={dateFromDay(day).toLocaleDateString("uk-UA", { weekday: "long", day: "numeric", month: "long" })} className="week-day min-w-0 px-1 py-1 text-center" onClick={() => onSelect(day)}><span className="block text-[11px] capitalize text-muted">{dayName(day)}</span><span className="mt-0.5 block text-lg font-semibold tabular-nums">{dateFromDay(day).getDate()}</span></button>)}</div>;
}
