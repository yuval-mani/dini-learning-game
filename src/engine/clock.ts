/**
 * Reading an analog clock, 12-hour time. A question is fully described by its item id
 * (`ck:<grade>:<level>:<shift>:<hour>:<minute>`): the clock shows hour:minute, and the
 * answer is that time moved by `shift` minutes (0 means "what time is it?").
 */

export type ClockQuestion = {
  itemId: string;
  level: number;
  hour: number;
  minute: number;
  shift: number;
  prompt: string;
  say: string;
  choices: { id: string; label: string; speakText: string }[];
  correctId: string;
};

const HOURS = ['', 'אַחַת', 'שְׁתַּיִם', 'שָׁלוֹשׁ', 'אַרְבַּע', 'חָמֵשׁ', 'שֵׁשׁ', 'שֶׁבַע', 'שְׁמוֹנֶה', 'תֵּשַׁע', 'עֶשֶׂר', 'אַחַת עֶשְׂרֵה', 'שְׁתֵּים עֶשְׂרֵה'];
const MINUTES: Record<number, string> = {
  5: 'חָמֵשׁ',
  10: 'עֶשֶׂר',
  20: 'עֶשְׂרִים',
  25: 'עֶשְׂרִים וְחָמֵשׁ',
  35: 'שְׁלוֹשִׁים וְחָמֵשׁ',
  40: 'אַרְבָּעִים',
  50: 'חֲמִשִּׁים',
  55: 'חֲמִשִּׁים וְחָמֵשׁ',
};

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

/** Hour on a 12-hour dial: 0 and 12 are both 12. */
export function wrapHour(hour: number): number {
  const value = ((hour - 1) % 12 + 12) % 12 + 1;
  return value;
}

export function addMinutes(hour: number, minute: number, delta: number): { hour: number; minute: number } {
  const total = (((hour % 12) * 60 + minute + delta) % 720 + 720) % 720;
  return { hour: wrapHour(Math.floor(total / 60) || 12), minute: total % 60 };
}

/** 12-hour digital label: 3:05, 12:30. */
export function label(hour: number, minute: number): string {
  return `${wrapHour(hour)}:${String(minute).padStart(2, '0')}`;
}

/** How a Hebrew speaker says the time: שָׁלוֹשׁ וָחֵצִי, רֶבַע לְאַרְבַּע, שָׁלוֹשׁ וְעֶשְׂרִים. */
export function sayTime(hour: number, minute: number): string {
  const h = HOURS[wrapHour(hour)]!;
  if (minute === 0) return h;
  if (minute === 15) return `${h} וָרֶבַע`;
  if (minute === 30) return `${h} וָחֵצִי`;
  if (minute === 45) {
    const next = HOURS[wrapHour(hour + 1)]!;
    // לְ becomes לִ before a shva: רֶבַע לִשְׁתַּיִם, רֶבַע לִשְׁמוֹנֶה.
    return `רֶבַע ${next.includes('\u05B0') && [...next].indexOf('\u05B0') <= 2 ? 'לִ' : 'לְ'}${next}`;
  }
  const words = MINUTES[minute];
  if (words) return minute < 30 ? `${h} וְ${words}` : `${h} ${words}`;
  return `${h} ${minute}`;
}

/** Hand angles in degrees, clockwise from 12. The hour hand moves with the minutes. */
export function handAngles(hour: number, minute: number): { hour: number; minute: number } {
  return { hour: ((hour % 12) + minute / 60) * 30, minute: minute * 6 };
}

const SHIFT_PROMPTS: Record<number, string> = {
  0: 'מָה הַשָּׁעָה?',
  60: 'מָה תִּהְיֶה הַשָּׁעָה בְּעוֹד שָׁעָה?',
  30: 'מָה תִּהְיֶה הַשָּׁעָה בְּעוֹד חֲצִי שָׁעָה?',
  15: 'מָה תִּהְיֶה הַשָּׁעָה בְּעוֹד רֶבַע שָׁעָה?',
  [-60]: 'מָה הָיְתָה הַשָּׁעָה לִפְנֵי שָׁעָה?',
};

