"use client";

import { useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { localDay, todayQuests, type GameSettings, type GameState } from "@/lib/game";
import { periodFor, periodStats } from "@/lib/analytics";
import { getGameSnapshot } from "@/lib/gameStore";
import { Icon } from "./Icon";
import { ExerciseForm } from "./ExerciseForm";
import { ukCount } from "@/lib/ukPlural";
import {
  allExercises, builtInExercises, cancelTraining, canonicalDistance, canonicalMass, completedWorkSets,
  correctTraining, displayDistance, displayMass, entryFields, entryLabel, finishTraining, measureForFields, newTrainingSet,
  personalRecord, plannedWorkSets, startTraining, trainingAward, validTrainingSet,
  type Exercise, type ProgramEntry, type SessionEntry, type TrainingProgram, type TrainingSession, type TrainingSet,
} from "@/lib/training";

type Update = (work: (state: GameState) => GameState) => boolean;
const days = ["Неділя", "Понеділок", "Вівторок", "Середа", "Четвер", "П’ятниця", "Субота"];
const numberText = (value: number | null) => value === null ? "" : String(value);

function NumberField({ label, value, min = 0, step = "1", className = "", onValue }: { label: string; value: number | null; min?: number; step?: string; className?: string; onValue: (value: number | null) => void }) {
  const [draft, setDraft] = useState(() => numberText(value));
  return <label className={`min-w-0 text-xs text-muted ${className}`}>{label}<input className="field mt-1 px-2 text-base tabular-nums" type="number" inputMode={step === "1" ? "numeric" : "decimal"} min={min} step={step} value={draft} onChange={(event) => {
    const raw = event.target.value;
    setDraft(raw);
    if (raw === "") onValue(null);
    else if (Number.isFinite(Number(raw)) && Number(raw) >= min && (step !== "1" || Number.isInteger(Number(raw)))) onValue(Number(raw));
    else onValue(null);
  }} /></label>;
}

function SetEditor({ entry, initial, index, units, save, cancel, remove }: { entry: SessionEntry; initial?: TrainingSet; index: number; units: GameSettings; save: (set: TrainingSet) => void; cancel: () => void; remove?: () => void }) {
  const [draft, setDraft] = useState<TrainingSet>(() => initial ?? newTrainingSet());
  const [error, setError] = useState("");
  const fields = entryFields(entry);
  function patch(value: Partial<TrainingSet>) { setError(""); setDraft((current) => ({ ...current, ...value })); }
  function commit() {
    if (!validTrainingSet({ ...draft, completed: true }, entry)) { setError("Заповни вибрані показники, щоб зберегти підхід."); return; }
    save(draft);
  }
  return <div className="rounded-xl border border-line bg-raised p-3"><div className="flex items-center justify-between gap-2"><h4 className="font-semibold">{initial ? "Редагувати" : "Новий"} підхід {index + 1}</h4><button type="button" className="quiet-action px-2 text-sm" onClick={cancel}>Назад</button></div>
    <label className="mt-3 block text-xs text-muted">Тип<select className="field mt-1 px-2" value={draft.kind} onChange={(event) => patch({ kind: event.target.value as TrainingSet["kind"] })}><option value="work">Робочий</option><option value="warmup">Розминка</option></select></label>
    <div className="mt-2 grid grid-cols-2 gap-2">
      {fields.includes("weight") && <NumberField key={`${draft.id}:mass:${units.massUnit}`} label={`${entry.measure === "assistedReps" ? "Допомога" : "Вага"}, ${units.massUnit}`} value={draft.weightKg === null ? null : displayMass(draft.weightKg, units.massUnit)} step="0.01" onValue={(value) => patch({ weightKg: value === null ? null : canonicalMass(value, units.massUnit) })} />}
      {fields.includes("reps") && <NumberField label="Повтори" value={draft.reps} className={fields.length === 1 ? "col-span-2" : ""} onValue={(reps) => patch({ reps })} />}
      {fields.includes("duration") && <NumberField label="Час, сек" value={draft.durationSec} className={fields.length === 1 ? "col-span-2" : ""} onValue={(durationSec) => patch({ durationSec })} />}
      {fields.includes("distance") && <NumberField key={`${draft.id}:distance:${units.distanceUnit}`} label={`Відстань, ${units.distanceUnit}`} value={draft.distanceKm === null ? null : displayDistance(draft.distanceKm, units.distanceUnit)} step="0.01" onValue={(value) => patch({ distanceKm: value === null ? null : canonicalDistance(value, units.distanceUnit) })} />}
    </div>
    <label className="mt-2 block text-xs text-muted">Нотатка<input className="field mt-1" maxLength={240} value={draft.comment} onChange={(event) => patch({ comment: event.target.value })} placeholder="Необов’язково" /></label>
    {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    <button type="button" className="action mt-3 w-full" onClick={commit}>Зберегти підхід</button>
    {remove && <button type="button" className="quiet-action mt-1 w-full text-sm text-danger" onClick={remove}>Видалити підхід</button>}
  </div>;
}

function SetRow({ entry, set, index, units, change, remove }: { entry: SessionEntry; set: TrainingSet; index: number; units: GameSettings; change: (patch: Partial<TrainingSet>) => void; remove?: () => void }) {
  const [editing, setEditing] = useState(false);
  const values = [
    set.weightKg !== null && entryFields(entry).includes("weight") ? `${displayMass(set.weightKg, units.massUnit)} ${units.massUnit}` : null,
    set.reps !== null && entryFields(entry).includes("reps") ? `${set.reps} повт.` : null,
    set.durationSec !== null && entryFields(entry).includes("duration") ? `${set.durationSec} с` : null,
    set.distanceKm !== null && entryFields(entry).includes("distance") ? `${displayDistance(set.distanceKm, units.distanceUnit)} ${units.distanceUnit}` : null,
  ].filter(Boolean).join(" · ");
  if (editing) return <SetEditor entry={entry} initial={set} index={index} units={units} save={(draft) => { change(draft); setEditing(false); }} cancel={() => setEditing(false)} remove={remove} />;
  return <div className="list-row flex items-center gap-2 px-2 py-2"><button type="button" aria-label={`${set.completed ? "Скасувати відмітку" : "Позначити виконаним"}: підхід ${index + 1}`} aria-pressed={set.completed} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${set.completed ? "bg-[#234237] text-mint" : "text-muted"}`} onClick={() => validTrainingSet({ ...set, completed: true }, entry) ? change({ completed: !set.completed }) : setEditing(true)}><span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${set.completed ? "border-mint" : "border-muted"}`}>{set.completed && <Icon name="check" className="h-3.5 w-3.5" />}</span></button><div className="min-w-0 flex-1"><p className="font-semibold">Підхід {index + 1} <span className="text-xs font-normal text-muted">· {set.kind === "warmup" ? "розминка" : "робочий"}</span></p><p className="truncate text-[13px] text-muted">{values ? `${set.planned && !set.completed ? "План: " : ""}${values}` : "Заповни показники"}</p></div><button type="button" className="icon-button shrink-0" onClick={() => setEditing(true)} aria-label={`Редагувати підхід ${index + 1}`}><Icon name="edit" className="h-5 w-5" /></button></div>;
}

function QuestLink({ game, session, update }: { game: GameState; session: TrainingSession; update: Update }) {
  const [query, setQuery] = useState("");
  const pending = todayQuests(game).filter((item) => !item.quest.completedAt || item.quest.id === session.linkedQuestId);
  const linked = pending.find((item) => item.quest.id === session.linkedQuestId);
  const matches = query.trim() ? pending.filter((item) => item.quest.title.toLocaleLowerCase("uk-UA").includes(query.trim().toLocaleLowerCase("uk-UA"))).slice(0, 12) : [];
  function select(id: string | null) { update((state) => ({ ...state, sessions: state.sessions.map((item) => item.id === session.id ? { ...item, linkedQuestId: id } : item) })); setQuery(""); }
  return <details className="rounded-2xl bg-surface px-4 py-3"><summary className="min-h-11 cursor-pointer font-semibold">{linked ? `Квест: ${linked.quest.title}` : "Закрити квест цим тренуванням"}</summary><p className="mb-3 text-sm leading-relaxed text-muted">Необов’язково. Тренування вже дає EXP; вибраний квест позначиться виконаним без другої нагороди.</p>{linked && <button className="quiet-action mb-2 text-sm" onClick={() => select(null)}>Відв’язати квест</button>}<label className="block text-sm text-muted">Знайти квест<input className="field mt-1" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Введи частину назви" /></label>{matches.length > 0 && <div className="mt-2 max-h-48 space-y-1 overflow-y-auto">{matches.map((item) => <button type="button" className="min-h-11 w-full rounded-xl bg-raised px-3 py-2 text-left text-sm" key={item.quest.id} onClick={() => select(item.quest.id)}>{item.quest.title}</button>)}</div>}{query.trim() && !matches.length && <p className="mt-2 text-sm text-muted">Такого квесту сьогодні немає.</p>}</details>;
}

function SessionEditor({ game, session, update, notify }: { game: GameState; session: TrainingSession; update: Update; notify: (message: string) => void }) {
  const exercises = allExercises(game);
  const [chosen, setChosen] = useState(exercises[0]?.id ?? "");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [addingSetFor, setAddingSetFor] = useState<string | null>(null);
  const [creatingExercise, setCreatingExercise] = useState(false);
  const availableExercises = exercises.filter((exercise) => !session.entries.some((entry) => entry.exerciseId === exercise.id));
  const selectedExercise = availableExercises.some((exercise) => exercise.id === chosen) ? chosen : availableExercises[0]?.id ?? "";
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  useEffect(() => {
    const started = new Date(session.startedAt).getTime();
    const tick = () => setElapsedSeconds(Number.isFinite(started) ? Math.max(0, Math.floor((Date.now() - started) / 1000)) : 0);
    tick();
    const interval = window.setInterval(tick, 1_000);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(interval); document.removeEventListener("visibilitychange", tick); };
  }, [session.startedAt]);
  const elapsed = [Math.floor(elapsedSeconds / 3600), Math.floor(elapsedSeconds / 60) % 60, elapsedSeconds % 60]
    .map((part) => String(part).padStart(2, "0")).join(":");
  const totalPlannedSets = session.entries.reduce((sum, entry) => sum + entry.plannedSets, 0);
  const changeEntry = (entryId: string, transform: (entry: SessionEntry) => SessionEntry) => update((state) => ({ ...state, sessions: state.sessions.map((item) => item.id === session.id ? { ...item, status: "active", entries: item.entries.map((entry) => entry.id === entryId ? transform(entry) : entry) } : item) }));
  const finish = () => {
    if (!completedWorkSets(session)) { notify("Заверши хоча б один робочий підхід із фактичними даними."); return; }
    if (update((state) => finishTraining(state, session.id))) {
      const reward = getGameSnapshot().game?.events.find((event) => event.sourceKey === `training:${session.id}`);
      const awarded = reward?.xpDelta ?? 0;
      const base = Math.min(90, 30 + 5 * plannedWorkSets(session));
      const questMessage = reward?.questId ? " Пов’язаний квест також виконано без додаткової нагороди." : "";
      notify((awarded < base ? `Тренування завершено. +${awarded} EXP: денний ліміт 200 EXP зменшив нагороду.` : `Тренування завершено. +${awarded} EXP нараховано один раз.`) + questMessage);
    }
  };
  return <div className="space-y-4">
    <div className="sticky top-[calc(8px+env(safe-area-inset-top))] z-10 rounded-2xl border border-line bg-surface p-3 shadow-lg"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="text-xs text-muted">Тренування триває</p><h2 className="truncate font-semibold">{session.title}</h2></div><div className="shrink-0 text-right"><p className="text-xs text-muted">Минуло часу</p><time role="timer" aria-live="off" aria-label={`Минуло ${elapsed}`} className="block text-[24px] font-bold leading-tight tabular-nums tracking-tight text-mint">{elapsed}</time></div></div><p className="mt-1 text-xs text-muted">Виконано {completedWorkSets(session)}{totalPlannedSets ? ` · ${plannedWorkSets(session)} із ${totalPlannedSets} за планом` : ""} · зберігається автоматично</p></div>
    {session.entries.map((entry) => <section key={entry.id} className="card space-y-3 p-4"><div><h3 className="text-lg font-bold">{entry.title}</h3><p className="text-sm text-muted">{entry.category ? `${entry.category} · ` : ""}{entryLabel(entry)}{entry.plannedSets ? ` · ${entry.plannedSets} за планом` : ""}</p></div>
      {entry.sets.map((set, index) => <SetRow key={set.id} entry={entry} set={set} index={index} units={game.settings} change={(patch) => changeEntry(entry.id, (current) => ({ ...current, sets: current.sets.map((item) => item.id === set.id ? { ...item, ...patch } : item) }))} remove={() => changeEntry(entry.id, (current) => ({ ...current, plannedSets: set.planned ? Math.max(0, current.plannedSets - 1) : current.plannedSets, sets: current.sets.filter((item) => item.id !== set.id) }))} />)}
      {addingSetFor === entry.id ? <SetEditor entry={entry} index={entry.sets.length} units={game.settings} save={(set) => { if (changeEntry(entry.id, (current) => ({ ...current, sets: [...current.sets, set] }))) setAddingSetFor(null); }} cancel={() => setAddingSetFor(null)} /> : <button className="muted-button w-full px-4" onClick={() => setAddingSetFor(entry.id)}>+ Додати підхід</button>}
    </section>)}
    <div className="card space-y-3 p-4"><h3 className="font-semibold">Додати вправу</h3>{availableExercises.length > 0 && <><label className="block text-sm text-muted">Обери вправу<select className="field mt-2" value={selectedExercise} onChange={(event) => setChosen(event.target.value)}>{availableExercises.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><button className="muted-button w-full" disabled={!selectedExercise} onClick={() => {
      const exercise = availableExercises.find((item) => item.id === selectedExercise);
      if (!exercise) return;
      if (update((state) => ({ ...state, sessions: state.sessions.map((item) => item.id === session.id ? { ...item, status: "active", entries: [...item.entries, { id: crypto.randomUUID(), exerciseId: exercise.id, title: exercise.title, measure: exercise.measure, fields: exercise.fields, category: exercise.category, plannedSets: 0, sets: [] }] } : item) }))) setChosen("");
    }}>Додати до тренування</button></>}<button className="quiet-action w-full text-sm" onClick={() => setCreatingExercise(true)}>+ Створити власну вправу</button></div>
    <QuestLink game={game} session={session} update={update} />
    <div className="space-y-3"><button className="action w-full" onClick={finish}>Завершити тренування</button>{confirmCancel ? <div className="card p-4"><p className="text-sm">Скасувати цю сесію? Виконані записи залишаться в історії скасувань.</p><div className="mt-3 flex gap-3"><button className="muted-button flex-1" onClick={() => setConfirmCancel(false)}>Назад</button><button className="muted-button flex-1 border-[#a26368] text-[#ffd9db]" onClick={() => { update((state) => cancelTraining(state, session.id)); notify("Тренування скасовано."); }}>Так, скасувати</button></div></div> : <button className="quiet-action w-full" onClick={() => setConfirmCancel(true)}>Скасувати сесію</button>}</div>
    {creatingExercise && <ExerciseForm categories={allExercises(game).map((item) => item.category).filter((value): value is string => !!value)} onClose={() => setCreatingExercise(false)} onSave={(input) => {
      const exercise: Exercise = { id: crypto.randomUUID(), ...input, measure: measureForFields(input.fields), custom: true, archived: false, createdAt: new Date().toISOString() };
      if (update((state) => ({ ...state, exercises: [...state.exercises, exercise], sessions: state.sessions.map((item) => item.id === session.id ? { ...item, status: "active", entries: [...item.entries, { id: crypto.randomUUID(), exerciseId: exercise.id, title: exercise.title, measure: exercise.measure, fields: exercise.fields, category: exercise.category, plannedSets: 0, sets: [] }] } : item) }))) { setCreatingExercise(false); notify("Вправу додано до тренування. Додай перший підхід."); }
    }} />}
  </div>;
}

function ProgramTargetField({ label, value, min, step, onValue }: { label: string; value: number | null | undefined; min: number; step: string; onValue: (value: number | null) => void }) {
  const [draft, setDraft] = useState(value === null || value === undefined ? "" : String(value));
  return <label className="min-w-0 text-xs text-muted">{label}<input className="field mt-1 min-w-0 px-2 text-base tabular-nums" type="number" inputMode={step === "1" ? "numeric" : "decimal"} min={min} step={step} value={draft} placeholder="—" onChange={(event) => {
    const raw = event.target.value;
    setDraft(raw);
    const number = Number(raw);
    onValue(raw !== "" && Number.isFinite(number) && number >= min && (step !== "1" || Number.isInteger(number)) ? number : null);
  }} /></label>;
}

function ProgramEntryRow({ entry, exercise, index, units, change, remove }: { entry: ProgramEntry; exercise?: Exercise; index: number; units: GameSettings; change: (patch: Partial<ProgramEntry>) => void; remove: () => void }) {
  const fields = exercise ? entryFields(exercise) : [];
  return <div className="rounded-xl bg-raised p-3"><div className="flex items-center gap-2"><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold leading-snug">{exercise?.title ?? "Видалена вправа"}</p><p className="text-xs text-muted">Вправа {index + 1}</p></div><label className="w-16 shrink-0 text-xs text-muted">Підходи<input className="field mt-1 px-1 text-center" style={{ width: 64 }} type="number" min={1} max={20} aria-label={`Підходів: вправа ${index + 1}`} value={entry.plannedSets} onChange={(event) => change({ plannedSets: Math.max(1, Math.min(20, Number(event.target.value) || 1)) })} /></label><button type="button" className="icon-button shrink-0 text-danger" onClick={remove} aria-label={`Видалити вправу ${index + 1}`}><Icon name="close" className="h-5 w-5" /></button></div>
    {fields.length > 0 && <div className="mt-3 border-t border-line pt-3"><p className="mb-2 text-xs text-muted">План на кожен підхід · необов’язково</p><div className="grid grid-cols-2 gap-2">
      {fields.includes("weight") && <ProgramTargetField label={`Вага, ${units.massUnit}`} value={entry.targetWeightKg == null ? null : displayMass(entry.targetWeightKg, units.massUnit)} min={0} step="0.01" onValue={(value) => change({ targetWeightKg: value === null ? null : canonicalMass(value, units.massUnit) })} />}
      {fields.includes("reps") && <ProgramTargetField label="Повтори" value={entry.targetReps} min={1} step="1" onValue={(value) => change({ targetReps: value })} />}
      {fields.includes("duration") && <ProgramTargetField label="Час, сек" value={entry.targetDurationSec} min={1} step="1" onValue={(value) => change({ targetDurationSec: value })} />}
      {fields.includes("distance") && <ProgramTargetField label={`Відстань, ${units.distanceUnit}`} value={entry.targetDistanceKm == null ? null : displayDistance(entry.targetDistanceKm, units.distanceUnit)} min={0.01} step="0.01" onValue={(value) => change({ targetDistanceKm: value === null ? null : canonicalDistance(value, units.distanceUnit) })} />}
    </div></div>}
  </div>;
}

function ProgramEditor({ game, initial, update, close, notify }: { game: GameState; initial?: TrainingProgram; update: Update; close: () => void; notify: (message: string) => void }) {
  const exercises = allExercises(game);
  const knownExercises = [...builtInExercises, ...game.exercises];
  const [title, setTitle] = useState(initial?.title ?? "");
  const [weekday, setWeekday] = useState(initial?.weekday === null || initial === undefined ? "" : String(initial.weekday));
  const [entries, setEntries] = useState<ProgramEntry[]>(initial?.entries ?? []);
  const [chosen, setChosen] = useState(exercises[0]?.id ?? "");
  const [creatingExercise, setCreatingExercise] = useState(false);
  const [formError, setFormError] = useState("");
  const availableExercises = exercises.filter((exercise) => !entries.some((entry) => entry.exerciseId === exercise.id));
  const selectedExercise = availableExercises.some((exercise) => exercise.id === chosen) ? chosen : availableExercises[0]?.id ?? "";
  function save(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !entries.length) { setFormError("Назви програму й додай хоча б одну вправу."); return; }
    const program: TrainingProgram = { id: initial?.id ?? crypto.randomUUID(), title: title.trim(), weekday: weekday === "" ? null : Number(weekday), entries, archived: false, createdAt: initial?.createdAt ?? new Date().toISOString() };
    if (update((state) => ({ ...state, programs: initial ? state.programs.map((item) => item.id === initial.id ? program : item) : [...state.programs, program] }))) { close(); notify("Програму збережено."); }
  }
  return <><form onSubmit={save} className="card space-y-4 p-4"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">{initial ? "Редагувати програму" : "Нова програма"}</h2><button type="button" className="quiet-action px-2" onClick={close}>Закрити</button></div>
    {initial && <p className="text-sm text-muted">Зміни програми діятимуть для нових сесій. Записи в історії зберігають попередній план.</p>}
    <label className="block text-sm text-muted">Назва програми<input className="field mt-2" required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Наприклад, Груди та трицепс" /></label>
    <label className="block text-sm text-muted">День тижня · необов’язково<select className="field mt-2" value={weekday} onChange={(event) => setWeekday(event.target.value)}><option value="">Без дня тижня</option>{days.map((day, index) => <option key={day} value={index}>{day}</option>)}</select></label>
    <section className="space-y-2"><h3 className="font-semibold">Вправи програми <span className="text-sm font-normal text-muted">{entries.length}</span></h3><p className="text-sm text-muted">Обери вправу, кількість підходів і бажані показники. Під час тренування їх можна змінити.</p>
      {availableExercises.length > 0 && <><label className="block text-sm text-muted">Вправа<select className="field mt-2" value={selectedExercise} onChange={(event) => setChosen(event.target.value)}>{availableExercises.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><button type="button" className="muted-button w-full" onClick={() => { if (selectedExercise) { setEntries((current) => [...current, { id: crypto.randomUUID(), exerciseId: selectedExercise, plannedSets: 3 }]); setChosen(""); setFormError(""); } }}>+ Додати вправу до програми</button></>}
      <button type="button" className="quiet-action w-full text-sm" onClick={() => setCreatingExercise(true)}>+ Створити власну вправу</button>
      {entries.length > 0 && <div className="space-y-2 pt-2">{entries.map((entry, index) => <ProgramEntryRow key={entry.id} entry={entry} exercise={knownExercises.find((item) => item.id === entry.exerciseId)} index={index} units={game.settings} change={(patch) => setEntries((current) => current.map((item) => item.id === entry.id ? { ...item, ...patch } : item))} remove={() => setEntries((current) => current.filter((item) => item.id !== entry.id))} />)}</div>}
    </section>
    {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}
    <button className="action w-full" type="submit">Зберегти програму</button>
    {initial && <button className="quiet-action w-full text-sm text-danger" type="button" onClick={() => { if (update((state) => ({ ...state, programs: state.programs.map((item) => item.id === initial.id ? { ...item, archived: true } : item) }))) { close(); notify("Програму перенесено до архіву."); } }}>Архівувати програму</button>}
  </form>{creatingExercise && <ExerciseForm categories={allExercises(game).map((item) => item.category).filter((value): value is string => !!value)} onClose={() => setCreatingExercise(false)} onSave={(input) => {
    const exercise: Exercise = { id: crypto.randomUUID(), ...input, measure: measureForFields(input.fields), custom: true, archived: false, createdAt: new Date().toISOString() };
    if (update((state) => ({ ...state, exercises: [...state.exercises, exercise] }))) { setEntries((current) => [...current, { id: crypto.randomUUID(), exerciseId: exercise.id, plannedSets: 3 }]); setCreatingExercise(false); setFormError(""); }
  }} />}</>;
}

function ProgramsSection({ game, update, notify }: { game: GameState; update: Update; notify: (message: string) => void }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const active = game.programs.filter((item) => !item.archived);
  const archived = game.programs.filter((item) => item.archived);
  const editor = editing === "new" ? undefined : game.programs.find((item) => item.id === editing);
  if (editing) return <ProgramEditor key={editing} game={game} initial={editor} update={update} close={() => setEditing(null)} notify={notify} />;
  return <section className="space-y-2.5"><div className="flex items-center justify-between gap-2"><h2 className="text-[19px] font-semibold">Мої програми</h2><button className="quiet-action px-2 text-sm" onClick={() => setEditing("new")}>+ Створити</button></div>
    {active.length === 0 && <p className="rounded-2xl bg-surface p-4 text-sm text-muted">Створи програму з вправами й підходами. Її можна буде запускати одним дотиком.</p>}
    {active.map((item) => <article className="list-row flex items-center gap-2 px-3 py-3" key={item.id}><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-raised text-mint"><Icon name="training" className="h-5 w-5" /></span><div className="min-w-0 flex-1"><h3 className="truncate font-semibold">{item.title}</h3><p className="mt-0.5 text-[13px] text-muted">{ukCount(item.entries.length, "вправа", "вправи", "вправ")} · {ukCount(item.entries.reduce((sum, entry) => sum + entry.plannedSets, 0), "підхід", "підходи", "підходів")}{item.weekday === null ? "" : ` · ${days[item.weekday]}`}</p></div><button className="icon-button shrink-0" onClick={() => setEditing(item.id)} aria-label={`Змінити програму ${item.title}`}><Icon name="edit" className="h-5 w-5" /></button><button className="icon-button shrink-0 text-mint" onClick={() => { if (update((state) => startTraining(state, item.id))) notify("Тренування за програмою почато."); }} aria-label={`Почати тренування ${item.title}`}><Icon name="play" className="h-6 w-6" /></button></article>)}
    {archived.length > 0 && <div className="space-y-2 pt-3"><h3 className="text-lg font-semibold">Архів програм</h3>{archived.map((item) => <div key={item.id} className="card flex items-center justify-between gap-3 p-4"><span className="min-w-0 truncate font-medium text-muted">{item.title}</span><button className="quiet-action shrink-0" onClick={() => { if (update((state) => ({ ...state, programs: state.programs.map((program) => program.id === item.id ? { ...program, archived: false } : program) }))) notify("Програму відновлено."); }}>Відновити</button></div>)}</div>}
  </section>;
}

function SetDetails({ session, units }: { session: TrainingSession; units: GameSettings }) {
  return <div className="mt-3 space-y-3 border-t border-line pt-3">{session.entries.map((entry) => <div key={entry.id}><h4 className="font-semibold">{entry.title}</h4><p className="text-xs text-muted">{entryLabel(entry)} · {entry.plannedSets} підходів у плані</p>{entry.sets.length === 0 && <p className="mt-1 text-sm text-muted">Підходів немає.</p>}{entry.sets.map((set, index) => {
    const values = [
      set.weightKg !== null ? `${displayMass(set.weightKg, units.massUnit)} ${units.massUnit}` : null,
      set.reps !== null ? `${set.reps} повт.` : null,
      set.durationSec !== null ? `${set.durationSec} с` : null,
      set.distanceKm !== null ? `${displayDistance(set.distanceKm, units.distanceUnit)} ${units.distanceUnit}` : null,
    ].filter(Boolean).join(" · ");
    return <div className="mt-2 rounded-lg bg-raised p-3 text-sm" key={set.id}><p><span className={set.completed ? "text-mint" : "text-muted"}>{set.completed ? "✓" : "○"}</span> Підхід {index + 1} · {set.kind === "warmup" ? "розминка" : "робочий"} · {set.planned ? "за планом" : "додатковий"}</p><p className="mt-1 text-muted">{values || "Без вимірювань"}</p>{set.comment && <p className="mt-1 whitespace-pre-wrap break-words text-muted">{set.comment}</p>}</div>;
  })}</div>)}</div>;
}

function CorrectionEditor({ draft, setDraft, units, save, cancel }: { draft: TrainingSession; setDraft: Dispatch<SetStateAction<TrainingSession | null>>; units: GameSettings; save: () => void; cancel: () => void }) {
  const [addingFor, setAddingFor] = useState<string | null>(null);
  function changeEntry(entryId: string, transform: (entry: SessionEntry) => SessionEntry) {
    setDraft((current) => current ? { ...current, entries: current.entries.map((entry) => entry.id === entryId ? transform(entry) : entry) } : null);
  }
  return <div className="mt-4 space-y-4 border-t border-line pt-4"><p className="text-sm text-muted">Виправляй лише фактичні підходи. Початковий план і дата сесії зберігаються. Різниця EXP фіксується окремою подією.</p>{draft.entries.map((entry) => <section key={entry.id} className="space-y-3"><h4 className="font-semibold">{entry.title}</h4>{entry.sets.map((set, index) => <SetRow key={set.id} entry={entry} set={set} index={index} units={units} change={(patch) => changeEntry(entry.id, (current) => ({ ...current, sets: current.sets.map((item) => item.id === set.id ? { ...item, ...patch } : item) }))} remove={set.planned ? undefined : () => changeEntry(entry.id, (current) => ({ ...current, sets: current.sets.filter((item) => item.id !== set.id) }))} />)}{addingFor === entry.id ? <SetEditor entry={entry} index={entry.sets.length} units={units} save={(set) => { changeEntry(entry.id, (current) => ({ ...current, sets: [...current.sets, set] })); setAddingFor(null); }} cancel={() => setAddingFor(null)} /> : <button className="muted-button w-full" onClick={() => setAddingFor(entry.id)}>+ Додати підхід</button>}</section>)}<div className="flex gap-3"><button className="action min-w-0 flex-1" onClick={save}>Зберегти виправлення</button><button className="muted-button px-4" onClick={cancel}>Назад</button></div></div>;
}

function TrainingHistory({ game, update, notify }: { game: GameState; update: Update; notify: (message: string) => void }) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<TrainingSession | null>(null);
  const completed = [...game.sessions].filter((item) => item.status === "completed").reverse();
  const cancelled = [...game.sessions].filter((item) => item.status === "cancelled").reverse();
  return <section className="space-y-3"><h2 className="text-xl font-bold">Історія</h2>
    {completed.length === 0 && <p className="card p-4 text-sm text-muted">Завершені тренування з’являться тут.</p>}
    {completed.map((item) => {
      const event = game.events.find((candidate) => candidate.sourceKey === `training:${item.id}`);
      const linked = [...game.quests, ...game.occurrences].find((quest) => quest.id === event?.questId);
      return <article className="card p-4" key={item.id}><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{item.title}</h3><p className="mt-1 text-sm text-muted">{new Date(item.completedAt ?? item.startedAt).toLocaleString("uk-UA")} · {completedWorkSets(item)} робочих підходів{item.revision ? ` · ${item.revision} виправл.` : ""}</p></div><span className="shrink-0 font-semibold text-gold">+{trainingAward(game, item.id).xp} EXP</span></div>
        {linked && <p className="mt-2 text-sm text-muted">Пов’язаний квест: {linked.title}</p>}
        {draft?.id === item.id ? <CorrectionEditor draft={draft} setDraft={setDraft} units={game.settings} cancel={() => setDraft(null)} save={() => {
          if (!completedWorkSets(draft)) { notify("Для завершеної сесії потрібен хоча б один дійсний робочий підхід. Щоб прибрати всі, скасуй тренування."); return; }
          const before = trainingAward(game, item.id).xp;
          if (update((state) => correctTraining(state, draft))) {
            const after = trainingAward(getGameSnapshot().game ?? game, item.id).xp;
            notify(`Запис виправлено. Зміна EXP: ${after - before >= 0 ? "+" : ""}${after - before}.`);
            setDraft(null);
          } else notify("Не вдалося зберегти виправлення. Онови історію й повтори спробу.");
        }} /> : <><div className="mt-2 flex flex-wrap gap-x-4"><button className="quiet-action text-sm" onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}>{expandedId === item.id ? "Сховати деталі" : "Деталі підходів"}</button><button className="quiet-action text-sm" onClick={() => { setDraft(structuredClone(item)); setExpandedId(null); setConfirmId(null); }}>Виправити запис</button>{confirmId !== item.id && <button className="quiet-action text-sm" onClick={() => setConfirmId(item.id)}>Скасувати тренування</button>}</div>{expandedId === item.id && <SetDetails session={item} units={game.settings} />}{confirmId === item.id && <div className="mt-3 flex gap-2"><button className="muted-button flex-1" onClick={() => setConfirmId(null)}>Назад</button><button className="muted-button flex-1 border-[#a26368] text-[#ffd9db]" onClick={() => { if (update((state) => cancelTraining(state, item.id))) notify("Нарахування скасовано компенсаційним записом."); setConfirmId(null); }}>Скасувати запис</button></div>}</>}
      </article>;
    })}
    {cancelled.length > 0 && <><h3 className="pt-3 text-lg font-semibold">Скасовані сесії</h3>{cancelled.map((item) => <div className="card p-4 text-sm text-muted" key={item.id}><p className="font-semibold text-ink">{item.title}</p><p className="mt-1">{new Date(item.startedAt).toLocaleString("uk-UA")} · {completedWorkSets(item)} робочих підходів · без EXP</p><button className="quiet-action mt-2 text-sm" onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}>{expandedId === item.id ? "Сховати деталі" : "Деталі підходів"}</button>{expandedId === item.id && <SetDetails session={item} units={game.settings} />}</div>)}</>}
  </section>;
}

