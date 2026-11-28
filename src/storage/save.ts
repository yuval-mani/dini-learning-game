import { stickers } from '../content/bank.ts';
import { clampLevel, freshWorld, replayPlacement, setStartingLevel } from '../engine/adaptive.ts';
import { newlyUnlocked } from '../engine/rewards.ts';
import { gradeFor, type Grade } from '../engine/grades.ts';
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
  grade?: Grade;
  at: number;
};

export type SaveData = {
  version: 1;
  settings: Settings;
  totalStars: number;
  stickers: string[];
  /** Stickers the child has looked at in the album. The rest show as new. */
  seenStickers: string[];
  finishedAny: boolean;
  /** Different days with at least one finished round, and the last such day (YYYY-MM-DD, local). */
  daysPlayed: number;
  lastDay: string;
  /** Stars earned in each world, all grades together. Older saves start counting from now. */
  starsByWorld: Record<WorldId, number>;
  /** Progress in the grade each world is set to now. */
  worlds: Record<WorldId, WorldState>;
  /** The grade each world is set to. */
  grades: Record<WorldId, Grade>;
  /** Progress kept for the other grades, keyed `${world}:${grade}`. */
  shelf: Record<string, WorldState>;
  sessions: SessionLog[];
};

const KEY = 'dini-save-v1';
/** Rounds kept for the activity screen. */
const SESSION_LOG = 100;

export function defaultSave(): SaveData {
  return {
    version: 1,
    settings: { childName: '', sound: true, rate: 'gentle', showLevels: false },
    totalStars: 0,
    stickers: [],
    seenStickers: [],
    finishedAny: false,
    daysPlayed: 0,
    lastDay: '',
    starsByWorld: { words: 0, syllables: 0, math: 0, clock: 0, english: 0 },
    worlds: { words: freshWorld(), syllables: freshWorld(), math: freshWorld(), clock: freshWorld(), english: freshWorld() },
    grades: { words: 1, syllables: 1, math: 1, clock: 1, english: 1 },
    shelf: {},
    sessions: [],
  };
}

