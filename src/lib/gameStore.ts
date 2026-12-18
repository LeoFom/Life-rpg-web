import { emptyGame, ensureTodayOccurrences, type GameState } from "./game";
import { loadGame, saveGame } from "./storage";

type Snapshot = { game: GameState | null; error: string };

const serverSnapshot: Snapshot = { game: null, error: "" };
let snapshot: Snapshot = serverSnapshot;
let initialized = false;
const listeners = new Set<() => void>();

export function getServerGameSnapshot(): Snapshot {
  return serverSnapshot;
}

export function getGameSnapshot(): Snapshot {
  if (!initialized && typeof window !== "undefined") {
    initialized = true;
    try {
      const stored = loadGame();
      const game = ensureTodayOccurrences(stored);
      if (game !== stored) saveGame(game);
      snapshot = { game, error: "" };
    } catch {
      snapshot = { game: null, error: "Не вдалося прочитати дані браузера. Перевір доступ до локального сховища." };
    }
  }
  return snapshot;
}

export function subscribeGame(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function updateGame(work: (current: GameState) => GameState): void {
  const current = getGameSnapshot().game ?? emptyGame();
  const next = work(current);
  if (next === current) return;
  let error = "";
  try { saveGame(next); }
  catch { error = "Не вдалося зберегти дані в браузері. Перевір вільне місце та налаштування приватності."; }
  snapshot = { game: next, error };
  for (const listener of listeners) listener();
}
