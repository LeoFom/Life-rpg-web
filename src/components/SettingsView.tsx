"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Icon } from "./Icon";
import { emptyGame, type GameState } from "@/lib/game";
import { exportGame, parseGame } from "@/lib/storage";

export function SettingsView({ game, back, update }: {
  game: GameState;
  back: () => void;
  update: (work: (current: GameState) => GameState) => boolean;
}) {
  const [name, setName] = useState(game.profile?.name ?? "");
  const [message, setMessage] = useState("");

  function saveName(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    if (update((current) => ({ ...current, profile: current.profile ? { ...current.profile, name: name.trim() } : null }))) {
      setMessage("Ім’я збережено.");
    }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 10_000_000) throw new Error("Файл резервної копії завеликий.");
      const imported = parseGame(await file.text());
      const counts = `${imported.quests.length + imported.occurrences.length} квестів, ${imported.goals.length} цілей, ${imported.sessions.length} тренувань, ${imported.journal.length} записів щоденника, ${imported.events.length} записів нагород`;
      if (!window.confirm(`Замінити поточні дані на резервну копію? У файлі: ${counts}. Перед продовженням експортуйте поточні дані.`)) return;
      if (update(() => imported)) setMessage("Резервну копію відновлено.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Не вдалося імпортувати файл.");
    }
  }

  return <div className="space-y-7">
    <button className="quiet-action flex items-center gap-1" onClick={back}><Icon name="chevron" className="h-4 w-4 rotate-180" />Назад до героя</button>
    <section className="card space-y-4 p-5"><h2 className="text-xl font-semibold">Профіль</h2><form onSubmit={saveName} className="space-y-3"><label className="block text-sm text-muted">Ім’я героя<input className="field mt-2" required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} /></label><button className="muted-button px-4" type="submit">Зберегти ім’я</button></form></section>
    <section className="card space-y-4 p-5"><h2 className="text-xl font-semibold">Одиниці тренувань</h2><p className="text-sm text-muted">Вага й відстань зберігаються в кг і км; тут змінюється лише відображення.</p><label className="block text-sm text-muted">Вага<select className="field mt-2" value={game.settings.massUnit} onChange={(event) => update((current) => ({ ...current, settings: { ...current.settings, massUnit: event.target.value as GameState["settings"]["massUnit"] } }))}><option value="kg">Кілограми (кг)</option><option value="lb">Фунти (lb)</option></select></label><label className="block text-sm text-muted">Відстань<select className="field mt-2" value={game.settings.distanceUnit} onChange={(event) => update((current) => ({ ...current, settings: { ...current.settings, distanceUnit: event.target.value as GameState["settings"]["distanceUnit"] } }))}><option value="km">Кілометри (км)</option><option value="mi">Милі (mi)</option></select></label></section>
    <section className="card space-y-4 p-5"><h2 className="text-xl font-semibold">Мої дані</h2><p className="text-sm leading-relaxed text-muted">Дані залишаються в цьому браузері. Збережіть копію перед очищенням браузера або переходом на інший пристрій. Експорт містить особисті записи щоденника — зберігайте файл приватно.</p><button className="action w-full" onClick={() => { exportGame(game); setMessage("Резервну копію завантажено."); }}>Експортувати JSON</button><label className="muted-button flex min-h-12 cursor-pointer items-center justify-center px-4 text-center">Імпортувати JSON<input type="file" accept=".json,application/json" className="sr-only" onChange={importFile} /></label><p className="text-xs leading-relaxed text-[#98a6b2]">Імпорт перевіряє структуру файлу й замінює дані лише після вашого підтвердження.</p></section>
    <section className="card space-y-4 p-5"><h2 className="text-xl font-semibold">Видалити дані</h2><p className="text-sm leading-relaxed text-muted">Видалення скине героя, квести, цілі, тренування, календар, щоденник та історію нагород у цьому браузері. Відновлення можливе лише з експортованого файлу.</p><button className="muted-button w-full border-[#a26368] px-4 text-[#ff9299]" onClick={() => { if (window.confirm("Скинути всі дані Life RPG у цьому браузері? Цю дію не можна скасувати без резервної копії.")) update(() => emptyGame()); }}>Видалити всі дані</button></section>
    {message && <p role="status" className="card p-4 text-sm text-mint">{message}</p>}
  </div>;
}
