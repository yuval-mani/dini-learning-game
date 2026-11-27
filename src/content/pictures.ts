import artIds from './word-art.json' with { type: 'json' };

export const WORD_ART = new Set(artIds);

/** Pairs whose pictures read as the same answer. Never show both in one question. */
export const CONFUSABLE_PAIRS: readonly [string, string][] = [
  ['ez', 'gdi'],
  ['kaf', 'kapit'],
  ['kad', 'kankan'],
  ['barvaz', 'efroach'],
  ['mayim', 'yam'],
  ['magash', 'tsalachat'],
  ['bayit', 'gag'],
  ['zeev', 'kelev'],
  ['lechem', 'chala'],
  ['lechem', 'pita'],
  ['chamanit', 'perach'],
];

export function hasWordArt(id: string): boolean {
  return WORD_ART.has(id);
}

export function picturesConfusable(a: string, b: string): boolean {
  return CONFUSABLE_PAIRS.some(([left, right]) => (left === a && right === b) || (left === b && right === a));
}
