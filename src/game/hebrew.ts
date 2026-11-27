const DAGESH = '\u05BC';
const SHIN_DOT = '\u05C1';
const SIN_DOT = '\u05C2';
const SHEVA = '\u05B0';
const HIRIQ = '\u05B4';
const SEGOL = '\u05B6';
const KAMATZ = '\u05B8';
const HOLAM = '\u05B9';
const KUBUTZ = '\u05BB';

const VOWEL_SOUND: Record<string, string> = {
  '\u05B0': 'sheva',
  '\u05B1': 'e',
  '\u05B2': 'a',
  '\u05B3': 'o',
  '\u05B4': 'i',
  '\u05B5': 'e',
  '\u05B6': 'e',
  '\u05B7': 'a',
  '\u05B8': 'a',
  '\u05B9': 'o',
  '\u05BA': 'o',
  '\u05BB': 'u',
  '\u05C7': 'o',
};

type Token = { letter: string; marks: string };

function isLetter(ch: string): boolean {
  return ch >= '\u05D0' && ch <= '\u05EA';
}

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const ch of text) {
    if (isLetter(ch)) tokens.push({ letter: ch, marks: '' });
    else if (tokens.length > 0) tokens[tokens.length - 1]!.marks += ch;
  }
  return tokens;
}

function serialize(tokens: readonly Token[]): string {
  return tokens.map((token) => token.letter + token.marks).join('');
}

function vowelChars(marks: string): string[] {
  return [...marks].filter((ch) => VOWEL_SOUND[ch]);
}

function nonVowelMarks(marks: string): string {
  return [...marks].filter((ch) => ch === DAGESH || ch === SHIN_DOT || ch === SIN_DOT).join('');
}

function isShuruk(token: Token): boolean {
  return token.letter === 'ו' && token.marks.includes(DAGESH) && vowelChars(token.marks).length === 0;
}

function isHolamMale(token: Token): boolean {
  const vowels = vowelChars(token.marks);
  return token.letter === 'ו' && vowels.length > 0 && vowels.every((ch) => ch === HOLAM || ch === '\u05BA');
}

function realVowelSound(token: Token): string | null {
  if (isShuruk(token)) return 'u';
  if (isHolamMale(token)) return 'o';
  const chars = vowelChars(token.marks).filter((ch) => ch !== SHEVA);
  if (chars.length === 0) return null;
  return VOWEL_SOUND[chars[chars.length - 1]!] ?? null;
}

function nucleusIndex(tokens: readonly Token[]): number {
  let skip = -1;
  if (tokens.length > 1) {
    const last = tokens.length - 1;
    const token = tokens[last]!;
    const chars = vowelChars(token.marks);
    const earlier = tokens.slice(0, last).some((item) => realVowelSound(item));
    if (earlier && 'חעה'.includes(token.letter) && chars.length === 1 && chars[0] === '\u05B7') skip = last;
  }
  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    if (index === skip) continue;
    if (realVowelSound(tokens[index]!)) return index;
  }
  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    if (tokenMarksHaveSheva(tokens[index]!)) return index;
  }
  return 0;
}

function tokenMarksHaveSheva(token: Token): boolean {
  return token.marks.includes(SHEVA);
}

export type SyllableParts = {
  onset: string;
  sound: string;
  coda: string;
  usesVav: boolean;
};

export function analyzeSyllable(text: string): SyllableParts {
  const tokens = tokenize(text);
  if (tokens.length === 0) return { onset: '', sound: 'a', coda: '', usesVav: false };
  const index = nucleusIndex(tokens);
  const token = tokens[index]!;
  const usesVav = isShuruk(token) || isHolamMale(token);
  const sound = realVowelSound(token) ?? 'sheva';
  if (usesVav) {
    return { onset: serialize(tokens.slice(0, index)), sound, coda: serialize(tokens.slice(index + 1)), usesVav };
  }
  const carrier = token.letter + nonVowelMarks(token.marks);
  return {
    onset: serialize(tokens.slice(0, index)) + carrier,
    sound,
    coda: serialize(tokens.slice(index + 1)),
    usesVav,
  };
}

function spell(onset: string, coda: string, sound: string, withVav: boolean): string {
  const tokens = tokenize(onset);
  const carrier = tokens[tokens.length - 1];
  if (!carrier) return onset + coda;
  const head = serialize(tokens.slice(0, -1));
  const base = carrier.letter + nonVowelMarks(carrier.marks);
  if (sound === 'a') return `${head}${base}${KAMATZ}${coda}`;
  if (sound === 'e') return `${head}${base}${SEGOL}${coda}`;
  if (sound === 'i') return `${head}${base}${HIRIQ}${coda}`;
  if (sound === 'sheva') return `${head}${base}${SHEVA}${coda}`;
  if (sound === 'o') return withVav ? `${head}${base}ו${HOLAM}${coda}` : `${head}${base}${HOLAM}${coda}`;
  if (sound === 'u') return withVav ? `${head}${base}ו${DAGESH}${coda}` : `${head}${base}${KUBUTZ}${coda}`;
  return `${head}${base}${coda}`;
}

export function onsetKey(text: string): string {
  const token = tokenize(text)[0];
  if (!token) return '';
  return token.letter + nonVowelMarks(token.marks);
}

export function signFamily(vowel: string): string {
  if (vowel === 'hiriq_male') return 'hiriq';
  if (vowel === 'holam_male') return 'holam';
  return vowel;
}

export function syllableOptions(correct: string, avoid: readonly string[] = []): string[] {
  const parts = analyzeSyllable(correct);
  const blocked = new Set(avoid.filter((item) => item !== correct));
  const sounds = ['e', 'i', 'u', 'o', 'a', 'sheva'].filter((sound) => sound !== parts.sound);
  const picked: string[] = [];
  for (const sound of sounds) {
    if (picked.length >= 3) break;
    const withVav = (sound === 'o' || sound === 'u') && (parts.coda.length === 0 || parts.usesVav);
    const text = spell(parts.onset, parts.coda, sound, withVav);
    if (!text || text === correct || picked.includes(text) || blocked.has(text)) continue;
    if (analyzeSyllable(text).sound === parts.sound) continue;
    if (onsetKey(text) !== onsetKey(correct)) continue;
    picked.push(text);
  }
  return [correct, ...picked];
}
