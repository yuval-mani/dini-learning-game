export type MathKind = 'count' | 'compare' | 'groups' | 'add' | 'sub' | 'missing' | 'sequence' | 'story' | 'mul' | 'div' | 'round' | 'order';

export type MathChoice = { id: string; label: string; cluster?: string; clusterIcon?: string };

export type MathQuestion = {
  itemId: string;
  level: number;
  kind: MathKind;
  prompt: string;
  expression: string | null;
  countEmoji?: string;
  countIcon?: string;
  count?: number;
  sequence?: number[];
  choices: MathChoice[];
  correctId: string;
};

export const COUNTERS = [
  { id: 'soccer_ball', emoji: '⚽' },
  { id: 'basketball', emoji: '🏀' },
  { id: 'ball', emoji: '⚾' },
  { id: 'apple', emoji: '🍎' },
  { id: 'fish', emoji: '🐟' },
  { id: 'star', emoji: '⭐' },
  { id: 'balloon', emoji: '🎈' },
  { id: 'car', emoji: '🚗' },
  { id: 'cookie', emoji: '🍪' },
  { id: 'bird', emoji: '🐦' },
  { id: 'ten_rod', emoji: '▭' },
  { id: 'unit_cube', emoji: '▢' },
] as const;

const COUNTER_IDS = new Set<string>(COUNTERS.map((item) => item.id));

function counterId(raw: string | undefined, fallback: string): string {
  if (raw === 'soccer') return 'soccer_ball';
  if (raw && COUNTER_IDS.has(raw)) return raw;
  return fallback;
}

function counterEmoji(id: string): string {
  return COUNTERS.find((item) => item.id === id)?.emoji ?? '⚽';
}

const LRI = '\u2066';
const PDI = '\u2069';