function normalize(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const value = raw as Partial<SaveData>;
  const worlds = { ...base.worlds };
  const grades = { ...base.grades };
  for (const id of WORLD_IDS) {
    const incoming = value.worlds?.[id];
    if (incoming && typeof incoming === 'object') worlds[id] = cleanWorld(incoming);
    grades[id] = gradeFor(id, value.grades?.[id]);
  }
  const shelf: Record<string, WorldState> = {};
  if (value.shelf && typeof value.shelf === 'object') {
    for (const [key, incoming] of Object.entries(value.shelf)) {
      const [world, grade] = key.split(':');
      if (!WORLD_IDS.includes(world as WorldId) || !incoming || typeof incoming !== 'object') continue;
      if (gradeFor(world as WorldId, Number(grade)) !== Number(grade)) continue;
      shelf[key] = cleanWorld(incoming);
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
    // Saves from before this field: everything already collected counts as seen.
    seenStickers: Array.isArray(value.seenStickers)
      ? value.seenStickers.filter((id): id is string => typeof id === 'string')
      : Array.isArray(value.stickers)
        ? value.stickers.filter((id): id is string => typeof id === 'string')
        : [],
    finishedAny: Boolean(value.finishedAny),
    daysPlayed: Math.max(0, Math.floor(Number(value.daysPlayed) || 0)),
    lastDay: typeof value.lastDay === 'string' ? value.lastDay : '',
    starsByWorld: Object.fromEntries(WORLD_IDS.map((id) => [id, Math.max(0, Number(value.starsByWorld?.[id]) || 0)])) as Record<WorldId, number>,
    worlds,
    grades,
    shelf,
    sessions: Array.isArray(value.sessions) ? value.sessions.slice(-SESSION_LOG) : [],
  };
}

function cleanWorld(incoming: Partial<WorldState>): WorldState {
  return {
    ...freshWorld(),
    ...incoming,
    level: clampLevel(incoming.level ?? 2),
    window: Array.isArray(incoming.window) ? incoming.window : [],
    mistakeQueue: Array.isArray(incoming.mistakeQueue) ? incoming.mistakeQueue : [],
    lastDirection: incoming.lastDirection === 'up' || incoming.lastDirection === 'down' ? incoming.lastDirection : 'none',
  };
}

export function shelfKey(world: WorldId, grade: Grade): string {
  return `${world}:${grade}`;
}

/** Progress for a world in a given grade, whether it is the active grade or kept on the shelf. */
export function worldIn(save: SaveData, world: WorldId, grade: Grade): WorldState {
  if (save.grades[world] === grade) return save.worlds[world];
  return save.shelf[shelfKey(world, grade)] ?? freshWorld();
}

/** Move a world to another grade. The current grade's progress is kept for later. */
export function switchGrade(save: SaveData, world: WorldId, grade: Grade): SaveData {
  const target = gradeFor(world, grade);
  const current = save.grades[world];
  if (current === target) return save;
  const shelf = { ...save.shelf, [shelfKey(world, current)]: save.worlds[world] };
  const next = shelf[shelfKey(world, target)] ?? freshWorld();
  delete shelf[shelfKey(world, target)];
  return {
    ...save,
    worlds: { ...save.worlds, [world]: next },
    grades: { ...save.grades, [world]: target },
    shelf,
  };
}

export function cleanName(value: string): string {
  return value.replace(/[<>]/g, '').trim().slice(0, 16);
}

/** Michael's game uses the main key; each English student gets a save of their own. */
export function loadSave(key: string = KEY): SaveData {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultSave();
    return normalize(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

export function writeSave(save: SaveData, key: string = KEY): void {
  try {
    localStorage.setItem(key, JSON.stringify(save));
  } catch {
    /* Storage can be unavailable in private mode. */
  }
}

export function localDay(at: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

function withNewStickers(save: SaveData, session?: { world: WorldId; stars: number; grade?: number } | null): SaveData {
  const unlocked = newlyUnlocked(stickers, {
    totalStars: save.totalStars,
    owned: save.stickers,
    finishedAny: save.finishedAny,
    daysPlayed: save.daysPlayed,
    session,
  });
  if (unlocked.length === 0) return save;
  return { ...save, stickers: [...save.stickers, ...unlocked] };
}

export function recordAnswer(save: SaveData, world: WorldId, worldState: WorldState, star: boolean): SaveData {
  return withNewStickers({
    ...save,
    totalStars: save.totalStars + (star ? 1 : 0),
    starsByWorld: { ...save.starsByWorld, [world]: (save.starsByWorld[world] ?? 0) + (star ? 1 : 0) },
    worlds: { ...save.worlds, [world]: worldState },
  });
}

export function recordSession(
  save: SaveData,
  summary: { world: WorldId; worldState: WorldState; stars: number; asked: number; level: number },
  today: string = localDay(),
): { save: SaveData; newly: string[] } {
  const before = new Set(save.stickers);
  const newDay = save.lastDay !== today;
  const next = withNewStickers(
    {
      ...save,
      finishedAny: true,
      daysPlayed: save.daysPlayed + (newDay ? 1 : 0),
      lastDay: today,
      worlds: { ...save.worlds, [summary.world]: summary.worldState },
      sessions: [
        ...save.sessions,
        { world: summary.world, stars: summary.stars, asked: summary.asked, level: summary.level, grade: save.grades[summary.world], at: Date.now() },
      ].slice(-SESSION_LOG),
    },
    { world: summary.world, stars: summary.stars, grade: save.grades[summary.world] },
  );
  return { save: next, newly: next.stickers.filter((id) => !before.has(id)) };
}

export function resetProgress(save: SaveData): SaveData {
  return { ...defaultSave(), settings: save.settings, grades: save.grades };
}

export function setWorldLevel(save: SaveData, world: WorldId, level: number | 'adaptive'): SaveData {
  const current = save.worlds[world];
  const next = level === 'adaptive' ? replayPlacement(current) : setStartingLevel(current, level);
  return { ...save, worlds: { ...save.worlds, [world]: next } };
}

export function speechRate(save: SaveData): number {
  return save.settings.rate === 'steady' ? 0.96 : 0.82;
}

/** Everything the activity screen shows, worked out from the save. */
export function activitySummary(save: SaveData) {
  const worlds = WORLD_IDS.map((world) => {
    const states = [save.worlds[world], ...Object.entries(save.shelf).filter(([key]) => key.startsWith(`${world}:`)).map(([, state]) => state)];
    const answered = states.reduce((sum, state) => sum + state.totalAnswered, 0);
    const correct = states.reduce((sum, state) => sum + state.totalCorrect, 0);
    const rounds = save.sessions.filter((session) => session.world === world).length;
    return {
      world,
      grade: save.grades[world],
      level: save.worlds[world].level,
      placed: save.worlds[world].placed,
      stars: save.starsByWorld[world] ?? 0,
      answered,
      accuracy: answered ? Math.round((100 * correct) / answered) : null,
      rounds,
    };
  });
  return {
    totalStars: save.totalStars,
    stickers: save.stickers.length,
    daysPlayed: save.daysPlayed,
    rounds: save.sessions.length,
    worlds,
    recent: [...save.sessions].sort((a, b) => b.at - a.at).slice(0, 12),
  };
}

/** Stickers collected but not yet looked at in the album. */
export function unseenStickers(save: SaveData): string[] {
  const seen = new Set(save.seenStickers);
  return save.stickers.filter((id) => !seen.has(id));
}

export function markStickersSeen(save: SaveData): SaveData {
  if (unseenStickers(save).length === 0) return save;
  return { ...save, seenStickers: [...save.stickers] };
}
