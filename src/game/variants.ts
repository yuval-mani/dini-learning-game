import { sentences, type Sentence } from '../content/sentences.ts';
import { consonantLetter } from '../content/hebrew.ts';
import { hasWordArt, picturesConfusable } from '../content/pictures.ts';
import type { BuildCtx, Choice, Question, Syllable, Word } from './build.ts';

const VOWELS = ['\u05B8', '\u05B7', '\u05B6', '\u05B5', '\u05B4', '\u05B9', '\u05BB', '\u05B0'];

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

function sample<T>(rng: () => number, items: readonly T[], count: number): T[] {
  return shuffle(rng, items).slice(0, count);
}

function questionId(itemId: string, choices: Choice[]): string {
  return `${itemId}:${choices.map((choice) => choice.id).join('~')}`;
}

function seen(ctx: BuildCtx, itemId: string): boolean {
  return (ctx.avoidIds ?? []).includes(itemId);
}

function graphemes(text: string): { letter: string; marks: string; text: string }[] {
  const out: { letter: string; marks: string; text: string }[] = [];
  for (const ch of text) {
    if (/[\u05D0-\u05EA]/.test(ch)) out.push({ letter: ch, marks: '', text: ch });
    else if (out.length) {
      const last = out[out.length - 1]!;
      last.marks += ch;
      last.text += ch;
    }
  }
  return out;
}

function editDistance(left: string, right: string): number {
  const rows = Array.from({ length: left.length + 1 }, (_, index) => [index]);
  for (let col = 1; col <= right.length; col += 1) rows[0]!.push(col);
  for (let row = 1; row <= left.length; row += 1) {
    for (let col = 1; col <= right.length; col += 1) {
      const cost = left[row - 1] === right[col - 1] ? 0 : 1;
      rows[row]!.push(Math.min(
        rows[row - 1]![col]! + 1,
        rows[row]![col - 1]! + 1,
        rows[row - 1]![col - 1]! + cost,
      ));
    }
  }
  return rows[left.length]![right.length]!;
}

export function sameLetterFamily(correct: string): string[] {
  const letter = consonantLetter(correct);
  if (!letter) return [correct];
  const marks = [...correct].filter((ch) => /[\u0591-\u05C7]/.test(ch));
  const extra = marks.filter((mark) => mark === '\u05BC' || mark === '\u05C1' || mark === '\u05C2').join('');
  const family = new Set<string>([correct]);
  for (const vowel of VOWELS) family.add(`${letter}${vowel}${extra}`);
  return [...family];
}

export function sameLetterChoices(correct: string, ctx: BuildCtx): string[] {
  const letter = consonantLetter(correct);
  const pool = new Set<string>();
  for (const item of ctx.syllables) {
    if (consonantLetter(item.text) === letter && item.text !== correct) pool.add(item.text);
  }
  for (const word of ctx.words) {
    for (const part of word.syllables) {
      if (consonantLetter(part) === letter && part !== correct) pool.add(part);
    }
  }
  for (const option of sameLetterFamily(correct)) {
    if (option !== correct) pool.add(option);
  }
  return [correct, ...sample(ctx.rng, [...pool], 3)];
}

function textQuestion(
  word: Word,
  itemId: string,
  prompt: string,
  promptAudio: string,
  choices: Choice[],
  correctId: string,
  stimulus: Question['stimulus'],
  activity: string,
  level: number,
): Question {
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level,
    itemId,
    prompt,
    speak: [{ text: prompt, audioId: promptAudio }, { text: word.word, audioId: word.id }],
    stimulus,
    choices,
    correctId,
    choiceMode: 'text',
    activity,
  };
}

function poolWords(ctx: BuildCtx, level: number, prefix: string): Word[] {
  const near = ctx.words.filter((word) => Math.abs(word.level - level) <= 1);
  const fresh = (near.length ? near : ctx.words).filter((word) => !seen(ctx, `${prefix}${word.id}`));
  return fresh.length ? fresh : (near.length ? near : [...ctx.words]);
}

