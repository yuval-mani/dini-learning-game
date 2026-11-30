import { COUNTERS, type MathChoice, type MathQuestion } from './math.ts';

/**
 * Kindergarten numbers (גַּן), mostly up to 5: counting pictures, more and fewer,
 * matching a number to a group, bigger and smaller, what comes next, and adding
 * with pictures. Item ids `gm:<level>:<kind>:<numbers>` rebuild the same question.
 */

type Kind = 'count' | 'more' | 'less' | 'match' | 'bigger' | 'smaller' | 'next' | 'add' | 'before' | 'take';
type Spec = { kind: Kind; params: number[] };

const TOKENS = COUNTERS.filter((token) => token.id !== 'ten_rod' && token.id !== 'unit_cube');

function integer(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]!;
}

function shuffle<T>(rng: () => number, items: readonly T[]): T[] {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1));
    const current = next[index]!;
    next[index] = next[swap]!;
    next[swap] = current;
  }
  return next;
}

/** Three number cards close to the answer, inside 1..max. */
function cards(answer: number, max: number, rng: () => number, count = 3): MathChoice[] {
  const values = new Set<number>([answer]);
  for (const delta of shuffle(rng, [1, -1, 2, -2, 3, -3])) {
    if (values.size >= count) break;
    const value = answer + delta;
    if (value >= 1 && value <= max) values.add(value);
  }
  return shuffle(rng, [...values]).map((value) => ({ id: `n:${value}`, label: String(value) }));
}

/** Two numbers at least `gap` apart, both within 1..max. */
function apart(rng: () => number, max: number, gap: number): [number, number] {
  for (let guard = 0; guard < 60; guard += 1) {
    const a = integer(rng, 1, max);
    const b = integer(rng, 1, max);
    if (Math.abs(a - b) >= gap) return [a, b];
  }
  return [1, Math.min(max, 1 + gap)];
}

const PLAN: Record<number, ((rng: () => number) => Spec)[]> = {
  1: [(r) => ({ kind: 'count', params: [integer(r, 1, 3), integer(r, 0, TOKENS.length - 1)] }), (r) => ({ kind: 'more', params: [...apart(r, 4, 2), integer(r, 0, TOKENS.length - 1)] })],
  2: [(r) => ({ kind: 'count', params: [integer(r, 1, 5), integer(r, 0, TOKENS.length - 1)] }), (r) => ({ kind: 'more', params: [...apart(r, 5, 1), integer(r, 0, TOKENS.length - 1)] }), (r) => ({ kind: 'less', params: [...apart(r, 5, 2), integer(r, 0, TOKENS.length - 1)] })],
  3: [(r) => ({ kind: 'match', params: [integer(r, 1, 5), integer(r, 0, TOKENS.length - 1)] }), (r) => ({ kind: 'bigger', params: apart(r, 5, 1) })],
  4: [(r) => ({ kind: 'smaller', params: apart(r, 5, 1) }), (r) => ({ kind: 'next', params: [integer(r, 1, 4)] }), (r) => ({ kind: 'less', params: [...apart(r, 5, 1), integer(r, 0, TOKENS.length - 1)] }), (r) => ({ kind: 'before', params: [integer(r, 2, 5)] })],
  5: [(r) => { const a = integer(r, 1, 4); return { kind: 'add', params: [a, integer(r, 1, 5 - a), integer(r, 0, TOKENS.length - 1)] }; }, (r) => ({ kind: 'bigger', params: apart(r, 10, 1) }), (r) => ({ kind: 'match', params: [integer(r, 1, 6), integer(r, 0, TOKENS.length - 1)] }), (r) => { const a = integer(r, 2, 5); return { kind: 'take', params: [a, integer(r, 1, a - 1), integer(r, 0, TOKENS.length - 1)] }; }],
  6: [(r) => { const a = integer(r, 1, 4); return { kind: 'add', params: [a, integer(r, 1, 5 - a), integer(r, 0, TOKENS.length - 1)] }; }, (r) => ({ kind: 'next', params: [integer(r, 1, 9)] }), (r) => ({ kind: 'count', params: [integer(r, 4, 8), integer(r, 0, TOKENS.length - 1)] }), (r) => ({ kind: 'before', params: [integer(r, 2, 10)] }), (r) => { const a = integer(r, 3, 6); return { kind: 'take', params: [a, integer(r, 1, Math.min(3, a - 1)), integer(r, 0, TOKENS.length - 1)] }; }],
};

