"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { GoalForm, MilestoneForm, QuestForm, VisionForm } from "./Forms";
import { Icon, type IconName } from "./Icon";
import { RewardsView } from "./RewardsView";
import { SettingsView } from "./SettingsView";
import { SkillsView } from "./SkillsView";
import { TrainingView } from "./TrainingView";
import { CalendarView } from "./CalendarView";
import { JournalView } from "./JournalView";
import { StatisticsView } from "./StatisticsView";
import { QuestManagerView } from "./QuestManagerView";
import {
  completeQuest, createGame, ensureTodayOccurrences, goalProgress, levelProgress,
  localDay, newQuest, newTemplate, rankFor, todayQuests, undoQuest, wallet,
  type GameState, type Goal, type QuestInput, type QuestItem, type RepeatRule,
} from "@/lib/game";
import { getGameSnapshot, getServerGameSnapshot, subscribeGame, updateGame } from "@/lib/gameStore";

type Tab = "home" | "quests" | "character" | "path" | "training" | "calendar" | "statistics" | "journal" | "rewards" | "settings" | "skills";
type Modal = { type: "quest"; questId?: string; templateId?: string } | { type: "vision" } | { type: "goal"; goalId?: string } | { type: "milestone"; goalId: string; milestoneId?: string };

const nav: { id: Tab; label: string; mobileLabel: string; icon: IconName }[] = [
  { id: "home", label: "Головна", mobileLabel: "Головна", icon: "home" },
  { id: "quests", label: "Квести", mobileLabel: "Квести", icon: "quests" },
  { id: "character", label: "Герой", mobileLabel: "Герой", icon: "hero" },
  { id: "path", label: "Мій шлях", mobileLabel: "Шлях", icon: "path" },
  { id: "training", label: "Розвиток", mobileLabel: "Трен.", icon: "training" },
];

function ProgressBar({ value, label }: { value: number; label: string }) {
  return <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} className="progress-track h-2 w-full overflow-hidden rounded-full"><div className="progress-fill h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} /></div>;
}

function SectionHeading({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return <div className="flex min-h-11 items-center justify-between gap-3"><h2 className="text-xl font-semibold tracking-tight">{title}</h2>{action && onAction && <button className="quiet-action shrink-0" onClick={onAction}>{action}</button>}</div>;
}

function EmptyState({ title, description, action, onAction }: { title: string; description: string; action?: string; onAction?: () => void }) {
  return <div className="card p-5"><p className="font-semibold">{title}</p><p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>{action && onAction && <button className="quiet-action mt-3" onClick={onAction}>{action}</button>}</div>;
}

function Onboarding({ onStart }: { onStart: (name: string, vision: string, firstQuest: string) => void }) {
  const [name, setName] = useState("");
  const [vision, setVision] = useState("");
  const [firstQuest, setFirstQuest] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim()) onStart(name, vision, firstQuest);
  }
  return <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-5 py-10 sm:px-8">
    <div className="mb-7 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#9a8658] bg-[#2e322c] text-gold"><Icon name="path" className="h-8 w-8" /></div>
    <p className="mb-3 text-sm font-medium text-gold">Life RPG</p>
    <h1 className="max-w-md text-[clamp(2.5rem,10vw,4rem)] font-bold leading-[1.03] tracking-tight">Твій шлях починається тут.</h1>
    <p className="mt-5 max-w-md text-base leading-relaxed text-muted">Перетвори щоденні дії на видимий поступ. Почни з імені, а бачення й перший квест можеш додати зараз або згодом.</p>
    <form onSubmit={submit} className="card mt-9 space-y-5 p-5 sm:p-7">
      <label className="block"><span className="mb-2 block text-sm font-medium text-muted">Ім’я героя</span><input className="field" autoFocus required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder="Як до тебе звертатися?" /></label>
      <label className="block"><span className="mb-2 block text-sm font-medium text-muted">Моя вершина · необов’язково</span><textarea className="field min-h-24 resize-y" maxLength={2000} value={vision} onChange={(event) => setVision(event.target.value)} placeholder="До чого ти прагнеш?" /></label>
      <label className="block"><span className="mb-2 block text-sm font-medium text-muted">Перший квест · необов’язково</span><input className="field" maxLength={120} value={firstQuest} onChange={(event) => setFirstQuest(event.target.value)} placeholder="Одна невелика дія на сьогодні" /></label>
      <button type="submit" className="action w-full">Почати шлях</button>
      <p className="text-center text-xs leading-relaxed text-[#98a6b2]">Дані зберігаються в цьому браузері. За старт нараховується 50 EXP і 5 Gold.</p>
    </form>
  </main>;
}