/** The slips children make: reading the hands the other way round, the next hour at half past, an hour off. */
function slips(hour: number, minute: number, answer: { hour: number; minute: number }, shift: number): { hour: number; minute: number }[] {
  const swapHour = Math.round(minute / 5) || 12;
  const swapMinute = (hour % 12) * 5;
  const out = [
    { hour: swapHour, minute: swapMinute },
    { hour: answer.hour + 1, minute: answer.minute },
    { hour: answer.hour - 1, minute: answer.minute },
    { hour: answer.hour, minute: (answer.minute + 30) % 60 },
    { hour: answer.hour, minute: (answer.minute + 15) % 60 },
  ];
  if (shift !== 0) out.unshift({ hour, minute });
  return out;
}

export function buildClock(grade: number, level: number, shift: number, hour: number, minute: number, rng: () => number): ClockQuestion | null {
  if (!(shift in SHIFT_PROMPTS) || hour < 1 || hour > 12 || minute < 0 || minute > 59) return null;
  const answer = addMinutes(hour, minute, shift);
  const values: { hour: number; minute: number }[] = [answer];
  for (const slip of slips(hour, minute, answer, shift)) {
    if (values.length >= 4) break;
    const next = { hour: wrapHour(slip.hour), minute: slip.minute };
    if (values.some((value) => label(value.hour, value.minute) === label(next.hour, next.minute))) continue;
    values.push(next);
  }
  const choices = shuffle(rng, values).map((value) => ({
    id: `t:${label(value.hour, value.minute)}`,
    label: label(value.hour, value.minute),
    speakText: sayTime(value.hour, value.minute),
  }));
  const prompt = SHIFT_PROMPTS[shift]!;
  return {
    itemId: `ck:${grade}:${level}:${shift}:${hour}:${minute}`,
    level,
    hour,
    minute,
    shift,
    prompt,
    say: prompt,
    choices,
    correctId: `t:${label(answer.hour, answer.minute)}`,
  };
}

type Plan = { minutes: readonly number[]; shifts: readonly number[] };

/** Each grade has six steps: which minutes the clock shows, and whether to move the time. */
const PLAN: Record<number, Record<number, Plan>> = {
  1: {
    1: { minutes: [0], shifts: [0] },
    2: { minutes: [0], shifts: [0] },
    3: { minutes: [30], shifts: [0] },
    4: { minutes: [0, 30], shifts: [0] },
    5: { minutes: [15, 45], shifts: [0] },
    6: { minutes: [0, 15, 30, 45], shifts: [0, 0, 60] },
  },
  2: {
    1: { minutes: [0, 15, 30, 45], shifts: [0] },
    2: { minutes: [5, 10, 20, 25, 35, 40, 50, 55], shifts: [0] },
    3: { minutes: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], shifts: [0] },
    4: { minutes: [0, 15, 30, 45], shifts: [60, -60] },
    5: { minutes: [0, 15, 30, 45], shifts: [30, 15] },
    6: { minutes: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], shifts: [60, 30, 15, -60] },
  },
};

export const CLOCK_GRADES = Object.keys(PLAN).map(Number);

export function generateClock(grade: number, level: number, rng: () => number): ClockQuestion {
  const plan = (PLAN[grade] ?? PLAN[1]!)[Math.min(6, Math.max(1, level))]!;
  const question = buildClock(grade, level, pick(rng, plan.shifts), integer(rng, 1, 12), pick(rng, plan.minutes), rng);
  return question ?? buildClock(grade, level, 0, 3, 0, rng)!;
}

export function rebuildClock(itemId: string, rng: () => number): ClockQuestion | null {
  const [tag, grade, level, shift, hour, minute] = itemId.split(':').map((part, index) => (index === 0 ? part : Number(part)));
  if (tag !== 'ck') return null;
  return buildClock(grade as number, level as number, shift as number, hour as number, minute as number, rng);
}
