const A = '\u05B8';
const AA = '\u05B7';
const E = '\u05B6';
const EE = '\u05B5';
const I = '\u05B4';
const O = '\u05B9';
const U = '\u05BB';
const SHVA = '\u05B0';
const D = '\u05BC';
const SHIN = '\u05C1';
const SIN = '\u05C2';

function g(ch: string, ...marks: string[]): string {
  return ch + marks.join('');
}

export type Sentence = {
  id: string;
  level: number;
  text: string;
  words: string[];
  imageId?: string;
  ask: string;
  yes: boolean;
};

function sentence(
  id: string,
  level: number,
  words: string[],
  ask: string,
  yes: boolean,
  imageId?: string,
): Sentence {
  return { id, level, text: words.join(' '), words, ask, yes, imageId };
}

const hakelev = g('ה', AA) + g('כ', E, D) + g('ל', E) + 'ב';
const ratz = g('ר', A) + 'ץ';
const bagan = g('ב', AA, D) + g('ג', AA, D) + 'ן';
const hadag = g('ה', AA) + g('ד', A, D) + 'ג';
const soche = g('ש', SIN) + g('ו', O) + g('ח', E) + 'ה';
const bayam = g('ב', AA, D) + g('י', A) + 'ם';
const hasus = g('ה', AA) + g('ס', D) + g('ו', D) + 'ס';
const maher = g('מ', AA) + g('ה', EE) + 'ר';
const hayeled = g('ה', AA) + g('י', E, D) + g('ל', E) + 'ד';
const kore = g('ק') + g('ו', O) + g('ר', EE) + 'א';
const sefer = g('ס', EE) + g('פ', E) + 'ר';
const dini = g('ד', I, D) + 'י' + g('נ', I) + 'י';
const boet = g('ב', D) + g('ו', O) + g('ע', EE) + 'ט';
const bakadur = g('ב', AA, D) + g('כ', AA, D) + g('ד', D) + g('ו', D) + 'ר';
const hayalda = g('ה', AA) + g('י', AA) + g('ל', SHVA) + g('ד', A, D) + 'ה';
const ochelet = g('א') + g('ו', O) + g('כ', E) + g('ל', E) + 'ת';
const tapuach = g('ת', AA, D) + g('פ', D) + g('ו', D) + g('ח', AA);
const yesh = g('י', EE) + 'שׁ';
const anan = g('ע', A) + g('נ', A) + 'ן';
const bashamayim = g('ב', AA, D) + g('ש', A, SHIN) + g('מ', AA) + g('י', I) + 'ם';
const haparpar = g('ה', AA) + g('פ', AA, D) + g('ר', SHVA) + g('פ', AA, D) + 'ר';
const al = g('ע', AA) + 'ל';
const haperach = g('ה', AA) + g('פ', E, D) + g('ר', AA) + 'ח';
const shote = g('ש', SHIN) + g('ו', O) + g('ת', E) + 'ה';
const mayim = g('מ', AA) + g('י', I) + 'ם';
const habayit = g('ה', AA) + g('ב', AA, D) + g('י', I) + 'ת';
const gadol = g('ג', A, D) + 'ד' + g('ו', O) + 'ל';
const omed = g('ע') + g('ו', O) + g('מ', EE) + 'ד';
const yashen = g('י', A) + g('ש', EE, SHIN) + 'ן';
const babayit = g('ב', AA, D) + g('ב', AA, D) + g('י', I) + 'ת';
const leshaar = g('ל', SHVA) + g('ש', AA, SHIN) + g('ע', AA) + 'ר';
const koreet = g('ק') + g('ו', O) + g('ר', EE) + 'א' + 'ת';
const ima = g('א', I) + g('מ', A, D) + 'א';
const notenet = g('נ') + g('ו', O) + g('ת', E) + g('נ', E) + 'ת';
const chalav = g('ח', A) + g('ל', A) + 'ב';
const hashoer = g('ה', AA) + g('ש', SHIN, D) + g('ו', O) + g('ע', EE) + 'ר';
const tofes = g('ת', D) + g('ו', O) + g('פ', EE) + 'ס';
const et = g('א', E) + 'ת';
const hakadur = g('ה', AA) + g('כ', AA, D) + g('ד', D) + g('ו', D) + 'ר';
const mechapes = g('מ', SHVA) + g('ח', AA) + g('פ', EE, D) + g('ש', SIN);
const hayom = g('ה', AA) + g('י', D) + g('ו', O) + 'ם';
const yafe = g('י', A) + g('פ', E) + 'ה';
const vehakelev = g('ו', SHVA) + g('ה', AA) + g('כ', E, D) + g('ל', E) + 'ב';
const ratsim = g('ר', A) + g('צ', I) + 'י' + 'ם';
const hasefer = g('ה', AA) + g('ס', EE, D) + g('פ', E) + 'ר';
const hashulchan = g('ה', AA) + g('ש', U, SHIN) + g('ל', SHVA) + g('ח', A) + 'ן';
const hagan = g('ה', AA) + g('ג', AA, D) + 'ן';
const vegadol = g('ו', SHVA) + gadol;
const katan = g('ק', A) + g('ט', A) + 'ן';
const tas = g('ט', A) + 'ס';
const yeshena = g('י', SHVA) + g('ש', EE, SHIN) + g('נ', A) + 'ה';
const hem = g('ה', EE) + 'ם';

