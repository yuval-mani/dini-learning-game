import { RULES, clampLevel, windowAccuracy } from './adaptive.ts';
import type { WorldState } from './types.ts';

export const LEVELS = [
  { level: 1, name: 'שַׂחְקָן צָעִיר' },
  { level: 2, name: 'שַׂחְקָן מַחְלִיף' },
  { level: 3, name: 'שַׂחְקָן קְבוּצָה' },
  { level: 4, name: 'שַׂחְקָן נִבְחֶרֶת' },
  { level: 5, name: 'קַפְּטָן' },
  { level: 6, name: 'כּוֹכַב הַמִּגְרָשׁ' },
] as const;

export function levelName(level: number): string {
  return LEVELS.find((item) => item.level === clampLevel(level))?.name ?? LEVELS[0].name;
}

export function levelTitle(level: number): string {
  const safe = clampLevel(level);
  return `רָמָה ${safe} – ${levelName(safe)}`;
}

export function levelProgress(world: WorldState): number {
  if (!world.placed) return Math.min(1, world.placementCount / RULES.placementCount);
  if (world.level >= RULES.maxLevel) {
    const accuracy = windowAccuracy(world.window);
    return accuracy == null ? 1 : Math.max(0.2, Math.min(1, accuracy));
  }
  const cooldown = world.lastDirection === 'down'
    ? RULES.cooldownUpAfterDown
    : world.returningAfterBreak
      ? RULES.cooldownUpAfterBreak
      : RULES.cooldownUp;
  const steps = Math.min(1, world.sinceChange / cooldown);
  const accuracy = windowAccuracy(world.window);
  const pace = accuracy == null ? 0.25 : Math.min(1, accuracy / RULES.levelUpAccuracy);
  return Math.max(0.08, Math.min(1, steps * 0.65 + pace * 0.35));
}
