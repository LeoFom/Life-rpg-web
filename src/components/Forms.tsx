"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "./Icon";
import type { Difficulty, Goal, Milestone, Quest, QuestInput, QuestTemplate, RepeatRule, Skill } from "@/lib/game";

export function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className="max-h-[calc(100dvh-24px-env(safe-area-inset-bottom))] w-full min-w-0 max-w-lg overflow-x-hidden overflow-y-auto overscroll-contain rounded-[22px] border border-line bg-surface p-4 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
          <button type="button" className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-raised" aria-label="Закрити" onClick={onClose}><Icon name="close" className="h-5 w-5" /></button>
        </div>
        {children}
      </section>
    </div>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return <span className="mb-2 block text-sm font-medium text-muted">{children}</span>;
}

export function QuestForm({ onClose, onSave, initial, skills, goals }: {
  onClose: () => void;
  onSave: (input: QuestInput, repeat: RepeatRule, weekdays: number[]) => void;
  initial?: { quest: Quest | QuestTemplate; repeat: RepeatRule };
  skills: Skill[];
  goals: Goal[];
}) {
  const [title, setTitle] = useState(initial?.quest.title ?? "");
  const [detail, setDetail] = useState(initial?.quest.detail ?? "");
  const [difficulty, setDifficulty] = useState<Difficulty>(initial?.quest.difficulty ?? "normal");
  const [priority, setPriority] = useState(initial?.quest.priority ?? 1);
  const [repeat, setRepeat] = useState<RepeatRule>(initial?.repeat ?? "once");
  const [weekdays, setWeekdays] = useState<number[]>(initial && "weekdays" in initial.quest ? initial.quest.weekdays : [1, 2, 3, 4, 5]);
  const [dueAt, setDueAt] = useState(initial && "dueAt" in initial.quest ? initial.quest.dueAt?.slice(0, 10) ?? "" : "");
  const [skillId, setSkillId] = useState(initial?.quest.skillId ?? "");
  const [goalId, setGoalId] = useState(initial?.quest.goalId ?? "");

  const days = [{ id: 1, label: "Пн" }, { id: 2, label: "Вт" }, { id: 3, label: "Ср" }, { id: 4, label: "Чт" }, { id: 5, label: "Пт" }, { id: 6, label: "Сб" }, { id: 0, label: "Нд" }];
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || (repeat === "weekdays" && weekdays.length === 0)) return;
    onSave({
      title, detail, difficulty, priority,
      dueAt: repeat === "once" && dueAt ? new Date(`${dueAt}T12:00:00`).toISOString() : null,
      skillId: skillId || null,
      goalId: goalId || null,
    }, repeat, weekdays);
  }

  return <ModalShell title={initial ? "Редагувати квест" : "Новий квест"} onClose={onClose}>
    <form className="space-y-4" onSubmit={submit}>
      <label className="block"><FieldLabel>Назва квесту</FieldLabel><input className="field" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Наприклад, пройти 20 хвилин" required maxLength={120} /></label>
      <label className="block"><FieldLabel>Опис · необов’язково</FieldLabel><textarea className="field min-h-24 resize-y" value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="Що саме потрібно зробити?" maxLength={500} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="min-w-0"><FieldLabel>Складність</FieldLabel><select className="field" value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}><option value="easy">Легка · 10 EXP</option><option value="normal">Звичайна · 25 EXP</option><option value="hard">Складна · 50 EXP</option></select></label>
        <label className="min-w-0"><FieldLabel>Пріоритет</FieldLabel><select className="field" value={priority} onChange={(event) => setPriority(Number(event.target.value))}><option value={0}>Низький</option><option value={1}>Звичайний</option><option value={2}>Високий</option></select></label>
      </div>
      <label className="block"><FieldLabel>Повторення</FieldLabel><select className="field disabled:text-muted" value={repeat} disabled={!!initial && initial.repeat === "once"} onChange={(event) => setRepeat(event.target.value as RepeatRule)}><option value="once" disabled={!!initial && initial.repeat !== "once"}>Один раз</option><option value="daily" disabled={!!initial && initial.repeat === "once"}>Щодня</option><option value="weekdays" disabled={!!initial && initial.repeat === "once"}>У вибрані дні</option></select></label>
      {skills.some((skill) => !skill.archived) && <label className="block"><FieldLabel>Навичка · необов’язково</FieldLabel><select className="field" value={skillId} onChange={(event) => setSkillId(event.target.value)}><option value="">Без прив’язки</option>{skills.filter((skill) => !skill.archived || skill.id === skillId).map((skill) => <option value={skill.id} key={skill.id}>{skill.title}</option>)}</select></label>}
      {goals.some((goal) => !goal.archived) && <label className="block"><FieldLabel>Ціль · необов’язково</FieldLabel><select className="field" value={goalId} onChange={(event) => setGoalId(event.target.value)}><option value="">Без прив’язки</option>{goals.filter((goal) => !goal.archived || goal.id === goalId).map((goal) => <option value={goal.id} key={goal.id}>{goal.title}</option>)}</select></label>}
      {repeat === "once" && <label className="block min-w-0"><FieldLabel>Термін · необов’язково</FieldLabel><input className="field block min-w-0 max-w-full" type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} /></label>}
      {repeat === "weekdays" && <fieldset><legend className="mb-2 text-sm font-medium text-muted">Дні тижня</legend><div className="grid grid-cols-7 gap-1.5">{days.map((day) => <button type="button" key={day.id} aria-pressed={weekdays.includes(day.id)} onClick={() => setWeekdays((current) => current.includes(day.id) ? current.filter((item) => item !== day.id) : [...current, day.id])} className={`min-h-11 rounded-xl border text-sm font-semibold ${weekdays.includes(day.id) ? "border-mint bg-mint text-[#0b2118]" : "border-line bg-raised text-muted"}`}>{day.label}</button>)}</div>{weekdays.length === 0 && <p className="mt-2 text-sm text-[#f2c477]">Виберіть хоча б один день.</p>}</fieldset>}
      <button className="action w-full" type="submit">{initial ? "Зберегти зміни" : "Створити квест"}</button>
    </form>
  </ModalShell>;
}