export const sentences: Sentence[] = [
  sentence('s-kelev-ratz', 3, [hakelev, ratz, bagan], `הַאִם ${hakelev} ${ratz}?`, true, 'kelev'),
  sentence('s-dag-soce', 3, [hadag, soche, bayam], `הַאִם ${hadag} ${tas}?`, false, 'dag'),
  sentence('s-sus-ratz', 3, [hasus, ratz, maher], `הַאִם ${hasus} ${ratz}?`, true, 'sus'),
  sentence('s-yeled-kore', 4, [hayeled, kore, sefer], `הַאִם ${hayeled} ${kore}?`, true, 'sefer'),
  sentence('s-dini-boet', 4, [dini, boet, bakadur], `הַאִם ${dini} ${boet}?`, true, 'kadur'),
  sentence('s-yalda-tapuach', 4, [hayalda, ochelet, tapuach], `הַאִם ${hayalda} ${yeshena}?`, false, 'tapuach'),
  sentence('s-anan', 4, [yesh, anan, bashamayim], `הַאִם ${yesh} ${anan}?`, true, 'anan'),
  sentence('s-parpar', 4, [haparpar, al, haperach], `הַאִם ${haparpar} ${al} ${haperach}?`, true, 'parpar'),
  sentence('s-dini-mayim', 3, [dini, shote, mayim], `הַאִם ${dini} ${shote}?`, true, 'kos'),
  sentence('s-bayit', 3, [habayit, gadol], `הַאִם ${habayit} ${katan}?`, false, 'bayit'),
  sentence('s-sus-gan', 4, [hasus, omed, bagan], `הַאִם ${hasus} ${bagan}?`, true, 'sus'),
  sentence('s-kelev-yashen', 4, [hakelev, yashen, babayit], `הַאִם ${hakelev} ${ratz}?`, false, 'kelev'),
  sentence('s-yeled-shaar', 4, [hayeled, boet, leshaar], `הַאִם ${hayeled} ${boet}?`, true),
  sentence('s-dini-kore', 4, [dini, kore, sefer], `הַאִם ${dini} ${kore}?`, true, 'sefer'),
  sentence('s-dag-yam', 3, [hadag, bayam], `הַאִם ${hadag} ${bayam}?`, true, 'dag'),
  sentence('s-parpar-gadol', 5, [haparpar, gadol, al, haperach], `הַאִם ${haparpar} ${katan}?`, false, 'parpar'),
  sentence('s-yalda-sefer', 4, [hayalda, koreet, sefer], `הַאִם ${hayalda} ${koreet}?`, true, 'sefer'),
  sentence('s-ima-chalav', 4, [ima, notenet, chalav], `הַאִם ${ima} ${notenet} ${chalav}?`, true, 'kos'),
  sentence('s-shoer', 5, [hashoer, tofes, et, hakadur], `הַאִם ${hashoer} ${tofes}?`, true, 'kadur'),
  sentence('s-mechapes', 5, [dini, mechapes, et, hakadur], `הַאִם ${dini} ${mechapes} ${et} ${hakadur}?`, true, 'kadur'),
  sentence('s-yom', 4, [hayom, yafe], `הַאִם ${hayom} ${yafe}?`, true, 'shemesh'),
  sentence('s-ratsim', 5, [dini, vehakelev, ratsim, bagan], `הַאִם ${hem} ${ratsim}?`, true, 'kelev'),
  sentence('s-sefer-shulchan', 5, [hasefer, al, hashulchan], `הַאִם ${hasefer} ${al} ${hashulchan}?`, true, 'sefer'),
  sentence('s-gan', 3, [hagan, yafe, vegadol], `הַאִם ${hagan} ${katan}?`, false, 'gan'),
];