function pickWord(ctx: BuildCtx, level: number, prefix: string, pred?: (word: Word) => boolean): Word | null {
  const pool = poolWords(ctx, level, prefix).filter((word) => !pred || pred(word));
  if (pool.length === 0) return null;
  return pool[Math.floor(ctx.rng() * pool.length)] ?? null;
}

function labelChoices(correct: Word, others: Word[]): Choice[] {
  const unique = new Map<string, Word>();
  for (const word of [correct, ...others]) {
    if (!unique.has(word.word)) unique.set(word.word, word);
  }
  return [...unique.values()].slice(0, 4).map((word) => ({
    id: word.id,
    label: word.word,
    speakText: word.word,
    audioId: word.id,
  }));
}

function hearWord(ctx: BuildCtx, level: number): Question | null {
  const word = pickWord(ctx, level, 'wh:', (item) => ctx.soundOn || hasWordArt(item.id));
  if (!word) return null;
  const ranked = [...(word.hardDistractors ?? [])]
    .map((item) => ctx.words.find((candidate) => candidate.id === item.id))
    .filter((item): item is Word => Boolean(item && item.word !== word.word));
  const similar = ctx.words.filter((item) => item.id !== word.id && item.word !== word.word && editDistance(item.plain, word.plain) === 1);
  const sameStart = ctx.words.filter((item) => item.id !== word.id && item.plain[0] === word.plain[0] && item.word !== word.word);
  const picked: Word[] = [];
  for (const candidate of [...ranked, ...shuffle(ctx.rng, similar), ...shuffle(ctx.rng, sameStart)]) {
    if (picked.length >= 3) break;
    if (!picked.some((item) => item.word === candidate.word)) picked.push(candidate);
  }
  const choices = shuffle(ctx.rng, labelChoices(word, picked));
  if (!choices.some((choice) => choice.id === word.id) || choices.length < 2) return null;
  const itemId = `wh:${word.id}`;
  return textQuestion(
    word,
    itemId,
    ctx.soundOn ? 'אֵיזוֹ מִלָּה שָׁמַעְתָּ?' : 'אֵיזוֹ מִלָּה מַתְאִימָה לַתְּמוּנָה?',
    'prompt-hear-word',
    choices,
    word.id,
    ctx.soundOn || !hasWordArt(word.id)
      ? { type: 'syllable', text: word.word, hidden: true }
      : { type: 'word', text: '', imageId: word.id },
    'word-hear',
    level,
  );
}

function missingLetter(ctx: BuildCtx, level: number): Question | null {
  const word = pickWord(ctx, level, 'wl:', (item) => graphemes(item.word).length >= 2);
  if (!word) return null;
  const parts = graphemes(word.word);
  const index = Math.floor(ctx.rng() * parts.length);
  const correct = parts[index]!;
  const shown = parts.map((part, partIndex) => (partIndex === index ? '□' : part.text)).join('');
  const distractors = new Set<string>();
  for (const other of shuffle(ctx.rng, ctx.words)) {
    for (const part of graphemes(other.word)) {
      if (part.text !== correct.text) distractors.add(part.text);
      if (distractors.size >= 3) break;
    }
    if (distractors.size >= 3) break;
  }
  const labels = [correct.text, ...[...distractors].slice(0, 3)];
  const choices = shuffle(ctx.rng, labels).map((label) => ({ id: label, label, speakText: label }));
  const itemId = `wl:${word.id}:${index}`;
  return {
    ...textQuestion(word, itemId, 'אֵיזוֹ אוֹת חֲסֵרָה?', 'prompt-missing-letter', choices, correct.text, {
      type: 'word',
      text: shown,
      imageId: hasWordArt(word.id) ? word.id : undefined,
    }, 'word-missing-letter', level),
    speak: [
      { text: 'אֵיזוֹ אוֹת חֲסֵרָה?', audioId: 'prompt-missing-letter' },
      { text: word.word, audioId: word.id },
    ],
  };
}

