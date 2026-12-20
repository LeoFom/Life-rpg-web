"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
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
import { WeekActivityStrip } from "./WeekStrip";
import { dateFromDay } from "@/lib/analytics";
import {
  completeQuest, createGame, ensureTodayOccurrences, goalProgress, levelProgress,
  localDay, newQuest, newTemplate, questXP, rankFor, todayQuests, undoQuest, wallet,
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
  { id: "training", label: "Спорт", mobileLabel: "Спорт", icon: "training" },
];

function ProgressBar({ value, label }: { value: number; label: string }) {
  return <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} className="progress-track h-2 w-full overflow-hidden rounded-full"><div className="progress-fill h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} /></div>;
}

function SectionHeading({ title, meta, action, onAction }: { title: string; meta?: string; action?: string; onAction?: () => void }) {
  return <div className="flex min-h-10 items-center justify-between gap-3"><h2 className="text-[19px] font-semibold tracking-tight">{title}</h2>{meta && <span className="text-sm text-muted">{meta}</span>}{action && onAction && <button className="quiet-action shrink-0 text-sm" onClick={onAction}>{action}</button>}</div>;
}

function EmptyState({ title, description, action, onAction }: { title: string; description: string; action?: string; onAction?: () => void }) {
  return <div className="rounded-2xl bg-surface px-4 py-4"><p className="font-semibold">{title}</p><p className="mt-1 text-sm leading-relaxed text-muted">{description}</p>{action && onAction && <button className="quiet-action mt-2" onClick={onAction}>{action}</button>}</div>;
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
      <p className="text-center text-xs leading-relaxed text-[#98a6b2]">Дані зберігаються в цьому браузері. За старт нараховується 50 EXP і 5 золота.</p>
    </form>
  </main>;
}

function QuestRow({ item, state, onToggle }: { item: QuestItem; state: GameState; onToggle: () => void }) {
  const completed = item.quest.completedAt !== null;
  const skill = state.skills.find((skill) => skill.id === item.quest.skillId);
  const goal = state.goals.find((goal) => goal.id === item.quest.goalId);
  return <div className="list-row flex items-center gap-2.5 px-3 py-2">
    <button type="button" onClick={onToggle} aria-label={`${completed ? "Скасувати виконання" : "Виконати"}: ${item.quest.title}`} aria-pressed={completed} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${completed ? "bg-[#234237] text-mint" : "text-muted hover:bg-raised"}`}><span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${completed ? "border-mint" : "border-muted"}`}>{completed && <Icon name="check" className="h-3.5 w-3.5" />}</span></button>
    <div className="min-w-0 flex-1"><p className={`font-semibold leading-snug ${completed ? "text-muted line-through" : "text-ink"}`}>{item.quest.title}</p><p className="mt-0.5 truncate text-[13px] text-muted">{skill?.title ?? goal?.title ?? (item.kind === "recurring" ? "Повторюваний" : "Разовий квест")}</p></div>
    <span className="shrink-0 text-sm font-semibold tabular-nums text-mint">+{questXP(item.quest.difficulty)} EXP</span>
  </div>;
}

function HeroCard({ state, onOpen }: { state: GameState; onOpen: () => void }) {
  const points = wallet(state.events);
  const level = levelProgress(points.totalXP);
  return <button type="button" onClick={onOpen} className="hero-card w-full rounded-[20px] p-4 text-left focus-visible:outline-offset-4" aria-label={`Герой ${state.profile?.name}, рівень ${level.level}, ${level.currentXP} із ${level.requiredXP} EXP. Відкрити профіль`}>
    <div className="flex items-center gap-3"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#294c3c] text-mint"><Icon name="hero" className="h-7 w-7" /></span><span className="min-w-0 flex-1"><strong className="line-clamp-2 block break-words text-lg leading-tight">{state.profile?.name}</strong><span className="mt-0.5 block text-sm text-muted">Рівень {level.level} · {rankFor(level.level)}</span></span><span className="flex shrink-0 items-center gap-1.5 font-semibold tabular-nums text-gold"><Icon name="coin" className="h-5 w-5" />{points.gold}</span></div>
    <div className="mt-4 flex items-center justify-between gap-2 text-[13px] text-muted"><span>До рівня {Math.min(99, level.level + 1)}</span><span className="tabular-nums text-ink">{level.currentXP} / {level.requiredXP} EXP</span></div>
    <div className="mt-2"><ProgressBar value={level.fraction} label={`${level.currentXP} із ${level.requiredXP} EXP до наступного рівня`} /></div>
  </button>;
}

