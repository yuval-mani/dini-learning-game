export type MathKind = 'count' | 'compare' | 'groups' | 'add' | 'sub' | 'missing' | 'sequence' | 'story' | 'sign' | 'skip' | 'pattern' | 'times';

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

const COUNTERS = [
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
  if (level <= 2) {
    const sum = integer(rng, 2, 10);
    a = integer(rng, 0, Math.min(9, sum));
    b = sum - a;
  } else if (level <= 4) {
    const sum = integer(rng, 6, 20);
    a = integer(rng, 1, sum - 1);
    b = sum - a;
  } else {
    a = integer(rng, 10, 60);
    b = integer(rng, 10, Math.max(10, 100 - a));
    if (a + b > 100) b = 100 - a;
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
  const cap = level <= 2 ? 10 : level <= 4 ? 20 : 100;
  const minuend = integer(rng, 2, cap);
  const subtrahend = integer(rng, 1, minuend);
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
  const cap = level >= 6 ? 40 : level >= 5 ? 20 : 10;
  if (story.op === 'add') {
    result = integer(rng, 3, cap);
    a = integer(rng, 1, result - 1);
    b = result - a;
  } else {
    a = integer(rng, 3, cap);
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

function signQuestion(level: number, rng: () => number): MathQuestion {
  const max = level >= 5 ? 50 : 20;
  const left = integer(rng, 0, max);
  const right = rng() < 0.25 ? left : integer(rng, 0, max);
  const sign = left < right ? 'lt' : left > right ? 'gt' : 'eq';
  const choices = shuffle(rng, [
    { id: 's:lt', label: '<' },
    { id: 's:gt', label: '>' },
    { id: 's:eq', label: '=' },
  ]);
  return {
    itemId: `m:${level}:sign:${left}:${right}`,
    level,
    kind: 'sign',
    prompt: 'אֵיזֶה סִימָן נָכוֹן?',
    expression: `${left} □ ${right}`,
    choices,
    correctId: `s:${sign}`,
  };
}

function skipQuestion(level: number, rng: () => number): MathQuestion {
  const steps = level >= 5 ? [2, 5, 10] : [2, 5];
  const step = pick(rng, steps);
  const start = step === 10 ? integer(rng, 1, 4) * 10 : step === 5 ? integer(rng, 0, 6) * 5 : integer(rng, 0, 10);
  const shown = [start, start + step, start + step * 2];
  const next = start + step * 3;
  return {
    itemId: `m:${level}:skip:${shown.join('.')}:${next}`,
    level,
    kind: 'skip',
    prompt: 'סוֹפְרִים בִּקְפִיצוֹת. מַה הַבָּא?',
    expression: null,
    sequence: shown,
    choices: numericChoices(next, rng, 0, Math.max(30, next + 5)),
    correctId: `n:${next}`,
  };
}

function patternQuestion(level: number, rng: () => number): MathQuestion {
  let shown: number[];
  let next: number;
  if (rng() < 0.5) {
    const start = integer(rng, 1, 5);
    shown = [start, start * 2, start * 4];
    next = start * 8;
  } else {
    const left = integer(rng, 1, 8);
    let right = integer(rng, 1, 8);
    if (right === left) right = left === 8 ? 1 : left + 1;
    shown = [left, right, left];
    next = right;
  }
  return {
    itemId: `m:${level}:pattern:${shown.join('.')}:${next}`,
    level,
    kind: 'pattern',
    prompt: 'מַה הַבָּא בַּדֶּגֶם?',
    expression: null,
    sequence: shown,
    choices: numericChoices(next, rng, 0, Math.max(12, next + 4)),
    correctId: `n:${next}`,
  };
}

function timesQuestion(level: number, rng: () => number): MathQuestion {
  const pairs: [number, number][] = [[2, 2], [2, 3], [2, 4], [2, 5], [3, 2], [3, 3], [4, 2], [5, 2], [5, 3], [10, 2]];
  const [groups, size] = pick(rng, pairs);
  const product = groups * size;
  return {
    itemId: `m:${level}:times:${groups}:${size}`,
    level,
    kind: 'times',
    prompt: `יֵשׁ ${isolate(groups)} קְבוּצוֹת שֶׁל ${isolate(size)}. כַּמָּה יֵשׁ?`,
    expression: `${groups} × ${size}`,
    choices: numericChoices(product, rng, 0, 30),
    correctId: `n:${product}`,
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
    case 'sign':
      return signQuestion(level, rng);
    case 'skip':
      return skipQuestion(level, rng);
    case 'pattern':
      return patternQuestion(level, rng);
    case 'times':
      return timesQuestion(level, rng);
  }
}

const KINDS: Record<number, MathKind[]> = {
  1: ['count', 'groups', 'sequence', 'compare'],
  2: ['add', 'sub', 'missing', 'count'],
  3: ['add', 'sub', 'missing', 'compare'],
  4: ['add', 'sub', 'sign', 'skip', 'compare'],
  5: ['add', 'sub', 'story', 'skip', 'pattern', 'missing'],
  6: ['add', 'sub', 'story', 'times', 'pattern', 'skip'],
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
  const known: Record<string, number> = { count: 1, compare: 1, groups: 1, add: 1, sub: 1, missing: 1, sequence: 1, story: 1, sign: 1, skip: 1, pattern: 1, times: 1 };
  if (!Number.isFinite(level) || !(kind in known)) {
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
  if (kind === 'sign') {
    const left = Number(parts[3]);
    const right = Number(parts[4]);
    const sign = left < right ? 'lt' : left > right ? 'gt' : 'eq';
    return {
      itemId,
      level,
      kind,
      prompt: 'אֵיזֶה סִימָן נָכוֹן?',
      expression: `${left} □ ${right}`,
      choices: shuffle(rng, [
        { id: 's:lt', label: '<' },
        { id: 's:gt', label: '>' },
        { id: 's:eq', label: '=' },
      ]),
      correctId: `s:${sign}`,
    };
  }
  if (kind === 'skip' || kind === 'pattern') {
    const shown = (parts[3] ?? '').split('.').map(Number);
    const next = Number(parts[4]);
    if (shown.some((value) => !Number.isFinite(value)) || !Number.isFinite(next)) return null;
    return {
      itemId,
      level,
      kind,
      prompt: kind === 'skip' ? 'סוֹפְרִים בִּקְפִיצוֹת. מַה הַבָּא?' : 'מַה הַבָּא בַּדֶּגֶם?',
      expression: null,
      sequence: shown,
      choices: numericChoices(next, rng, 0, Math.max(20, next + 5)),
      correctId: `n:${next}`,
    };
  }
  if (kind === 'times') {
    const groups = Number(parts[3]);
    const size = Number(parts[4]);
    if (!Number.isFinite(groups) || !Number.isFinite(size)) return null;
    const product = groups * size;
    return {
      itemId,
      level,
      kind,
      prompt: `יֵשׁ ${isolate(groups)} קְבוּצוֹת שֶׁל ${isolate(size)}. כַּמָּה יֵשׁ?`,
      expression: `${groups} × ${size}`,
      choices: numericChoices(product, rng, 0, 30),
      correctId: `n:${product}`,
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
