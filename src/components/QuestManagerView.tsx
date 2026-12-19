"use client";

import { Icon } from "./Icon";
import { localDay, type GameState, type QuestItem } from "@/lib/game";

function ManagedRow({ item, game, toggle, edit, archive }: {
  item: QuestItem;
  game: GameState;
  toggle: () => void;
  edit?: () => void;
  archive?: () => void;
}) {
  const quest = item.quest;
  const skill = game.skills.find((entry) => entry.id === quest.skillId);
  const goal = game.goals.find((entry) => entry.id === quest.goalId);
  return <div className="card p-4"><div className="flex items-start gap-3"><button className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${quest.completedAt ? "border-mint bg-[#1c3b32] text-mint" : "border-[#627380] text-muted"}`} onClick={toggle} aria-label={`${quest.completedAt ? "Скасувати виконання" : "Виконати"}: ${quest.title}`} aria-pressed={!!quest.completedAt}><Icon name={quest.completedAt ? "check" : "plus"} className="h-5 w-5" /></button><div className="min-w-0 flex-1"><h3 className={`font-semibold leading-snug ${quest.completedAt ? "text-muted line-through" : ""}`}>{quest.title}</h3>{quest.detail && <p className="mt-1 text-sm text-muted">{quest.detail}</p>}<div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#98a6b2]"><span>{item.kind === "recurring" ? "Повторюваний" : "Разовий"}</span>{quest.dueAt && <span>Термін: {new Date(quest.dueAt).toLocaleDateString("uk-UA")}</span>}{skill && <span>Навичка: {skill.title}</span>}{goal && <span>Ціль: {goal.title}</span>}</div></div></div>{(edit || archive) && <div className="mt-3 flex justify-end gap-2 border-t border-line pt-2">{edit && <button className="quiet-action px-2 text-sm" onClick={edit}>Редагувати</button>}{archive && <button className="min-h-11 px-2 text-sm text-[#ff9299]" onClick={archive}>Архівувати</button>}</div>}</div>;
}

export function QuestManagerView({ game, addQuest, openCalendar, toggle, editQuest, editTemplate, archiveQuest, archiveTemplate, restoreQuest, restoreTemplate }: {
  game: GameState;
  addQuest: () => void;
  openCalendar: () => void;
  toggle: (item: QuestItem) => void;
  editQuest: (id: string) => void;
  editTemplate: (id: string) => void;
  archiveQuest: (id: string) => void;
  archiveTemplate: (id: string) => void;
  restoreQuest: (id: string) => void;
  restoreTemplate: (id: string) => void;
}) {
  const day = localDay();
  const today = [
    ...game.quests.filter((quest) => !quest.archived).map((quest) => ({ kind: "once" as const, quest })),
    ...game.occurrences.filter((quest) => quest.day === day).map((quest) => ({ kind: "recurring" as const, quest })),
  ].sort((a, b) => b.quest.priority - a.quest.priority || a.quest.createdAt.localeCompare(b.quest.createdAt));
  const active = today.filter((item) => !item.quest.completedAt);
  const completed = today.filter((item) => !!item.quest.completedAt);
  const history = game.occurrences.filter((quest) => quest.day < day).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 30);
  const templates = game.templates.filter((item) => !item.archived);
  const archivedTemplates = game.templates.filter((item) => item.archived);
  const archivedQuests = game.quests.filter((item) => item.archived);

  return <div className="space-y-7"><button className="card flex min-h-14 w-full items-center justify-between px-4 font-semibold hover:border-[#627380]" onClick={openCalendar}>Календар квестів<Icon name="chevron" className="h-5 w-5 text-muted" /></button><section className="space-y-3"><div className="flex min-h-11 items-center justify-between gap-3"><h2 className="text-xl font-semibold">До виконання</h2><button className="quiet-action" onClick={addQuest}>Додати</button></div>{active.length ? active.map((item) => <ManagedRow key={item.quest.id} item={item} game={game} toggle={() => toggle(item)} edit={item.kind === "once" ? () => editQuest(item.quest.id) : undefined} archive={item.kind === "once" ? () => archiveQuest(item.quest.id) : undefined} />) : <div className="card p-5"><p className="font-semibold">Список порожній</p><p className="mt-2 text-sm text-muted">Створи разовий або повторюваний квест.</p><button className="quiet-action mt-2" onClick={addQuest}>Створити квест</button></div>}</section>
    {completed.length > 0 && <section className="space-y-3"><h2 className="text-xl font-semibold">Виконано</h2>{completed.map((item) => <ManagedRow key={item.quest.id} item={item} game={game} toggle={() => toggle(item)} edit={item.kind === "once" ? () => editQuest(item.quest.id) : undefined} archive={item.kind === "once" ? () => archiveQuest(item.quest.id) : undefined} />)}</section>}
    {templates.length > 0 && <section className="space-y-3"><h2 className="text-xl font-semibold">Розклад повторень</h2>{templates.map((template) => <div key={template.id} className="card p-4"><p className="font-semibold">{template.title}</p><p className="mt-1 text-sm text-muted">{template.repeatRule === "daily" ? "Щодня" : "Вибрані дні тижня"}</p><div className="mt-3 flex justify-end gap-2 border-t border-line pt-2"><button className="quiet-action px-2 text-sm" onClick={() => editTemplate(template.id)}>Редагувати</button><button className="min-h-11 px-2 text-sm text-[#ff9299]" onClick={() => archiveTemplate(template.id)}>Зупинити</button></div></div>)}</section>}
    {history.length > 0 && <section className="space-y-3"><h2 className="text-xl font-semibold">Історія повторень</h2>{history.map((quest) => <div key={quest.id} className="card flex items-center justify-between gap-3 p-4"><div className="min-w-0"><p className="font-medium">{quest.title}</p><p className="mt-1 text-xs text-muted">{quest.day}</p></div><span className={`shrink-0 text-sm ${quest.completedAt ? "text-mint" : "text-muted"}`}>{quest.completedAt ? "Виконано" : "Без відмітки"}</span></div>)}</section>}
    {(archivedQuests.length > 0 || archivedTemplates.length > 0) && <section className="space-y-3"><h2 className="text-xl font-semibold">Архів</h2>{archivedQuests.map((quest) => <div key={quest.id} className="card flex items-center justify-between gap-3 p-4"><span className="min-w-0 font-medium text-muted">{quest.title}</span><button className="quiet-action shrink-0" onClick={() => restoreQuest(quest.id)}>Відновити</button></div>)}{archivedTemplates.map((template) => <div key={template.id} className="card flex items-center justify-between gap-3 p-4"><div><p className="font-medium text-muted">{template.title}</p><p className="text-xs text-muted">Розклад</p></div><button className="quiet-action shrink-0" onClick={() => restoreTemplate(template.id)}>Відновити</button></div>)}</section>}
  </div>;
}
