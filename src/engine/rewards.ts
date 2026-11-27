import type { WorldId } from './types.ts';

export type StickerDef = {
  id: string;
  emoji: string;
  name: string;
  hint: string;
  needStars?: number;
  world?: WorldId;
  minStars?: number;
  courage?: boolean;
};

export type SessionResult = {
  world: WorldId;
  stars: number;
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

export function stickerReason(def: StickerDef): string {
  if (def.courage) return 'סִיַּמְתָּ סִבּוּב רִאשׁוֹן';
  if (def.needStars != null) return `הִגַּעְתָּ לְ־${def.needStars} כּוֹכָבִים`;
  if (def.world === 'words') return 'סִבּוּב חָזָק בְּאִי הַמִּלִּים';
  if (def.world === 'syllables') return 'סִבּוּב חָזָק בְּהַר הַהֲבָרוֹת';
  if (def.world === 'math') return 'סִבּוּב חָזָק בְּחֲלַל הַמִּסְפָּרִים';
  return 'מַדְבֵּקָה שֶׁנִּשְׁמְרָה';
}

export function newlyUnlocked(
  defs: readonly StickerDef[],
  ctx: {
    totalStars: number;
    owned: readonly string[];
    finishedAny: boolean;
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
    if (def.needStars != null && ctx.totalStars >= def.needStars) {
      unlocked.push(def.id);
      continue;
    }
    if (def.world && ctx.session?.world === def.world) {
      if (def.minStars == null || ctx.session.stars >= def.minStars) unlocked.push(def.id);
    }
  }
  return unlocked;
}
