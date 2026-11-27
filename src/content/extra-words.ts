import type { Word } from '../game/build.ts';

const A = '\u05B8';
const AA = '\u05B7';
const E = '\u05B6';
const EE = '\u05B5';
const I = '\u05B4';
const O = '\u05B9';
const SHVA = '\u05B0';
const HP = '\u05B2';
const D = '\u05BC';
const SHIN = '\u05C1';
const SIN = '\u05C2';

function g(ch: string, ...marks: string[]): string {
  return ch + marks.join('');
}

function w(
  id: string,
  syllables: string[],
  emoji: string,
  category: string,
  level: number,
): Word {
  const word = syllables.join('');
  return {
    id,
    word,
    plain: word.replace(/[\u0591-\u05C7]/g, ''),
    syllables,
    syllableCount: syllables.length,
    emoji,
    category,
    level,
    difficulty: Number((level / 7).toFixed(2)),
    art: id,
    distractors: [],
  };
}

export const extraWords: Word[] = [
  w('yeled', [g('י', E), g('ל', E) + 'ד'], '🧒', 'people', 2),
  w('yalda', [g('י', AA), g('ל', SHVA) + g('ד', A, D) + 'ה'], '👧', 'people', 3),
  w('ach', [g('א', A) + 'ח'], '👦', 'people', 2),
  w('achot', [g('א', A), g('ח') + g('ו', O) + 'ת'], '👧', 'people', 3),
  w('chaver', [g('ח', A), g('ב', EE) + 'ר'], '🤝', 'people', 2),
  w('chavera', [g('ח', HP), g('ב', EE), g('ר', A) + 'ה'], '🤝', 'people', 4),
  w('mishpacha', [g('מ', I) + g('ש', SHVA), g('פ', A, D), g('ח', A) + 'ה'], '👨‍👩‍👧', 'people', 5),
  w('moreh', [g('מ') + g('ו', O), g('ר', E) + 'ה'], '👨‍🏫', 'school', 3),
  w('mora', [g('מ') + g('ו', O), g('ר', A) + 'ה'], '👩‍🏫', 'school', 3),
  w('kita', [g('כ', I, D), g('ת', A, D) + 'ה'], '🏫', 'school', 3),
  w('hafsaka', [g('ה', AA) + g('פ', SHVA), g('ס', A), g('ק', A) + 'ה'], '🔔', 'school', 4),
  w('madbeka', [g('מ', AA) + g('ד', SHVA), g('ב', EE, D), g('ק', A) + 'ה'], '🏷️', 'school', 4),
  w('tsiyur', [g('צ', I) + g('י', D) + g('ו', D) + 'ר'], '🖼️', 'school', 4),
  w('tseva', [g('צ', E), g('ב', AA) + 'ע'], '🎨', 'school', 3),
  w('mishkafayim', [g('מ', I) + g('ש', SHVA), g('ק', A), g('פ', AA), g('י', I) + 'ם'], '👓', 'school', 5),
  w('shoer', [g('ש', SHIN) + g('ו', O), g('ע', EE) + 'ר'], '🧤', 'sport', 4),
  w('kvutsa', [g('ק', SHVA), g('ב') + g('ו', D), g('צ', A) + 'ה'], '👥', 'sport', 4),
  w('nitzachon', [g('נ', I), g('צ', A, D), g('ח') + g('ו', O) + 'ן'], '🏆', 'sport', 5),
  w('migrash', [g('מ', I) + g('ג', SHVA), g('ר', A) + g('ש', SHIN)], '🏟️', 'sport', 4),
  w('gol', [g('ג', D) + g('ו', O) + 'ל'], '🥅', 'sport', 3),
  w('kaptan', [g('ק', AA), g('פ', SHVA, D), g('ט', A) + 'ן'], '⭐', 'sport', 4),
  w('magen', [g('מ', A), g('ג', EE) + 'ן'], '🛡️', 'sport', 3),
  w('naalayim', [g('נ', AA), g('ע', HP), g('ל', AA), g('י', I) + 'ם'], '👟', 'sport', 4),
  w('adom', [g('א', A), g('ד') + g('ו', O) + 'ם'], '🔴', 'color', 3),
  w('kachol', [g('כ', A, D) + g('ח', O) + 'ל'], '🔵', 'color', 3),
  w('yarok', [g('י', A) + g('ר', O) + 'ק'], '🟢', 'color', 3),
  w('lavan', [g('ל', A), g('ב', A) + 'ן'], '⚪', 'color', 2),
  w('shachor', [g('ש', A, SHIN) + g('ח', O) + 'ר'], '⚫', 'color', 3),
  w('varod', [g('ו', A), g('ר') + g('ו', O) + 'ד'], '🩷', 'color', 4),
  w('sagol', [g('ס', A), g('ג') + g('ו', O) + 'ל'], '🟣', 'color', 4),
  w('katom', [g('כ', AA, D) + g('ת', O, D) + 'ם'], '🟠', 'color', 4),
  w('boker', [g('ב', O, D), g('ק', E) + 'ר'], '🌅', 'time', 3),
  w('layla', [g('ל', AA) + g('י', SHVA), g('ל', A) + 'ה'], '🌙', 'time', 3),
  w('yom', [g('י') + g('ו', O) + 'ם'], '☀️', 'time', 2),
  w('erev', [g('ע', E), g('ר', E) + 'ב'], '🌆', 'time', 3),
  w('cheder', [g('ח', E), g('ד', E) + 'ר'], '🚪', 'home', 2),
  w('shalom', [g('ש', A, SHIN) + 'ל' + g('ו', O) + 'ם'], '👋', 'home', 3),
  w('chalom', [g('ח', HP) + 'ל' + g('ו', O) + 'ם'], '💭', 'home', 4),
  w('shamayim', [g('ש', A, SHIN), g('מ', AA), g('י', I) + 'ם'], '🌌', 'nature', 3),
  w('ruach', [g('ר') + g('ו', D), g('ח', AA)], '💨', 'nature', 3),
  w('sheleg', [g('ש', E, SHIN), g('ל', E) + 'ג'], '❄️', 'nature', 3),
  w('deshe', [g('ד', E, D) + g('ש', E, SHIN) + 'א'], '🌱', 'nature', 4),
  w('sade', [g('ש', A, SIN), g('ד', E) + 'ה'], '🌾', 'nature', 3),
  w('nehar', [g('נ', A), g('ה', A) + 'ר'], '🏞️', 'nature', 3),
  w('yona', [g('י') + g('ו', O), g('נ', A) + 'ה'], '🕊️', 'animals', 3),
  w('tsvi', [g('צ', SHVA), g('ב', I) + 'י'], '🦌', 'animals', 4),
  w('bakbuk', [g('ב', AA, D) + g('ק', SHVA), g('ב', D) + g('ו', D) + 'ק'], '🍼', 'home', 4),
  w('orez', [g('א', O), g('ר', E) + 'ז'], '🍚', 'food', 3),
  w('salat', [g('ס', A), g('ל', A) + 'ט'], '🥗', 'food', 3),
  w('mitz', [g('מ', I) + 'י' + 'ץ'], '🧃', 'food', 2),
  w('shakshuka', [g('ש', AA, SHIN) + g('ק', SHVA), g('ש', SHIN) + g('ו', D), g('ק', A) + 'ה'], '🍳', 'food', 5),
  w('ofanayim', [g('א') + g('ו', O), g('פ', AA), g('נ', AA, D), g('י', I) + 'ם'], '🚲', 'travel', 5),
  w('aviron', [g('א', HP) + g('ו', I) + 'י', g('ר') + g('ו', O) + 'ן'], '✈️', 'travel', 5),
  w('otobus', [g('א') + g('ו', O), g('ט') + g('ו', O), g('ב', D) + g('ו', D) + 'ס'], '🚌', 'travel', 5),
  w('globus', [g('ג', SHVA, D) + 'ל' + g('ו', O), g('ב', D) + g('ו', D) + 'ס'], '🌍', 'school', 5),
  w('derech', [g('ד', E, D), g('ר', E) + g('ך', SHVA)], '🛣️', 'travel', 3),
  w('rechov', [g('ר', SHVA), g('ח') + g('ו', O) + 'ב'], '🏘️', 'travel', 3),
  w('ir', [g('ע', I) + 'י' + 'ר'], '🏙️', 'travel', 2),
  w('kfar', [g('כ', SHVA, D), g('פ', A) + 'ר'], '🏡', 'travel', 3),
  w('chanut', [g('ח', HP), g('נ') + g('ו', D) + 'ת'], '🏪', 'travel', 4),
  w('kesef', [g('כ', E, D), g('ס', E) + 'ף'], '🪙', 'home', 3),
  w('matana', [g('מ', AA), g('ת', A, D), g('נ', A) + 'ה'], '🎁', 'home', 4),
  w('vilon', [g('ו', I) + 'י', 'ל' + g('ו', O) + 'ן'], '🪟', 'home', 4),
  w('rats', [g('ר', A) + 'ץ'], '🏃', 'action', 2),
  w('kore', [g('ק') + g('ו', O), g('ר', EE) + 'א'], '📖', 'action', 3),
  w('kotev', [g('כ', D) + g('ו', O), g('ת', EE) + 'ב'], '✏️', 'action', 4),
  w('ohev', [g('א') + g('ו', O), g('ה', EE) + 'ב'], '❤️', 'action', 3),
  w('rotse', [g('ר') + g('ו', O), g('צ', E) + 'ה'], '🙋', 'action', 3),
  w('shar', [g('ש', A, SHIN) + 'ר'], '🎤', 'action', 2),
  w('roked', [g('ר') + g('ו', O), g('ק', EE) + 'ד'], '💃', 'action', 4),
  w('soche', [g('ש', SIN) + g('ו', O), g('ח', E) + 'ה'], '🏊', 'action', 4),
  w('boet', [g('ב', D) + g('ו', O), g('ע', EE) + 'ט'], '⚽', 'action', 4),
  w('mapal', [g('מ', AA), g('פ', A, D) + 'ל'], '💦', 'nature', 3),
  w('yogurt', [g('י') + g('ו', O), g('ג') + g('ו', D) + g('ר', SHVA) + 'ט'], '🥛', 'food', 5),
];
