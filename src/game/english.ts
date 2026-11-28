import englishData from '../content/english.json' with { type: 'json' };
import { hasWordArt, wordsConflict } from '../content/pictures.ts';
import { nearby, pickFrom, questionId, shuffle, type BuildCtx, type Choice, type Question, type Word } from './build.ts';

/**
 * First English words. Every word reuses a picture that already exists for a Hebrew word,
 * so no new art is needed. Item ids: `en<kind>:<grade>:<word>` with kind
 *   r  read the English word (also heard), pick the picture
 *   l  only hear the word, pick the picture
 *   p  see the picture, pick the English word
 *   h  see the Hebrew word, pick the English word (grade ב׳)
 */

export type EnglishWord = { id: string; art: string; level: number; difficulty?: number };

export const englishWords = (englishData as EnglishWord[])
  .filter((word) => hasWordArt(word.art))
  .map((word) => ({ ...word, difficulty: (word.level - 1) / 5 }));

type Kind = 'r' | 'l' | 'p' | 'h';

function hebrew(word: EnglishWord, ctx: BuildCtx): Word | undefined {
  return ctx.words.find((item) => item.id === word.art);
}

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const keep = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length]!;
}

/** Wrong options: pictures that cannot be mistaken for the answer; for word choices, words that look alike. */
function others(target: EnglishWord, grade: number, ctx: BuildCtx, byLook: boolean): EnglishWord[] {
  const category = hebrew(target, ctx)?.category;
  const maxLevel = grade >= 2 ? 6 : 3;
  const pool = englishWords.filter((word) => word.id !== target.id && word.level <= maxLevel && !wordsConflict(word.art, target.art));
  const ranked = pool
    .map((word) => ({
      word,
      score: (byLook ? distance(word.id, target.id) : 0) + (hebrew(word, ctx)?.category === category ? 3 : 0) + ctx.rng() * (byLook ? 1 : 10),
    }))
    .sort((a, b) => a.score - b.score);
  const picked: EnglishWord[] = [];
  for (const { word } of ranked) {
    if (picked.length >= 3) break;
    if (picked.some((item) => wordsConflict(item.art, word.art))) continue;
    picked.push(word);
  }
  return picked;
}

function pictureChoice(word: EnglishWord): Choice {
  return { id: word.id, imageId: word.art, speakText: word.id, speakLang: 'en' };
}

function wordChoice(word: EnglishWord): Choice {
  return { id: word.id, label: word.id, speakText: word.id, speakLang: 'en' };
}

const PROMPTS: Record<Kind, string> = {
  r: 'אֵיזוֹ תְּמוּנָה מַתְאִימָה לַמִּלָּה?',
  l: 'מָה שָׁמַעְתָּ?',
  p: 'אֵיךְ אוֹמְרִים אֶת זֶה בְּאַנְגְּלִית?',
  h: 'אֵיךְ אוֹמְרִים אֶת זֶה בְּאַנְגְּלִית?',
};

export function englishQuestion(kind: Kind, target: EnglishWord, grade: number, ctx: BuildCtx): Question {
  const pictures = kind === 'r' || kind === 'l';
  const wrong = others(target, grade, ctx, !pictures);
  const choices = shuffle(ctx.rng, [target, ...wrong.slice(0, grade >= 2 || !pictures ? 3 : 2)]).map(pictures ? pictureChoice : wordChoice);
  const itemId = `en${kind}:${grade}:${target.id}`;
  const prompt = PROMPTS[kind];
  const he = hebrew(target, ctx);
  const hearing = kind === 'l' && ctx.soundOn;
  const stimulus: Question['stimulus'] =
    kind === 'p'
      ? { type: 'picture', imageId: target.art }
      : kind === 'h'
        ? { type: 'word', text: he?.word ?? target.id }
        : hearing
          ? { type: 'syllable', text: target.id, hidden: true }
          : { type: 'word', text: target.id, plain: true, lang: 'en' };
  const speak: Question['speak'] = [{ text: prompt }];
  if (kind === 'r' || kind === 'l') speak.push({ text: target.id, lang: 'en' });
  if (kind === 'h' && he) speak.push({ text: he.word, audioId: he.id });
  return {
    id: questionId(itemId, choices),
    world: 'english',
    level: target.level,
    itemId,
    prompt,
    speak,
    stimulus,
    choices,
    correctId: target.id,
    choiceMode: pictures ? 'image' : 'latin',
  };
}

/** Grade א׳ meets the first 48 words by sight and sound; grade ב׳ adds the rest, and Hebrew to English. */
const MENU: Record<number, Record<number, Kind[]>> = {
  1: { 1: ['r'], 2: ['r', 'l'], 3: ['r', 'l', 'p'], 4: ['l', 'p'], 5: ['r', 'p', 'l'], 6: ['p', 'l'] },
  2: { 1: ['r', 'p'], 2: ['l', 'p'], 3: ['p', 'h'], 4: ['r', 'p', 'h'], 5: ['l', 'p', 'h'], 6: ['p', 'h'] },
};

export function englishActivity(grade: number, level: number, ctx: BuildCtx): Question {
  const menu = (MENU[grade] ?? MENU[1]!)[Math.min(6, Math.max(1, level))]!;
  const kind = menu[Math.floor(ctx.rng() * menu.length)]!;
  // Grade א׳ spreads its six steps over word levels 1-3; grade ב׳ over 1-6.
  const wordLevel = grade >= 2 ? level : Math.ceil(level / 2);
  const pool = nearby(englishWords.filter((word) => word.level <= (grade >= 2 ? 6 : 3)), wordLevel);
  const target = pickFrom(pool, ctx, [`en${kind}:${grade}:`]);
  return { ...englishQuestion(kind, target, grade, ctx), level };
}

export function rebuildEnglish(itemId: string, ctx: BuildCtx): Question | null {
  const match = itemId.match(/^en([rlph]):(\d):([a-z ]+)$/);
  if (!match) return null;
  const target = englishWords.find((word) => word.id === match[3]);
  return target ? englishQuestion(match[1] as Kind, target, Number(match[2]), ctx) : null;
}
