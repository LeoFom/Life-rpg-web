"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "./Icon";
import { ModalShell } from "./Forms";
import { redeemReward, wallet, type GameState, type PersonalReward } from "@/lib/game";

export function RewardsView({ game, back, update }: {
  game: GameState;
  back: () => void;
  update: (work: (current: GameState) => GameState) => boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cost, setCost] = useState("");
  const gold = wallet(game.events).gold;
  const questCount = game.quests.filter((item) => item.completedAt).length + game.occurrences.filter((item) => item.completedAt).length;
  const completedMilestones = game.milestones.filter((item) => item.completedAt && !item.archived).length;
  const trainingCount = game.sessions.filter((item) => item.status === "completed").length;
  const achievements = [
    { title: "Початок шляху", detail: "Створити героя", unlocked: !!game.profile },
    { title: "Перший крок", detail: "Виконати перший квест", unlocked: questCount >= 1 },
    { title: "У ритмі", detail: "Виконати 10 квестів", unlocked: questCount >= 10 },
    { title: "Довгий шлях", detail: "Виконати 25 квестів", unlocked: questCount >= 25 },
    { title: "Своя вершина", detail: "Створити першу ціль", unlocked: game.goals.length >= 1 },
    { title: "Контрольна точка", detail: "Завершити перший етап цілі", unlocked: completedMilestones >= 1 },
    { title: "Перше тренування", detail: "Завершити тренування з фактичним підходом", unlocked: trainingCount >= 1 },
    { title: "Послідовність", detail: "Завершити 25 тренувань", unlocked: trainingCount >= 25 },
  ];

  function add(event: FormEvent) {
    event.preventDefault();
    const amount = Number(cost);
    if (!title.trim() || !Number.isInteger(amount) || amount <= 0) return;
    const reward: PersonalReward = {
      id: crypto.randomUUID(), title: title.trim(), description: description.trim(),
      cost: amount, archived: false, createdAt: new Date().toISOString(),
    };
    if (update((current) => ({ ...current, rewards: [...current.rewards, reward] }))) {
      setAdding(false); setTitle(""); setDescription(""); setCost("");
    }
  }

  return <div className="space-y-7">
    <button className="quiet-action flex items-center gap-1" onClick={back}><Icon name="chevron" className="h-4 w-4 rotate-180" />Назад до героя</button>
    <div className="summit-card rounded-[22px] border border-[#645b41] p-6"><p className="text-sm text-muted">Доступно для нагород</p><p className="mt-2 text-4xl font-bold tabular-nums text-gold">{gold} золота</p><p className="mt-2 text-sm leading-relaxed text-muted">Золото — ігровий баланс. Обмін тут не здійснює реальних покупок.</p></div>
    <section className="space-y-3"><div className="flex min-h-11 items-center justify-between gap-3"><h2 className="text-xl font-semibold">Мої нагороди</h2><button className="quiet-action" onClick={() => setAdding(true)}>Додати</button></div>
      {game.rewards.filter((item) => !item.archived).length === 0 && <div className="card p-5 text-sm leading-relaxed text-muted">Створи нагороду, яку хотілося б відзначити після власних досягнень.</div>}
      {game.rewards.filter((item) => !item.archived).map((reward) => <div className="card p-4" key={reward.id}><div className="flex items-start justify-between gap-4"><div className="min-w-0"><h3 className="font-semibold">{reward.title}</h3>{reward.description && <p className="mt-1 text-sm text-muted">{reward.description}</p>}</div><span className="shrink-0 font-semibold tabular-nums text-gold">{reward.cost} золота</span></div><div className="mt-4 flex items-center justify-between gap-3"><button className="muted-button px-3 text-sm text-muted" aria-label={`Архівувати нагороду: ${reward.title}`} onClick={() => update((current) => ({ ...current, rewards: current.rewards.map((item) => item.id === reward.id ? { ...item, archived: true } : item) }))}>Архівувати</button><button disabled={gold < reward.cost} className="action min-h-11 px-4 disabled:bg-raised disabled:text-muted" onClick={() => { if (window.confirm(`Обміняти ${reward.cost} золота на «${reward.title}»?`)) update((current) => redeemReward(current, reward.id)); }}>{gold < reward.cost ? "Недостатньо золота" : "Викупити"}</button></div></div>)}
    </section>
    {game.rewards.some((item) => item.archived) && <section className="space-y-3"><h2 className="text-xl font-semibold">Архів нагород</h2>{game.rewards.filter((item) => item.archived).map((reward) => <div className="card flex items-center justify-between gap-3 p-4" key={reward.id}><span className="font-medium text-muted">{reward.title}</span><button className="quiet-action shrink-0" onClick={() => update((current) => ({ ...current, rewards: current.rewards.map((item) => item.id === reward.id ? { ...item, archived: false } : item) }))}>Відновити</button></div>)}</section>}
    {game.redemptions.length > 0 && <section className="space-y-3"><h2 className="text-xl font-semibold">Отримані нагороди</h2>{[...game.redemptions].reverse().map((entry) => <div className="card flex items-center justify-between gap-3 p-4" key={entry.id}><div><p className="font-medium">{entry.title}</p><p className="mt-1 text-xs text-muted">{new Date(entry.redeemedAt).toLocaleDateString("uk-UA")} · {entry.cost} золота</p></div>{entry.usedAt ? <span className="text-sm text-mint">Використано</span> : <button className="quiet-action shrink-0" onClick={() => update((current) => ({ ...current, redemptions: current.redemptions.map((item) => item.id === entry.id ? { ...item, usedAt: new Date().toISOString() } : item) }))}>Позначити використаною</button>}</div>)}</section>}
    <section className="space-y-3"><h2 className="text-xl font-semibold">Досягнення</h2><div className="grid gap-3 sm:grid-cols-2">{achievements.map((item) => <div className="card flex items-start gap-3 p-4" key={item.title}><div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.unlocked ? "bg-[#334235] text-gold" : "bg-raised text-muted"}`}><Icon name={item.unlocked ? "spark" : "path"} className="h-5 w-5" /></div><div><h3 className="font-semibold">{item.title}</h3><p className="mt-1 text-sm text-muted">{item.detail}</p><p className={`mt-2 text-xs ${item.unlocked ? "text-mint" : "text-[#98a6b2]"}`}>{item.unlocked ? "Відкрито" : "Попереду"}</p></div></div>)}</div></section>
    {adding && <ModalShell title="Нова нагорода" onClose={() => setAdding(false)}><form className="space-y-5" onSubmit={add}><label className="block text-sm text-muted">Назва<input className="field mt-2" required maxLength={120} autoFocus value={title} onChange={(event) => setTitle(event.target.value)} /></label><label className="block text-sm text-muted">Опис · необов’язково<textarea className="field mt-2 min-h-24" maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} /></label><label className="block text-sm text-muted">Вартість у золоті<input className="field mt-2" type="number" min="1" step="1" required value={cost} onChange={(event) => setCost(event.target.value)} /></label><button className="action w-full" type="submit">Створити нагороду</button></form></ModalShell>}
  </div>;
}