function missingNiqqud(ctx: BuildCtx, level: number): Question | null {
  const word = pickWord(ctx, level, 'wn:', (item) => graphemes(item.word).some((part) => part.marks.length > 0));
  if (!word) return null;
  const parts = graphemes(word.word);
  const indexes = parts.map((part, index) => (part.marks.length > 0 ? index : -1)).filter((index) => index >= 0);
  const index = indexes[Math.floor(ctx.rng() * indexes.length)] ?? 0;
  const correct = parts[index]!;
  const family = sameLetterFamily(correct.text).filter((option) => option !== correct.text);
  const options = [correct.text, ...sample(ctx.rng, family, 3)];
  const shown = parts.map((part, partIndex) => (partIndex === index ? part.letter : part.text)).join('');
  const choices = shuffle(ctx.rng, options).map((label) => ({ id: label, label, speakText: label }));
  return textQuestion(word, `wn:${word.id}:${index}`, 'אֵיזֶה נִיקּוּד חָסֵר?', 'prompt-missing-niqqud', choices, correct.text, {
    type: 'word',
    text: shown,
    imageId: hasWordArt(word.id) ? word.id : undefined,
  }, 'word-missing-niqqud', level);
}

function buildTiles(ctx: BuildCtx, level: number): Question | null {
  const word = pickWord(ctx, level, 'wb:', (item) => item.syllables.length >= 2);
  if (!word) return null;
  const correct = word.syllables.join('');
  const swapped = [...word.syllables].reverse().join('');
  const family = sameLetterFamily(word.syllables[0] ?? correct);
  const alt = family.find((option) => option !== word.syllables[0]) ?? word.syllables[0]!;
  const replaced = [alt, ...word.syllables.slice(1)].join('');
  const another = family.filter((option) => option !== word.syllables[0] && option !== alt)[0] ?? alt;
  const labels = [...new Set([correct, swapped, replaced, [word.syllables[0], another].join('')])].slice(0, 4);
  if (labels.length < 2 || !labels.includes(correct)) return null;
  const choices = shuffle(ctx.rng, labels).map((label) => ({ id: label, label, speakText: label }));
  return textQuestion(word, `wb:${word.id}`, 'בְּנֵה אֶת הַמִּלָּה מֵהַהֲבָרוֹת', 'prompt-build-word', choices, correct, {
    type: 'tiles',
    parts: shuffle(ctx.rng, word.syllables),
    imageId: hasWordArt(word.id) ? word.id : undefined,
  }, 'word-build', level);
}

function edgeLetter(ctx: BuildCtx, level: number, edge: 'first' | 'last'): Question | null {
  const word = pickWord(ctx, level, edge === 'first' ? 'wf:' : 'wz:', (item) => graphemes(item.word).length >= 2);
  if (!word) return null;
  const parts = graphemes(word.word);
  const correct = edge === 'first' ? parts[0]! : parts[parts.length - 1]!;
  const pool = new Set<string>();
  for (const other of ctx.words) {
    const otherParts = graphemes(other.word);
    const grapheme = edge === 'first' ? otherParts[0] : otherParts[otherParts.length - 1];
    if (grapheme && grapheme.text !== correct.text) pool.add(grapheme.text);
  }
  const choices = shuffle(ctx.rng, [correct.text, ...sample(ctx.rng, [...pool], 3)]).map((label) => ({
    id: label,
    label,
    speakText: label,
  }));
  const prompt = edge === 'first' ? 'מַה הָאוֹת הָרִאשׁוֹנָה?' : 'מַה הָאוֹת הָאַחֲרוֹנָה?';
  return textQuestion(
    word,
    `${edge === 'first' ? 'wf' : 'wz'}:${word.id}`,
    prompt,
    edge === 'first' ? 'prompt-first-letter' : 'prompt-last-letter',
    choices,
    correct.text,
    { type: 'word', text: word.word, imageId: hasWordArt(word.id) ? word.id : undefined },
    edge === 'first' ? 'word-first-letter' : 'word-last-letter',
    level,
  );
}

function rhymeKey(word: Word): string {
  const last = word.syllables[word.syllables.length - 1] ?? word.plain;
  return last.replace(/[\u0591-\u05C7]/g, '');
}

