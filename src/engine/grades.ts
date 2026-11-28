import type { WorldId } from './types.ts';

/** 0 is kindergarten (גַּן); 1-6 are grades א׳ to ו׳. */
export type Grade = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const ALL_GRADES: readonly Grade[] = [0, 1, 2, 3, 4, 5, 6];

export const GRADE_LETTER: Record<Grade, string> = {
  0: 'גַּן',
  1: 'א׳',
  2: 'ב׳',
  3: 'ג׳',
  4: 'ד׳',
  5: 'ה׳',
  6: 'ו׳',
};

export const GRADE_NAME: Record<Grade, string> = {
  0: 'גַּן',
  1: 'כִּתָּה א׳',
  2: 'כִּתָּה ב׳',
  3: 'כִּתָּה ג׳',
  4: 'כִּתָּה ד׳',
  5: 'כִּתָּה ה׳',
  6: 'כִּתָּה ו׳',
};

/**
 * Grades each world has real content for. A grade is offered only when it has
 * its own questions, so a world never shows a grade that would repeat another.
 */
export const WORLD_GRADES: Record<WorldId, readonly Grade[]> = {
  words: [0, 1, 2, 3],
  syllables: [1, 2],
  math: [0, 1, 2, 3, 4],
  clock: [1, 2],
  english: [1, 2],
};

export function isGrade(value: unknown): value is Grade {
  return typeof value === 'number' && ALL_GRADES.includes(value as Grade);
}

export function gradeFor(world: WorldId, value: unknown): Grade {
  const offered = WORLD_GRADES[world];
  if (isGrade(value) && offered.includes(value)) return value;
  if (isGrade(value)) {
    const lower = offered.filter((grade) => grade <= value);
    return lower[lower.length - 1] ?? offered[0]!;
  }
  return offered.includes(1) ? 1 : offered[0]!;
}

/** Older grades answer at their own pace: longer numbers and longer words take longer. */
export function gradePace(world: WorldId, grade: Grade): number {
  // Kindergarten children get more time than first grade.
  if (world === 'math') return [1.3, 1, 1.2, 1.5, 1.9, 2.2, 2.5][grade]!;
  return [1.3, 1, 1.15, 1.3, 1.4, 1.5, 1.6][grade]!;
}
