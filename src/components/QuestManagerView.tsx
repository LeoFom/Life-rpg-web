"use client";

import { useRef, useState, type TouchEvent } from "react";
import { Icon } from "./Icon";
import { WeekDayPicker } from "./WeekStrip";
import { localDay, questXP, type GameState, type QuestItem } from "@/lib/game";
import { ukCount } from "@/lib/ukPlural";

type Filter = "all" | "once" | "recurring";
type Sorting = "priority" | "time" | "direction";

function ManagedRow({ item, game, toggle, edit, archive }: {
  item: QuestItem;
  game: GameState;
  toggle: () => void;
  edit?: () => void;
  archive?: () => void;
}) {
  const [details, setDetails] = useState(false);
  const [actions, setActions] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const quest = item.quest;
  const skill = game.skills.find((entry) => entry.id === quest.skillId);
  const goal = game.goals.find((entry) => entry.id === quest.goalId);
  const typeLabel = item.kind === "recurring" ? "Повторюваний" : "Разовий";
  const dateLabel = quest.dueAt ? new Date(quest.dueAt).toLocaleString("uk-UA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null;
  function touchStart(event: TouchEvent<HTMLElement>) {
    start.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }
  function touchEnd(event: TouchEvent<HTMLElement>) {
    if (!start.current || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - start.current.x;
    const dy = event.changedTouches[0].clientY - start.current.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) setActions(dx < 0);
    start.current = null;
  }
  return <article className="list-row px-3 py-2.5" onTouchStart={touchStart} onTouchEnd={touchEnd}>
    <div className="flex items-center gap-2.5"><button type="button" onClick={toggle} aria-label={`${quest.completedAt ? "Скасувати виконання" : "Виконати"}: ${quest.title}`} aria-pressed={!!quest.completedAt} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-raised"><span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${quest.completedAt ? "border-mint text-mint" : "border-muted"}`}>{quest.completedAt && <Icon name="check" className="h-3.5 w-3.5" />}</span></button><button type="button" onClick={() => setDetails((value) => !value)} aria-expanded={details} className="min-w-0 flex-1 py-1 text-left"><span className={`block font-semibold leading-snug ${quest.completedAt ? "text-muted line-through" : ""}`}>{quest.title}</span><span className="mt-0.5 block truncate text-[13px] text-muted">{skill?.title ?? goal?.title ?? typeLabel}{dateLabel ? ` · ${dateLabel}` : ""}</span></button><span className="shrink-0 text-sm font-semibold tabular-nums text-mint">+{questXP(quest.difficulty)} EXP</span></div>
    {details && <div className="ml-[54px] mt-2 space-y-1 border-t border-line pt-2 text-sm text-muted">{quest.detail && <p className="whitespace-pre-wrap break-words">{quest.detail}</p>}<p>{typeLabel}{skill ? ` · Навичка: ${skill.title}` : ""}{goal ? ` · Ціль: ${goal.title}` : ""}</p>{dateLabel && <p>Термін: {dateLabel}</p>}<p>Нагорода за правилами квесту: {questXP(quest.difficulty)} EXP</p></div>}
    {(edit || archive) && (details || actions) && <div className="ml-[54px] flex flex-wrap items-center gap-4">{edit && <button type="button" className="quiet-action text-[13px]" onClick={edit}>Редагувати</button>}{archive && <button type="button" className="min-h-11 text-[13px] font-semibold text-danger" onClick={archive}>Архівувати</button>}</div>}
  </article>;
}

export function QuestManagerView({ game, openCalendar, toggle, editQuest, editTemplate, archiveQuest, archiveTemplate, restoreQuest, restoreTemplate }: {
  game: GameState;
  openCalendar: () => void;
  toggle: (item: QuestItem) => void;
  editQuest: (id: string) => void;
  editTemplate: (id: string) => void;
  archiveQuest: (id: string) => void;
  archiveTemplate: (id: string) => void;
  restoreQuest: (id: string) => void;
  restoreTemplate: (id: string) => void;
}) {
  const [selected, setSelected] = useState(localDay());
  const [filter, setFilter] = useState<Filter>("all");
  const [sorting, setSorting] = useState<Sorting>("priority");
  const [showCompleted, setShowCompleted] = useState(false);
  const today = localDay();
  const collator = new Intl.Collator("uk-UA");
  const oneOffs = game.quests.filter((quest) => !quest.archived && (selected === today
    ? !quest.completedAt || localDay(new Date(quest.completedAt)) === selected
    : (quest.dueAt && localDay(new Date(quest.dueAt)) === selected) || (quest.completedAt && localDay(new Date(quest.completedAt)) === selected)))
    .map((quest) => ({ kind: "once" as const, quest }));
  const recurring = game.occurrences.filter((quest) => quest.day === selected).map((quest) => ({ kind: "recurring" as const, quest }));
  const visible = [...(filter === "recurring" ? [] : oneOffs), ...(filter === "once" ? [] : recurring)].sort((a, b) => {
    if (sorting === "time") return (a.quest.dueAt ?? "9999").localeCompare(b.quest.dueAt ?? "9999") || b.quest.priority - a.quest.priority;
    if (sorting === "direction") {
      const label = (item: QuestItem) => game.skills.find((skill) => skill.id === item.quest.skillId)?.title ?? game.goals.find((goal) => goal.id === item.quest.goalId)?.title ?? "";
      return collator.compare(label(a), label(b)) || b.quest.priority - a.quest.priority;
    }
    return b.quest.priority - a.quest.priority || (a.quest.dueAt ?? "9999").localeCompare(b.quest.dueAt ?? "9999");
  });
  const active = visible.filter((item) => !item.quest.completedAt);
  const completed = visible.filter((item) => !!item.quest.completedAt);
  const templates = game.templates.filter((item) => !item.archived);
  const archivedTemplates = game.templates.filter((item) => item.archived);
  const archivedQuests = game.quests.filter((item) => item.archived);
  const history = game.occurrences.filter((quest) => quest.day < today && quest.day !== selected).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 30);
  const row = (item: QuestItem) => <ManagedRow key={item.quest.id} item={item} game={game} toggle={() => toggle(item)} edit={item.kind === "once" ? () => editQuest(item.quest.id) : undefined} archive={item.kind === "once" ? () => archiveQuest(item.quest.id) : undefined} />;

  return <div className="space-y-4"><WeekDayPicker selected={selected} onSelect={setSelected} />
    <div className="segmented w-full" role="group" aria-label="Тип квестів">{(["all", "once", "recurring"] as const).map((value) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className="px-1 text-[13px] sm:text-sm">{value === "all" ? "Усі" : value === "once" ? "Разові" : "Повторювані"}</button>)}</div>
    <div className="flex items-center justify-between gap-2"><button type="button" className="icon-button" onClick={openCalendar} aria-label="Відкрити повний календар" title="Повний календар"><Icon name="calendar" className="h-5 w-5" /></button><label className="flex items-center gap-2 text-[13px] text-muted">Сортувати<select className="min-h-11 rounded-lg bg-surface px-2 text-sm text-ink" value={sorting} onChange={(event) => setSorting(event.target.value as Sorting)}><option value="priority">За пріоритетом</option><option value="time">За часом</option><option value="direction">За напрямом</option></select></label></div>
    <section className="space-y-2.5"><div className="flex items-center justify-between"><h2 className="text-[19px] font-semibold">До виконання</h2><span className="text-sm text-muted">{ukCount(active.length, "квест", "квести", "квестів")}</span></div>{active.length ? active.map(row) : <div className="rounded-2xl bg-surface px-4 py-4"><p className="font-semibold">На цей день квестів немає</p><p className="mt-1 text-sm text-muted">{selected === today ? "Додай завдання кнопкою + вгорі екрана." : "Переглянь інший день або повний календар."}</p></div>}</section>
    {completed.length > 0 && <section><button type="button" className="flex min-h-11 w-full items-center justify-between border-t border-line pt-3 text-left" aria-expanded={showCompleted} onClick={() => setShowCompleted((value) => !value)}><span className="text-[19px] font-semibold">Виконані <span className="text-sm font-normal text-muted">{completed.length}</span></span><Icon name="chevron" className={`h-5 w-5 text-muted transition-transform ${showCompleted ? "rotate-90" : ""}`} /></button>{showCompleted && <div className="mt-2 space-y-2.5">{completed.map(row)}</div>}</section>}
    {templates.length > 0 && <details className="border-t border-line pt-3"><summary className="min-h-11 cursor-pointer text-[19px] font-semibold">Розклад повторень <span className="text-sm font-normal text-muted">{templates.length}</span></summary><div className="space-y-2 pt-2">{templates.map((template) => <div key={template.id} className="list-row flex flex-wrap items-center gap-3 px-4 py-2"><div className="min-w-0 flex-1"><p className="font-semibold">{template.title}</p><p className="text-[13px] text-muted">{template.repeatRule === "daily" ? "Щодня" : "Вибрані дні тижня"}</p></div><button className="quiet-action text-sm" onClick={() => editTemplate(template.id)}>Змінити</button><button className="min-h-11 text-sm font-semibold text-danger" onClick={() => archiveTemplate(template.id)}>Зупинити</button></div>)}</div></details>}
    {history.length > 0 && <details className="border-t border-line pt-3"><summary className="min-h-11 cursor-pointer text-[19px] font-semibold">Історія повторень</summary><div className="space-y-2 pt-2">{history.map((quest) => <div key={quest.id} className="list-row flex items-center justify-between gap-3 px-4 py-2"><div className="min-w-0"><p className="truncate font-medium">{quest.title}</p><p className="text-[13px] text-muted">{quest.day}</p></div><span className="shrink-0 text-sm text-muted">{quest.completedAt ? "Виконано" : "Без відмітки"}</span></div>)}</div></details>}
    {(archivedQuests.length > 0 || archivedTemplates.length > 0) && <details className="border-t border-line pt-3"><summary className="min-h-11 cursor-pointer text-[19px] font-semibold">Архів</summary><div className="space-y-2 pt-2">{archivedQuests.map((quest) => <div key={quest.id} className="list-row flex items-center justify-between gap-3 px-4 py-2"><span className="min-w-0 truncate font-medium text-muted">{quest.title}</span><button className="quiet-action shrink-0 text-sm" onClick={() => restoreQuest(quest.id)}>Відновити</button></div>)}{archivedTemplates.map((template) => <div key={template.id} className="list-row flex items-center justify-between gap-3 px-4 py-2"><span className="min-w-0 truncate font-medium text-muted">{template.title} · Розклад</span><button className="quiet-action shrink-0 text-sm" onClick={() => restoreTemplate(template.id)}>Відновити</button></div>)}</div></details>}
  </div>;
}
