"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "./Icon";
import { ModalShell } from "./Forms";
import { skillProgress, type GameState, type Skill } from "@/lib/game";

export function SkillsView({ game, back, update }: {
  game: GameState;
  back: () => void;
  update: (work: (current: GameState) => GameState) => boolean;
}) {
  const [editing, setEditing] = useState<Skill | "new" | null>(null);
  const [title, setTitle] = useState("");
  const [formError, setFormError] = useState("");
  const active = game.skills.filter((skill) => !skill.archived);
  const archived = game.skills.filter((skill) => skill.archived);

  function open(skill: Skill | "new") {
    setEditing(skill);
    setTitle(skill === "new" ? "" : skill.title);
    setFormError("");
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const clean = title.trim();
    const editingId = editing && editing !== "new" ? editing.id : null;
    if (!clean) return;
    if (game.skills.some((skill) => skill.title.toLocaleLowerCase("uk-UA") === clean.toLocaleLowerCase("uk-UA") && skill.id !== editingId)) {
      setFormError("Навичка з такою назвою вже існує.");
      return;
    }
    const saved = update((current) => editing === "new"
      ? { ...current, skills: [...current.skills, { id: crypto.randomUUID(), title: clean, archived: false, createdAt: new Date().toISOString() }] }
      : { ...current, skills: current.skills.map((skill) => skill.id === editingId ? { ...skill, title: clean } : skill) });
    if (saved) setEditing(null);
  }

  return <div className="space-y-7">
    <button className="quiet-action flex items-center gap-1" onClick={back}><Icon name="chevron" className="h-4 w-4 rotate-180" />Назад до героя</button>
    <div className="card p-5"><h2 className="text-xl font-semibold">Навички ростуть із діями</h2><p className="mt-2 text-sm leading-relaxed text-muted">Прив’яжи навичку до квесту. Нарахований EXP квесту зарахується і до цієї навички без додаткової нагороди.</p></div>
    <section className="space-y-3"><div className="flex min-h-11 items-center justify-between gap-3"><h2 className="text-xl font-semibold">Мої навички</h2><button className="quiet-action" onClick={() => open("new")}>Додати</button></div>
      {active.length === 0 && <div className="card p-5"><p className="font-semibold">Навичок поки немає</p><p className="mt-2 text-sm text-muted">Створи навичку, яку хочеш розвивати через квести.</p></div>}
      {active.map((skill) => { const progress = skillProgress(game, skill.id); return <div className="card p-5" key={skill.id}><div className="flex items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">{skill.title}</h3><p className="mt-1 text-sm text-muted">Рівень {progress.level} · {progress.totalXP} EXP усього</p></div><button className="muted-button px-3 text-sm" onClick={() => open(skill)}>Редагувати</button></div><div className="progress-track mt-4 h-2 overflow-hidden rounded-full" role="progressbar" aria-label={`Прогрес навички ${skill.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.fraction * 100)}><div className="progress-fill h-full rounded-full" style={{ width: `${progress.fraction * 100}%` }} /></div><p className="mt-2 text-xs tabular-nums text-muted">{progress.currentXP} / {progress.requiredXP} EXP</p><button className="mt-2 min-h-11 text-sm text-[#ff9299]" onClick={() => update((current) => ({ ...current, skills: current.skills.map((item) => item.id === skill.id ? { ...item, archived: true } : item) }))}>Архівувати навичку</button></div>; })}
    </section>
    {archived.length > 0 && <section className="space-y-3"><h2 className="text-xl font-semibold">Архів</h2>{archived.map((skill) => <div className="card flex items-center justify-between gap-3 p-4" key={skill.id}><span className="font-medium text-muted">{skill.title}</span><button className="quiet-action" onClick={() => update((current) => ({ ...current, skills: current.skills.map((item) => item.id === skill.id ? { ...item, archived: false } : item) }))}>Відновити</button></div>)}</section>}
    {editing && <ModalShell title={editing === "new" ? "Нова навичка" : "Редагувати навичку"} onClose={() => setEditing(null)}><form className="space-y-5" onSubmit={save}><label className="block text-sm text-muted">Назва навички<input className="field mt-2" required maxLength={80} autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Наприклад, англійська" /></label>{formError && <p role="alert" className="text-sm text-[#ff9299]">{formError}</p>}<button className="action w-full" type="submit">Зберегти</button></form></ModalShell>}
  </div>;
}
