"use client";

import { useState } from "react";
import { groupBars, periodFor, periodStats, type PeriodKind } from "@/lib/analytics";
import type { GameState } from "@/lib/game";

export function StatisticsView({ game, back }: { game: GameState; back: () => void }) {
  const [kind, setKind] = useState<PeriodKind>("week");
  const [offset, setOffset] = useState(0);
  const period = periodFor(kind, offset);
  const stats = periodStats(game, period);
  const bars = groupBars(period, stats.byDay, kind);
  const max = Math.max(1, ...bars.map((item) => Math.max(0, item.value)));
  const skills = Object.entries(stats.skills).filter(([, xp]) => xp !== 0).sort((a, b) => b[1] - a[1]);
  return <div className="space-y-5"><button className="quiet-action" onClick={back}>← Назад до героя</button>
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Період статистики"><button className={`muted-button ${kind === "week" ? "border-mint bg-[#1c3b32] text-mint" : ""}`} aria-pressed={kind === "week"} onClick={() => { setKind("week"); setOffset(0); }}>Тиждень</button><button className={`muted-button ${kind === "month" ? "border-mint bg-[#1c3b32] text-mint" : ""}`} aria-pressed={kind === "month"} onClick={() => { setKind("month"); setOffset(0); }}>Місяць</button></div>
    <div className="flex items-center justify-between gap-2"><button className="muted-button h-11 w-11" onClick={() => setOffset((value) => value - 1)} aria-label="Попередній період">←</button><h2 className="text-center text-lg font-bold capitalize">{period.label}</h2><button className="muted-button h-11 w-11" disabled={offset >= 0} onClick={() => setOffset((value) => Math.min(0, value + 1))} aria-label="Наступний період">→</button></div>
    <div className="grid grid-cols-2 gap-3"><div className="card p-4"><p className="text-sm text-muted">EXP за період</p><p className="mt-2 text-3xl font-bold tabular-nums text-mint">{stats.xp}</p></div><div className="card p-4"><p className="text-sm text-muted">Золота за дії</p><p className="mt-2 text-3xl font-bold tabular-nums text-gold">{stats.goldEarned}</p></div><div className="card p-4"><p className="text-sm text-muted">Квестів виконано</p><p className="mt-2 text-3xl font-bold tabular-nums">{stats.quests}</p></div><div className="card p-4"><p className="text-sm text-muted">Тренувань</p><p className="mt-2 text-3xl font-bold tabular-nums">{stats.training}</p></div></div>
    <section className="card p-4"><h3 className="text-lg font-semibold">Поступ за {kind === "week" ? "днями" : "частинами місяця"}</h3><div className="mt-5 flex h-40 items-end gap-2" role="img" aria-label={bars.map((item) => `${item.label}: ${item.value} EXP`).join(", ")}>{bars.map((item, index) => <div key={index} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center"><span className="mb-1 text-[11px] tabular-nums text-muted">{item.value}</span><div className="flex h-24 items-end rounded-md bg-raised"><div className="w-full rounded-md bg-mint" style={{ height: `${item.value > 0 ? Math.max(5, item.value / max * 100) : 0}%` }} /></div><span className="mt-2 truncate text-[11px] text-muted">{item.label}</span></div>)}</div><p className="mt-4 text-xs text-muted">Показано чистий EXP із журналу подій, включно з виправленнями та скасуваннями.</p></section>
    <section className="card p-4"><h3 className="text-lg font-semibold">Джерела EXP</h3><div className="mt-3 space-y-2 text-sm"><div className="flex justify-between"><span>Квести</span><strong>{stats.sources.quests}</strong></div><div className="flex justify-between"><span>Тренування</span><strong>{stats.sources.training}</strong></div>{stats.sources.onboarding !== 0 && <div className="flex justify-between"><span>Початок шляху</span><strong>{stats.sources.onboarding}</strong></div>}</div><p className="mt-3 border-t border-line pt-3 text-sm text-muted">Золота використано: {stats.goldSpent}</p></section>
    <section className="card p-4"><h3 className="text-lg font-semibold">Навички</h3>{skills.length === 0 ? <p className="mt-3 text-sm text-muted">За цей період EXP навичок не записано.</p> : <div className="mt-3 space-y-2 text-sm">{skills.map(([id, xp]) => <div className="flex justify-between gap-3" key={id}><span>{game.skills.find((item) => item.id === id)?.title ?? "Архівна навичка"}</span><strong className="tabular-nums">{xp} EXP</strong></div>)}</div>}</section>
  </div>;
}