function HomeView({ state, setTab, addQuest, toggleQuest }: { state: GameState; setTab: (tab: Tab) => void; addQuest: () => void; toggleQuest: (item: QuestItem) => void }) {
  const today = localDay();
  const quests = todayQuests(state).filter((item) => !item.quest.completedAt || localDay(new Date(item.quest.completedAt)) === today);
  const priorities = quests.filter((item) => !item.quest.completedAt).slice(0, 3);
  const completed = quests.filter((item) => item.quest.completedAt).length;
  const goal = state.goals.find((item) => !item.archived);
  const progress = goal ? goalProgress(state, goal.id) : null;
  return <div className="space-y-6">
    <HeroCard state={state} onOpen={() => setTab("character")} />
    <section className="space-y-2.5"><SectionHeading title="Сьогодні" meta={`${completed} із ${quests.length} виконано`} />{priorities.length ? priorities.map((item) => <QuestRow key={item.quest.id} item={item} state={state} onToggle={() => toggleQuest(item)} />) : <EmptyState title={quests.length ? "Усе заплановане виконано" : "Ще немає квестів"} description={quests.length ? "Можеш відпочити або додати наступний крок." : "Створи перше завдання на сьогодні."} />}{quests.length > 3 && <button className="quiet-action w-full text-sm" onClick={() => setTab("quests")}>Показати всі квести</button>}<button className="action mt-1 flex w-full items-center justify-center gap-2" onClick={addQuest}><Icon name="plus" className="h-5 w-5" />Додати квест</button></section>
    <WeekActivityStrip game={state} />
    {goal && <section className="space-y-2"><SectionHeading title="Активна ціль" action="Мій шлях" onAction={() => setTab("path")} /><button className="list-row w-full px-4 py-3 text-left" onClick={() => setTab("path")}><span className="block font-semibold">{goal.title}</span>{progress && progress.total > 0 && <span className="mt-1 block text-sm text-muted">{progress.completed} із {progress.total} етапів</span>}</button></section>}
  </div>;
}

function CharacterView({ state }: { state: GameState }) {
  const points = wallet(state.events);
  const level = levelProgress(points.totalXP);
  const completed = state.quests.filter((item) => item.completedAt).length + state.occurrences.filter((item) => item.completedAt).length;
  const trainings = state.sessions.filter((item) => item.status === "completed").length;
  return <div className="space-y-4"><section className="hero-card overflow-hidden rounded-[20px]"><div className="relative aspect-[16/9] max-h-64 min-h-36"><Image src="/art/hero-traveler.png" alt="" fill priority sizes="(max-width: 768px) 100vw, 760px" className="object-cover object-[center_46%]" /></div><div className="p-4"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><h2 className="truncate text-2xl font-bold">{state.profile?.name}</h2><p className="mt-0.5 text-sm text-muted">{rankFor(level.level)}</p></div><span className="shrink-0 rounded-xl bg-[#294c3c] px-3 py-2 font-bold tabular-nums text-mint">LVL {String(level.level).padStart(2, "0")}</span></div><div className="mt-4 flex items-center justify-between gap-3 text-sm"><span className="text-muted">Досвід</span><span className="tabular-nums">{level.currentXP} / {level.requiredXP} EXP</span></div><div className="mt-2"><ProgressBar value={level.fraction} label={`${level.currentXP} із ${level.requiredXP} EXP до наступного рівня`} /></div><p className="mt-2 text-[13px] text-muted">Ще {Math.max(0, level.requiredXP - level.currentXP)} EXP до наступного рівня</p></div></section>
    <div className="grid grid-cols-3 gap-2" aria-label="Показники героя"><div className="card flex flex-col items-center gap-1 px-2 py-3 text-center"><Icon name="coin" className="h-5 w-5 text-gold" /><strong className="text-2xl tabular-nums text-gold">{points.gold}</strong><span className="text-xs text-muted">Золото</span></div><div className="card flex flex-col items-center gap-1 px-2 py-3 text-center"><Icon name="quests" className="h-5 w-5 text-mint" /><strong className="text-2xl tabular-nums">{completed}</strong><span className="text-xs text-muted">Квести</span></div><div className="card flex flex-col items-center gap-1 px-2 py-3 text-center"><Icon name="training" className="h-5 w-5 text-blue" /><strong className="text-2xl tabular-nums">{trainings}</strong><span className="text-xs text-muted">Тренування</span></div></div>
  </div>;
}