export function buildGan(level: number, spec: Spec, rng: () => number): MathQuestion | null {
  const [a = 0, b = 0, c = 0] = spec.params;
  const itemId = `gm:${level}:${spec.kind}:${spec.params.join(':')}`;
  const token = (index: number) => TOKENS[index] ?? TOKENS[0]!;
  switch (spec.kind) {
    case 'count':
      if (a < 1) return null;
      return {
        itemId, level, kind: 'count', prompt: 'כַּמָּה יֵשׁ כָּאן?', expression: null,
        countEmoji: token(b).emoji, countIcon: token(b).id, count: a,
        choices: cards(a, Math.max(5, a + 1), rng), correctId: `n:${a}`,
      };
    case 'more':
    case 'less': {
      if (a === b || a < 1 || b < 1) return null;
      const icon = token(c);
      const groups = [
        { id: 'g:0', count: a },
        { id: 'g:1', count: b },
      ];
      const want = spec.kind === 'more' ? (a > b ? 'g:0' : 'g:1') : a < b ? 'g:0' : 'g:1';
      return {
        itemId, level, kind: 'groups', prompt: spec.kind === 'more' ? 'אֵיפֹה יֵשׁ יוֹתֵר?' : 'אֵיפֹה יֵשׁ פָּחוֹת?', expression: null,
        choices: shuffle(rng, groups).map((group) => ({ id: group.id, label: String(group.count), cluster: icon.emoji.repeat(group.count), clusterIcon: icon.id })),
        correctId: want,
      };
    }
    case 'match': {
      if (a < 1) return null;
      const icon = token(b);
      const counts = new Set<number>([a]);
      for (const delta of shuffle(rng, [1, -1, 2, -2])) {
        if (counts.size >= 3) break;
        if (a + delta >= 1) counts.add(a + delta);
      }
      return {
        itemId, level, kind: 'groups', prompt: `אֵיפֹה יֵשׁ ${a}?`, expression: String(a),
        choices: shuffle(rng, [...counts]).map((count) => ({ id: `g:${count}`, label: String(count), cluster: icon.emoji.repeat(count), clusterIcon: icon.id })),
        correctId: `g:${a}`,
      };
    }
    case 'bigger':
    case 'smaller': {
      if (a === b) return null;
      const want = spec.kind === 'bigger' ? Math.max(a, b) : Math.min(a, b);
      return {
        itemId, level, kind: 'compare', prompt: spec.kind === 'bigger' ? 'אֵיזֶה מִסְפָּר יוֹתֵר גָּדוֹל?' : 'אֵיזֶה מִסְפָּר יוֹתֵר קָטָן?', expression: null,
        choices: shuffle(rng, [a, b]).map((value) => ({ id: `n:${value}`, label: String(value) })),
        correctId: `n:${want}`,
      };
    }
    case 'next':
      return {
        itemId, level, kind: 'missing', prompt: 'אֵיזֶה מִסְפָּר בָּא אַחֲרָיו?', expression: `${a} , __`,
        choices: cards(a + 1, 10, rng), correctId: `n:${a + 1}`,
      };
    case 'before':
      if (a < 2) return null;
      return {
        itemId, level, kind: 'missing', prompt: 'אֵיזֶה מִסְפָּר בָּא לִפְנָיו?', expression: `__ , ${a}`,
        choices: cards(a - 1, 10, rng), correctId: `n:${a - 1}`,
      };
    case 'take': {
      // "Take away" with the same pictures: all of them, minus the ones that went away.
      if (b < 1 || b >= a) return null;
      const icon = token(c);
      return {
        itemId, level, kind: 'add', prompt: 'כַּמָּה נִשְׁאֲרוּ?', expression: `${icon.emoji.repeat(a)} − ${icon.emoji.repeat(b)}`,
        choices: cards(a - b, 6, rng), correctId: `n:${a - b}`,
      };
    }
    case 'add': {
      const icon = token(c);
      return {
        itemId, level, kind: 'add', prompt: 'כַּמָּה יֵשׁ בְּיַחַד?', expression: `${icon.emoji.repeat(a)} + ${icon.emoji.repeat(b)}`,
        choices: cards(a + b, 6, rng), correctId: `n:${a + b}`,
      };
    }
  }
}

export function generateGan(level: number, rng: () => number): MathQuestion {
  const makers = PLAN[Math.min(6, Math.max(1, level))] ?? PLAN[1]!;
  for (let guard = 0; guard < 20; guard += 1) {
    const question = buildGan(level, pick(rng, makers)(rng), rng);
    if (question) return question;
  }
  return buildGan(level, { kind: 'count', params: [2, 0] }, rng)!;
}

export function rebuildGan(itemId: string, rng: () => number): MathQuestion | null {
  const parts = itemId.split(':');
  if (parts[0] !== 'gm') return null;
  const level = Number(parts[1]);
  const kind = parts[2] as Kind;
  const params = parts.slice(3).map(Number);
  if (!Number.isFinite(level) || params.some((value) => !Number.isFinite(value))) return null;
  return buildGan(level, { kind, params }, rng);
}