function isolate(value: number): string {
  return `${LRI}${value}${PDI}`;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

function numericChoices(correct: number, rng: () => number, min: number, max: number): MathChoice[] {
  const values = new Set<number>([correct]);
  const deltas = shuffle(rng, [1, -1, 2, -2, 3, -3, 4, -4, 5]);
  for (const delta of deltas) {
    const value = correct + delta;
    if (value >= min && value <= max && value !== correct) values.add(value);
    if (values.size === 4) break;
  }
  let cursor = min;
  while (values.size < 4 && cursor <= max) {
    values.add(cursor);
    cursor += 1;
  }
  return shuffle(rng, [...values].slice(0, 4)).map((value) => ({
    id: `n:${value}`,
    label: String(value),
  }));
}

function countQuestion(level: number, rng: () => number): MathQuestion {
  const token = pick(rng, COUNTERS);
  const count = integer(rng, 1, token.id === 'ten_rod' ? 4 : 10);
  return {
    itemId: `m:${level}:count:${count}:${token.id}`,
    level,
    kind: 'count',
    prompt: 'כַּמָּה יֵשׁ כָּאן?',
    expression: null,
    countEmoji: token.emoji,
    countIcon: token.id,
    count,
    choices: numericChoices(count, rng, 1, 10),
    correctId: `n:${count}`,
  };
}

function compareQuestion(level: number, rng: () => number): MathQuestion {
  let left = integer(rng, 1, 9);
  let right = integer(rng, 1, 10);
  let guard = 0;
  while (Math.abs(left - right) < 2 && guard < 20) {
    right = integer(rng, 1, 10);
    guard += 1;
  }
  if (Math.abs(left - right) < 2) right = left >= 8 ? left - 2 : left + 2;
  const bigger = Math.max(left, right);
  const smaller = Math.min(left, right);
  const choices = shuffle(rng, [bigger, smaller]).map((value) => ({
    id: `n:${value}`,
    label: String(value),
  }));
  return {
    itemId: `m:${level}:compare:${left}:${right}`,
    level,
    kind: 'compare',
    prompt: 'אֵיזֶה מִסְפָּר יוֹתֵר גָּדוֹל?',
    expression: null,
    choices,
    correctId: `n:${bigger}`,
  };
}

function groupsQuestion(level: number, rng: () => number): MathQuestion {
  let left = integer(rng, 1, 6);
  let right = integer(rng, 1, 6);
  let guard = 0;
  while (Math.abs(left - right) < 2 && guard < 20) {
    right = integer(rng, 1, 6);
    guard += 1;
  }
  if (Math.abs(left - right) < 2) right = left >= 5 ? left - 2 : left + 2;
  const icons = shuffle(rng, COUNTERS);
  const groups = [
    { id: 'g:0', count: left, icon: icons[0]! },
    { id: 'g:1', count: right, icon: icons[1]! },
  ];
  const correct = left > right ? 'g:0' : 'g:1';
  return {
    itemId: `m:${level}:groups:${left}:${right}:${groups[0]!.icon.id}:${groups[1]!.icon.id}`,
    level,
    kind: 'groups',
    prompt: 'אֵיפֹה יֵשׁ יוֹתֵר?',
    expression: null,
    choices: shuffle(rng, groups).map((group) => ({
      id: group.id,
      label: String(group.count),
      cluster: group.icon.emoji.repeat(group.count),
      clusterIcon: group.icon.id,
    })),
    correctId: correct,
  };
}

function addQuestion(level: number, rng: () => number): MathQuestion {
  let a = 1;
  let b = 1;
  if (level <= 3) {
    const sum = integer(rng, 2, 10);
    a = integer(rng, 0, Math.min(9, sum));
    b = sum - a;
  } else if (level === 4) {
    for (let guard = 0; guard < 40; guard += 1) {
      a = integer(rng, 1, 18);
      b = integer(rng, 1, 9);
      if ((a % 10) + (b % 10) < 10 && a + b <= 20) break;
    }
  } else if (level === 5) {
    for (let guard = 0; guard < 40; guard += 1) {
      a = integer(rng, 2, 9);
      b = integer(rng, 2, 9);
      if ((a % 10) + b >= 10 && a + b <= 20) break;
    }
  } else {
    a = integer(rng, 10, 90);
    b = integer(rng, 1, 9);
  }
  const sum = a + b;
  return {
    itemId: `m:${level}:add:${a}:${b}`,
    level,
    kind: 'add',
    prompt: 'כַּמָּה זֶה?',
    expression: `${a} + ${b}`,
    choices: numericChoices(sum, rng, 0, Math.max(12, sum + 4)),
    correctId: `n:${sum}`,
  };
}

function subQuestion(level: number, rng: () => number): MathQuestion {
  let minuend = integer(rng, 2, 10);
  let subtrahend = integer(rng, 1, minuend);
  if (level <= 3) {
    minuend = integer(rng, 2, 10);
    subtrahend = integer(rng, 1, minuend);
  } else if (level === 4) {
    for (let guard = 0; guard < 40; guard += 1) {
      minuend = integer(rng, 2, 20);
      subtrahend = integer(rng, 1, Math.min(9, minuend));
      if ((minuend % 10) >= (subtrahend % 10)) break;
    }
  } else {
    for (let guard = 0; guard < 40; guard += 1) {
      minuend = integer(rng, 11, 20);
      subtrahend = integer(rng, 2, 9);
      if ((minuend % 10) < subtrahend) break;
    }
  }
  const result = minuend - subtrahend;
  return {
    itemId: `m:${level}:sub:${minuend}:${subtrahend}`,
    level,
    kind: 'sub',
    prompt: 'כַּמָּה זֶה?',
    expression: `${minuend} − ${subtrahend}`,
    choices: numericChoices(result, rng, 0, 20),
    correctId: `n:${result}`,
  };
}

function missingQuestion(level: number, rng: () => number): MathQuestion {
  const total = integer(rng, 3, 10);
  const known = integer(rng, 1, total - 1);
  const missing = total - known;
  return {
    itemId: `m:${level}:missing:${known}:${total}`,
    level,
    kind: 'missing',
    prompt: 'אֵיזֶה מִסְפָּר חָסֵר?',
    expression: `${known} + __ = ${total}`,
    choices: numericChoices(missing, rng, 0, 10),
    correctId: `n:${missing}`,
  };
}

function sequenceQuestion(level: number, rng: () => number): MathQuestion {
  const step = level <= 1 ? 1 : rng() < 0.5 ? 1 : 2;
  const start = integer(rng, 1, step === 1 ? (level <= 1 ? 8 : 12) : 6);
  const shown = [start, start + step, start + step * 2];
  const next = start + step * 3;
  return {
    itemId: `m:${level}:sequence:${shown.join('.')}:${next}`,
    level,
    kind: 'sequence',
    prompt: 'מַה הַמִּסְפָּר הַבָּא?',
    expression: null,
    sequence: shown,
    choices: numericChoices(next, rng, 1, 20),
    correctId: `n:${next}`,
  };
}

const STORIES: { op: 'add' | 'sub'; text: (a: number, b: number) => string }[] = [
  {
    op: 'add',
    text: (a, b) => `לְדִינִי יֵשׁ ${isolate(a)} כַּדּוּרִים. הוּא קִבֵּל עוֹד ${isolate(b)}. כַּמָּה יֵשׁ לוֹ?`,
  },
  {
    op: 'add',
    text: (a, b) => `לְדִינִי יֵשׁ ${isolate(a)} כַּדּוּרֵי סַל. הוּא קִבֵּל עוֹד ${isolate(b)}. כַּמָּה יֵשׁ לוֹ?`,
  },
  {
    op: 'sub',
    text: (a, b) => `לְדִינִי הָיוּ ${isolate(a)} כַּדּוּרִים. הוּא בָּעַט ${isolate(b)}. כַּמָּה נִשְׁאֲרוּ?`,
  },
  {
    op: 'sub',
    text: (a, b) => `לְדִינִי הָיוּ ${isolate(a)} מַדְלִיּוֹת. הוּא נָתַן ${isolate(b)}. כַּמָּה נִשְׁאֲרוּ לוֹ?`,
  },
];

function storyQuestion(level: number, rng: () => number): MathQuestion {
  const story = pick(rng, STORIES);
  let a = 1;
  let b = 1;
  let result = 0;
  if (story.op === 'add') {
    result = integer(rng, 4, 10);
    a = integer(rng, 2, result - 1);
    b = result - a;
  } else {
    a = integer(rng, 3, 10);
    b = integer(rng, 1, a - 1);
    result = a - b;
  }
  const index = STORIES.indexOf(story);
  return {
    itemId: `m:${level}:story:${index}:${a}:${b}`,
    level,
    kind: 'story',
    prompt: story.text(a, b),
    expression: story.op === 'add' ? `${a} + ${b}` : `${a} − ${b}`,
    choices: numericChoices(result, rng, 0, 12),
    correctId: `n:${result}`,
  };
}

function fromKind(level: number, kind: MathKind, rng: () => number): MathQuestion {
  switch (kind) {
    case 'count':
      return countQuestion(level, rng);
    case 'compare':
      return compareQuestion(level, rng);
    case 'groups':
      return groupsQuestion(level, rng);
    case 'add':
      return addQuestion(level, rng);
    case 'sub':
      return subQuestion(level, rng);
    case 'missing':
      return missingQuestion(level, rng);
    case 'sequence':
      return sequenceQuestion(level, rng);
    case 'story':
      return storyQuestion(level, rng);
    default:
      return addQuestion(level, rng);
  }
}

const KINDS: Record<number, MathKind[]> = {
  1: ['count', 'groups', 'sequence'],
  2: ['add', 'count'],
  3: ['sub', 'missing', 'add'],
  4: ['add', 'sub', 'compare'],
  5: ['add', 'sub', 'story'],
  6: ['add', 'story', 'sequence'],
};

export function generateMathQuestion(level: number, rng: () => number): MathQuestion {
  const kinds = KINDS[level] ?? KINDS[1]!;
  return fromKind(level, pick(rng, kinds), rng);
}

export function rebuildMath(itemId: string, rng: () => number): MathQuestion | null {
  const parts = itemId.split(':');
  if (parts[0] !== 'm') return null;
  const level = Number(parts[1]);
  const kind = parts[2] as MathKind;
  if (!Number.isFinite(level) || !(kind in { count: 1, compare: 1, groups: 1, add: 1, sub: 1, missing: 1, sequence: 1, story: 1 })) {
    return null;
  }
  if (kind === 'add' || kind === 'sub') {
    const a = Number(parts[3]);
    const b = Number(parts[4]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    const result = kind === 'add' ? a + b : a - b;
    return {
      itemId,
      level,
      kind,
      prompt: 'כַּמָּה זֶה?',
      expression: kind === 'add' ? `${a} + ${b}` : `${a} − ${b}`,
      choices: numericChoices(result, rng, 0, 20),
      correctId: `n:${result}`,
    };
  }
  if (kind === 'missing') {
    const known = Number(parts[3]);
    const total = Number(parts[4]);
    const missing = total - known;
    return {
      itemId,
      level,
      kind,
      prompt: 'אֵיזֶה מִסְפָּר חָסֵר?',
      expression: `${known} + __ = ${total}`,
      choices: numericChoices(missing, rng, 0, 10),
      correctId: `n:${missing}`,
    };
  }
  if (kind === 'count') {
    const count = Number(parts[3]);
    const icon = counterId(parts[4], 'soccer_ball');
    return {
      itemId,
      level,
      kind,
      prompt: 'כַּמָּה יֵשׁ כָּאן?',
      expression: null,
      countEmoji: counterEmoji(icon),
      countIcon: icon,
      count,
      choices: numericChoices(count, rng, 1, 10),
      correctId: `n:${count}`,
    };
  }
  if (kind === 'compare') {
    const left = Number(parts[3]);
    const right = Number(parts[4]);
    const bigger = Math.max(left, right);
    const smaller = Math.min(left, right);
    return {
      itemId,
      level,
      kind,
      prompt: 'אֵיזֶה מִסְפָּר יוֹתֵר גָּדוֹל?',
      expression: null,
      choices: shuffle(rng, [bigger, smaller]).map((value) => ({ id: `n:${value}`, label: String(value) })),
      correctId: `n:${bigger}`,
    };
  }
  if (kind === 'story') {
    const index = Number(parts[3]);
    const a = Number(parts[4]);
    const b = Number(parts[5]);
    const story = STORIES[index];
    if (!story) return null;
    const result = story.op === 'add' ? a + b : a - b;
    return {
      itemId,
      level,
      kind,
      prompt: story.text(a, b),
      expression: story.op === 'add' ? `${a} + ${b}` : `${a} − ${b}`,
      choices: numericChoices(result, rng, 0, 12),
      correctId: `n:${result}`,
    };
  }
  if (kind === 'sequence') {
    const shown = (parts[3] ?? '').split('.').map(Number);
    const next = Number(parts[4]);
    if (shown.some((value) => !Number.isFinite(value)) || !Number.isFinite(next)) return null;
    return {
      itemId,
      level,
      kind,
      prompt: 'מַה הַמִּסְפָּר הַבָּא?',
      expression: null,
      sequence: shown,
      choices: numericChoices(next, rng, 1, 20),
      correctId: `n:${next}`,
    };
  }
  if (kind === 'groups') {
    const left = Number(parts[3]);
    const right = Number(parts[4]);
    const iconA = counterId(parts[5], 'soccer_ball');
    const iconB = counterId(parts[6], 'basketball');
    const correct = left > right ? 'g:0' : 'g:1';
    return {
      itemId,
      level,
      kind,
      prompt: 'אֵיפֹה יֵשׁ יוֹתֵר?',
      expression: null,
      choices: shuffle(rng, [
        { id: 'g:0', label: String(left), cluster: counterEmoji(iconA).repeat(left), clusterIcon: iconA },
        { id: 'g:1', label: String(right), cluster: counterEmoji(iconB).repeat(right), clusterIcon: iconB },
      ]),
      correctId: correct,
    };
  }
  return null;
}
