const LETTER = /[\u05D0-\u05EA]/;
const MARK = /[\u0591-\u05C7]/;
const VOWEL = /[\u05B0-\u05B9\u05BB]/;

export function stripMarks(text: string): string {
  return text.replace(/[\u0591-\u05C7]/g, '');
}

export function consonantLetter(text: string): string {
  return [...text].find((ch) => LETTER.test(ch)) ?? '';
}

function countVowels(text: string): number {
  const chars = [...text];
  let count = 0;
  for (let index = 0; index < chars.length; index += 1) {
    const ch = chars[index]!;
    if (VOWEL.test(ch)) count += 1;
    if (ch !== 'ו') continue;
    const marks: string[] = [];
    for (let cursor = index + 1; cursor < chars.length; cursor += 1) {
      const next = chars[cursor]!;
      if (!MARK.test(next)) break;
      marks.push(next);
    }
    if (marks.includes('\u05BC') && !marks.includes('\u05B9')) count += 1;
  }
  return count;
}

export function isVowelizedWord(text: string): boolean {
  const core = text.replace(/^[״"׳']|[״"׳'.,!?־–-]+$/g, '');
  if (!core || /\d|[A-Za-z]/.test(core)) return false;
  const chars = [...core];
  if (!chars.some((ch) => LETTER.test(ch)) || !chars.some((ch) => MARK.test(ch))) return false;
  let seenLetter = false;
  for (const ch of chars) {
    if (LETTER.test(ch)) seenLetter = true;
    else if (MARK.test(ch) && !seenLetter) return false;
    else if (!LETTER.test(ch) && !MARK.test(ch)) return false;
  }
  const letters = chars.filter((ch) => LETTER.test(ch)).length;
  const vowels = countVowels(core);
  return vowels >= 1 && letters <= vowels * 2 + 1;
}

export function isVowelizedPhrase(text: string): boolean {
  const cleaned = text.replace(/[\u2066\u2069]/g, '');
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return false;
  return parts.every((part) => {
    const core = part.replace(/^[״"׳']|[״"׳'.,!?־–-]+$/g, '');
    if (/^\d+$/.test(core)) return true;
    return isVowelizedWord(core);
  });
}