export function VisionForm({ initial, onClose, onSave }: { initial: string; onClose: () => void; onSave: (text: string) => void }) {
  const [text, setText] = useState(initial);
  return <ModalShell title="Моя вершина" onClose={onClose}><form onSubmit={(event) => { event.preventDefault(); onSave(text); }} className="space-y-5"><p className="text-sm leading-relaxed text-muted">Опишіть напрям, до якого хочете рухатися. Це можна змінити будь-коли.</p><label className="block"><FieldLabel>Ваше бачення</FieldLabel><textarea className="field min-h-48 resize-y" value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} autoFocus /></label><button className="action w-full" type="submit">Зберегти бачення</button></form></ModalShell>;
}

export function GoalForm({ goal, onClose, onSave }: { goal?: Goal; onClose: () => void; onSave: (value: Pick<Goal, "title" | "motivation" | "outcome">) => void }) {
  const [title, setTitle] = useState(goal?.title ?? "");
  const [motivation, setMotivation] = useState(goal?.motivation ?? "");
  const [outcome, setOutcome] = useState(goal?.outcome ?? "");
  return <ModalShell title={goal ? "Редагувати ціль" : "Нова ціль"} onClose={onClose}><form className="space-y-5" onSubmit={(event) => { event.preventDefault(); if (title.trim()) onSave({ title: title.trim(), motivation: motivation.trim(), outcome: outcome.trim() }); }}><label className="block"><FieldLabel>Назва цілі</FieldLabel><input className="field" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={120} autoFocus /></label><label className="block"><FieldLabel>Чому це важливо?</FieldLabel><textarea className="field min-h-24 resize-y" value={motivation} onChange={(event) => setMotivation(event.target.value)} maxLength={500} /></label><label className="block"><FieldLabel>Яким буде результат?</FieldLabel><textarea className="field min-h-24 resize-y" value={outcome} onChange={(event) => setOutcome(event.target.value)} maxLength={500} /></label><button className="action w-full" type="submit">{goal ? "Зберегти зміни" : "Створити ціль"}</button></form></ModalShell>;
}

export function MilestoneForm({ milestone, onClose, onSave }: { milestone?: Milestone; onClose: () => void; onSave: (title: string) => void }) {
  const [title, setTitle] = useState(milestone?.title ?? "");
  return <ModalShell title={milestone ? "Редагувати етап" : "Новий етап"} onClose={onClose}><form className="space-y-5" onSubmit={(event) => { event.preventDefault(); if (title.trim()) onSave(title.trim()); }}><label className="block"><FieldLabel>Назва етапу</FieldLabel><input className="field" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={120} autoFocus placeholder="Наприклад, завершити перший тиждень" /></label><button className="action w-full" type="submit">{milestone ? "Зберегти зміни" : "Додати етап"}</button></form></ModalShell>;
}
