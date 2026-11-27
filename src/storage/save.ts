import { stickers } from '../content/bank.ts';
import { clampLevel, freshWorld, replayPlacement, setStartingLevel } from '../engine/adaptive.ts';
import { newlyUnlocked } from '../engine/rewards.ts';
import { WORLD_IDS, type WorldId, type WorldState } from '../engine/types.ts';

export type RateName = 'gentle' | 'steady';

export type Settings = {
  childName: string;
  sound: boolean;
  rate: RateName;
  showLevels: boolean;
};

export type SessionLog = {
  world: WorldId;
  stars: number;
  asked: number;
  level: number;
  at: number;
};

export type SaveData = {
  version: 1;
  settings: Settings;
  totalStars: number;
  stickers: string[];
  finishedAny: boolean;
  worlds: Record<WorldId, WorldState>;
  sessions: SessionLog[];
};

const KEY = 'dini-save-v1';

export function defaultSave(): SaveData {
  return {
    version: 1,
    settings: { childName: '', sound: true, rate: 'gentle', showLevels: false },
    totalStars: 0,
    stickers: [],
    finishedAny: false,
    worlds: { words: freshWorld(), syllables: freshWorld(), math: freshWorld() },
    sessions: [],
  };
}

function normalize(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const value = raw as Partial<SaveData>;
  const worlds = { ...base.worlds };
  for (const id of WORLD_IDS) {
    const incoming = value.worlds?.[id];
    if (incoming && typeof incoming === 'object') {
      worlds[id] = {
        ...freshWorld(),
        ...incoming,
        level: clampLevel(incoming.level ?? 2),
        window: Array.isArray(incoming.window) ? incoming.window : [],
        mistakeQueue: Array.isArray(incoming.mistakeQueue) ? incoming.mistakeQueue : [],
        lastDirection: incoming.lastDirection === 'up' || incoming.lastDirection === 'down' ? incoming.lastDirection : 'none',
      };
    }
  }
  const settings = { ...base.settings, ...(value.settings ?? {}) };
  settings.childName = cleanName(settings.childName);
  if (settings.rate !== 'gentle' && settings.rate !== 'steady') settings.rate = 'gentle';
  return {
    version: 1,
    settings,
    totalStars: Math.max(0, Number(value.totalStars) || 0),
    stickers: Array.isArray(value.stickers) ? value.stickers.filter((id): id is string => typeof id === 'string') : [],
    finishedAny: Boolean(value.finishedAny),
    worlds,
    sessions: Array.isArray(value.sessions) ? value.sessions.slice(-12) : [],
  };
}

export function cleanName(value: string): string {
  return value.replace(/[<>]/g, '').trim().slice(0, 16);
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    return normalize(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

export function writeSave(save: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* Storage can be unavailable in private mode. */
  }
}

function withNewStickers(save: SaveData, session?: { world: WorldId; stars: number } | null): SaveData {
  const unlocked = newlyUnlocked(stickers, {
    totalStars: save.totalStars,
    owned: save.stickers,
    finishedAny: save.finishedAny,
    session,
  });
  if (unlocked.length === 0) return save;
  return { ...save, stickers: [...save.stickers, ...unlocked] };
}

export function recordAnswer(save: SaveData, world: WorldId, worldState: WorldState, star: boolean): SaveData {
  return withNewStickers({
    ...save,
    totalStars: save.totalStars + (star ? 1 : 0),
    worlds: { ...save.worlds, [world]: worldState },
  });
}

export function recordSession(
  save: SaveData,
  summary: { world: WorldId; worldState: WorldState; stars: number; asked: number; level: number },
): { save: SaveData; newly: string[] } {
  const before = new Set(save.stickers);
  const next = withNewStickers(
    {
      ...save,
      finishedAny: true,
      worlds: { ...save.worlds, [summary.world]: summary.worldState },
      sessions: [
        ...save.sessions,
        { world: summary.world, stars: summary.stars, asked: summary.asked, level: summary.level, at: Date.now() },
      ].slice(-12),
    },
    { world: summary.world, stars: summary.stars },
  );
  return { save: next, newly: next.stickers.filter((id) => !before.has(id)) };
}

export function resetProgress(save: SaveData): SaveData {
  return { ...defaultSave(), settings: save.settings };
}

export function setWorldLevel(save: SaveData, world: WorldId, level: number | 'adaptive'): SaveData {
  const current = save.worlds[world];
  const next = level === 'adaptive' ? replayPlacement(current) : setStartingLevel(current, level);
  return { ...save, worlds: { ...save.worlds, [world]: next } };
}

export function speechRate(save: SaveData): number {
  return save.settings.rate === 'steady' ? 0.96 : 0.82;
}
