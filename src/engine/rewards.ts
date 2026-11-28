import type { WorldId } from './types.ts';

/**
 * A sticker and the one rule that unlocks it. Every rule is a plain field, so adding
 * a sticker means adding a line to stickers.json, never new code:
 *   courage     finish any round
 *   needStars   reach this many stars in total
 *   needDays    play on this many different days
 *   world       finish a round in this world, with at least `minStars`
 *               and, if set, in grade `grade` or higher
 * `art` reuses a word picture (public/assets/words/<art>.png) instead of a sticker file.
 */
export type StickerDef = {
  id: string;
  emoji: string;
  name: string;
  hint: string;
  set?: string;
  art?: string;
  needStars?: number;
  needDays?: number;
  world?: WorldId;
  minStars?: number;
  grade?: number;
  courage?: boolean;
};

export type StickerSet = { id: string; name: string };

export type SessionResult = {
  world: WorldId;
  stars: number;
  grade?: number;
};

export function wingStage(stars: number): 'small' | 'medium' | 'large' {
  if (stars >= 30) return 'large';
  if (stars >= 10) return 'medium';
  return 'small';
}

export function starsUntilNextWing(stars: number): number | null {
  if (stars < 10) return 10 - stars;
  if (stars < 30) return 30 - stars;
  return null;
}

/** A round's score out of three. Never zero: finishing a round always counts. */
export function roundScore(stars: number, asked = 10): 1 | 2 | 3 {
  const share = asked > 0 ? stars / asked : 0;
  if (share >= 0.9) return 3;
  if (share >= 0.6) return 2;
  return 1;
}

export function newlyUnlocked(
  defs: readonly StickerDef[],
  ctx: {
    totalStars: number;
    owned: readonly string[];
    finishedAny: boolean;
    daysPlayed?: number;
    session?: SessionResult | null;
  },
): string[] {
  const owned = new Set(ctx.owned);
  const unlocked: string[] = [];
  for (const def of defs) {
    if (owned.has(def.id)) continue;
    if (def.courage) {
      if (ctx.finishedAny) unlocked.push(def.id);
      continue;
    }
    if (def.needStars != null) {
      if (ctx.totalStars >= def.needStars) unlocked.push(def.id);
      continue;
    }
    if (def.needDays != null) {
      if ((ctx.daysPlayed ?? 0) >= def.needDays) unlocked.push(def.id);
      continue;
    }
    if (def.world && ctx.session?.world === def.world) {
      const enoughStars = def.minStars == null || ctx.session.stars >= def.minStars;
      const enoughGrade = def.grade == null || (ctx.session.grade ?? 1) >= def.grade;
      if (enoughStars && enoughGrade) unlocked.push(def.id);
    }
  }
  return unlocked;
}

/** The locked star sticker closest to being earned, for a "next sticker" hint. */
export function nextStarSticker(defs: readonly StickerDef[], owned: readonly string[], totalStars: number): { def: StickerDef; remaining: number } | null {
  const have = new Set(owned);
  const next = defs
    .filter((def) => !have.has(def.id) && def.needStars != null && def.needStars > totalStars)
    .sort((a, b) => a.needStars! - b.needStars!)[0];
  return next ? { def: next, remaining: next.needStars! - totalStars } : null;
}