function GoalCard({ state, goal, onOpen }: { state: GameState; goal: Goal; onOpen: () => void }) {
  const progress = goalProgress(state, goal.id);
  return <button className="list-row w-full px-4 py-3 text-left hover:bg-raised" onClick={onOpen}><div className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-raised text-mint"><Icon name="path" className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{goal.title}</span><span className="mt-0.5 block truncate text-[13px] text-muted">{goal.motivation || goal.outcome || "Особиста ціль"}</span></span><Icon name="chevron" className="h-5 w-5 shrink-0 text-muted" /></div>{progress.total > 0 && <div className="mt-3"><ProgressBar value={progress.fraction} label={`Прогрес цілі: ${progress.completed} із ${progress.total} етапів`} /><span className="mt-1.5 flex justify-between text-xs tabular-nums text-muted"><span>{progress.completed} із {progress.total} етапів</span><span>{Math.round(progress.fraction * 100)}%</span></span></div>}</button>;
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
  return <div className="space-y-6"><button className="summit-card w-full overflow-hidden rounded-[20px] text-left" onClick={() => setModal({ type: "vision" })} aria-label="Моя вершина. Редагувати бачення"><div className="relative aspect-[2.2/1] min-h-32 max-h-64"><Image src="/art/summit-path.png" alt="" fill sizes="(max-width: 768px) 100vw, 760px" className="object-cover object-center" /></div><div className="px-4 py-4"><div className="flex items-center justify-between text-sm font-semibold text-gold"><span className="flex items-center gap-2"><Icon name="path" className="h-5 w-5" />Моя вершина</span><Icon name="edit" className="h-5 w-5 text-muted" /></div><p className="mt-2 line-clamp-3 text-lg font-semibold leading-snug">{state.profile?.vision || "Опиши напрям, до якого хочеш рухатися."}</p></div></button><section className="space-y-2.5"><SectionHeading title="Активні цілі" action={activeGoals.length ? "+ Додати" : undefined} onAction={() => setModal({ type: "goal" })} />{activeGoals.length ? activeGoals.map((item) => <GoalCard key={item.id} state={state} goal={item} onOpen={() => setGoalId(item.id)} />) : <EmptyState title="Цілей поки немає" description="Створи важливу ціль і розбий її на етапи." action="Створити ціль" onAction={() => setModal({ type: "goal" })} />}</section>{archivedGoals.length > 0 && <section className="space-y-2.5"><SectionHeading title="Архівні цілі" />{archivedGoals.map((item) => <GoalCard key={item.id} state={state} goal={item} onOpen={() => setGoalId(item.id)} />)}</section>}</div>;
}

