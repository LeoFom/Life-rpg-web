import { emptyGame, type GameState } from "./game";

const STORAGE_KEY = "life-rpg-web:v1";

export function loadGame(): GameState {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return emptyGame();
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || !("version" in parsed) || parsed.version !== 1) {
    throw new Error("Збережені дані мають невідому версію.");
  }
  return parsed as GameState;
}

export function saveGame(game: GameState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
}