function rhymeQuestion(ctx: BuildCtx, level: number): Question | null {
  const word = pickWord(ctx, level, 'wr:');
  if (!word) return null;
  const key = rhymeKey(word);
  const rhymes = ctx.words.filter((item) => item.id !== word.id && item.word !== word.word && rhymeKey(item) === key);
  if (rhymes.length === 0) return null;
  const partner = rhymes[Math.floor(ctx.rng() * rhymes.length)]!;
  const fillers = shuffle(ctx.rng, ctx.words.filter((item) => item.id !== word.id && item.id !== partner.id && rhymeKey(item) !== key));
  const choices = shuffle(ctx.rng, labelChoices(partner, fillers.slice(0, 3)));
  return textQuestion(word, `wr:${word.id}`, 'מַה מִתְחָרֵז עִם הַמִּלָּה?', 'prompt-rhyme', choices, partner.id, {
    type: 'word',
    text: word.word,
    imageId: hasWordArt(word.id) ? word.id : undefined,
  }, 'word-rhyme', level);
}

function sentencePool(level: number): Sentence[] {
  const near = sentences.filter((item) => Math.abs(item.level - level) <= 1);
  return near.length ? near : sentences;
}

function sentencePicture(ctx: BuildCtx, level: number, picture: (word: Word) => Question): Question | null {
  const ready = sentencePool(level).filter((item) => item.imageId && hasWordArt(item.imageId) && !seen(ctx, `sp:${item.id}`));
  const sentence = ready[Math.floor(ctx.rng() * ready.length)];
  if (!sentence?.imageId) return pictureFallback(ctx, level, picture);
  const target = ctx.words.find((word) => word.id === sentence.imageId);
  if (!target) return null;
  const distractors = shuffle(ctx.rng, ctx.words.filter((word) => (
    hasWordArt(word.id) && word.id !== target.id && !picturesConfusable(word.id, target.id)
  ))).slice(0, 3);
  if (distractors.length < 3) return null;
  const choices = shuffle(ctx.rng, [target, ...distractors]).map((word) => ({
    id: word.id,
    imageId: word.id,
    speakText: word.word,
    audioId: word.id,
  }));
  const itemId = `sp:${sentence.id}`;
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level,
    itemId,
    prompt: 'אֵיזוֹ תְּמוּנָה מַתְאִימָה לַמִּשְׁפָּט?',
    speak: [{ text: sentence.text, audioId: itemId }],
    stimulus: { type: 'story', text: sentence.text, expression: null },
    choices,
    correctId: target.id,
    choiceMode: 'image',
    activity: 'sentence-picture',
  };
}

function sentenceBlank(ctx: BuildCtx, level: number): Question | null {
  const list = sentencePool(level).filter((item) => item.words.length >= 3 && !seen(ctx, `sb:${item.id}`));
  const sentence = list[Math.floor(ctx.rng() * list.length)];
  if (!sentence) return null;
  const index = Math.min(sentence.words.length - 1, 1 + Math.floor(ctx.rng() * (sentence.words.length - 1)));
  const correct = sentence.words[index]!;
  const bank = sentences.flatMap((item) => item.words).filter((word) => word !== correct);
  const choices = shuffle(ctx.rng, [correct, ...sample(ctx.rng, [...new Set(bank)], 3)]).map((label) => ({
    id: label,
    label,
    speakText: label,
  }));
  const shown = sentence.words.map((word, wordIndex) => (wordIndex === index ? '______' : word)).join(' ');
  const itemId = `sb:${sentence.id}:${index}`;
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level,
    itemId,
    prompt: 'אֵיזוֹ מִלָּה חֲסֵרָה?',
    speak: [{ text: `${sentence.text}`, audioId: itemId }],
    stimulus: { type: 'story', text: shown, expression: null },
    choices,
    correctId: correct,
    choiceMode: 'text',
    activity: 'sentence-blank',
  };
}

