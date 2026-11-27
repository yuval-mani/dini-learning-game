import { stickers } from '../content/bank.ts';
import { clampLevel, freshWorld, replayPlacement, setStartingLevel } from '../engine/adaptive.ts';
import { newlyUnlocked, stickerReason } from '../engine/rewards.ts';
import { WORLD_IDS, type WorldId, type WorldState } from '../engine/types.ts';

export type RateName = 'gentle' | 'steady';

export type Settings = {
  childName: string;
  sound: boolean;
  rate: RateName;
  showLevels: boolean;
};

export type AvatarId = 'jersey' | 'ball' | 'dino' | 'dog' | 'cat' | 'rocket' | 'whale' | 'star';

export const AVATARS: { id: AvatarId; label: string; image: string }[] = [
  { id: 'jersey', label: 'חוֹלְצָה', image: '/assets/stickers/jersey.png' },
  { id: 'ball', label: 'כַּדּוּר', image: '/assets/stickers/soccer_ball.png' },
  { id: 'dino', label: 'דִּינוֹזָאוּר', image: '/assets/stickers/dinosaur.png' },
  { id: 'dog', label: 'כֶּלֶב', image: '/assets/words/kelev.png' },
  { id: 'cat', label: 'כּוֹכַב לֶכֶת', image: '/assets/stickers/planet.png' },
  { id: 'rocket', label: 'טִיל', image: '/assets/stickers/rocket.png' },
  { id: 'whale', label: 'לִוְיָתָן', image: '/assets/stickers/whale.png' },
  { id: 'star', label: 'כּוֹכָב', image: '/assets/stickers/star_badge.png' },
];

export type StickerRecord = {
  id: string;
  earnedAt: number;
  reason: string;
};

export type TypeStat = {
  asked: number;
  correct: number;
};

export type SessionLog = {
  id: string;
  world: WorldId;
  at: number;
  durationMs: number;
  asked: number;
  correct: number;
  stars: number;
  levelStart: number;
  levelEnd: number;
  challengesSolved: number;
  stickers: string[];
  byType: Record<string, TypeStat>;
};

export type Profile = {
  id: string;
  name: string;
  avatar: AvatarId;
  createdAt: number;
  settings: Settings;
  totalStars: number;
  stickers: StickerRecord[];
  finishedAny: boolean;
  worlds: Record<WorldId, WorldState>;
  sessions: SessionLog[];
};

export type SaveData = {
  version: 2;
  activeProfileId: string;
  profiles: Profile[];
};

export interface ProgressStore {
  loadRaw(): string | null;
  saveRaw(value: string): void;
}

const KEY = 'dini-save-v1';
const PREFIX = 'DINI1.';
export const DEFAULT_PROFILE_ID = 'p-default';

export function activeProfile(save: SaveData): Profile | null {
  return save.profiles.find((profile) => profile.id === save.activeProfileId) ?? save.profiles[0] ?? null;
}

function emptyWorlds(): Record<WorldId, WorldState> {
  return { words: freshWorld(), syllables: freshWorld(), math: freshWorld() };
}

function defaultSettings(name = ''): Settings {
  return { childName: name, sound: true, rate: 'gentle', showLevels: true };
}

export function defaultSave(): SaveData {
  return { version: 2, activeProfileId: '', profiles: [] };
}

export function createLocalStore(storage: Pick<Storage, 'getItem' | 'setItem'>, key = KEY): ProgressStore {
  return {
    loadRaw: () => storage.getItem(key),
    saveRaw: (value) => storage.setItem(key, value),
  };
}

export function memoryStore(initial: string | null = null): ProgressStore & { raw(): string | null } {
  let value = initial;
  return {
    loadRaw: () => value,
    saveRaw: (next) => {
      value = next;
    },
    raw: () => value,
  };
}

function cleanAvatar(value: unknown): AvatarId {
  return AVATARS.some((item) => item.id === value) ? value as AvatarId : 'jersey';
}

function normalizeWorld(incoming: Partial<WorldState> | undefined): WorldState {
  const base = freshWorld();
  if (!incoming) return base;
  return {
    ...base,
    ...incoming,
    level: clampLevel(incoming.level ?? base.level),
    window: Array.isArray(incoming.window) ? incoming.window : [],
    mistakeQueue: Array.isArray(incoming.mistakeQueue) ? incoming.mistakeQueue : [],
    lastDirection: incoming.lastDirection === 'up' || incoming.lastDirection === 'down' ? incoming.lastDirection : 'none',
  };
}

