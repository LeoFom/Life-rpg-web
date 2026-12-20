"use client";

import { useState } from "react";
import { activityForDay, dateFromDay, periodFor, plannedForDay, type PeriodKind } from "@/lib/analytics";
import { localDay, type GameState } from "@/lib/game";

const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];

export function CalendarView({ game, update, back, openJournal, openQuests }: {
  game: GameState;
  update: (work: (state: GameState) => GameState) => boolean;
  back: () => void;
  openJournal: (day: string) => void;
  openQuests: () => void;
}) {
  const today = localDay();
  const [mode, setMode] = useState<PeriodKind>("month");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(today);
  const period = periodFor(mode, offset);
  const details = activityForDay(game, selected);
  const planned = plannedForDay(game, selected);
  const isRest = game.restDays.includes(selected);
  function move(direction: number) {
    const next = offset + direction;
    setOffset(next);
    setSelected(periodFor(mode, next).days[0]);
  }
  function chooseMode(value: PeriodKind) { setMode(value); setOffset(0); setSelected(today); }
  const padding = mode === "month" ? (dateFromDay(period.start).getDay() + 6) % 7 : 0;
  return <div className="space-y-5">
    <button className="quiet-action" onClick={back}>← Назад на головну</button>
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Вигляд календаря"><button aria-pressed={mode === "month"} className={`muted-button ${mode === "month" ? "border-mint bg-[#1c3b32] text-mint" : ""}`} onClick={() => chooseMode("month")}>Місяць</button><button aria-pressed={mode === "week"} className={`muted-button ${mode === "week" ? "border-mint bg-[#1c3b32] text-mint" : ""}`} onClick={() => chooseMode("week")}>Тиждень</button></div>
    <section className="card p-3 sm:p-5"><div className="flex items-center justify-between gap-2"><button className="muted-button h-11 w-11" onClick={() => move(-1)} aria-label="Попередній період">←</button><h2 className="text-center text-lg font-bold capitalize">{period.label}</h2><button className="muted-button h-11 w-11" onClick={() => move(1)} aria-label="Наступний період">→</button></div>
      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs text-muted">{weekdays.map((item) => <span key={item}>{item}</span>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">{Array.from({ length: padding }, (_, index) => <span key={`blank-${index}`} />)}{period.days.map((day) => {
        const activity = activityForDay(game, day);
        const plan = day >= today ? plannedForDay(game, day) : { quests: [], trainings: [] };
        const rest = game.restDays.includes(day);
        return <button key={day} aria-label={`${dateFromDay(day).toLocaleDateString("uk-UA", { day: "numeric", month: "long" })}${rest ? ", день відпочинку" : ""}${activity.quests.length + activity.sessions.length ? ", є виконані дії" : ""}`} aria-pressed={selected === day} onClick={() => setSelected(day)} className={`flex min-h-12 min-w-0 flex-col items-center justify-center rounded-lg border text-sm tabular-nums ${selected === day ? "border-mint bg-[#1c3b32] text-mint" : day === today ? "border-gold text-gold" : "border-transparent text-ink hover:bg-raised"}`}><span>{dateFromDay(day).getDate()}</span><span aria-hidden="true" className={`mt-1 h-1.5 w-1.5 rounded-full ${rest ? "bg-[#a7b7c5]" : activity.quests.length + activity.sessions.length ? "bg-mint" : plan.quests.length + plan.trainings.length ? "bg-gold" : "bg-transparent"}`} /></button>;
      })}</div>
      <button className="quiet-action mt-2 w-full text-sm" onClick={() => { setOffset(0); setSelected(today); }}>Сьогодні</button>
    </section>
    <section className="card space-y-4 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold capitalize">{dateFromDay(selected).toLocaleDateString("uk-UA", { weekday: "long", day: "numeric", month: "long" })}</h2><p className="mt-1 text-sm text-muted">{details.xp} EXP · {details.gold >= 0 ? "+" : ""}{details.gold} золота</p></div><button className={`muted-button px-3 text-sm ${isRest ? "border-mint text-mint" : ""}`} aria-pressed={isRest} onClick={() => update((state) => ({ ...state, restDays: isRest ? state.restDays.filter((day) => day !== selected) : [...state.restDays, selected].sort() }))}>{isRest ? "Відпочинок заплановано ✓" : "Позначити день відпочинку"}</button></div>
      {details.quests.length + details.sessions.length + details.journal.length === 0 && <p className="text-sm text-muted">Фактичних записів за цей день немає.</p>}
      {details.quests.map((item) => <p key={item.id} className="text-sm">✓ Квест: {item.title}</p>)}
      {details.sessions.map((item) => <p key={item.id} className="text-sm">✓ Тренування: {item.title}</p>)}
      {details.journal.map((item) => <p key={item.id} className="line-clamp-2 text-sm">✎ {item.text}</p>)}
      {selected >= today && (planned.quests.length + planned.trainings.length > 0) && <div className="border-t border-line pt-3"><p className="mb-2 text-sm font-semibold text-muted">У плані</p>{planned.quests.map((title, index) => <p className="text-sm text-muted" key={`quest-${index}`}>Квест: {title}</p>)}{planned.trainings.map((title, index) => <p className="text-sm text-muted" key={`training-${index}`}>Програма: {title}</p>)}</div>}
      <div className="flex flex-wrap gap-3 border-t border-line pt-3"><button className="quiet-action" onClick={() => openJournal(selected)}>Запис у щоденник</button><button className="quiet-action" onClick={openQuests}>Квести</button></div>
    </section>
    <p className="text-xs leading-relaxed text-muted">М’ятна позначка означає фактичну дію, золота — заплановану, сіра — відпочинок. Порожні дні не оцінюються.</p>
  </div>;
}