export default function LifeRPG() {
  const { game, error } = useSyncExternalStore(subscribeGame, getGameSnapshot, getServerGameSnapshot);
  const [tab, setTab] = useState<Tab>("home");
  const [goalId, setGoalId] = useState<string | null>(null);
  const [journalDay, setJournalDay] = useState("");
  const [modal, setModal] = useState<Modal | null>(null);
  const [notice, setNotice] = useState("");
  const [celebration, setCelebration] = useState<{ title: string; detail: string } | null>(null);
  const [coinGain, setCoinGain] = useState(0);
  const previousWallet = useRef<{ xp: number; gold: number } | null>(null);

  useEffect(() => { window.scrollTo(0, 0); }, [tab, goalId]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 5_000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!game) { previousWallet.current = null; return; }
    const balance = wallet(game.events);
    const previous = previousWallet.current;
    if (previous && balance.totalXP > previous.xp) {
      const level = levelProgress(balance.totalXP).level;
      if (level > levelProgress(previous.xp).level) setCelebration({ title: `Рівень ${level}!`, detail: `Новий ранг: ${rankFor(level)}` });
    }
    if (previous && balance.gold > previous.gold) setCoinGain(balance.gold - previous.gold);
    previousWallet.current = { xp: balance.totalXP, gold: balance.gold };
  }, [game]);
  useEffect(() => {
    if (!celebration) return;
    const timer = window.setTimeout(() => setCelebration(null), 3_000);
    return () => window.clearTimeout(timer);
  }, [celebration]);
  useEffect(() => {
    if (!coinGain) return;
    const timer = window.setTimeout(() => setCoinGain(0), 1_800);
    return () => window.clearTimeout(timer);
  }, [coinGain]);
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
    if (saved) {
      const reward = getGameSnapshot().game?.events.at(-1);
      setNotice(item.quest.completedAt ? "Виконання скасовано" : reward?.kind === "quest" && reward.questId === item.quest.id
        ? `Квест виконано · +${reward.xpDelta} EXP${reward.goldDelta ? ` · +${reward.goldDelta} золота` : ""}`
        : "Квест виконано");
    }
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
    setNotice(modal?.type === "quest" && (modal.questId || modal.templateId) ? "Квест збережено" : "Квест створено");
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
    const milestone = game?.milestones.find((item) => item.id === id);
    update((current) => ({ ...current, milestones: current.milestones.map((item) => item.id !== id ? item : action === "toggle" ? { ...item, completedAt: item.completedAt ? null : new Date().toISOString() } : { ...item, archived: action === "archive" }) }));
    if (action === "toggle" && milestone && !milestone.completedAt) {
      const updated = getGameSnapshot().game;
      const progress = updated && goalProgress(updated, milestone.goalId);
      if (progress && progress.total > 0 && progress.completed === progress.total) {
        setCelebration({ title: "Ціль досягнуто!", detail: updated?.goals.find((item) => item.id === milestone.goalId)?.title ?? "Усі етапи завершено" });
      }
    }
  }

  if (error && !game) return <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5"><h1 className="text-2xl font-bold">Дані недоступні</h1><p className="mt-3 text-muted">{error}</p></main>;
  if (!game) return <main className="flex min-h-dvh items-center justify-center text-muted">Завантаження Life RPG…</main>;
  if (!game.profile) return <Onboarding onStart={(name, vision, firstQuest) => updateGame(() => createGame(name, vision, firstQuest))} />;

  const editingQuest = modal?.type === "quest" && modal.questId ? game.quests.find((quest) => quest.id === modal.questId) : undefined;
  const editingTemplate = modal?.type === "quest" && modal.templateId ? game.templates.find((template) => template.id === modal.templateId) : undefined;
  const questInitial = editingQuest ? { quest: editingQuest, repeat: "once" as const }
    : editingTemplate ? { quest: editingTemplate, repeat: editingTemplate.repeatRule } : undefined;
  const titles: Record<Tab, string> = {
    home: "Головна", quests: "Квести", character: "Герой", path: "Мій шлях", training: "Тренування",
    calendar: "Календар", statistics: "Статистика", journal: "Щоденник", rewards: "Нагороди", settings: "Дані", skills: "Навички",
  };
  let content: ReactNode;
  switch (tab) {
    case "home": content = <HomeView state={game} setTab={setTab} addQuest={() => setModal({ type: "quest" })} toggleQuest={toggleQuest} />; break;
    case "quests": content = <QuestManagerView game={game} openCalendar={() => setTab("calendar")} toggle={toggleQuest} editQuest={(questId) => setModal({ type: "quest", questId })} editTemplate={(templateId) => setModal({ type: "quest", templateId })} archiveQuest={(id) => update((current) => ({ ...current, quests: current.quests.map((item) => item.id === id ? { ...item, archived: true } : item) }))} restoreQuest={(id) => update((current) => ({ ...current, quests: current.quests.map((item) => item.id === id ? { ...item, archived: false } : item) }))} archiveTemplate={(id) => update((current) => ({ ...current, templates: current.templates.map((item) => item.id === id ? { ...item, archived: true } : item) }))} restoreTemplate={(id) => update((current) => ensureTodayOccurrences({ ...current, templates: current.templates.map((item) => item.id === id ? { ...item, archived: false } : item) }))} />; break;
    case "character": content = <div className="space-y-6"><CharacterView state={game} /><section className="space-y-1"><SectionHeading title="Розвиток героя" />{([{ label: "Досягнення й нагороди", icon: "spark", target: "rewards" }, { label: "Історія прогресу", icon: "chart", target: "statistics" }, { label: "Мої навички", icon: "hero", target: "skills" }] as const).map((item) => <button key={item.target} className="flex min-h-12 w-full items-center gap-3 border-b border-line text-left last:border-b-0" onClick={() => setTab(item.target)}><Icon name={item.icon} className="h-5 w-5 text-muted" /><span className="flex-1 font-medium">{item.label}</span><Icon name="chevron" className="h-4 w-4 text-muted" /></button>)}</section></div>; break;
    case "path": content = <PathView state={game} goalId={goalId} setGoalId={setGoalId} setModal={setModal} changeGoal={(id, archived) => update((current) => ({ ...current, goals: current.goals.map((item) => item.id === id ? { ...item, archived } : item) }))} changeMilestone={changeMilestone} />; break;
    case "training": content = <TrainingView game={game} update={update} />; break;
    case "calendar": content = <CalendarView game={game} update={update} back={() => setTab("home")} openJournal={(day) => { setJournalDay(day); setTab("journal"); }} openQuests={() => setTab("quests")} />; break;
    case "statistics": content = <StatisticsView game={game} back={() => setTab("character")} />; break;
    case "journal": content = <JournalView game={game} initialDay={journalDay} update={update} back={() => setTab("path")} />; break;
    case "rewards": content = <RewardsView game={game} back={() => setTab("character")} update={update} />; break;
    case "settings": content = <SettingsView game={game} back={() => setTab("character")} update={update} />; break;
    case "skills": content = <SkillsView game={game} back={() => setTab("character")} update={update} />; break;
  }
  const selectedTab = tab === "rewards" || tab === "settings" || tab === "skills" || tab === "statistics" ? "character" : tab === "calendar" ? "home" : tab === "journal" ? "path" : tab;
  const headerAction = tab === "home" ? { icon: "calendar" as const, label: "Відкрити календар", run: () => setTab("calendar") }
    : tab === "quests" ? { icon: "plus" as const, label: "Додати квест", run: () => setModal({ type: "quest" as const }) }
    : tab === "path" && !goalId ? { icon: "journal" as const, label: "Відкрити щоденник", run: () => { setJournalDay(localDay()); setTab("journal"); } }
    : tab === "training" ? { icon: "chart" as const, label: "Статистика тренувань", run: () => setTab("statistics") }
    : tab === "character" ? { icon: "more" as const, label: "Профіль і дані", run: () => setTab("settings") } : null;
  const greetingName = game.profile.name.trim().split(/\s+/)[0] || game.profile.name;

  return <div className="min-h-dvh bg-background text-ink">
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-surface p-5 md:flex"><div className="flex items-center gap-3 px-2 py-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2b3933] text-gold"><Icon name="path" className="h-6 w-6" /></div><span className="text-xl font-bold tracking-tight">Life RPG</span></div><nav aria-label="Основна навігація" className="mt-10 space-y-1">{nav.map((item) => <button key={item.id} onClick={() => { setTab(item.id); setGoalId(null); }} aria-current={selectedTab === item.id ? "page" : undefined} className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left font-medium ${selectedTab === item.id ? "bg-[#244437] text-mint" : "text-muted hover:bg-raised hover:text-ink"}`}><Icon name={item.icon} active={selectedTab === item.id} className="h-5 w-5" />{item.label}</button>)}</nav><p className="mt-auto px-3 text-xs leading-relaxed text-muted">Твій поступ зберігається локально в цьому браузері.</p></aside>
    <main className="mx-auto w-full max-w-[1140px] px-4 pb-[calc(80px+env(safe-area-inset-bottom))] pt-[calc(16px+env(safe-area-inset-top))] sm:px-6 md:pb-12 md:pl-[calc(240px+32px)] md:pr-8 md:pt-10"><div className="max-w-[760px]"><header className="mb-5 flex min-h-12 items-center justify-between gap-3"><div className="min-w-0">{tab === "home" && <p className="text-[13px] capitalize text-muted">{dateFromDay(localDay()).toLocaleDateString("uk-UA", { weekday: "long", day: "numeric", month: "long" })}</p>}<h1 className="text-[28px] font-bold leading-tight tracking-tight">{tab === "home" ? `Привіт, ${greetingName}!` : goalId && tab === "path" ? "Ціль" : titles[tab]}</h1></div>{headerAction && <button className="icon-button shrink-0" onClick={headerAction.run} aria-label={headerAction.label} title={headerAction.label}><Icon name={headerAction.icon} className="h-6 w-6" /></button>}</header>{error && <div role="alert" className="mb-5 rounded-xl border border-danger bg-[#3b2528] p-4 text-sm text-[#ffd9db]">{error}</div>}{content}</div></main>
    <nav aria-label="Основна навігація" className="bottom-nav fixed inset-x-0 bottom-0 z-30 px-1 pb-[env(safe-area-inset-bottom)] md:hidden"><div className="mx-auto grid max-w-lg grid-cols-5">{nav.map((item) => <button key={item.id} aria-label={item.label} onClick={() => { setTab(item.id); setGoalId(null); }} aria-current={selectedTab === item.id ? "page" : undefined} className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] font-medium ${selectedTab === item.id ? "text-mint" : "text-muted"}`}><Icon name={item.icon} active={selectedTab === item.id} className="h-[23px] w-[23px]" /><span className="whitespace-nowrap">{item.mobileLabel}</span></button>)}</div></nav>
    {coinGain > 0 && <div aria-hidden="true" className="coin-burst fixed right-4 top-[calc(80px+env(safe-area-inset-top))] z-40 flex items-center gap-1 rounded-full bg-raised px-3 py-2 font-semibold text-gold shadow-xl"><Icon name="coin" className="h-5 w-5" />+{coinGain}</div>}
    {celebration && <div role="status" className="celebration fixed inset-x-4 top-1/3 z-50 mx-auto flex max-w-xs flex-col items-center rounded-[20px] border border-[#756143] bg-[#272723] px-6 py-5 text-center shadow-2xl"><Icon name="spark" className="h-8 w-8 text-gold" /><strong className="mt-2 text-xl text-ink">{celebration.title}</strong><span className="mt-1 text-sm text-muted">{celebration.detail}</span></div>}
    {notice && <div role="status" className="fixed bottom-[calc(88px+env(safe-area-inset-bottom))] left-1/2 z-40 w-max max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-xl border border-line bg-raised px-4 py-3 text-sm shadow-xl md:bottom-6">{notice}<button className="ml-3 text-mint" onClick={() => setNotice("")} aria-label="Закрити сповіщення">×</button></div>}
    {modal?.type === "quest" && <QuestForm key={modal.questId ?? modal.templateId ?? "new"} onClose={() => setModal(null)} onSave={saveQuest} skills={game.skills} goals={game.goals} initial={questInitial} />}
    {modal?.type === "vision" && <VisionForm initial={game.profile.vision} onClose={() => setModal(null)} onSave={(vision) => { update((current) => ({ ...current, profile: current.profile ? { ...current.profile, vision: vision.trim() } : null })); setModal(null); }} />}
    {modal?.type === "goal" && <GoalForm goal={game.goals.find((item) => item.id === modal.goalId)} onClose={() => setModal(null)} onSave={(value) => saveGoal(value, modal.goalId)} />}
    {modal?.type === "milestone" && <MilestoneForm milestone={game.milestones.find((item) => item.id === modal.milestoneId)} onClose={() => setModal(null)} onSave={(title) => saveMilestone(title, modal.goalId, modal.milestoneId)} />}
  </div>;
}