function normalizeWorlds(incoming: Partial<Record<WorldId, WorldState>> | undefined): Record<WorldId, WorldState> {
  const worlds = emptyWorlds();
  for (const id of WORLD_IDS) worlds[id] = normalizeWorld(incoming?.[id]);
  return worlds;
}

function normalizeSettings(incoming: Partial<Settings> | undefined, name: string): Settings {
  const settings = { ...defaultSettings(name), ...(incoming ?? {}) };
  settings.childName = cleanName(settings.childName || name);
  if (settings.rate !== 'gentle' && settings.rate !== 'steady') settings.rate = 'gentle';
  settings.showLevels = true;
  return settings;
}

function asTypeStat(value: unknown): TypeStat {
  const row = value && typeof value === 'object' ? value as Partial<TypeStat> : {};
  return {
    asked: Math.max(0, Number(row.asked) || 0),
    correct: Math.max(0, Number(row.correct) || 0),
  };
}

function normalizeSession(value: unknown, index: number): SessionLog | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Partial<SessionLog> & { level?: number };
  if (!WORLD_IDS.includes(row.world as WorldId)) return null;
  const byType: Record<string, TypeStat> = {};
  if (row.byType && typeof row.byType === 'object') {
    for (const [key, stat] of Object.entries(row.byType)) byType[key] = asTypeStat(stat);
  }
  const levelEnd = clampLevel(row.levelEnd ?? row.level ?? 1);
  return {
    id: typeof row.id === 'string' ? row.id : `s-${row.at ?? index}`,
    world: row.world as WorldId,
    at: Number(row.at) || 0,
    durationMs: Math.max(0, Number(row.durationMs) || 0),
    asked: Math.max(0, Number(row.asked) || 0),
    correct: Math.max(0, Number(row.correct) || 0),
    stars: Math.max(0, Number(row.stars) || 0),
    levelStart: clampLevel(row.levelStart ?? row.level ?? levelEnd),
    levelEnd,
    challengesSolved: Math.max(0, Number(row.challengesSolved) || 0),
    stickers: Array.isArray(row.stickers) ? row.stickers.filter((id): id is string => typeof id === 'string') : [],
    byType,
  };
}

function stickerRecords(value: unknown, now: number): StickerRecord[] {
  if (!Array.isArray(value)) return [];
  const records: StickerRecord[] = [];
  for (const item of value) {
    if (typeof item === 'string') {
      const def = stickers.find((sticker) => sticker.id === item);
      records.push({ id: item, earnedAt: now, reason: def ? stickerReason(def) : 'נִשְׁמַר מֵהַמַּשְׂחֵק הַקּוֹדֵם' });
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const row = item as Partial<StickerRecord>;
    if (typeof row.id !== 'string') continue;
    const def = stickers.find((sticker) => sticker.id === row.id);
    records.push({
      id: row.id,
      earnedAt: Number(row.earnedAt) || now,
      reason: typeof row.reason === 'string' && row.reason ? row.reason : (def ? stickerReason(def) : 'נִשְׁמַר מֵהַמַּשְׂחֵק הַקּוֹדֵם'),
    });
  }
  return records;
}

function normalizeProfile(value: unknown, now: number, fallbackId: string): Profile | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Partial<Profile>;
  const name = cleanName(typeof row.name === 'string' ? row.name : row.settings?.childName ?? '');
  return {
    id: typeof row.id === 'string' && row.id ? row.id : fallbackId,
    name: name || 'שַׂחְקָן',
    avatar: cleanAvatar(row.avatar),
    createdAt: Number(row.createdAt) || now,
    settings: normalizeSettings(row.settings, name || 'שַׂחְקָן'),
    totalStars: Math.max(0, Number(row.totalStars) || 0),
    stickers: stickerRecords(row.stickers, now),
    finishedAny: Boolean(row.finishedAny),
    worlds: normalizeWorlds(row.worlds),
    sessions: Array.isArray(row.sessions)
      ? row.sessions.map((item, index) => normalizeSession(item, index)).filter((item): item is SessionLog => item != null).slice(-40)
      : [],
  };
}

