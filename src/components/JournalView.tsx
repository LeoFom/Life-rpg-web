"use client";

import { useState, type FormEvent } from "react";
import { localDay, type GameState, type JournalEntry, type JournalKind } from "@/lib/game";

const kindNames: Record<JournalKind, string> = { note: "Нотатка", win: "Перемога", lesson: "Висновок", reflection: "Тижнева рефлексія" };

export function JournalView({ game, initialDay, update, back }: {
  game: GameState;
  initialDay: string;
  update: (work: (state: GameState) => GameState) => boolean;
  back: () => void;
}) {
  const [day, setDay] = useState(initialDay || localDay());
  const [kind, setKind] = useState<JournalKind>("note");
  const [body, setBody] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showArchive, setShowArchive] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const entries = [...game.journal].filter((item) => item.archived === showArchive && (!query.trim() || `${item.text} ${kindNames[item.kind]} ${item.day}`.toLocaleLowerCase("uk-UA").includes(query.trim().toLocaleLowerCase("uk-UA"))))
    .sort((a, b) => b.day.localeCompare(a.day) || b.updatedAt.localeCompare(a.updatedAt));
  function reset() { setEditingId(null); setDay(localDay()); setKind("note"); setBody(""); }
  function save(event: FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text || !day) return;
    const now = new Date().toISOString();
    const id = editingId ?? crypto.randomUUID();
    const saved = update((state) => {
      if (editingId && !state.journal.some((item) => item.id === editingId && !item.archived)) return state;
      const entry: JournalEntry = { id, day, kind, text, archived: false, createdAt: state.journal.find((item) => item.id === id)?.createdAt ?? now, updatedAt: now };
      return { ...state, journal: editingId ? state.journal.map((item) => item.id === editingId ? entry : item) : [...state.journal, entry] };
    });
    if (saved) { reset(); setNotice(editingId ? "Запис оновлено." : "Запис збережено."); }
  }
  return <div className="space-y-5"><button className="quiet-action" onClick={back}>← Назад до мого шляху</button><p className="text-sm leading-relaxed text-muted">Щоденник зберігається лише в цьому браузері та входить до резервної копії. Заповнюй його тоді, коли хочеш.</p>
    {notice && <p role="status" className="rounded-xl border border-mint bg-[#1c3b32] p-3 text-sm text-mint">{notice}</p>}
    <form onSubmit={save} className="card space-y-4 p-4"><h2 className="text-lg font-bold">{editingId ? "Виправити запис" : "Новий запис"}</h2><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm text-muted">Дата<input className="field mt-1" type="date" required value={day} onChange={(event) => setDay(event.target.value)} /></label><label className="text-sm text-muted">Тип запису<select className="field mt-1" value={kind} onChange={(event) => setKind(event.target.value as JournalKind)}>{Object.entries(kindNames).map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label></div><label className="block text-sm text-muted">Текст<textarea className="field mt-1 min-h-32 resize-y" maxLength={5000} required value={body} onChange={(event) => setBody(event.target.value)} placeholder="Що хочеш зберегти з цього дня?" /></label><div className="flex gap-3"><button className="action flex-1" type="submit">{editingId ? "Зберегти зміни" : "Зберегти запис"}</button>{editingId && <button className="muted-button px-4" type="button" onClick={reset}>Скасувати</button>}</div></form>
    <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">{showArchive ? "Архів" : "Мої записи"}</h2><button className="quiet-action text-sm" onClick={() => setShowArchive((value) => !value)}>{showArchive ? "Поточні" : "Архів"}</button></div>
    <label className="block text-sm text-muted">Пошук за текстом, типом або датою<input className="field mt-1" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Знайти запис" /></label>
    {entries.length === 0 && <p className="card p-4 text-sm text-muted">{query ? "За цим запитом записів немає." : showArchive ? "Архів порожній." : "Записів поки немає."}</p>}
    {entries.map((item) => <article className="card p-4" key={item.id}><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{kindNames[item.kind]}</h3><span className="text-sm text-muted">{new Date(`${item.day}T12:00:00`).toLocaleDateString("uk-UA")}</span></div><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{item.text}</p><div className="mt-3 flex flex-wrap gap-3 border-t border-line pt-2">{!item.archived && <button className="quiet-action text-sm" onClick={() => { setEditingId(item.id); setDay(item.day); setKind(item.kind); setBody(item.text); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Редагувати</button>}<button className="quiet-action text-sm" onClick={() => { if (update((state) => ({ ...state, journal: state.journal.map((entry) => entry.id === item.id ? { ...entry, archived: !item.archived, updatedAt: new Date().toISOString() } : entry) }))) { setPendingDeleteId(null); setNotice(item.archived ? "Запис відновлено." : "Запис переміщено до архіву."); } }}>{item.archived ? "Відновити" : "До архіву"}</button>{item.archived && <button className="quiet-action text-sm text-[#ffd9db]" onClick={() => setPendingDeleteId(item.id)}>Видалити назавжди</button>}</div>{pendingDeleteId === item.id && <div className="mt-3 rounded-xl border border-[#a26368] p-3"><p className="text-sm">Видалити цей запис без можливості відновлення?</p><div className="mt-3 flex gap-2"><button className="muted-button flex-1" onClick={() => setPendingDeleteId(null)}>Назад</button><button className="muted-button flex-1 border-[#a26368] text-[#ffd9db]" onClick={() => { if (update((state) => ({ ...state, journal: state.journal.filter((entry) => entry.id !== item.id) }))) { setPendingDeleteId(null); setNotice("Запис видалено."); } }}>Так, видалити</button></div></div>}</article>)}
  </div>;
}
