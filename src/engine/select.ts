import { clampLevel, windowAccuracy } from './adaptive.ts';
import type { SessionState, WorldState } from './types.ts';
import { freshSession } from './adaptive.ts';

export type Bucket = 'current' | 'review' | 'stretch' | 'recycle' | 'challenge';

export type Plan =
  | { phase: 'placement'; level: number }
  | { phase: 'warmup'; level: number }
  | { phase: 'mix'; bucket: Bucket; level: number; itemId?: string; lift?: 1 | 2 };

export function challengeGap(roll: number): number {
  return 4 + Math.floor(roll * 3);
}

export function rollBucket(roll: number, hasDueMistake: boolean): Bucket {
  if (roll < 0.2) return hasDueMistake ? 'recycle' : 'review';
  if (roll > 0.9) return 'stretch';
  return 'current';
}

export function levelForBucket(bucket: Bucket, level: number): number {
  if (bucket === 'review') return clampLevel(level - 1);
  if (bucket === 'stretch') return clampLevel(level + 1);
  return clampLevel(level);
}

export function biasForAccuracy(accuracy: number | null): 'easy' | 'hard' | 'any' {
  if (accuracy == null) return 'any';
  if (accuracy < 0.6) return 'easy';
  if (accuracy > 0.85) return 'hard';
  return 'any';
}

export function pickWeighted<T extends { difficulty: number }>(
  items: readonly T[],
  rng: () => number,
  bias: 'easy' | 'hard' | 'any',
): T {
  if (items.length === 0) throw new Error('empty pool');
  const weights = items.map((item) => {
    if (bias === 'easy') return Math.max(0.05, 1.15 - item.difficulty);
    if (bias === 'hard') return Math.max(0.05, 0.15 + item.difficulty);
    return 1;
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = rng() * total;
  for (let index = 0; index < items.length; index += 1) {
    cursor -= weights[index]!;
    if (cursor <= 0) return items[index]!;
  }
  return items[items.length - 1]!;
}

export function planQuestion(world: WorldState, session: SessionState = freshSession(), rng: () => number = Math.random): Plan {
  if (!world.placed) return { phase: 'placement', level: clampLevel(world.level) };
  if (session.asked < 2) return { phase: 'warmup', level: clampLevel(Math.max(1, world.level - 1)) };
  const due = world.mistakeQueue.find((item) => world.totalAnswered >= item.readyAfter && item.successes < 2);
  const roll = rng();
  if (due && roll < 0.22) return { phase: 'mix', bucket: 'recycle', level: clampLevel(due.level), itemId: due.itemId };
  const gap = challengeGap(rng());
  if ((session.sinceWrong ?? 1) > 0 && (session.sinceStretch ?? 0) >= gap) {
    const lift: 1 | 2 = rng() < 0.5 ? 1 : 2;
    return { phase: 'mix', bucket: 'challenge', level: clampLevel(world.level + lift), lift };
  }
  if (!due && roll < 0.22 && world.level > 1) return { phase: 'mix', bucket: 'review', level: world.level - 1 };
  return { phase: 'mix', bucket: 'current', level: world.level };
}

export function currentBias(world: WorldState): 'easy' | 'hard' | 'any' {
  return biasForAccuracy(windowAccuracy(world.window));
}