function sentenceOrder(ctx: BuildCtx, level: number): Question | null {
  const list = sentencePool(level).filter((item) => item.words.length >= 3 && item.words.length <= 4 && !seen(ctx, `so:${item.id}`));
  const sentence = list[Math.floor(ctx.rng() * list.length)];
  if (!sentence) return null;
  const correct = sentence.words.join(' ');
  const orders = new Set<string>([correct]);
  let guard = 0;
  while (orders.size < 4 && guard < 20) {
    orders.add(shuffle(ctx.rng, sentence.words).join(' '));
    guard += 1;
  }
  if (orders.size < 2) return null;
  const choices = shuffle(ctx.rng, [...orders]).map((label) => ({ id: label, label, speakText: label }));
  const itemId = `so:${sentence.id}`;
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level,
    itemId,
    prompt: 'סַדֵּר אֶת הַמִּלִּים',
    speak: [{ text: sentence.text, audioId: itemId }],
    stimulus: { type: 'tiles', parts: shuffle(ctx.rng, sentence.words) },
    choices,
    correctId: correct,
    choiceMode: 'text',
    activity: 'sentence-order',
  };
}

function sentenceYesNo(ctx: BuildCtx, level: number): Question | null {
  const list = sentencePool(level).filter((item) => !seen(ctx, `sy:${item.id}`));
  const sentence = list[Math.floor(ctx.rng() * list.length)];
  if (!sentence) return null;
  const choices = shuffle(ctx.rng, [
    { id: 'yes', label: 'כֵּן', speakText: 'כֵּן' },
    { id: 'no', label: 'לֹא', speakText: 'לֹא' },
  ]);
  const itemId = `sy:${sentence.id}`;
  return {
    id: questionId(itemId, choices),
    world: 'words',
    level,
    itemId,
    prompt: sentence.ask,
    speak: [
      { text: sentence.text, audioId: `${itemId}-text` },
      { text: sentence.ask, audioId: `${itemId}-ask` },
    ],
    stimulus: { type: 'story', text: sentence.text, expression: null },
    choices,
    correctId: sentence.yes ? 'yes' : 'no',
    choiceMode: 'text',
    activity: 'sentence-yesno',
  };
}

function pictureFallback(ctx: BuildCtx, level: number, picture: (word: Word) => Question): Question {
  const illustrated = ctx.words.filter((word) => hasWordArt(word.id));
  const near = illustrated.filter((word) => word.level === level);
  const pool = near.length ? near : illustrated;
  const word = pool[Math.floor(ctx.rng() * pool.length)] ?? illustrated[0] ?? ctx.words[0]!;
  return picture(word);
}

export function buildWordActivity(level: number, ctx: BuildCtx, picture: (word: Word) => Question): Question {
  const roll = ctx.rng();
  const tryOrder = (builders: ((() => Question | null) | undefined)[]): Question => {
    for (const build of builders) {
      const question = build?.();
      if (question && question.choices.length >= 2 && question.choices.some((choice) => choice.id === question.correctId)) {
        const labels = question.choices.map((choice) => choice.label ?? choice.id);
        if (new Set(question.choices.map((choice) => choice.id)).size === question.choices.length && new Set(labels).size === labels.length) {
          return question;
        }
      }
    }
    return pictureFallback(ctx, level, picture);
  };
  if (level <= 2) {
    return tryOrder([
      roll < 0.45 ? () => null : roll < 0.75 ? () => hearWord(ctx, level) : () => edgeLetter(ctx, level, 'first'),
      () => hearWord(ctx, level),
      () => pictureFallback(ctx, level, picture),
    ]);
  }
  if (level === 3) {
    return tryOrder([
      () => (roll < 0.2 ? pictureFallback(ctx, level, picture) : null),
      () => (roll < 0.4 ? hearWord(ctx, level) : null),
      () => (roll < 0.55 ? missingLetter(ctx, level) : null),
      () => (roll < 0.75 ? buildTiles(ctx, level) : null),
      () => edgeLetter(ctx, level, roll < 0.88 ? 'last' : 'first'),
      () => hearWord(ctx, level),
    ]);
  }
  return tryOrder([
    () => (roll < 0.1 ? pictureFallback(ctx, level, picture) : null),
    () => (roll < 0.22 ? hearWord(ctx, level) : null),
    () => (roll < 0.34 ? (ctx.rng() < 0.5 ? missingNiqqud(ctx, level) : missingLetter(ctx, level)) : null),
    () => (roll < 0.46 ? buildTiles(ctx, level) : null),
    () => (roll < 0.58 ? rhymeQuestion(ctx, level) : null),
    () => (roll < 0.7 ? sentencePicture(ctx, level, picture) : null),
    () => (roll < 0.8 ? sentenceBlank(ctx, level) : null),
    () => (roll < 0.9 ? sentenceOrder(ctx, level) : null),
    () => sentenceYesNo(ctx, level),
  ]);
}

