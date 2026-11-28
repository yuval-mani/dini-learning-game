/**
 * Mechanical checks on every Hebrew string a child sees. Run: node scripts/check-hebrew.ts
 * It cannot judge meaning; it catches typing slips that are easy to miss by eye.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { opposites, plurals, sentences, stickers, stickerSets, syllables, words } from '../src/content/bank.ts';
import { sampleAll } from '../src/engine/mathGrades.ts';
import { generateMathQuestion, mulberry32 } from '../src/engine/math.ts';
import { sayTime } from '../src/engine/clock.ts';

const VOWELS = /[ְ-ׇֻ]/;
const MARK = /[\u0591-\u05BD\u05BF-\u05C7]/; // nikud and cantillation, not the maqaf (U+05BE)
const LETTER = /[א-ת]/;
const FINAL = 'ךםןףץ';
const NON_FINAL_FOR = 'כמנפצ';

export function problems(text: string, fragment = false): string[] {
  const out: string[] = [];
  const clean = text.replace(/[⁦-⁩]/g, '');
  if (/ {2,}/.test(clean)) out.push('double space');
  if (clean !== clean.trim()) out.push('space at an edge');
  const vowelled = MARK.test(clean);
  const chars = [...clean];
  for (let index = 0; index < chars.length; index += 1) {
    const ch = chars[index]!;
    if (MARK.test(ch) && (index === 0 || !(LETTER.test(chars[index - 1]!) || MARK.test(chars[index - 1]!)))) out.push(`mark with no letter at ${index}`);
    if (!LETTER.test(ch)) continue;
    let end = index + 1;
    while (end < chars.length && MARK.test(chars[end]!)) end += 1;
    const marks = chars.slice(index + 1, end);
    const vowels = marks.filter((mark) => VOWELS.test(mark));
    if (vowels.length > 1) out.push(`two vowels on ${ch} in "${chars.slice(Math.max(0, index - 3), end + 3).join('')}"`);
    if (new Set(marks).size !== marks.length) out.push(`a mark twice on ${ch}`);
    if (vowelled && ch === 'ש' && !marks.includes('ׁ') && !marks.includes('ׂ')) out.push(`ש without a dot in "${chars.slice(Math.max(0, index - 3), end + 3).join('')}"`);
    const next = chars[end];
    // A prefix joined by a maqaf (מִ־10) is not the end of a word.
    const atEnd = next === undefined || (!LETTER.test(next) && next !== '־');
    if (FINAL.includes(ch) && !atEnd) out.push(`final ${ch} inside a word`);
    // A syllable is a piece of a word, so it may end in a regular letter (פָּ in פָּרָה).
    // A loanword ending in a p sound keeps a regular פּ with dagesh (טֶלֶסְקוֹפּ), as schools and dictionaries write it.
    const loanP = ch === 'פ' && (marks.includes('\u05BC') || /(קופ|סקופ)$/.test(chars.slice(0, end).join('').replace(/[\u0591-\u05C7]/g, '')));
    if (!fragment && !loanP && NON_FINAL_FOR.includes(ch) && atEnd) out.push(`regular ${ch} at the end of a word`);
  }
  return out;
}

const strings: [string, string][] = [];
const add = (where: string, text: string | undefined | null) => {
  if (text && /[א-ת]/.test(text)) strings.push([where, text]);
};

for (const word of words) {
  add(`word ${word.id}`, word.word);
  add(`full ${word.id}`, word.full);
  word.syllables.forEach((part, index) => add(`syllable ${word.id}#${index}`, part.trim()));
}
for (const item of syllables) add(`syllable bank ${item.id}`, item.text);
for (const pair of opposites) for (const key of ['a', 'aFull', 'b', 'bFull'] as const) add(`opposite ${pair.id}.${key}`, pair[key]);
for (const item of plurals) {
  for (const key of ['one', 'oneFull', 'many', 'manyFull'] as const) add(`plural ${item.id}.${key}`, item[key]);
  item.wrong.forEach((form, index) => add(`plural ${item.id}.wrong${index}`, form));
  item.wrongFull.forEach((form, index) => add(`plural ${item.id}.wrongFull${index}`, form));
}
for (const item of sentences) {
  // Grade ג׳ sentences are written without nikud, so the blank gets a plain word too.
  add(`sentence ${item.id}`, item.text.replace('___', item.grade >= 3 ? 'מה' : 'מָה'));
  add(`sentence ${item.id}.answer`, item.answer);
  item.wrong.forEach((form, index) => add(`sentence ${item.id}.wrong${index}`, form));
}
for (const sticker of stickers) {
  add(`sticker ${sticker.id}.name`, sticker.name);
  add(`sticker ${sticker.id}.hint`, sticker.hint);
}
for (const set of stickerSets) add(`sticker set ${set.id}`, set.name);
for (const question of sampleAll(mulberry32(3), 60)) add(`math ${question.itemId}`, question.prompt);
for (let level = 1; level <= 6; level += 1) for (let index = 0; index < 40; index += 1) add(`math א׳ ${level}`, generateMathQuestion(level, mulberry32(level * 100 + index)).prompt);
for (let hour = 1; hour <= 12; hour += 1) for (const minute of [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]) add(`clock ${hour}:${minute}`, sayTime(hour, minute));

// Every Hebrew string literal in the screens and question builders.
const sources = ['src/game', 'src/screens', 'src/english', 'src/engine', 'src/components'].flatMap((dir) =>
  readdirSync(dir).filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.')).map((file) => `${dir}/${file}`),
);
for (const file of sources) {
  const text = readFileSync(file, 'utf8');
  for (const match of text.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.)*[א-ת](?:(?!\1)[^\\\n]|\\.)*)\1/g)) {
    const literal = match[2]!.replace(/\$\{[^}]*\}/g, '7');
    // Only vowelled text is shown to a child; bare letter lists in code are lookup tables.
    if (/[\u05B0-\u05BB]/.test(literal)) add(`${file}`, literal.trim());
  }
}

let bad = 0;
const seen = new Set<string>();
for (const [where, text] of strings) {
  const found = problems(text, where.startsWith('syllable'));
  if (!found.length) continue;
  const key = `${where}|${found.join(',')}`;
  if (seen.has(key)) continue;
  seen.add(key);
  bad += 1;
  console.log(`${where}: "${text}" → ${found.join('; ')}`);
}
console.log(`${strings.length} strings checked, ${bad} with problems`);
if (bad) process.exitCode = 1;