function QuestRow({ item, onToggle }: { item: QuestItem; onToggle: () => void }) {
  const completed = item.quest.completedAt !== null;
  const xp = item.quest.difficulty === "easy" ? 10 : item.quest.difficulty === "hard" ? 50 : 25;
  return <div className="card flex items-center gap-3 p-3 sm:p-4">
    <button type="button" onClick={onToggle} aria-label={`${completed ? "Скасувати виконання" : "Виконати"}: ${item.quest.title}`} aria-pressed={completed} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${completed ? "border-mint bg-[#1c3b32] text-mint" : "border-[#627380] text-muted hover:border-mint"}`}><Icon name={completed ? "check" : "plus"} className="h-6 w-6" /></button>
    <div className="min-w-0 flex-1"><p className={`font-semibold leading-snug ${completed ? "text-muted line-through decoration-[#627380]" : "text-ink"}`}>{item.quest.title}</p>{item.quest.detail && <p className="mt-1 line-clamp-2 text-sm text-muted">{item.quest.detail}</p>}<div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#98a6b2]"><span>{item.kind === "recurring" ? "Повторюваний" : "Разовий"}</span><span>{item.quest.priority === 2 ? "Високий пріоритет" : item.quest.priority === 0 ? "Низький пріоритет" : "Звичайний пріоритет"}</span></div></div>
    <span className="shrink-0 text-sm font-semibold text-gold">+{xp} EXP</span>
  </div>;
}

function HeroCard({ state }: { state: GameState }) {
  const points = wallet(state.events);
  const level = levelProgress(points.totalXP);
  return <section className="hero-card relative overflow-hidden rounded-[22px] border border-[#39534f] p-5 sm:p-7">
    <svg className="pointer-events-none absolute bottom-0 right-0 h-40 w-64 opacity-[0.12]" viewBox="0 0 256 160" aria-hidden="true"><path d="M0 160 70 62l45 65 37-46 36 44 27-35 41 70z" fill="#9ed7c0" /></svg>
    <div className="relative flex items-start justify-between gap-4"><div><p className="text-sm text-muted">Твій герой</p><h2 className="mt-1 text-2xl font-bold tracking-tight">{state.profile?.name}</h2><p className="mt-1 text-sm text-muted">{rankFor(level.level)}</p></div><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#69d4ae] bg-[#214b3d] text-mint"><Icon name="hero" className="h-7 w-7" /></div></div>
    <div className="relative mt-8 flex items-end justify-between gap-4"><div className="flex items-baseline gap-2"><span className="text-sm font-semibold tracking-[0.12em] text-muted">LVL</span><strong className="text-6xl font-bold leading-none tracking-tight tabular-nums">{level.level}</strong></div><div className="pb-1 text-right"><span className="text-xl font-bold tabular-nums text-gold">{points.gold}</span><span className="ml-1 text-sm text-gold">Gold</span></div></div>
    <div className="relative mt-7"><ProgressBar value={level.fraction} label={`${level.currentXP} із ${level.requiredXP} EXP до наступного рівня`} /><p className="mt-2 text-sm tabular-nums text-muted">{level.currentXP} / {level.requiredXP} EXP</p></div>
  </section>;
}

function HomeView({ state, setTab, addQuest, toggleQuest }: { state: GameState; setTab: (tab: Tab) => void; addQuest: () => void; toggleQuest: (item: QuestItem) => void }) {
  const priorities = todayQuests(state).filter((item) => !item.quest.completedAt).slice(0, 3);
  const goal = state.goals.find((item) => !item.archived);
  const progress = goal ? goalProgress(state, goal.id) : null;
  return <div className="space-y-7"><HeroCard state={state} /><button className="card flex min-h-14 w-full items-center justify-between px-4 font-semibold hover:border-[#627380]" onClick={() => setTab("calendar")}>Календар дій і відпочинку<Icon name="chevron" className="h-5 w-5 text-muted" /></button><section className="space-y-3"><SectionHeading title="Пріоритети" action="Усі квести" onAction={() => setTab("quests")} />{priorities.length ? priorities.map((item) => <QuestRow key={item.quest.id} item={item} onToggle={() => toggleQuest(item)} />) : <EmptyState title="Сьогодні поки без квестів" description="Додай невелику дію, щоб почати рух." action="Додати квест" onAction={addQuest} />}</section>{goal && <section className="space-y-3"><SectionHeading title="Активна ціль" action="Мій шлях" onAction={() => setTab("path")} /><button className="card w-full p-5 text-left hover:border-[#627380]" onClick={() => setTab("path")}><p className="text-lg font-semibold">{goal.title}</p>{goal.outcome && <p className="mt-2 text-sm text-muted">{goal.outcome}</p>}{progress && progress.total > 0 && <div className="mt-4"><ProgressBar value={progress.fraction} label={`Прогрес цілі: ${progress.completed} із ${progress.total} етапів`} /><p className="mt-2 text-xs tabular-nums text-muted">{progress.completed} / {progress.total} етапів</p></div>}</button></section>}<button className="action flex w-full items-center justify-center gap-2" onClick={addQuest}><Icon name="plus" className="h-5 w-5" />Додати квест</button></div>;
}

function CharacterView({ state }: { state: GameState }) {
  const points = wallet(state.events);
  const level = levelProgress(points.totalXP);
  const completed = state.quests.filter((item) => item.completedAt).length + state.occurrences.filter((item) => item.completedAt).length;
  const trainings = state.sessions.filter((item) => item.status === "completed").length;
  return <div className="space-y-6"><div className="card flex items-center gap-4 p-5"><div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-[#55ad8d] bg-[#234338] text-mint"><Icon name="hero" className="h-11 w-11" /></div><div><h2 className="text-2xl font-bold">{state.profile?.name}</h2><p className="mt-1 text-muted">{rankFor(level.level)}</p></div></div><div className="grid grid-cols-2 gap-3"><div className="card p-5"><p className="text-sm text-muted">Рівень</p><p className="mt-2 text-4xl font-bold tabular-nums">{level.level}</p></div><div className="card p-5"><p className="text-sm text-muted">Gold</p><p className="mt-2 text-4xl font-bold tabular-nums text-gold">{points.gold}</p></div></div><div className="card p-5"><div className="flex items-baseline justify-between gap-3"><h2 className="text-lg font-semibold">Досвід</h2><span className="text-sm tabular-nums text-muted">{points.totalXP} EXP усього</span></div><div className="mt-4"><ProgressBar value={level.fraction} label={`${level.currentXP} із ${level.requiredXP} EXP до наступного рівня`} /></div><p className="mt-2 text-sm tabular-nums text-muted">{level.currentXP} / {level.requiredXP} EXP до наступного рівня</p></div><div className="grid grid-cols-2 gap-3"><div className="card p-5"><p className="text-sm text-muted">Квестів виконано</p><strong className="mt-2 block text-2xl tabular-nums">{completed}</strong></div><div className="card p-5"><p className="text-sm text-muted">Тренувань завершено</p><strong className="mt-2 block text-2xl tabular-nums">{trainings}</strong></div></div><p className="px-1 text-sm leading-relaxed text-muted">Досвід і Gold нараховуються за квести й тренування. Прогрес цілей відображає виконані етапи окремо.</p></div>;
}

function GoalCard({ state, goal, onOpen }: { state: GameState; goal: Goal; onOpen: () => void }) {
  const progress = goalProgress(state, goal.id);
  return <button className="card w-full p-5 text-left hover:border-[#627380]" onClick={onOpen}><div className="flex items-start justify-between gap-3"><h3 className="text-lg font-semibold leading-snug">{goal.title}</h3><Icon name="chevron" className="h-5 w-5 shrink-0 text-muted" /></div>{goal.motivation && <p className="mt-2 line-clamp-2 text-sm text-muted">{goal.motivation}</p>}{goal.outcome && <p className="mt-2 line-clamp-2 text-sm text-muted">{goal.outcome}</p>}{progress.total > 0 && <div className="mt-4"><ProgressBar value={progress.fraction} label={`Прогрес цілі: ${progress.completed} із ${progress.total} етапів`} /><p className="mt-2 text-xs tabular-nums text-muted">{progress.completed} / {progress.total} етапів</p></div>}</button>;
}

function PathView({ state, goalId, setGoalId, setModal, changeGoal, changeMilestone }: {
  state: GameState;
  goalId: string | null;
  setGoalId: (value: string | null) => void;
  setModal: (value: Modal) => void;
  changeGoal: (id: string, archived: boolean) => void;
  changeMilestone: (id: string, action: "toggle" | "archive" | "restore") => void;
}) {
  const goal = state.goals.find((item) => item.id === goalId);
  if (goal) {
    const progress = goalProgress(state, goal.id);
    const milestones = state.milestones.filter((item) => item.goalId === goal.id && !item.archived);
    const archived = state.milestones.filter((item) => item.goalId === goal.id && item.archived);
    return <div className="space-y-5"><button className="quiet-action flex items-center gap-1" onClick={() => setGoalId(null)}><Icon name="chevron" className="h-4 w-4 rotate-180" />Назад до цілей</button><div className="card p-5 sm:p-7"><div className="flex flex-wrap items-start justify-between gap-3"><h2 className="text-2xl font-bold tracking-tight">{goal.title}</h2>{!goal.archived && <button className="muted-button flex items-center gap-2 px-3 text-sm" onClick={() => setModal({ type: "goal", goalId: goal.id })}><Icon name="edit" className="h-4 w-4" />Редагувати</button>}</div>{goal.motivation && <p className="mt-4 leading-relaxed text-muted">{goal.motivation}</p>}{goal.outcome && <p className="mt-3 leading-relaxed text-muted">Результат: {goal.outcome}</p>}{progress.total > 0 ? <div className="mt-6"><ProgressBar value={progress.fraction} label={`Прогрес цілі: ${progress.completed} із ${progress.total} етапів`} /><p className="mt-2 text-sm tabular-nums text-muted">{progress.completed} / {progress.total} етапів</p></div> : <p className="mt-5 text-sm text-muted">Додай етапи, щоб відстежувати прогрес цілі.</p>}</div>{goal.archived ? <div className="card flex flex-wrap items-center justify-between gap-3 p-4"><p className="text-sm text-muted">Цю ціль архівовано.</p><button className="quiet-action" onClick={() => changeGoal(goal.id, false)}>Відновити ціль</button></div> : <button className="action flex w-full items-center justify-center gap-2" onClick={() => setModal({ type: "milestone", goalId: goal.id })}><Icon name="plus" className="h-5 w-5" />Додати етап</button>}
      {milestones.length > 0 && <section className="space-y-3"><SectionHeading title="Етапи" />{milestones.map((milestone) => <div className="card flex items-center gap-2 p-3 sm:p-4" key={milestone.id}><button className={`flex min-h-12 min-w-12 items-center justify-center rounded-xl border ${milestone.completedAt ? "border-mint bg-[#1c3b32] text-mint" : "border-[#627380] text-muted"}`} disabled={goal.archived} onClick={() => changeMilestone(milestone.id, "toggle")} aria-label={`${milestone.completedAt ? "Позначити невиконаним" : "Позначити виконаним"}: ${milestone.title}`} aria-pressed={milestone.completedAt !== null}><Icon name={milestone.completedAt ? "check" : "plus"} className="h-5 w-5" /></button><p className={`min-w-0 flex-1 font-medium leading-snug ${milestone.completedAt ? "text-muted line-through" : ""}`}>{milestone.title}</p>{!goal.archived && <><button className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-raised" onClick={() => setModal({ type: "milestone", goalId: goal.id, milestoneId: milestone.id })} aria-label={`Редагувати етап: ${milestone.title}`}><Icon name="edit" className="h-4 w-4" /></button><button className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-raised" onClick={() => changeMilestone(milestone.id, "archive")} aria-label={`Архівувати етап: ${milestone.title}`}><Icon name="archive" className="h-4 w-4" /></button></>}</div>)}</section>}
      {archived.length > 0 && <section className="space-y-3"><SectionHeading title="Архівні етапи" />{archived.map((milestone) => <div className="card flex items-center justify-between gap-3 p-4" key={milestone.id}><span className="text-sm text-muted">{milestone.title}</span>{!goal.archived && <button className="quiet-action shrink-0" onClick={() => changeMilestone(milestone.id, "restore")}>Відновити</button>}</div>)}</section>}
      {!goal.archived && <button className="muted-button flex w-full items-center justify-center gap-2 text-[#ff9299]" onClick={() => { if (window.confirm("Архівувати цю ціль? Її можна буде відновити.")) changeGoal(goal.id, true); }}><Icon name="archive" className="h-4 w-4" />Архівувати ціль</button>}
    </div>;
  }

  const activeGoals = state.goals.filter((item) => !item.archived);
  const archivedGoals = state.goals.filter((item) => item.archived);
  return <div className="space-y-7"><button className="summit-card w-full rounded-[22px] border border-[#645b41] p-6 text-left" onClick={() => setModal({ type: "vision" })}><div className="flex items-center gap-2 text-gold"><Icon name="path" className="h-6 w-6" /><span className="text-lg font-semibold">Моя вершина</span></div><p className="mt-5 leading-relaxed text-ink">{state.profile?.vision || "Опиши напрям, до якого хочеш рухатися."}</p><span className="mt-5 inline-block text-sm font-semibold text-mint">Редагувати бачення</span></button><section className="space-y-3"><SectionHeading title="Цілі" action="Додати ціль" onAction={() => setModal({ type: "goal" })} />{activeGoals.length ? activeGoals.map((item) => <GoalCard key={item.id} state={state} goal={item} onOpen={() => setGoalId(item.id)} />) : <EmptyState title="Цілей поки немає" description="Створи ціль, яка має значення саме для тебе, і розбий її на етапи." action="Створити ціль" onAction={() => setModal({ type: "goal" })} />}</section>{archivedGoals.length > 0 && <section className="space-y-3"><SectionHeading title="Архівні цілі" />{archivedGoals.map((item) => <GoalCard key={item.id} state={state} goal={item} onOpen={() => setGoalId(item.id)} />)}</section>}</div>;
}

export default function LifeRPG() {
  const { game, error } = useSyncExternalStore(subscribeGame, getGameSnapshot, getServerGameSnapshot);
  const [tab, setTab] = useState<Tab>("home");
  const [goalId, setGoalId] = useState<string | null>(null);
  const [journalDay, setJournalDay] = useState("");
  const [modal, setModal] = useState<Modal | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => { window.scrollTo(0, 0); }, [tab, goalId]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 5_000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const timer = window.setInterval(() => updateGame(ensureTodayOccurrences), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js");
    }
  }, []);

  function update(work: (current: GameState) => GameState) { return updateGame(work); }
  function toggleQuest(item: QuestItem) {
    if (item.quest.completedAt && item.quest.lastRewardKey?.startsWith("training:")) {
      setNotice("Цей квест закрито тренуванням. Щоб скасувати його, відкрий історію тренувань.");
      return;
    }
    const saved = update((current) => {
      const quest = item.kind === "once" ? current.quests.find((candidate) => candidate.id === item.quest.id) : current.occurrences.find((candidate) => candidate.id === item.quest.id);
      if (!quest) return current;
      return quest.completedAt ? undoQuest(current, { kind: item.kind, quest }) : completeQuest(current, { kind: item.kind, quest });
    });
    if (saved) setNotice(item.quest.completedAt ? "Виконання скасовано" : "Квест виконано");
  }
  function saveQuest(input: QuestInput, repeat: RepeatRule, weekdays: number[]) {
    update((current) => {
      if (modal?.type === "quest" && modal.questId) {
        return { ...current, quests: current.quests.map((quest) => quest.id === modal.questId ? { ...quest, ...input } : quest) };
      }
      if (modal?.type === "quest" && modal.templateId && repeat !== "once") {
        return ensureTodayOccurrences({ ...current, templates: current.templates.map((template) => template.id === modal.templateId
          ? { ...template, ...input, repeatRule: repeat, weekdays } : template) });
      }
      return repeat === "once"
        ? { ...current, quests: [...current.quests, newQuest(input)] }
        : ensureTodayOccurrences({ ...current, templates: [...current.templates, newTemplate(input, repeat, weekdays)] });
    });
    setModal(null);
    setNotice("Квест створено");
  }
  function saveGoal(value: Pick<Goal, "title" | "motivation" | "outcome">, id?: string) {
    update((current) => id ? { ...current, goals: current.goals.map((goal) => goal.id === id ? { ...goal, ...value } : goal) }
      : { ...current, goals: [...current.goals, { id: crypto.randomUUID(), ...value, archived: false, createdAt: new Date().toISOString() }] });
    setModal(null);
  }
  function saveMilestone(title: string, goalId: string, id?: string) {
    update((current) => id ? { ...current, milestones: current.milestones.map((item) => item.id === id ? { ...item, title } : item) }
      : { ...current, milestones: [...current.milestones, { id: crypto.randomUUID(), goalId, title, completedAt: null, archived: false, createdAt: new Date().toISOString() }] });
    setModal(null);
  }
  function changeMilestone(id: string, action: "toggle" | "archive" | "restore") {
    update((current) => ({ ...current, milestones: current.milestones.map((item) => item.id !== id ? item : action === "toggle" ? { ...item, completedAt: item.completedAt ? null : new Date().toISOString() } : { ...item, archived: action === "archive" }) }));
  }

  if (error && !game) return <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5"><h1 className="text-2xl font-bold">Дані недоступні</h1><p className="mt-3 text-muted">{error}</p></main>;
  if (!game) return <main className="flex min-h-dvh items-center justify-center text-muted">Завантаження Life RPG…</main>;
  if (!game.profile) return <Onboarding onStart={(name, vision, firstQuest) => updateGame(() => createGame(name, vision, firstQuest))} />;

  const editingQuest = modal?.type === "quest" && modal.questId ? game.quests.find((quest) => quest.id === modal.questId) : undefined;
  const editingTemplate = modal?.type === "quest" && modal.templateId ? game.templates.find((template) => template.id === modal.templateId) : undefined;
  const questInitial = editingQuest ? { quest: editingQuest, repeat: "once" as const }
    : editingTemplate ? { quest: editingTemplate, repeat: editingTemplate.repeatRule } : undefined;
  const titles: Record<Tab, { title: string; subtitle: string }> = {
    home: { title: "Головна", subtitle: "Твій поступ сьогодні" },
    quests: { title: "Квести", subtitle: "Кроки, які рухають вперед" },
    character: { title: "Герой", subtitle: "Твоя історія в цифрах" },
    path: { title: "Мій шлях", subtitle: "Бачення, цілі та етапи" },
    training: { title: "Тренування", subtitle: "Плануй, записуй і бач свій поступ" },
    calendar: { title: "Календар", subtitle: "Події, плани й дні відпочинку" },
    statistics: { title: "Статистика", subtitle: "Фактичний поступ за період" },
    journal: { title: "Щоденник", subtitle: "Приватні нотатки та висновки" },
    rewards: { title: "Нагороди", subtitle: "Досягнення й особисті бажання" },
    settings: { title: "Дані", subtitle: "Профіль і резервна копія" },
    skills: { title: "Навички", subtitle: "Досвід від реальних дій" },
  };
  let content: ReactNode;
  switch (tab) {
    case "home": content = <HomeView state={game} setTab={setTab} addQuest={() => setModal({ type: "quest" })} toggleQuest={toggleQuest} />; break;
    case "quests": content = <QuestManagerView game={game} addQuest={() => setModal({ type: "quest" })} openCalendar={() => setTab("calendar")} toggle={toggleQuest} editQuest={(questId) => setModal({ type: "quest", questId })} editTemplate={(templateId) => setModal({ type: "quest", templateId })} archiveQuest={(id) => update((current) => ({ ...current, quests: current.quests.map((item) => item.id === id ? { ...item, archived: true } : item) }))} restoreQuest={(id) => update((current) => ({ ...current, quests: current.quests.map((item) => item.id === id ? { ...item, archived: false } : item) }))} archiveTemplate={(id) => update((current) => ({ ...current, templates: current.templates.map((item) => item.id === id ? { ...item, archived: true } : item) }))} restoreTemplate={(id) => update((current) => ensureTodayOccurrences({ ...current, templates: current.templates.map((item) => item.id === id ? { ...item, archived: false } : item) }))} />; break;
    case "character": content = <div className="space-y-6"><CharacterView state={game} /><div className="grid gap-3 sm:grid-cols-2"><button className="card flex min-h-14 items-center justify-between gap-3 px-4 font-semibold hover:border-[#627380]" onClick={() => setTab("skills")}>Мої навички<Icon name="chevron" className="h-5 w-5 text-muted" /></button><button className="card flex min-h-14 items-center justify-between gap-3 px-4 font-semibold hover:border-[#627380]" onClick={() => setTab("statistics")}>Статистика<Icon name="chevron" className="h-5 w-5 text-muted" /></button><button className="card flex min-h-14 items-center justify-between gap-3 px-4 font-semibold hover:border-[#627380]" onClick={() => setTab("rewards")}>Нагороди та досягнення<Icon name="chevron" className="h-5 w-5 text-muted" /></button><button className="card flex min-h-14 items-center justify-between gap-3 px-4 font-semibold hover:border-[#627380]" onClick={() => setTab("settings")}>Профіль і дані<Icon name="chevron" className="h-5 w-5 text-muted" /></button></div></div>; break;
    case "path": content = <div className="space-y-5"><button className="card flex min-h-14 w-full items-center justify-between px-4 font-semibold hover:border-[#627380]" onClick={() => { setJournalDay(localDay()); setTab("journal"); }}>Мій щоденник<Icon name="chevron" className="h-5 w-5 text-muted" /></button><PathView state={game} goalId={goalId} setGoalId={setGoalId} setModal={setModal} changeGoal={(id, archived) => update((current) => ({ ...current, goals: current.goals.map((item) => item.id === id ? { ...item, archived } : item) }))} changeMilestone={changeMilestone} /></div>; break;
    case "training": content = <TrainingView game={game} update={update} openStatistics={() => setTab("statistics")} />; break;
    case "calendar": content = <CalendarView game={game} update={update} back={() => setTab("home")} openJournal={(day) => { setJournalDay(day); setTab("journal"); }} openQuests={() => setTab("quests")} />; break;
    case "statistics": content = <StatisticsView game={game} back={() => setTab("character")} />; break;
    case "journal": content = <JournalView game={game} initialDay={journalDay} update={update} back={() => setTab("path")} />; break;
    case "rewards": content = <RewardsView game={game} back={() => setTab("character")} update={update} />; break;
    case "settings": content = <SettingsView game={game} back={() => setTab("character")} update={update} />; break;
    case "skills": content = <SkillsView game={game} back={() => setTab("character")} update={update} />; break;
  }
  const selectedTab = tab === "rewards" || tab === "settings" || tab === "skills" || tab === "statistics" ? "character" : tab === "calendar" ? "home" : tab === "journal" ? "path" : tab;

  return <div className="min-h-dvh bg-background text-ink">
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-surface p-5 md:flex"><div className="flex items-center gap-3 px-2 py-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2b3933] text-gold"><Icon name="path" className="h-6 w-6" /></div><span className="text-xl font-bold tracking-tight">Life RPG</span></div><nav aria-label="Основна навігація" className="mt-10 space-y-1">{nav.map((item) => <button key={item.id} onClick={() => { setTab(item.id); setGoalId(null); }} aria-current={selectedTab === item.id ? "page" : undefined} className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left font-medium ${selectedTab === item.id ? "bg-[#244437] text-mint" : "text-muted hover:bg-raised hover:text-ink"}`}><Icon name={item.icon} className="h-5 w-5" />{item.label}</button>)}</nav><p className="mt-auto px-3 text-xs leading-relaxed text-[#98a6b2]">Твій поступ зберігається локально в цьому браузері.</p></aside>
    <main className="mx-auto w-full max-w-[1140px] px-4 pb-[calc(106px+env(safe-area-inset-bottom))] pt-7 sm:px-6 md:pl-[calc(240px+32px)] md:pr-8 md:pb-12 md:pt-10"><header className="mb-7"><p className="text-sm font-medium text-mint">Life RPG</p><h1 className="mt-1 text-[clamp(2.25rem,8vw,3.25rem)] font-bold leading-tight tracking-tight">{goalId && tab === "path" ? "Ціль" : titles[tab].title}</h1><p className="mt-1 text-sm text-muted">{goalId && tab === "path" ? "Етапи твого шляху" : titles[tab].subtitle}</p></header><div className="max-w-[760px]">{error && <div role="alert" className="mb-5 rounded-xl border border-[#a26368] bg-[#3b2528] p-4 text-sm text-[#ffd9db]">{error}</div>}{content}</div></main>
    <nav aria-label="Основна навігація" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-[#171d23]/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"><div className="mx-auto grid max-w-lg grid-cols-5">{nav.map((item) => <button key={item.id} aria-label={item.label} onClick={() => { setTab(item.id); setGoalId(null); }} aria-current={selectedTab === item.id ? "page" : undefined} className={`flex min-h-[68px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10px] font-medium ${selectedTab === item.id ? "text-mint" : "text-[#98a6b2]"}`}><Icon name={item.icon} className="h-6 w-6" /><span className="whitespace-nowrap">{item.mobileLabel}</span></button>)}</div></nav>
    {notice && <div role="status" className="fixed bottom-[calc(88px+env(safe-area-inset-bottom))] left-1/2 z-40 w-max max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-xl border border-line bg-raised px-4 py-3 text-sm shadow-xl md:bottom-6">{notice}<button className="ml-3 text-mint" onClick={() => setNotice("")} aria-label="Закрити сповіщення">×</button></div>}
    {modal?.type === "quest" && <QuestForm key={modal.questId ?? modal.templateId ?? "new"} onClose={() => setModal(null)} onSave={saveQuest} skills={game.skills} goals={game.goals} initial={questInitial} />}
    {modal?.type === "vision" && <VisionForm initial={game.profile.vision} onClose={() => setModal(null)} onSave={(vision) => { update((current) => ({ ...current, profile: current.profile ? { ...current.profile, vision: vision.trim() } : null })); setModal(null); }} />}
    {modal?.type === "goal" && <GoalForm goal={game.goals.find((item) => item.id === modal.goalId)} onClose={() => setModal(null)} onSave={(value) => saveGoal(value, modal.goalId)} />}
    {modal?.type === "milestone" && <MilestoneForm milestone={game.milestones.find((item) => item.id === modal.milestoneId)} onClose={() => setModal(null)} onSave={(title) => saveMilestone(title, modal.goalId, modal.milestoneId)} />}
  </div>;
}