function ExerciseLibrary({ game, update, notify }: { game: GameState; update: Update; notify: (message: string) => void }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Усі");
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const exercises = allExercises(game);
  const categories = [...new Set(exercises.map((item) => item.category || "Власні"))].sort(new Intl.Collator("uk-UA").compare);
  const visible = exercises.filter((item) => (category === "Усі" || (item.category || "Власні") === category)
    && `${item.title} ${item.category || ""}`.toLocaleLowerCase("uk-UA").includes(search.trim().toLocaleLowerCase("uk-UA")));
  const initial = editing && editing !== "new" ? game.exercises.find((item) => item.id === editing) : undefined;
  return <section className="space-y-3"><div className="flex items-center justify-between gap-3"><h2 className="text-[19px] font-semibold">Бібліотека вправ</h2><button className="quiet-action shrink-0 text-sm" onClick={() => setEditing("new")}>+ Створити</button></div>
    <label className="block text-sm text-muted">Пошук вправ<input className="field mt-1" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Назва або категорія" /></label>
    <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Категорії вправ">{["Усі", ...categories].map((item) => <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)} className={`min-h-11 shrink-0 rounded-xl px-3 text-sm font-semibold ${category === item ? "bg-[#244437] text-mint" : "bg-surface text-muted"}`}>{item}</button>)}</div>
    {visible.length === 0 && <p className="rounded-2xl bg-surface p-4 text-sm text-muted">За цим пошуком вправ немає. Створи власну вправу або зміни фільтр.</p>}
    {visible.map((item) => { const record = personalRecord(game, item.id, game.settings); return <article className="list-row flex min-h-16 items-center gap-2 px-4 py-2" key={item.id}><div className="min-w-0 flex-1"><p className="font-semibold">{item.title}</p><p className="text-[13px] text-muted">{item.category || "Власні"} · {entryLabel(item)}</p>{record && <p className="mt-1 text-xs text-gold">{record.label}: {record.value}</p>}</div>{item.custom && <><button className="icon-button shrink-0" onClick={() => setEditing(item.id)} aria-label={`Редагувати вправу ${item.title}`}><Icon name="edit" className="h-5 w-5" /></button><button className="icon-button shrink-0 text-danger" onClick={() => update((state) => ({ ...state, exercises: state.exercises.map((exercise) => exercise.id === item.id ? { ...exercise, archived: true } : exercise) }))} aria-label={`Архівувати вправу ${item.title}`}><Icon name="archive" className="h-5 w-5" /></button></>}</article>; })}
    {editing && <ExerciseForm key={editing} initial={initial} categories={categories} onClose={() => setEditing(null)} onSave={(input) => {
      const exercise: Exercise = { id: initial?.id ?? crypto.randomUUID(), ...input, measure: measureForFields(input.fields), custom: true, archived: false, createdAt: initial?.createdAt ?? new Date().toISOString() };
      if (update((state) => ({ ...state, exercises: initial ? state.exercises.map((item) => item.id === initial.id ? exercise : item) : [...state.exercises, exercise] }))) { setEditing(null); setSearch(""); setCategory("Усі"); notify(initial ? "Вправу оновлено. У завершених тренуваннях показники збережено." : "Вправу створено."); }
    }} />}
  </section>;
}

export function TrainingView({ game, update }: { game: GameState; update: Update }) {
  const [section, setSection] = useState<"programs" | "library" | "history">("programs");
  const [notice, setNotice] = useState("");
  const active = game.sessions.find((item) => item.status === "draft" || item.status === "active");
  const period = periodFor("week");
  const weeklySessions = game.sessions.filter((item) => item.status === "completed" && item.completedAt && localDay(new Date(item.completedAt)) >= period.start && localDay(new Date(item.completedAt)) <= period.end);
  const weeklyMinutes = Math.round(weeklySessions.reduce((sum, item) => sum + Math.max(0, new Date(item.completedAt ?? item.startedAt).getTime() - new Date(item.startedAt).getTime()), 0) / 60_000);
  const weeklyXP = periodStats(game, period).sources.training;
  return <div className="space-y-4">
    {notice && <div role="status" className="rounded-xl border border-mint bg-[#1c3b32] p-3 text-sm text-mint">{notice}</div>}
    {active ? <SessionEditor game={game} session={active} update={update} notify={setNotice} /> : <>
      <div className="grid grid-cols-3 gap-2" aria-label="За цей тиждень"><div className="card px-2 py-3 text-center"><strong className="block text-2xl tabular-nums">{weeklySessions.length}</strong><span className="mt-1 block text-xs text-muted">Тренувань</span></div><div className="card px-2 py-3 text-center"><strong className="block text-2xl tabular-nums">{weeklyMinutes} хв</strong><span className="mt-1 block text-xs text-muted">Час</span></div><div className="card px-2 py-3 text-center"><strong className="block text-2xl tabular-nums text-mint">{weeklyXP}</strong><span className="mt-1 block text-xs text-muted">EXP</span></div></div>
      <button className="action flex w-full items-center justify-center gap-2" onClick={() => { if (update((state) => startTraining(state, null))) setNotice("Вільне тренування почато."); }}><Icon name="play" className="h-5 w-5" />Почати тренування</button>
      <div className="segmented" role="tablist" aria-label="Розділи тренувань">{(["programs", "library", "history"] as const).map((id) => <button key={id} role="tab" aria-selected={section === id} className="px-1 text-sm" onClick={() => setSection(id)}>{id === "programs" ? "Програми" : id === "library" ? "Вправи" : "Історія"}</button>)}</div>
      {section === "programs" && <ProgramsSection game={game} update={update} notify={setNotice} />}
      {section === "library" && <ExerciseLibrary game={game} update={update} notify={setNotice} />}
      {section === "history" && <TrainingHistory game={game} update={update} notify={setNotice} />}
    </>}
  </div>;
}