export function vowelDrill(ctx: BuildCtx, level: number): Question | null {
  const hard = ctx.syllables.filter((item) => 'קכטעחש'.includes(consonantLetter(item.text)));
  const pool = (hard.length ? hard : ctx.syllables).filter((item) => !seen(ctx, `sv:${item.id}`));
  const target = (pool.length ? pool : ctx.syllables)[Math.floor(ctx.rng() * (pool.length || ctx.syllables.length))] as Syllable | undefined;
  if (!target) return null;
  const options = sameLetterChoices(target.text, ctx);
  const choices = shuffle(ctx.rng, options).map((label) => ({ id: label, label, speakText: label, audioId: `syl-${label}` }));
  const itemId = `sv:${target.id}`;
  const hidden = ctx.soundOn;
  return {
    id: questionId(itemId, choices),
    world: 'syllables',
    level,
    itemId,
    prompt: hidden ? 'אֵיזוֹ הֲבָרָה שָׁמַעְתָּ?' : 'אֵיזוֹ הֲבָרָה זֶה?',
    speak: [
      { text: hidden ? 'אֵיזוֹ הֲבָרָה שָׁמַעְתָּ?' : 'אֵיזוֹ הֲבָרָה זֶה?', audioId: 'prompt-vowel-drill' },
      { text: target.text, audioId: target.id },
    ],
    stimulus: { type: 'syllable', text: target.text, hidden },
    choices,
    correctId: target.text,
    choiceMode: 'text',
    activity: 'syllable-vowel',
  };
}

export function blendQuestion(ctx: BuildCtx, level: number): Question | null {
  const words = ctx.words.filter((word) => word.syllables.length === 2 && !seen(ctx, `blend:${word.id}`));
  const near = words.filter((word) => Math.abs(word.level - level) <= 2);
  const pool = near.length ? near : words;
  const word = pool[Math.floor(ctx.rng() * pool.length)];
  if (!word) return null;
  const letter = consonantLetter(word.syllables[0] ?? word.word);
  const others = ctx.words.filter((item) => item.id !== word.id && consonantLetter(item.word) === letter && item.word !== word.word);
  const fillers = others.length >= 3 ? others : ctx.words.filter((item) => item.id !== word.id && item.word !== word.word);
  const chosen = sample(ctx.rng, fillers, 3);
  const choices = shuffle(ctx.rng, labelChoices(word, chosen));
  const itemId = `blend:${word.id}`;
  return {
    id: questionId(itemId, choices),
    world: 'syllables',
    level,
    itemId,
    prompt: 'אֵיזוֹ מִלָּה יוֹצֵאת מֵהַהֲבָרוֹת?',
    speak: [
      { text: 'אֵיזוֹ מִלָּה יוֹצֵאת מֵהַהֲבָרוֹת?', audioId: 'prompt-blend' },
      ...word.syllables.map((part, index) => ({ text: part, audioId: `${itemId}-${index}` })),
    ],
    stimulus: {
      type: 'tiles',
      parts: word.syllables,
      imageId: hasWordArt(word.id) ? word.id : undefined,
    },
    choices,
    correctId: word.id,
    choiceMode: 'text',
    activity: 'syllable-blend',
  };
}