function migrateV1(value: Record<string, unknown>, now: number): SaveData {
  const settings = value.settings && typeof value.settings === 'object' ? value.settings as Partial<Settings> : {};
  const name = cleanName(typeof settings.childName === 'string' ? settings.childName : '') || 'שַׂחְקָן';
  const profile = normalizeProfile({
    id: DEFAULT_PROFILE_ID,
    name,
    avatar: 'jersey',
    createdAt: now,
    settings: { ...defaultSettings(name), ...settings, childName: name },
    totalStars: value.totalStars,
    stickers: value.stickers,
    finishedAny: value.finishedAny,
    worlds: value.worlds,
    sessions: value.sessions,
  }, now, DEFAULT_PROFILE_ID);
  return { version: 2, activeProfileId: profile?.id ?? '', profiles: profile ? [profile] : [] };
}

export function parseSave(raw: unknown, now = Date.now()): SaveData {
  if (!raw || typeof raw !== 'object') return defaultSave();
  const value = raw as Record<string, unknown>;
  if (value.version === 2 && Array.isArray(value.profiles)) {
    const profiles = value.profiles
      .map((item, index) => normalizeProfile(item, now, `p-${index}`))
      .filter((item): item is Profile => item != null);
    const requested = typeof value.activeProfileId === 'string' ? value.activeProfileId : '';
    const activeProfileId = profiles.some((profile) => profile.id === requested) ? requested : (profiles[0]?.id ?? '');
    return { version: 2, activeProfileId, profiles };
  }
  if (value.version === 1 || value.worlds || value.settings) return migrateV1(value, now);
  return defaultSave();
}

export function loadFromStore(store: ProgressStore, now = Date.now()): SaveData {
  try {
    const raw = store.loadRaw();
    if (!raw) return defaultSave();
    return parseSave(JSON.parse(raw), now);
  } catch {
    return defaultSave();
  }
}

export function writeToStore(store: ProgressStore, save: SaveData): void {
  try {
    store.saveRaw(JSON.stringify(save));
  } catch {
    /* Storage can be unavailable in private mode. */
  }
}

function browserStore(): ProgressStore {
  return createLocalStore(globalThis.localStorage);
}

export function loadSave(): SaveData {
  return loadFromStore(browserStore());
}

export function writeSave(save: SaveData): void {
  writeToStore(browserStore(), save);
}

export function cleanName(value: string): string {
  return value.replace(/[<>]/g, '').trim().slice(0, 16);
}

function mapActive(save: SaveData, update: (profile: Profile) => Profile): SaveData {
  const current = activeProfile(save);
  if (!current) return save;
  return {
    ...save,
    profiles: save.profiles.map((profile) => (profile.id === current.id ? update(profile) : profile)),
  };
}

function unlockStickers(profile: Profile, now: number, session?: { world: WorldId; stars: number } | null): Profile {
  const unlocked = newlyUnlocked(stickers, {
    totalStars: profile.totalStars,
    owned: profile.stickers.map((item) => item.id),
    finishedAny: profile.finishedAny,
    session,
  });
  if (unlocked.length === 0) return profile;
  return {
    ...profile,
    stickers: [
      ...profile.stickers,
      ...unlocked.map((id) => {
        const def = stickers.find((item) => item.id === id);
        return { id, earnedAt: now, reason: def ? stickerReason(def) : 'מַדְבֵּקָה חֲדָשָׁה' };
      }),
    ],
  };
}

export function recordAnswer(save: SaveData, world: WorldId, worldState: WorldState, star: boolean, now = Date.now()): SaveData {
  return mapActive(save, (profile) => unlockStickers({
    ...profile,
    totalStars: profile.totalStars + (star ? 1 : 0),
    worlds: { ...profile.worlds, [world]: worldState },
  }, now));
}

export function recordSession(
  save: SaveData,
  summary: {
    world: WorldId;
    worldState: WorldState;
    stars: number;
    asked: number;
    correct: number;
    level: number;
    levelStart: number;
    durationMs: number;
    challengesSolved: number;
    byType: Record<string, TypeStat>;
    earnedIds?: string[];
  },
  now = Date.now(),
): { save: SaveData; newly: string[] } {
  const current = activeProfile(save);
  if (!current) return { save, newly: [] };
  const before = new Set(current.stickers.map((item) => item.id));
  let next = unlockStickers({
    ...current,
    finishedAny: true,
    worlds: { ...current.worlds, [summary.world]: summary.worldState },
  }, now, { world: summary.world, stars: summary.stars });
  const freshIds = next.stickers.map((item) => item.id).filter((id) => !before.has(id));
  const stickerIds = [...new Set([...(summary.earnedIds ?? []), ...freshIds])];
  const session: SessionLog = {
    id: `s-${now}`,
    world: summary.world,
    at: now,
    durationMs: Math.max(0, summary.durationMs),
    asked: summary.asked,
    correct: summary.correct,
    stars: summary.stars,
    levelStart: summary.levelStart,
    levelEnd: summary.level,
    challengesSolved: summary.challengesSolved,
    stickers: stickerIds,
    byType: summary.byType,
  };
  next = { ...next, sessions: [...next.sessions, session].slice(-40) };
  return {
    save: { ...save, profiles: save.profiles.map((profile) => (profile.id === current.id ? next : profile)) },
    newly: freshIds,
  };
}

