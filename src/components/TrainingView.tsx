"use client";

import { useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { localDay, todayQuests, type GameSettings, type GameState } from "@/lib/game";
import { periodFor, periodStats } from "@/lib/analytics";
import { getGameSnapshot } from "@/lib/gameStore";
import { Icon } from "./Icon";
import { ukCount } from "@/lib/ukPlural";
import {
  allExercises, builtInExercises, cancelTraining, canonicalDistance, canonicalMass, completedWorkSets,
  correctTraining, displayDistance, displayMass, finishTraining, measureLabel, newTrainingSet,
  personalRecord, plannedWorkSets, startTraining, trainingAward, validTrainingSet,
  type Exercise, type Measure, type ProgramEntry, type SessionEntry, type TrainingProgram, type TrainingSession, type TrainingSet,
} from "@/lib/training";

type Update = (work: (state: GameState) => GameState) => boolean;
const days = ["Неділя", "Понеділок", "Вівторок", "Середа", "Четвер", "П’ятниця", "Субота"];
const measures: Measure[] = ["weightReps", "bodyweightReps", "addedReps", "assistedReps", "duration", "cardio"];
const numberText = (value: number | null) => value === null ? "" : String(value);

function NumberField({ label, value, min = 0, step = "1", className = "", onValue }: { label: string; value: number | null; min?: number; step?: string; className?: string; onValue: (value: number | null) => void }) {
  const [draft, setDraft] = useState(() => numberText(value));
  return <label className={`min-w-0 text-xs text-muted ${className}`}>{label}<input className="field mt-1 px-2 text-base tabular-nums" type="number" inputMode={step === "1" ? "numeric" : "decimal"} min={min} step={step} value={draft} onChange={(event) => {
    const raw = event.target.value;
    setDraft(raw);
    if (raw === "") onValue(null);
    else if (Number.isFinite(Number(raw)) && Number(raw) >= min && (step !== "1" || Number.isInteger(Number(raw)))) onValue(Number(raw));
  }} /></label>;
}

function SetRow({ entry, set, index, units, change, remove, notify }: { entry: SessionEntry; set: TrainingSet; index: number; units: GameSettings; change: (patch: Partial<TrainingSet>) => void; remove?: () => void; notify: (message: string) => void }) {
  const isReps = ["weightReps", "bodyweightReps", "addedReps", "assistedReps"].includes(entry.measure);
  const isWeight = ["weightReps", "addedReps", "assistedReps"].includes(entry.measure);
  return <div className="rounded-xl border border-line bg-raised p-3">
    <div className="flex items-center justify-between gap-2"><span className="font-semibold">Підхід {index + 1}</span>{remove && <button className="quiet-action px-2 text-sm" onClick={remove} aria-label={`Видалити підхід ${index + 1}`}>Видалити</button>}</div>
    <div className="mt-2 grid grid-cols-2 gap-2"><label className="col-span-2 text-xs text-muted">Тип<select className="field mt-1 px-2 text-base" value={set.kind} onChange={(event) => change({ kind: event.target.value as TrainingSet["kind"], completed: false })}><option value="work">Робочий</option><option value="warmup">Розминка</option></select></label>
      {isWeight && <NumberField key={`${set.id}:mass:${units.massUnit}`} label={`${entry.measure === "assistedReps" ? "Допомога" : "Вага"}, ${units.massUnit}`} value={set.weightKg === null ? null : displayMass(set.weightKg, units.massUnit)} step="0.01" onValue={(value) => change({ weightKg: value === null ? null : canonicalMass(value, units.massUnit) })} />}
      {isReps && <NumberField label="Повторів" value={set.reps} className={isWeight ? "" : "col-span-2"} onValue={(reps) => change({ reps })} />}
      {(entry.measure === "duration" || entry.measure === "cardio") && <NumberField label="Час, сек" value={set.durationSec} className={entry.measure === "duration" ? "col-span-2" : ""} onValue={(durationSec) => change({ durationSec })} />}
      {entry.measure === "cardio" && <NumberField key={`${set.id}:distance:${units.distanceUnit}`} label={`Відстань, ${units.distanceUnit}`} value={set.distanceKm === null ? null : displayDistance(set.distanceKm, units.distanceUnit)} step="0.01" onValue={(value) => change({ distanceKm: value === null ? null : canonicalDistance(value, units.distanceUnit) })} />}
    </div>
    <label className="mt-2 block text-xs text-muted">Нотатка<input className="field mt-1 text-base" maxLength={240} value={set.comment} onChange={(event) => change({ comment: event.target.value })} placeholder="Необов’язково" /></label>
    <button className={`mt-3 min-h-11 w-full rounded-xl border px-3 font-semibold ${set.completed ? "border-mint bg-[#1c3b32] text-mint" : "border-[#627380]"}`} aria-pressed={set.completed} onClick={() => {
      if (set.completed) change({ completed: false });
      else if (validTrainingSet({ ...set, completed: true }, entry.measure)) change({ completed: true });
      else notify("Введи виконані значення для цього підходу.");
    }}>{set.completed ? "Виконано ✓" : "Позначити виконаним"}</button>
  </div>;
}

function SessionEditor({ game, session, update, notify }: { game: GameState; session: TrainingSession; update: Update; notify: (message: string) => void }) {
  const exercises = allExercises(game);
  const linkableQuests = todayQuests(game).filter((item) => !item.quest.completedAt || item.quest.id === session.linkedQuestId);
  const [chosen, setChosen] = useState(exercises[0]?.id ?? "");
  const [confirmCancel, setConfirmCancel] = useState(false);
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
    <div className="sticky top-[calc(8px+env(safe-area-inset-top))] z-10 rounded-2xl border border-line bg-surface p-3 shadow-lg"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="text-xs text-muted">Тренування триває</p><h2 className="truncate font-semibold">{session.title}</h2></div><div className="shrink-0 text-right"><p className="text-xs text-muted">Минуло часу</p><time role="timer" aria-live="off" aria-label={`Минуло ${elapsed}`} className="block text-[24px] font-bold leading-tight tabular-nums tracking-tight text-mint">{elapsed}</time></div></div><p className="mt-1 text-xs text-muted">Підходів: {completedWorkSets(session)} із {plannedWorkSets(session)} за планом · зберігається автоматично</p></div>
    <label className="card block p-4 text-sm text-muted">Пов’язаний квест · необов’язково<select className="field mt-2" value={session.linkedQuestId ?? ""} onChange={(event) => update((state) => ({ ...state, sessions: state.sessions.map((item) => item.id === session.id ? { ...item, linkedQuestId: event.target.value || null } : item) }))}><option value="">Без квесту</option>{linkableQuests.map((item) => <option key={item.quest.id} value={item.quest.id}>{item.quest.title}{item.quest.completedAt ? " · вже виконано" : ""}</option>)}</select><span className="mt-2 block text-xs">При завершенні тренування квест закриється без окремого EXP.</span></label>
    {session.entries.map((entry) => <section key={entry.id} className="card space-y-3 p-4"><div><h3 className="text-lg font-bold">{entry.title}</h3><p className="text-sm text-muted">{measureLabel[entry.measure]} · {entry.plannedSets ? `${entry.plannedSets} заплановано` : "Без плану"}</p></div>
      {entry.sets.map((set, index) => <SetRow key={set.id} entry={entry} set={set} index={index} units={game.settings} notify={notify} change={(patch) => changeEntry(entry.id, (current) => ({ ...current, sets: current.sets.map((item) => item.id === set.id ? { ...item, ...patch } : item) }))} remove={() => changeEntry(entry.id, (current) => ({ ...current, sets: current.sets.filter((item) => item.id !== set.id) }))} />)}
      <button className="muted-button w-full px-4" onClick={() => changeEntry(entry.id, (current) => ({ ...current, sets: [...current.sets, newTrainingSet()] }))}>+ Додати підхід</button>
    </section>)}
    <div className="card p-4"><label className="block text-sm text-muted">Додати вправу<select className="field mt-2" value={chosen} onChange={(event) => setChosen(event.target.value)}>{exercises.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><button className="muted-button mt-3 w-full" disabled={!chosen} onClick={() => {
      const exercise = exercises.find((item) => item.id === chosen);
      if (!exercise) return;
      update((state) => ({ ...state, sessions: state.sessions.map((item) => item.id === session.id ? { ...item, status: "active", entries: [...item.entries, { id: crypto.randomUUID(), exerciseId: exercise.id, title: exercise.title, measure: exercise.measure, plannedSets: 0, sets: [newTrainingSet()] }] } : item) }));
    }}>Додати вправу до сесії</button></div>
    <div className="space-y-3"><button className="action w-full" onClick={finish}>Завершити тренування</button>{confirmCancel ? <div className="card p-4"><p className="text-sm">Скасувати цю сесію? Виконані записи залишаться в історії скасувань.</p><div className="mt-3 flex gap-3"><button className="muted-button flex-1" onClick={() => setConfirmCancel(false)}>Назад</button><button className="muted-button flex-1 border-[#a26368] text-[#ffd9db]" onClick={() => { update((state) => cancelTraining(state, session.id)); notify("Тренування скасовано."); }}>Так, скасувати</button></div></div> : <button className="quiet-action w-full" onClick={() => setConfirmCancel(true)}>Скасувати сесію</button>}</div>
  </div>;
}

function ProgramEditor({ game, initial, update, close, notify }: { game: GameState; initial?: TrainingProgram; update: Update; close: () => void; notify: (message: string) => void }) {
  const exercises = allExercises(game);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [weekday, setWeekday] = useState(initial?.weekday === null || initial === undefined ? "" : String(initial.weekday));
  const [entries, setEntries] = useState<ProgramEntry[]>(initial?.entries ?? []);
  const [chosen, setChosen] = useState(exercises[0]?.id ?? "");
  function save(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !entries.length) { notify("Назви програму і додай хоча б одну вправу."); return; }
    const program: TrainingProgram = { id: initial?.id ?? crypto.randomUUID(), title: title.trim(), weekday: weekday === "" ? null : Number(weekday), entries, archived: false, createdAt: initial?.createdAt ?? new Date().toISOString() };
    if (update((state) => ({ ...state, programs: initial ? state.programs.map((item) => item.id === initial.id ? program : item) : [...state.programs, program] }))) { close(); notify("Програму збережено."); }
  }
  return <form onSubmit={save} className="card space-y-4 p-4"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">{initial ? "Редагувати програму" : "Нова програма"}</h2><button type="button" className="quiet-action px-2" onClick={close}>Закрити</button></div>
    {initial && <p className="text-sm text-muted">Зміни програми діятимуть для нових сесій. Записи в історії зберігають попередній план.</p>}
    <label className="block text-sm text-muted">Назва дня<input className="field mt-2" required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Наприклад, Сила А" /></label>
    <label className="block text-sm text-muted">День тижня<select className="field mt-2" value={weekday} onChange={(event) => setWeekday(event.target.value)}><option value="">Без дня тижня</option>{days.map((day, index) => <option key={day} value={index}>{day}</option>)}</select></label>
    <div className="space-y-2">{entries.map((entry, index) => <div key={entry.id} className="flex items-center gap-2 rounded-xl border border-line p-2"><div className="min-w-0 flex-1"><p className="truncate font-semibold">{exercises.find((item) => item.id === entry.exerciseId)?.title ?? "Видалена вправа"}</p><p className="text-xs text-muted">Планових робочих підходів</p></div><input className="field w-20 px-2 text-center" type="number" min={1} max={20} aria-label={`Підходів: вправа ${index + 1}`} value={entry.plannedSets} onChange={(event) => setEntries((current) => current.map((item) => item.id === entry.id ? { ...item, plannedSets: Math.max(1, Math.min(20, Number(event.target.value) || 1)) } : item))} /><button type="button" className="quiet-action px-2" onClick={() => setEntries((current) => current.filter((item) => item.id !== entry.id))} aria-label={`Видалити вправу ${index + 1}`}>×</button></div>)}</div>
    <div className="flex gap-2"><select className="field min-w-0 flex-1" aria-label="Вправа для програми" value={chosen} onChange={(event) => setChosen(event.target.value)}>{exercises.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><button type="button" className="muted-button min-w-16 px-3" disabled={!chosen} onClick={() => setEntries((current) => [...current, { id: crypto.randomUUID(), exerciseId: chosen, plannedSets: 3 }])}>Додати</button></div>
    <button className="action w-full" type="submit">Зберегти програму</button>
    {initial && <button className="quiet-action w-full text-sm text-danger" type="button" onClick={() => { if (update((state) => ({ ...state, programs: state.programs.map((item) => item.id === initial.id ? { ...item, archived: true } : item) }))) { close(); notify("Програму перенесено до архіву."); } }}>Архівувати програму</button>}
  </form>;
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
  return <div className="mt-3 space-y-3 border-t border-line pt-3">{session.entries.map((entry) => <div key={entry.id}><h4 className="font-semibold">{entry.title}</h4><p className="text-xs text-muted">{measureLabel[entry.measure]} · {entry.plannedSets} підходів у плані</p>{entry.sets.length === 0 && <p className="mt-1 text-sm text-muted">Підходів немає.</p>}{entry.sets.map((set, index) => {
    const values = [
      set.weightKg !== null ? `${displayMass(set.weightKg, units.massUnit)} ${units.massUnit}` : null,
      set.reps !== null ? `${set.reps} повт.` : null,
      set.durationSec !== null ? `${set.durationSec} с` : null,
      set.distanceKm !== null ? `${displayDistance(set.distanceKm, units.distanceUnit)} ${units.distanceUnit}` : null,
    ].filter(Boolean).join(" · ");
    return <div className="mt-2 rounded-lg bg-raised p-3 text-sm" key={set.id}><p><span className={set.completed ? "text-mint" : "text-muted"}>{set.completed ? "✓" : "○"}</span> Підхід {index + 1} · {set.kind === "warmup" ? "розминка" : "робочий"} · {set.planned ? "за планом" : "додатковий"}</p><p className="mt-1 text-muted">{values || "Без вимірювань"}</p>{set.comment && <p className="mt-1 whitespace-pre-wrap break-words text-muted">{set.comment}</p>}</div>;
  })}</div>)}</div>;
}

function CorrectionEditor({ draft, setDraft, units, save, cancel, notify }: { draft: TrainingSession; setDraft: Dispatch<SetStateAction<TrainingSession | null>>; units: GameSettings; save: () => void; cancel: () => void; notify: (message: string) => void }) {
  function changeEntry(entryId: string, transform: (entry: SessionEntry) => SessionEntry) {
    setDraft((current) => current ? { ...current, entries: current.entries.map((entry) => entry.id === entryId ? transform(entry) : entry) } : null);
  }
  return <div className="mt-4 space-y-4 border-t border-line pt-4"><p className="text-sm text-muted">Виправляй лише фактичні підходи. Початковий план і дата сесії зберігаються. Різниця EXP фіксується окремою подією.</p>{draft.entries.map((entry) => <section key={entry.id} className="space-y-3"><h4 className="font-semibold">{entry.title}</h4>{entry.sets.map((set, index) => <SetRow key={set.id} entry={entry} set={set} index={index} units={units} notify={notify} change={(patch) => changeEntry(entry.id, (current) => ({ ...current, sets: current.sets.map((item) => item.id === set.id ? { ...item, ...patch } : item) }))} remove={set.planned ? undefined : () => changeEntry(entry.id, (current) => ({ ...current, sets: current.sets.filter((item) => item.id !== set.id) }))} />)}<button className="muted-button w-full" onClick={() => changeEntry(entry.id, (current) => ({ ...current, sets: [...current.sets, newTrainingSet()] }))}>+ Додати підхід</button></section>)}<div className="flex gap-3"><button className="action min-w-0 flex-1" onClick={save}>Зберегти виправлення</button><button className="muted-button px-4" onClick={cancel}>Назад</button></div></div>;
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
        {draft?.id === item.id ? <CorrectionEditor draft={draft} setDraft={setDraft} units={game.settings} notify={notify} cancel={() => setDraft(null)} save={() => {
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

export function TrainingView({ game, update }: { game: GameState; update: Update }) {
  const [section, setSection] = useState<"programs" | "library" | "history">("programs");
  const [customName, setCustomName] = useState("");
  const [customMeasure, setCustomMeasure] = useState<Measure>("weightReps");
  const [librarySearch, setLibrarySearch] = useState("");
  const [notice, setNotice] = useState("");
  const active = game.sessions.find((item) => item.status === "draft" || item.status === "active");
  const period = periodFor("week");
  const weeklySessions = game.sessions.filter((item) => item.status === "completed" && item.completedAt && localDay(new Date(item.completedAt)) >= period.start && localDay(new Date(item.completedAt)) <= period.end);
  const weeklyMinutes = Math.round(weeklySessions.reduce((sum, item) => sum + Math.max(0, new Date(item.completedAt ?? item.startedAt).getTime() - new Date(item.startedAt).getTime()), 0) / 60_000);
  const weeklyXP = periodStats(game, period).sources.training;
  const exercises = [...builtInExercises, ...game.exercises.filter((item) => !item.archived)].filter((item) => item.title.toLocaleLowerCase("uk-UA").includes(librarySearch.trim().toLocaleLowerCase("uk-UA")));
  const addCustom = (event: FormEvent) => {
    event.preventDefault();
    if (!customName.trim()) return;
    const exercise: Exercise = { id: crypto.randomUUID(), title: customName.trim(), measure: customMeasure, custom: true, archived: false, createdAt: new Date().toISOString() };
    if (update((state) => ({ ...state, exercises: [...state.exercises, exercise] }))) { setCustomName(""); setNotice("Вправу додано."); }
  };
  return <div className="space-y-4">
    {notice && <div role="status" className="rounded-xl border border-mint bg-[#1c3b32] p-3 text-sm text-mint">{notice}</div>}
    {active ? <SessionEditor game={game} session={active} update={update} notify={setNotice} /> : <>
      <div className="grid grid-cols-3 gap-2" aria-label="За цей тиждень"><div className="card px-2 py-3 text-center"><strong className="block text-2xl tabular-nums">{weeklySessions.length}</strong><span className="mt-1 block text-xs text-muted">Тренувань</span></div><div className="card px-2 py-3 text-center"><strong className="block text-2xl tabular-nums">{weeklyMinutes} хв</strong><span className="mt-1 block text-xs text-muted">Час</span></div><div className="card px-2 py-3 text-center"><strong className="block text-2xl tabular-nums text-mint">{weeklyXP}</strong><span className="mt-1 block text-xs text-muted">EXP</span></div></div>
      <button className="action flex w-full items-center justify-center gap-2" onClick={() => { if (update((state) => startTraining(state, null))) setNotice("Вільне тренування почато."); }}><Icon name="play" className="h-5 w-5" />Почати тренування</button>
      <div className="segmented" role="tablist" aria-label="Розділи тренувань">{(["programs", "library", "history"] as const).map((id) => <button key={id} role="tab" aria-selected={section === id} className="px-1 text-sm" onClick={() => setSection(id)}>{id === "programs" ? "Програми" : id === "library" ? "Вправи" : "Історія"}</button>)}</div>
      {section === "programs" && <ProgramsSection game={game} update={update} notify={setNotice} />}
      {section === "library" && <div className="space-y-3"><h2 className="text-[19px] font-semibold">Бібліотека вправ</h2><label className="block text-sm text-muted">Пошук вправ<input className="field mt-1" type="search" value={librarySearch} onChange={(event) => setLibrarySearch(event.target.value)} placeholder="Назва вправи" /></label><form onSubmit={addCustom} className="card space-y-3 p-4"><p className="font-semibold">Власна вправа</p><label className="block text-sm text-muted">Назва<input className="field mt-1" required maxLength={80} value={customName} onChange={(event) => setCustomName(event.target.value)} /></label><label className="block text-sm text-muted">Що вимірювати<select className="field mt-1" value={customMeasure} onChange={(event) => setCustomMeasure(event.target.value as Measure)}>{measures.map((item) => <option key={item} value={item}>{measureLabel[item]}</option>)}</select></label><button className="action w-full">Додати вправу</button></form>{exercises.length === 0 && <p className="text-sm text-muted">За цим запитом вправ немає.</p>}{exercises.map((item) => { const record = personalRecord(game, item.id, game.settings); return <div className="list-row flex min-h-14 items-center justify-between gap-3 px-4 py-2" key={item.id}><div><p className="font-semibold">{item.title}</p><p className="text-xs text-muted">{measureLabel[item.measure]}</p>{record && <p className="mt-1 text-xs text-gold">{record.label}: {record.value}</p>}</div>{item.custom && <button className="quiet-action px-2 text-sm" onClick={() => update((state) => ({ ...state, exercises: state.exercises.map((exercise) => exercise.id === item.id ? { ...exercise, archived: true } : exercise) }))}>Архів</button>}</div>; })}</div>}
      {section === "history" && <TrainingHistory game={game} update={update} notify={setNotice} />}
    </>}
  </div>;
}
