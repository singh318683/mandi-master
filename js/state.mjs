const KEY = "mandi-master-v1";
const PHASES = new Set(["title", "morning", "midday", "afternoon", "evening", "teaser"]);

export function loadGame(storage) {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.v !== 1) return null;
    if (!PHASES.has(data.phase)) return null;
    if (!Array.isArray(data.stock) || !data.snapshot) return null;
    if (typeof data.cash !== "number" || typeof data.rep !== "number") return null;
    return data;
  } catch {
    return null;
  }
}

export function saveGame(game, storage) {
  storage.setItem(KEY, JSON.stringify(game));
}

export function clearGame(storage) {
  storage.removeItem(KEY);
}