export function resetProgress(save: SaveData): SaveData {
  return mapActive(save, (profile) => ({
    ...profile,
    totalStars: 0,
    stickers: [],
    finishedAny: false,
    worlds: emptyWorlds(),
    sessions: [],
  }));
}

export function setWorldLevel(save: SaveData, world: WorldId, level: number | 'adaptive'): SaveData {
  return mapActive(save, (profile) => {
    const current = profile.worlds[world];
    const next = level === 'adaptive' ? replayPlacement(current) : setStartingLevel(current, level);
    return { ...profile, worlds: { ...profile.worlds, [world]: next } };
  });
}

export function createProfile(save: SaveData, name: string, avatar: AvatarId, now = Date.now()): SaveData {
  const cleaned = cleanName(name) || 'שַׂחְקָן';
  const profile: Profile = {
    id: `p-${now.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    name: cleaned,
    avatar: cleanAvatar(avatar),
    createdAt: now,
    settings: defaultSettings(cleaned),
    totalStars: 0,
    stickers: [],
    finishedAny: false,
    worlds: emptyWorlds(),
    sessions: [],
  };
  return { version: 2, activeProfileId: profile.id, profiles: [...save.profiles, profile] };
}

export function switchProfile(save: SaveData, id: string): SaveData {
  if (!save.profiles.some((profile) => profile.id === id)) return save;
  return { ...save, activeProfileId: id };
}

export function renameProfile(save: SaveData, name: string): SaveData {
  const cleaned = cleanName(name);
  return mapActive(save, (profile) => ({
    ...profile,
    name: cleaned || profile.name,
    settings: { ...profile.settings, childName: cleaned || profile.name },
  }));
}

export function updateSettings(save: SaveData, settings: Settings): SaveData {
  const name = cleanName(settings.childName);
  return mapActive(save, (profile) => ({
    ...profile,
    name: name || profile.name,
    settings: { ...settings, childName: name || profile.name, showLevels: true },
  }));
}

function checksum(body: string): string {
  let hash = 5381;
  for (let index = 0; index < body.length; index += 1) hash = ((hash * 33) ^ body.charCodeAt(index)) >>> 0;
  return hash.toString(16).padStart(8, '0').slice(0, 8);
}

export function exportBackup(save: SaveData): string {
  const bytes = new TextEncoder().encode(JSON.stringify(save));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const body = btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '');
  return `${PREFIX}${body}.${checksum(body)}`;
}

export function importBackup(code: string, now = Date.now()): SaveData {
  const trimmed = code.trim().replace(/\s+/g, '');
  if (!trimmed.startsWith(PREFIX)) throw new Error('bad prefix');
  const rest = trimmed.slice(PREFIX.length);
  const dot = rest.lastIndexOf('.');
  if (dot <= 0) throw new Error('bad code');
  const body = rest.slice(0, dot);
  if (checksum(body) !== rest.slice(dot + 1)) throw new Error('bad checksum');
  const pad = body.length % 4 === 0 ? '' : '='.repeat(4 - (body.length % 4));
  const binary = atob(body.replaceAll('-', '+').replaceAll('_', '/') + pad);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return parseSave(JSON.parse(new TextDecoder().decode(bytes)), now);
}

export function mergeImport(current: SaveData, incoming: SaveData): SaveData {
  const map = new Map(current.profiles.map((profile) => [profile.id, profile]));
  for (const profile of incoming.profiles) map.set(profile.id, profile);
  const profiles = [...map.values()];
  const activeProfileId = profiles.some((profile) => profile.id === incoming.activeProfileId)
    ? incoming.activeProfileId
    : (profiles.some((profile) => profile.id === current.activeProfileId) ? current.activeProfileId : profiles[0]?.id ?? '');
  return { version: 2, activeProfileId, profiles };
}

export function speechRate(save: SaveData): number {
  return activeProfile(save)?.settings.rate === 'steady' ? 0.96 : 0.82;
}
