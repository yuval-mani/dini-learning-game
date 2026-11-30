import type { MathChoice, MathKind, MathQuestion } from './math.ts';

/**
 * Math for grades ב׳ to ד׳. Each grade has six steps, used by the same adaptive
 * engine as grade א׳. A question is fully described by its item id
 * (`mg:<grade>:<level>:<kind>:<numbers>`), so a missed question can be rebuilt
 * exactly when it comes back for review.
 */

export type GradeMathKind =
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'missAdd'
  | 'missMul'
  | 'seq'
  | 'cmp'
  | 'tens'
  | 'round10'
  | 'round100'
  | 'order'
  | 'frac'
  | 'story'
  | 'after'
  | 'before'
  | 'between'
  | 'add3'
  | 'compose'
  | 'missSub'
  | 'max3'
  | 'hundreds';

type Spec = { kind: GradeMathKind; params: number[] };

const LRI = '⁦';
const PDI = '⁩';
const n = (value: number) => `${LRI}${value}${PDI}`;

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

/** Four numeric options: the answer and three believable slips (off by one, off by ten, a missed carry). */
export function smartChoices(correct: number, rng: () => number, extra: readonly number[] = []): MathChoice[] {
  const near = [1, -1, 2, -2, 10, -10];
  if (correct >= 100) near.push(100, -100);
  const candidates = [...extra, ...shuffle(rng, near).map((delta) => correct + delta)];
  if (correct >= 10 && correct <= 99 && correct % 10 !== 0 && Math.floor(correct / 10) !== correct % 10) {
    candidates.push((correct % 10) * 10 + Math.floor(correct / 10));
  }
  const values: number[] = [correct];
  for (const value of candidates) {
    if (values.length >= 4) break;
    if (!Number.isInteger(value) || value < 0 || values.includes(value)) continue;
    values.push(value);
  }
  let step = 3;
  while (values.length < 4) {
    if (!values.includes(correct + step)) values.push(correct + step);
    step += 1;
  }
  return shuffle(rng, values).map((value) => ({ id: `n:${value}`, label: String(value) }));
}

function noCarry(a: number, b: number): boolean {
  let x = a;
  let y = b;
  while (x > 0 || y > 0) {
    if ((x % 10) + (y % 10) >= 10) return false;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return true;
}

function noBorrow(a: number, b: number): boolean {
  let x = a;
  let y = b;
  while (y > 0) {
    if (x % 10 < y % 10) return false;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return true;
}

function tryPick(make: () => [number, number], ok: (a: number, b: number) => boolean): [number, number] {
  let last = make();
  for (let guard = 0; guard < 80; guard += 1) {
    if (ok(last[0], last[1])) return last;
    last = make();
  }
  return last;
}

const add = (a: number, b: number): Spec => ({ kind: 'add', params: [a, b] });
const sub = (a: number, b: number): Spec => ({ kind: 'sub', params: [a, b] });

function addPlain(rng: () => number, maxA: number, maxB: number, minB = 1): Spec {
  const [a, b] = tryPick(() => [integer(rng, 10, maxA), integer(rng, minB, maxB)], noCarry);
  return add(a, b);
}

function addCarry(rng: () => number, maxA: number, maxB: number, total: number, minB = 2): Spec {
  const [a, b] = tryPick(() => [integer(rng, 10, maxA), integer(rng, minB, maxB)], (x, y) => !noCarry(x, y) && x + y <= total);
  return add(a, b);
}

function subPlain(rng: () => number, minA: number, maxA: number, maxB: number): Spec {
  const [a, b] = tryPick(() => [integer(rng, minA, maxA), integer(rng, 1, maxB)], (x, y) => y < x && noBorrow(x, y));
  return sub(a, b);
}

function subBorrow(rng: () => number, minA: number, maxA: number, maxB: number): Spec {
  const [a, b] = tryPick(() => [integer(rng, minA, maxA), integer(rng, 2, maxB)], (x, y) => y < x && !noBorrow(x, y));
  return sub(a, b);
}

function cmp(rng: () => number, max: number): Spec {
  // Close numbers on purpose, so the comparison needs place value and not a glance.
  const a = integer(rng, 10, max);
  const spread = Math.max(9, Math.floor(max / 8));
  let b = a;
  for (let guard = 0; guard < 40 && b === a; guard += 1) b = Math.min(max, Math.max(10, a + integer(rng, -spread, spread)));
  if (b === a) b = a < max ? a + 1 : a - 1;
  return { kind: 'cmp', params: [a, b] };
}

function round(rng: () => number, unit: 10 | 100, min: number, max: number): Spec {
  let value = integer(rng, min, max);
  for (let guard = 0; guard < 40 && (value % unit === 0 || value % unit === unit / 2); guard += 1) value = integer(rng, min, max);
  if (value % unit === 0 || value % unit === unit / 2) value += 1;
  return { kind: unit === 10 ? 'round10' : 'round100', params: [value] };
}

const FRACTIONS: { top: number; bottom: number; glyph: string; name: string }[] = [
  { top: 1, bottom: 2, glyph: '½', name: 'חֲצִי' },
  { top: 1, bottom: 3, glyph: '⅓', name: 'שְׁלִישׁ' },
  { top: 1, bottom: 4, glyph: '¼', name: 'רֶבַע' },
  { top: 1, bottom: 5, glyph: '⅕', name: 'חֲמִישִׁית' },
  { top: 2, bottom: 3, glyph: '⅔', name: 'שְׁנֵי שְׁלִישִׁים' },
  { top: 3, bottom: 4, glyph: '¾', name: 'שְׁלוֹשָׁה רְבָעִים' },
  { top: 2, bottom: 5, glyph: '⅖', name: 'שְׁתֵּי חֲמִישִׁיּוֹת' },
  { top: 3, bottom: 5, glyph: '⅗', name: 'שָׁלוֹשׁ חֲמִישִׁיּוֹת' },
];

function frac(rng: () => number, unitOnly: boolean): Spec {
  const options = FRACTIONS.map((item, index) => ({ item, index })).filter(({ item }) => (unitOnly ? item.top === 1 : item.top > 1));
  const { item, index } = pick(rng, options);
  const whole = item.bottom * integer(rng, 2, unitOnly ? 10 : 8);
  return { kind: 'frac', params: [index, whole] };
}

/** Story templates. `op` names how the numbers combine; text uses isolated numbers so they read left to right. */
const STORIES: { op: 'add' | 'sub' | 'mul' | 'div' | 'mulsub'; text: (a: number, b: number, c: number) => string }[] = [
  { op: 'add', text: (a, b) => `בַּסִּפְרִיָּה הָיוּ ${n(a)} סְפָרִים. הֵבִיאוּ עוֹד ${n(b)}. כַּמָּה סְפָרִים יֵשׁ עַכְשָׁו?` },
  { op: 'sub', text: (a, b) => `לְדִינִי הָיוּ ${n(a)} מַדְבֵּקוֹת. הוּא נָתַן לְחָבֵר ${n(b)}. כַּמָּה נִשְׁאֲרוּ לוֹ?` },
  { op: 'mul', text: (a, b) => `בְּכָל קֻפְסָה יֵשׁ ${n(a)} כַּדּוּרִים. יֵשׁ ${n(b)} קֻפְסָאוֹת. כַּמָּה כַּדּוּרִים יֵשׁ בְּסַךְ הַכֹּל?` },
  { op: 'mul', text: (a, b) => `לְכָל יֶלֶד יֵשׁ ${n(a)} עֶפְרוֹנוֹת. יֵשׁ ${n(b)} יְלָדִים. כַּמָּה עֶפְרוֹנוֹת יֵשׁ לְכֻלָּם?` },
  { op: 'div', text: (a, b) => `${n(a)} סֻכָּרִיּוֹת מְחֻלָּקוֹת שָׁוֶה בְּשָׁוֶה בֵּין ${n(b)} יְלָדִים. כַּמָּה סֻכָּרִיּוֹת יְקַבֵּל כָּל יֶלֶד?` },
  { op: 'div', text: (a, b) => `דִּינִי סִדֵּר ${n(a)} כִּסְאוֹת בְּשׁוּרוֹת שֶׁל ${n(b)}. כַּמָּה שׁוּרוֹת יֵשׁ?` },
  { op: 'mulsub', text: (a, b, c) => `דִּינִי קָנָה ${n(a)} חֲבִילוֹת, וּבְכָל חֲבִילָה ${n(b)} עוּגִיּוֹת. הוּא אָכַל ${n(c)}. כַּמָּה עוּגִיּוֹת נִשְׁאֲרוּ?` },
  { op: 'add', text: (a, b) => `בַּבֹּקֶר עָלוּ לָאוֹטוֹבּוּס ${n(a)} אֲנָשִׁים, וּבַצָּהֳרַיִם עָלוּ עוֹד ${n(b)}. כַּמָּה אֲנָשִׁים עָלוּ בְּסַךְ הַכֹּל?` },
  { op: 'sub', text: (a, b) => `בַּמִּשְׂחָק הָיוּ ${n(a)} נְקֻדּוֹת. דִּינִי הִפְסִיד ${n(b)}. כַּמָּה נְקֻדּוֹת נִשְׁאֲרוּ לוֹ?` },
  // Append only: a story's place in this list is part of its item id.
  { op: 'add', text: (a, b) => `בַּגַּן יֵשׁ ${n(a)} פְּרָחִים. דִּינִי שָׁתַל עוֹד ${n(b)}. כַּמָּה פְּרָחִים יֵשׁ בַּגַּן?` },
  { op: 'add', text: (a, b) => `עַל הָעֵץ יָשְׁבוּ ${n(a)} צִפֳּרִים. בָּאוּ עוֹד ${n(b)}. כַּמָּה צִפֳּרִים יֵשׁ עַל הָעֵץ?` },
  { op: 'add', text: (a, b) => `לְדִינִי יֵשׁ ${n(a)} בָּלוֹנִים אֲדֻמִּים, וְעוֹד ${n(b)} בָּלוֹנִים כְּחֻלִּים. כַּמָּה בָּלוֹנִים יֵשׁ לוֹ בְּסַךְ הַכֹּל?` },
  { op: 'add', text: (a, b) => `בַּכִּתָּה יֵשׁ ${n(a)} בָּנִים וְעוֹד ${n(b)} בָּנוֹת. כַּמָּה יְלָדִים יֵשׁ בַּכִּתָּה?` },
  { op: 'sub', text: (a, b) => `בַּצַּלַּחַת הָיוּ ${n(a)} עוּגִיּוֹת. דִּינִי אָכַל ${n(b)}. כַּמָּה עוּגִיּוֹת נִשְׁאֲרוּ?` },
  { op: 'sub', text: (a, b) => `בַּבְּרֵכָה שָׂחוּ ${n(a)} בַּרְוָזִים. ${n(b)} יָצְאוּ מֵהַמַּיִם. כַּמָּה בַּרְוָזִים נִשְׁאֲרוּ בַּבְּרֵכָה?` },
  { op: 'sub', text: (a, b) => `עַל הַמַּדָּף הָיוּ ${n(a)} סְפָרִים. דִּינִי לָקַח ${n(b)}. כַּמָּה סְפָרִים נִשְׁאֲרוּ עַל הַמַּדָּף?` },
  { op: 'sub', text: (a, b) => `בָּאוֹטוֹבּוּס הָיוּ ${n(a)} נוֹסְעִים. בַּתַּחֲנָה יָרְדוּ ${n(b)}. כַּמָּה נוֹסְעִים נִשְׁאֲרוּ?` },
  { op: 'mul', text: (a, b) => `בְּכָל שׁוּרָה יֵשׁ ${n(a)} כִּסְאוֹת. יֵשׁ ${n(b)} שׁוּרוֹת. כַּמָּה כִּסְאוֹת יֵשׁ?` },
  { op: 'mul', text: (a, b) => `כָּל עוּגָה עוֹלָה ${n(a)} שְׁקָלִים. דִּינִי קָנָה ${n(b)} עוּגוֹת. כַּמָּה שְׁקָלִים שִׁלֵּם?` },
  { op: 'div', text: (a, b) => `${n(a)} יְלָדִים מִתְחַלְּקִים לִקְבוּצוֹת שֶׁל ${n(b)}. כַּמָּה קְבוּצוֹת יֵשׁ?` },
  { op: 'add', text: (a, b) => `בַּקֻּפְסָה יֵשׁ ${n(a)} עֶפְרוֹנוֹת אֲדֻמִּים, וְעוֹד ${n(b)} עֶפְרוֹנוֹת כְּחֻלִּים. כַּמָּה עֶפְרוֹנוֹת יֵשׁ בַּקֻּפְסָה?` },
  { op: 'add', text: (a, b) => `דִּינִי קָרָא ${n(a)} עַמּוּדִים בַּבֹּקֶר, וְעוֹד ${n(b)} עַמּוּדִים בָּעֶרֶב. כַּמָּה עַמּוּדִים קָרָא בְּסַךְ הַכֹּל?` },
  { op: 'add', text: (a, b) => `בַּחַוָּה יֵשׁ ${n(a)} פָּרוֹת וְעוֹד ${n(b)} סוּסִים. כַּמָּה חַיּוֹת יֵשׁ בַּחַוָּה?` },
  { op: 'add', text: (a, b) => `בַּקְּבוּצָה שֶׁל דִּינִי יֵשׁ ${n(a)} שַׂחְקָנִים. הִצְטָרְפוּ עוֹד ${n(b)}. כַּמָּה שַׂחְקָנִים יֵשׁ עַכְשָׁו?` },
  { op: 'add', text: (a, b) => `בַּמִּשְׂחָק הָרִאשׁוֹן דִּינִי הִבְקִיעַ ${n(a)} שְׁעָרִים, וּבַשֵּׁנִי ${n(b)}. כַּמָּה שְׁעָרִים הִבְקִיעַ בְּסַךְ הַכֹּל?` },
  { op: 'add', text: (a, b) => `בַּסַּל יֵשׁ ${n(a)} תַּפּוּחִים, וְעוֹד ${n(b)} אַגָּסִים. כַּמָּה פֵּרוֹת יֵשׁ בַּסַּל?` },
  { op: 'add', text: (a, b) => `בַּחֲנָיָה עוֹמְדוֹת ${n(a)} מְכוֹנִיּוֹת. הִגִּיעוּ עוֹד ${n(b)}. כַּמָּה מְכוֹנִיּוֹת יֵשׁ בַּחֲנָיָה?` },
  { op: 'add', text: (a, b) => `לְדִינִי יֵשׁ ${n(a)} שְׁקָלִים. סַבְתָּא נָתְנָה לוֹ עוֹד ${n(b)}. כַּמָּה שְׁקָלִים יֵשׁ לוֹ עַכְשָׁו?` },
  { op: 'sub', text: (a, b) => `עַל הָעֵץ הָיוּ ${n(a)} תַּפּוּחִים. ${n(b)} נָפְלוּ. כַּמָּה תַּפּוּחִים נִשְׁאֲרוּ עַל הָעֵץ?` },
  { op: 'sub', text: (a, b) => `לְדִינִי הָיוּ ${n(a)} בָּלוֹנִים. ${n(b)} עָפוּ. כַּמָּה בָּלוֹנִים נִשְׁאֲרוּ?` },
  { op: 'sub', text: (a, b) => `בַּכִּתָּה יֵשׁ ${n(a)} יְלָדִים. ${n(b)} יְלָדִים יָצְאוּ לַהַפְסָקָה. כַּמָּה יְלָדִים נִשְׁאֲרוּ בַּכִּתָּה?` },
  { op: 'sub', text: (a, b) => `לְדִינִי הָיוּ ${n(a)} שְׁקָלִים. הוּא שִׁלֵּם ${n(b)} שְׁקָלִים עַל גְּלִידָה. כַּמָּה שְׁקָלִים נִשְׁאֲרוּ לוֹ?` },
  { op: 'sub', text: (a, b) => `בַּסֵּפֶר יֵשׁ ${n(a)} עַמּוּדִים. דִּינִי כְּבָר קָרָא ${n(b)}. כַּמָּה עַמּוּדִים נִשְׁאֲרוּ לוֹ לִקְרֹא?` },
  { op: 'sub', text: (a, b) => `בַּגַּן הָיוּ ${n(a)} פַּרְפָּרִים. ${n(b)} עָפוּ מִשָּׁם. כַּמָּה פַּרְפָּרִים נִשְׁאֲרוּ בַּגַּן?` },
  { op: 'mul', text: (a, b) => `בְּכָל שַׂקִּית יֵשׁ ${n(a)} סֻכָּרִיּוֹת. דִּינִי קָנָה ${n(b)} שַׂקִּיּוֹת. כַּמָּה סֻכָּרִיּוֹת יֵשׁ לוֹ?` },
  { op: 'mul', text: (a, b) => `בְּכָל קְבוּצָה יֵשׁ ${n(a)} שַׂחְקָנִים. יֵשׁ ${n(b)} קְבוּצוֹת. כַּמָּה שַׂחְקָנִים יֵשׁ בְּסַךְ הַכֹּל?` },
  { op: 'mul', text: (a, b) => `בְּכָל יוֹם דִּינִי קוֹרֵא ${n(a)} עַמּוּדִים. הוּא קָרָא כָּךְ ${n(b)} יָמִים. כַּמָּה עַמּוּדִים קָרָא?` },
  { op: 'mul', text: (a, b) => `בְּכָל אַרְגָּז יֵשׁ ${n(a)} בַּקְבּוּקִים. יֵשׁ ${n(b)} אַרְגָּזִים. כַּמָּה בַּקְבּוּקִים יֵשׁ?` },
  { op: 'div', text: (a, b) => `${n(a)} עוּגִיּוֹת מְסֻדָּרוֹת שָׁוֶה בְּשָׁוֶה עַל ${n(b)} צַלָּחוֹת. כַּמָּה עוּגִיּוֹת יֵשׁ בְּכָל צַלַּחַת?` },
  { op: 'div', text: (a, b) => `דִּינִי חִלֵּק ${n(a)} מַדְבֵּקוֹת שָׁוֶה בְּשָׁוֶה בֵּין ${n(b)} חֲבֵרִים. כַּמָּה מַדְבֵּקוֹת קִבֵּל כָּל חָבֵר?` },
  { op: 'add', text: (a, b) => `בַּבֹּקֶר הָיוּ בַּגַּן ${n(a)} יְלָדִים. אַחַר כָּךְ הִגִּיעוּ עוֹד ${n(b)}. כַּמָּה יְלָדִים יֵשׁ בַּגַּן?` },
  { op: 'add', text: (a, b) => `דִּינִי אָסַף ${n(a)} צְדָפִים בַּבֹּקֶר, וְעוֹד ${n(b)} צְדָפִים בָּעֶרֶב. כַּמָּה צְדָפִים אָסַף?` },
  { op: 'add', text: (a, b) => `בַּמַּדָּף יֵשׁ ${n(a)} סְפָרִים עַל חַיּוֹת, וְעוֹד ${n(b)} סְפָרִים עַל הֶחָלָל. כַּמָּה סְפָרִים יֵשׁ בַּמַּדָּף?` },
  { op: 'sub', text: (a, b) => `בַּקֻּפְסָה הָיוּ ${n(a)} עֶפְרוֹנוֹת. ${n(b)} נִשְׁבְּרוּ. כַּמָּה עֶפְרוֹנוֹת שְׁלֵמִים נִשְׁאֲרוּ?` },
  { op: 'sub', text: (a, b) => `בַּמְּקָרֵר הָיוּ ${n(a)} בֵּיצִים. אִמָּא אָפְתָה עוּגָה עִם ${n(b)} מֵהֶן. כַּמָּה בֵּיצִים נִשְׁאֲרוּ?` },
  { op: 'sub', text: (a, b) => `בַּשַּׂקִּית הָיוּ ${n(a)} סֻכָּרִיּוֹת. דִּינִי נָתַן לַחֲבֵרִים ${n(b)}. כַּמָּה סֻכָּרִיּוֹת נִשְׁאֲרוּ לוֹ?` },
  { op: 'mul', text: (a, b) => `בְּכָל חֲבִילָה יֵשׁ ${n(a)} מַדְבֵּקוֹת. דִּינִי קִבֵּל ${n(b)} חֲבִילוֹת. כַּמָּה מַדְבֵּקוֹת קִבֵּל?` },
  { op: 'mul', text: (a, b) => `כָּל כַּרְטִיס לַקּוֹלְנוֹעַ עוֹלֶה ${n(a)} שְׁקָלִים. קָנוּ ${n(b)} כַּרְטִיסִים. כַּמָּה שְׁקָלִים שִׁלְּמוּ?` },
  { op: 'div', text: (a, b) => `${n(a)} כַּדּוּרִים מְחֻלָּקִים שָׁוֶה בְּשָׁוֶה בֵּין ${n(b)} סַלִּים. כַּמָּה כַּדּוּרִים יֵשׁ בְּכָל סַל?` },
  { op: 'div', text: (a, b) => `בַּכִּתָּה יֵשׁ ${n(a)} יְלָדִים, ${n(b)} יְלָדִים לְיַד כָּל שֻׁלְחָן. כַּמָּה שֻׁלְחָנוֹת יֵשׁ?` },
  { op: 'add', text: (a, b) => `בַּחֲנוּת הָיוּ ${n(a)} בָּלוֹנִים אֲדֻמִּים, וְעוֹד ${n(b)} בָּלוֹנִים צְהֻבִּים. כַּמָּה בָּלוֹנִים הָיוּ בַּחֲנוּת?` },
  { op: 'add', text: (a, b) => `דִּינִי צִיֵּר ${n(a)} צִיּוּרִים בְּיוֹם רִאשׁוֹן, וְעוֹד ${n(b)} צִיּוּרִים בְּיוֹם שֵׁנִי. כַּמָּה צִיּוּרִים צִיֵּר?` },
  { op: 'add', text: (a, b) => `בָּאָקְוַרְיוּם יֵשׁ ${n(a)} דָּגִים כְּתֻמִּים, וְעוֹד ${n(b)} דָּגִים כְּחֻלִּים. כַּמָּה דָּגִים יֵשׁ בָּאָקְוַרְיוּם?` },
  { op: 'add', text: (a, b) => `בַּכִּתָּה יֵשׁ ${n(a)} כִּסְאוֹת. הֵבִיאוּ עוֹד ${n(b)} כִּסְאוֹת. כַּמָּה כִּסְאוֹת יֵשׁ עַכְשָׁו?` },
  { op: 'sub', text: (a, b) => `עַל הַחוֹף הָיוּ ${n(a)} שְׁחָפִים. ${n(b)} שְׁחָפִים עָפוּ. כַּמָּה שְׁחָפִים נִשְׁאֲרוּ עַל הַחוֹף?` },
  { op: 'sub', text: (a, b) => `בַּצִּנְצֶנֶת הָיוּ ${n(a)} עוּגִיּוֹת. הַיְּלָדִים אָכְלוּ ${n(b)}. כַּמָּה עוּגִיּוֹת נִשְׁאֲרוּ?` },
  { op: 'sub', text: (a, b) => `בַּגִּנָּה צָמְחוּ ${n(a)} פְּרָחִים. דִּינִי קָטַף ${n(b)}. כַּמָּה פְּרָחִים נִשְׁאֲרוּ בַּגִּנָּה?` },
  { op: 'sub', text: (a, b) => `בַּמִּגְרָשׁ שִׂחֲקוּ ${n(a)} יְלָדִים. ${n(b)} יְלָדִים הָלְכוּ הַבַּיְתָה. כַּמָּה יְלָדִים נִשְׁאֲרוּ בַּמִּגְרָשׁ?` },
  { op: 'mul', text: (a, b) => `לְדִינִי יֵשׁ ${n(b)} קֻפְסָאוֹת, וּבְכָל קֻפְסָה ${n(a)} צְבָעִים. כַּמָּה צְבָעִים יֵשׁ לוֹ?` },
  { op: 'mul', text: (a, b) => `בַּפַּרְדֵּס יֵשׁ ${n(b)} עֵצִים, וְעַל כָּל עֵץ ${n(a)} תַּפּוּזִים. כַּמָּה תַּפּוּזִים יֵשׁ?` },
  { op: 'div', text: (a, b) => `${n(a)} פְּרָחִים מְחֻלָּקִים שָׁוֶה בְּשָׁוֶה בֵּין ${n(b)} אֲגַרְטָלִים. כַּמָּה פְּרָחִים יֵשׁ בְּכָל אֲגַרְטָל?` },
  { op: 'div', text: (a, b) => `בַּטִּיּוּל ${n(a)} תַּלְמִידִים הִתְחַלְּקוּ לִקְבוּצוֹת שֶׁל ${n(b)}. כַּמָּה קְבוּצוֹת הָיוּ?` },
  { op: 'add', text: (a, b) => `בַּבְּרֵכָה שָׂחוּ ${n(a)} יְלָדִים. קָפְצוּ לַמַּיִם עוֹד ${n(b)}. כַּמָּה יְלָדִים בַּבְּרֵכָה עַכְשָׁו?` },
  { op: 'add', text: (a, b) => `לְדִינִי יֵשׁ ${n(a)} מְכוֹנִיּוֹת צַעֲצוּעַ. הוּא קִבֵּל בְּמַתָּנָה עוֹד ${n(b)}. כַּמָּה מְכוֹנִיּוֹת יֵשׁ לוֹ?` },
  { op: 'add', text: (a, b) => `עַל הַשֻּׁלְחָן יֵשׁ ${n(a)} כּוֹסוֹת כְּחֻלּוֹת, וְעוֹד ${n(b)} כּוֹסוֹת אֲדֻמּוֹת. כַּמָּה כּוֹסוֹת יֵשׁ עַל הַשֻּׁלְחָן?` },
  { op: 'sub', text: (a, b) => `בַּקֻּפְסָה הָיוּ ${n(a)} צְבָעִים. ${n(b)} צְבָעִים הָלְכוּ לְאִבּוּד. כַּמָּה צְבָעִים נִשְׁאֲרוּ?` },
  { op: 'sub', text: (a, b) => `דִּינִי צָרִיךְ לְהַשְׁקוֹת ${n(a)} עֲצִיצִים. הוּא כְּבָר הִשְׁקָה ${n(b)}. כַּמָּה עֲצִיצִים נִשְׁאֲרוּ לְהַשְׁקוֹת?` },
  { op: 'sub', text: (a, b) => `בָּאוֹטוֹבּוּס יָשְׁבוּ ${n(a)} יְלָדִים. בַּתַּחֲנָה יָרְדוּ ${n(b)} יְלָדִים. כַּמָּה יְלָדִים נִשְׁאֲרוּ בָּאוֹטוֹבּוּס?` },
  { op: 'mul', text: (a, b) => `בְּכָל שׁוּרָה בַּגִּנָּה שָׁתְלוּ ${n(a)} פְּרָחִים. יֵשׁ ${n(b)} שׁוּרוֹת. כַּמָּה פְּרָחִים שָׁתְלוּ?` },
  { op: 'div', text: (a, b) => `סַבְתָּא אָפְתָה ${n(a)} עוּגִיּוֹת, וְחִלְּקָה אוֹתָן שָׁוֶה בְּשָׁוֶה בֵּין ${n(b)} נְכָדִים. כַּמָּה עוּגִיּוֹת קִבֵּל כָּל נֶכֶד?` },
  { op: 'add', text: (a, b) => `בַּמִּשְׂחָק הָרִאשׁוֹן דִּינִי צָבַר ${n(a)} נְקֻדּוֹת, וּבַמִּשְׂחָק הַשֵּׁנִי ${n(b)} נְקֻדּוֹת. כַּמָּה נְקֻדּוֹת צָבַר בְּסַךְ הַכֹּל?` },
  { op: 'sub', text: (a, b) => `בָּאוּלָם יֵשׁ ${n(a)} כִּסְאוֹת. ${n(b)} כִּסְאוֹת כְּבָר תְּפוּסִים. כַּמָּה כִּסְאוֹת עוֹד פְּנוּיִים?` },
  { op: 'mulsub', text: (a, b, c) => `בַּגִּנָּה יֵשׁ ${n(a)} עֲצִיצִים, וּבְכָל עָצִיץ ${n(b)} פְּרָחִים. דִּינִי קָטַף ${n(c)} פְּרָחִים. כַּמָּה פְּרָחִים נִשְׁאֲרוּ?` },
  { op: 'mulsub', text: (a, b, c) => `בְּמֶשֶׁךְ ${n(a)} שָׁבוּעוֹת דִּינִי חָסַךְ ${n(b)} שְׁקָלִים בְּכָל שָׁבוּעַ. הוּא קָנָה כַּדּוּר שֶׁעוֹלֶה ${n(c)} שְׁקָלִים. כַּמָּה כֶּסֶף נִשְׁאַר לוֹ?` },
];

function storyOf(rng: () => number, op: (typeof STORIES)[number]['op'], params: () => number[]): Spec {
  const indexes = STORIES.map((story, index) => ({ story, index })).filter(({ story }) => story.op === op);
  const { index } = pick(rng, indexes);
  return { kind: 'story', params: [index, ...params()] };
}

function mulSpec(a: number, b: number): Spec {
  return { kind: 'mul', params: [a, b] };
}

function divSpec(divisor: number, quotient: number): Spec {
  return { kind: 'div', params: [divisor * quotient, divisor] };
}

type Maker = (rng: () => number) => Spec;

const after = (rng: () => number, max: number): Spec => ({ kind: 'after', params: [integer(rng, 1, max - 1)] });
const before = (rng: () => number, max: number): Spec => ({ kind: 'before', params: [integer(rng, 2, max)] });
const between = (rng: () => number, max: number): Spec => ({ kind: 'between', params: [integer(rng, 1, max - 2)] });
const double = (rng: () => number, max: number): Spec => { const a = integer(rng, 1, max); return add(a, a); };
function add3(rng: () => number, each: number, total: number, least = 1): Spec {
  for (let guard = 0; guard < 60; guard += 1) {
    const a = integer(rng, least, each);
    const b = integer(rng, least, each);
    const c = integer(rng, least, each);
    if (a + b + c <= total) return { kind: 'add3', params: [a, b, c] };
  }
  return { kind: 'add3', params: [1, 2, 3] };
}
// Numbers inside a Hebrew sentence start at 2: "1 יְחִידוֹת" or "1 פְּרָחִים" is not Hebrew.
const compose = (rng: () => number): Spec => ({ kind: 'compose', params: [integer(rng, 2, 9), integer(rng, 2, 9)] });
function missSub(rng: () => number, max: number): Spec {
  const a = integer(rng, 12, max);
  return { kind: 'missSub', params: [a, integer(rng, 2, Math.min(9, a - 1))] };
}
const half = (rng: () => number, max: number): Spec => ({ kind: 'frac', params: [0, 2 * integer(rng, 2, max / 2)] });
function max3(rng: () => number, max: number): Spec {
  // Three numbers with the same tens digit in half the cases, so the ones decide.
  const base = integer(rng, 10, max - 10);
  const spread = rng() < 0.5 ? 9 : Math.floor(max / 4);
  const values = new Set<number>([base]);
  for (let guard = 0; values.size < 3 && guard < 60; guard += 1) values.add(Math.min(max, Math.max(10, base + integer(rng, -spread, spread))));
  let filler = 11;
  while (values.size < 3) values.add(filler++);
  return { kind: 'max3', params: [...values] };
}
function bridge10(rng: () => number): Spec {
  const a = integer(rng, 6, 9);
  return add(a, integer(rng, 11 - a, 9));
}
function subBridge(rng: () => number): Spec {
  const a = integer(rng, 11, 18);
  return sub(a, integer(rng, (a % 10) + 1, 9));
}
function smallStory(rng: () => number): Spec {
  return rng() < 0.5
    ? storyOf(rng, 'add', () => { const total = integer(rng, 4, 10); const a = integer(rng, 2, total - 2); return [a, total - a]; })
    : storyOf(rng, 'sub', () => { const a = integer(rng, 4, 10); return [a, integer(rng, 2, a - 2)]; });
}

const PLAN: Record<number, Record<number, Maker[]>> = {
  // Grade א׳ adds these to the classic grade א׳ questions in math.ts.
  1: {
    1: [(r) => after(r, 10), (r) => before(r, 10), (r) => cmp(r, 20)],
    2: [(r) => after(r, 20), (r) => before(r, 20), (r) => double(r, 5), (r) => add(10, integer(r, 1, 9))],
    3: [(r) => ({ kind: 'missAdd', params: [integer(r, 1, 9), 10] }), (r) => between(r, 20), bridge10, (r) => subPlain(r, 12, 19, 8)],
    4: [(r) => add3(r, 4, 10), (r) => double(r, 10), (r) => between(r, 50), (r) => addPlain(r, 89, 9), (r) => subPlain(r, 21, 99, 9), (r) => cmp(r, 100)],
    5: [compose, smallStory, (r) => after(r, 100), subBridge, (r) => { const total = integer(r, 11, 20); return { kind: 'missAdd', params: [integer(r, 1, total - 1), total] }; }],
    6: [(r) => { const a = integer(r, 1, 8); return add(a * 10, integer(r, 1, 9 - a) * 10); }, (r) => { const a = integer(r, 2, 10); return sub(a * 10, integer(r, 1, a - 1) * 10); }, (r) => { const step = pick(r, [2, 5, 10]); return { kind: 'seq', params: [step * integer(r, 0, step === 2 ? 20 : 8), step] }; }, (r) => add(integer(r, 1, 9) * 10, integer(r, 1, 9)), (r) => max3(r, 100)],
  },
  2: {
    1: [(r) => addPlain(r, 89, 9), (r) => subPlain(r, 11, 99, 9), (r) => cmp(r, 100), (r) => before(r, 100), (r) => between(r, 100), (r) => { const [a, b] = tryPick(() => [integer(r, 11, 79), integer(r, 1, 8) * 10], (x, y) => x + y < 100); return add(a, b); }],
    2: [(r) => { const a = integer(r, 1, 8); return add(a * 10, integer(r, 1, 9 - a) * 10); }, (r) => { const a = integer(r, 2, 9); return sub(a * 10, integer(r, 1, a - 1) * 10); }, (r) => { const step = pick(r, [2, 5, 10]); return { kind: 'seq', params: [step * integer(r, 0, 5), step] }; }, (r) => { const a = integer(r, 31, 99); return sub(a, integer(r, 1, Math.floor(a / 10) - 1) * 10); }],
    3: [(r) => addPlain(r, 80, 40, 11), (r) => subPlain(r, 30, 99, 40), (r) => ({ kind: 'tens', params: [integer(r, 11, 99)] }), compose, (r) => add3(r, 9, 25, 2), (r) => max3(r, 100)],
    4: [(r) => addCarry(r, 79, 9, 100), (r) => addCarry(r, 69, 39, 100, 11), (r) => { const total = integer(r, 3, 10) * 10; return { kind: 'missAdd', params: [integer(r, 1, total / 10 - 1) * 10 + (r() < 0.5 ? 0 : integer(r, 1, 9)), total] }; }, (r) => missSub(r, 60)],
    5: [(r) => subBorrow(r, 21, 99, 9), (r) => subBorrow(r, 31, 99, 39), (r) => mulSpec(pick(r, [2, 5, 10]), integer(r, 1, 10)), (r) => half(r, 40), (r) => add3(r, 20, 60, 5), (r) => mulSpec(pick(r, [3, 4]), integer(r, 2, 10))],
    6: [(r) => mulSpec(pick(r, [2, 3, 4, 5, 10]), integer(r, 2, 10)), (r) => storyOf(r, 'add', () => { const [a, b] = tryPick(() => [integer(r, 12, 60), integer(r, 5, 35)], (x, y) => x + y <= 100); return [a, b]; }), (r) => storyOf(r, 'sub', () => { const a = integer(r, 25, 90); return [a, integer(r, 5, a - 5)]; }), (r) => storyOf(r, 'mul', () => [pick(r, [2, 5, 10]), integer(r, 2, 9)]), (r) => storyOf(r, 'div', () => { const b = pick(r, [2, 5, 10]); return [b * integer(r, 2, 10), b]; }), (r) => { const a = integer(r, 1, 8); return add(a * 100, integer(r, 1, 9 - a) * 100); }, (r) => { const a = integer(r, 2, 9); return sub(a * 100, integer(r, 1, a - 1) * 100); }, (r) => ({ kind: 'hundreds', params: [integer(r, 101, 999)] }), (r) => cmp(r, 1000)],
  },
  3: {
    1: [(r) => mulSpec(integer(r, 2, 5), integer(r, 1, 10)), (r) => addCarry(r, 79, 29, 100), (r) => subBorrow(r, 31, 99, 29), (r) => { const step = pick(r, [3, 4, 25]); return { kind: 'seq', params: [step * integer(r, 0, 6), step] }; }, (r) => add3(r, 40, 100, 5), (r) => missSub(r, 99)],
    2: [(r) => mulSpec(integer(r, 2, 10), integer(r, 2, 10)), (r) => divSpec(pick(r, [2, 5, 10]), integer(r, 1, 10)), (r) => half(r, 100), (r) => storyOf(r, 'add', () => { const [a, b] = tryPick(() => [integer(r, 25, 70), integer(r, 12, 45)], (x, y) => !noCarry(x, y) && x + y <= 100); return [a, b]; }), (r) => storyOf(r, 'sub', () => { const a = integer(r, 40, 99); return [a, integer(r, 12, a - 10)]; })],
    3: [(r) => divSpec(integer(r, 2, 10), integer(r, 2, 10)), (r) => { const a = integer(r, 2, 9); return { kind: 'missMul', params: [a, a * integer(r, 2, 10)] }; }, (r) => mulSpec(integer(r, 3, 9), integer(r, 3, 9)), (r) => { const step = pick(r, [6, 7, 8, 9]); return { kind: 'seq', params: [step * integer(r, 1, 6), step] }; }, (r) => ({ kind: 'hundreds', params: [integer(r, 101, 999)] }), (r) => storyOf(r, 'mul', () => [integer(r, 3, 9), integer(r, 3, 9)])],
    4: [(r) => { const [a, b] = tryPick(() => [integer(r, 100, 800), integer(r, 11, 199)], (x, y) => noCarry(x, y) && x + y < 1000); return add(a, b); }, (r) => subPlain(r, 200, 999, 199), (r) => round(r, 10, 11, 499), (r) => mulSpec(integer(r, 2, 9) * 10, integer(r, 2, 9)), (r) => { const total = integer(r, 2, 10) * 100; return { kind: 'missAdd', params: [integer(r, 1, total / 10 - 1) * 10, total] }; }, (r) => max3(r, 999)],
    5: [(r) => { const [a, b] = tryPick(() => [integer(r, 100, 700), integer(r, 15, 290)], (x, y) => !noCarry(x, y) && x + y < 1000); return add(a, b); }, (r) => subBorrow(r, 200, 999, 290), (r) => storyOf(r, 'mul', () => [integer(r, 3, 9), integer(r, 3, 9)]), (r) => storyOf(r, 'div', () => { const b = integer(r, 2, 9); return [b * integer(r, 2, 9), b]; }), (r) => storyOf(r, 'add', () => { const [a, b] = tryPick(() => [integer(r, 120, 600), integer(r, 45, 380)], (x, y) => x + y < 1000); return [a, b]; }), (r) => storyOf(r, 'sub', () => { const a = integer(r, 300, 999); return [a, integer(r, 45, a - 100)]; }), (r) => divSpec(integer(r, 2, 9), integer(r, 2, 9) * 10)],
    6: [(r) => mulSpec(integer(r, 12, 49), integer(r, 2, 9)), (r) => cmp(r, 999), (r) => round(r, 100, 101, 949), (r) => ({ kind: 'order', params: [0, integer(r, 2, 20), integer(r, 2, 9), integer(r, 2, 9)] }), (r) => storyOf(r, 'mulsub', () => { const a = integer(r, 3, 6); const b = integer(r, 3, 9); return [a, b, integer(r, 2, a * b - 2)]; }), (r) => frac(r, true)],
  },
  4: {
    1: [(r) => { const [a, b] = tryPick(() => [integer(r, 1000, 7999), integer(r, 100, 1999)], (x, y) => x + y < 10000); return add(a, b); }, (r) => { const a = integer(r, 2000, 9999); return sub(a, integer(r, 100, a - 1000)); }, (r) => mulSpec(integer(r, 2, 9) * 10, integer(r, 2, 9)), (r) => round(r, 10, 101, 9989), (r) => max3(r, 9999), (r) => { const total = integer(r, 2, 10) * 1000; return { kind: 'missAdd', params: [integer(r, 1, total / 100 - 1) * 100, total] }; }],
    2: [(r) => mulSpec(integer(r, 25, 99), integer(r, 3, 9)), (r) => mulSpec(integer(r, 101, 399), integer(r, 2, 5)), (r) => mulSpec(integer(r, 2, 9) * 100, integer(r, 2, 9)), (r) => round(r, 100, 1001, 9949), (r) => cmp(r, 9999)],
    3: [(r) => divSpec(integer(r, 2, 9), integer(r, 11, 49)), (r) => divSpec(integer(r, 3, 9), integer(r, 21, 99)), (r) => divSpec(integer(r, 2, 9), integer(r, 2, 9) * 100), (r) => storyOf(r, 'mul', () => [integer(r, 12, 40), integer(r, 3, 9)]), (r) => { const step = pick(r, [25, 50, 125, 250]); return { kind: 'seq', params: [step * integer(r, 1, 8), step] }; }],
    4: [(r) => ({ kind: 'order', params: [0, integer(r, 2, 20), integer(r, 2, 9), integer(r, 2, 9)] }), (r) => { const b = integer(r, 2, 9); const c = integer(r, 2, 9); return { kind: 'order', params: [1, b, c, integer(r, 1, b * c - 1)] }; }, (r) => { const a = integer(r, 2, 9); return { kind: 'missMul', params: [a, a * integer(r, 2, 9) * 10] }; }, (r) => subBorrow(r, 1000, 9999, 2999), (r) => addCarry(r, 6999, 2999, 9999, 101), (r) => storyOf(r, 'div', () => { const b = integer(r, 3, 9); return [b * integer(r, 12, 40), b]; })],
    5: [(r) => frac(r, true), (r) => mulSpec(integer(r, 11, 19), integer(r, 11, 19)), (r) => storyOf(r, 'add', () => { const [a, b] = tryPick(() => [integer(r, 1200, 5800), integer(r, 350, 3900)], (x, y) => x + y < 10000); return [a, b]; }), (r) => storyOf(r, 'sub', () => { const a = integer(r, 2000, 9999); return [a, integer(r, 350, a - 500)]; }), (r) => { const a = integer(r, 2, 9); return { kind: 'missMul', params: [a, a * integer(r, 11, 30)] }; }],
    6: [(r) => frac(r, false), (r) => storyOf(r, 'mulsub', () => { const a = integer(r, 3, 9); const b = integer(r, 4, 12); return [a, b, integer(r, 2, a * b - 2)]; }), (r) => storyOf(r, 'div', () => { const b = integer(r, 3, 9); return [b * integer(r, 11, 25), b]; }), (r) => { const b = integer(r, 11, 25); const c = integer(r, 3, 9); return { kind: 'order', params: [1, b, c, integer(r, 10, b * c - 10)] }; }, (r) => mulSpec(integer(r, 21, 99), integer(r, 11, 19))],
  },
};

export const MATH_GRADES = Object.keys(PLAN).map(Number);

function frame(grade: number, level: number, spec: Spec): string {
  return `mg:${grade}:${level}:${spec.kind}:${spec.params.join(':')}`;
}

function result(spec: Spec): number | null {
  const [a = 0, b = 0, c = 0, d = 0] = spec.params;
  switch (spec.kind) {
    case 'add':
      return a + b;
    case 'sub':
      return a - b;
    case 'mul':
      return a * b;
    case 'div':
      return b !== 0 && a % b === 0 ? a / b : null;
    case 'missAdd':
      return b - a;
    case 'missMul':
      return a !== 0 && b % a === 0 ? b / a : null;
    case 'seq':
      return a + b * 3;
    case 'cmp':
      return Math.max(a, b);
    case 'tens':
      return Math.floor(a / 10);
    case 'round10':
      return Math.round(a / 10) * 10;
    case 'round100':
      return Math.round(a / 100) * 100;
    case 'order':
      return a === 0 ? b + c * d : b * c - d;
    case 'frac': {
      const fraction = FRACTIONS[a];
      if (!fraction || b % fraction.bottom !== 0) return null;
      return (b / fraction.bottom) * fraction.top;
    }
    case 'after':
      return a + 1;
    case 'before':
      return a - 1;
    case 'between':
      return a + 1;
    case 'add3':
      return a + b + c;
    case 'compose':
      return a * 10 + b;
    case 'max3':
      return Math.max(a, b, c);
    case 'hundreds':
      return Math.floor(a / 100);
    case 'missSub':
      return a;
    case 'story': {
      const story = STORIES[a];
      if (!story) return null;
      if (story.op === 'add') return b + c;
      if (story.op === 'sub') return b - c;
      if (story.op === 'mul') return b * c;
      if (story.op === 'div') return c !== 0 && b % c === 0 ? b / c : null;
      return b * c - d;
    }
  }
}

function slips(spec: Spec, answer: number): number[] {
  const [a = 0, b = 0, c = 0, d = 0] = spec.params;
  switch (spec.kind) {
    case 'add':
      return [answer - 10, answer + 10];
    case 'sub':
      return [answer + 10, answer - 10];
    case 'mul':
      return [a * (b + 1), a * (b - 1), (a + 1) * b, a + b];
    case 'div':
      return [answer + 1, answer - 1, answer + 10];
    case 'missMul':
      return [b - a, answer + 1, answer - 1];
    case 'order':
      return a === 0 ? [(b + c) * d] : [b * (c - d)];
    case 'frac': {
      const fraction = FRACTIONS[a];
      return fraction ? [b / fraction.bottom, b - answer, answer * 2] : [];
    }
    case 'round10':
      return [answer + 10, answer - 10];
    case 'after':
      return [a - 1, a, a + 2];
    case 'before':
      return [a + 1, a, a - 2];
    case 'between':
      return [a, a + 2, a + 3];
    case 'compose':
      return [b * 10 + a, a + b, a * 10];
    case 'missSub':
      return [a - b - b, b + (a - b) + 10, a + 1];
    case 'round100':
      return [answer + 100, answer - 100, Math.round(a / 10) * 10];
    case 'story': {
      const story = STORIES[a];
      if (story?.op === 'mul') return [b + c, b * (c + 1)];
      if (story?.op === 'div') return [b - c, answer + 1];
      if (story?.op === 'mulsub') return [b * c, b * c + d];
      return [answer + 10, answer - 10];
    }
    default:
      return [];
  }
}

const SHAPE: Record<GradeMathKind, MathKind> = {
  add: 'add',
  sub: 'sub',
  mul: 'mul',
  div: 'div',
  missAdd: 'missing',
  missMul: 'missing',
  seq: 'sequence',
  cmp: 'compare',
  tens: 'story',
  round10: 'round',
  round100: 'round',
  order: 'order',
  frac: 'order',
  story: 'story',
  after: 'missing',
  before: 'missing',
  between: 'missing',
  add3: 'add',
  compose: 'story',
  missSub: 'missing',
  max3: 'compare',
  hundreds: 'story',
};

export function buildGradeMath(grade: number, level: number, spec: Spec, rng: () => number): MathQuestion | null {
  const answer = result(spec);
  if (answer == null || !Number.isInteger(answer) || answer < 0) return null;
  const [a = 0, b = 0, c = 0, d = 0] = spec.params;
  const itemId = frame(grade, level, spec);
  const base = { itemId, level, kind: SHAPE[spec.kind], correctId: `n:${answer}` };
  const choices = smartChoices(answer, rng, slips(spec, answer));
  switch (spec.kind) {
    case 'add':
      return { ...base, prompt: 'כַּמָּה זֶה?', expression: `${a} + ${b}`, choices };
    case 'sub':
      return { ...base, prompt: 'כַּמָּה זֶה?', expression: `${a} − ${b}`, choices };
    case 'mul':
      return { ...base, prompt: 'כַּמָּה זֶה?', expression: `${a} × ${b}`, choices };
    case 'div':
      return { ...base, prompt: 'כַּמָּה זֶה?', expression: `${a} : ${b}`, choices };
    case 'missAdd':
      return { ...base, prompt: 'אֵיזֶה מִסְפָּר חָסֵר?', expression: `${a} + __ = ${b}`, choices };
    case 'missMul':
      return { ...base, prompt: 'אֵיזֶה מִסְפָּר חָסֵר?', expression: `${a} × __ = ${b}`, choices };
    case 'seq':
      return { ...base, prompt: 'מַה הַמִּסְפָּר הַבָּא?', expression: null, sequence: [a, a + b, a + 2 * b], choices };
    case 'cmp':
      return {
        ...base,
        prompt: 'אֵיזֶה מִסְפָּר יוֹתֵר גָּדוֹל?',
        expression: null,
        choices: shuffle(rng, [a, b]).map((value) => ({ id: `n:${value}`, label: String(value) })),
      };
    case 'tens':
      return { ...base, prompt: `כַּמָּה עֲשָׂרוֹת יֵשׁ בַּמִּסְפָּר ${n(a)}?`, expression: null, choices };
    case 'round10':
      return { ...base, prompt: 'עַגֵּל לָעֲשֶׂרֶת הַקְּרוֹבָה', expression: String(a), choices };
    case 'round100':
      return { ...base, prompt: 'עַגֵּל לַמֵּאָה הַקְּרוֹבָה', expression: String(a), choices };
    case 'order':
      return { ...base, prompt: 'כַּמָּה זֶה?', expression: a === 0 ? `${b} + ${c} × ${d}` : `${b} × ${c} − ${d}`, choices };
    case 'after':
      return { ...base, prompt: 'אֵיזֶה מִסְפָּר בָּא אַחֲרָיו?', expression: `${a} , __`, choices };
    case 'before':
      return { ...base, prompt: 'אֵיזֶה מִסְפָּר בָּא לְפָנָיו?', expression: `__ , ${a}`, choices };
    case 'between':
      return { ...base, prompt: 'אֵיזֶה מִסְפָּר חָסֵר בָּאֶמְצַע?', expression: `${a} , __ , ${a + 2}`, choices };
    case 'add3':
      return { ...base, prompt: 'כַּמָּה זֶה?', expression: `${a} + ${b} + ${c}`, choices };
    case 'compose':
      return { ...base, prompt: `${n(a)} עֲשָׂרוֹת וְעוֹד ${n(b)} יְחִידוֹת. אֵיזֶה מִסְפָּר זֶה?`, expression: null, choices };
    case 'missSub':
      return { ...base, prompt: 'אֵיזֶה מִסְפָּר חָסֵר?', expression: `__ − ${b} = ${a - b}`, choices };
    case 'max3':
      return {
        ...base,
        prompt: 'אֵיזֶה מִסְפָּר הֲכִי גָּדוֹל?',
        expression: null,
        choices: shuffle(rng, [a, b, c]).map((value) => ({ id: `n:${value}`, label: String(value) })),
      };
    case 'hundreds':
      return { ...base, prompt: `כַּמָּה מֵאוֹת יֵשׁ בַּמִּסְפָּר ${n(a)}?`, expression: null, choices };
    case 'frac': {
      const fraction = FRACTIONS[a]!;
      return { ...base, prompt: `כַּמָּה זֶה ${fraction.name} מִ־${n(b)}?`, expression: `${fraction.glyph} × ${b}`, choices };
    }
    case 'story': {
      const story = STORIES[a]!;
      return { ...base, prompt: story.text(b, c, d), expression: null, choices };
    }
  }
}

export function generateGradeMath(grade: number, level: number, rng: () => number): MathQuestion {
  const plan = PLAN[grade] ?? PLAN[2]!;
  const makers = plan[Math.min(6, Math.max(1, level))] ?? plan[1]!;
  for (let guard = 0; guard < 20; guard += 1) {
    const question = buildGradeMath(grade, level, pick(rng, makers)(rng), rng);
    if (question) return question;
  }
  return buildGradeMath(grade, level, { kind: 'add', params: [10, 10] }, rng)!;
}

export function rebuildGradeMath(itemId: string, rng: () => number): MathQuestion | null {
  const parts = itemId.split(':');
  if (parts[0] !== 'mg' || parts.length < 5) return null;
  const grade = Number(parts[1]);
  const level = Number(parts[2]);
  const kind = parts[3] as GradeMathKind;
  if (!(kind in SHAPE) || !Number.isFinite(grade) || !Number.isFinite(level)) return null;
  const params = parts.slice(4).map(Number);
  if (params.some((value) => !Number.isFinite(value))) return null;
  return buildGradeMath(grade, level, { kind, params }, rng);
}

/** Every step of every grade, for tests and content checks. */
export function sampleAll(rng: () => number, perStep = 40): MathQuestion[] {
  const out: MathQuestion[] = [];
  for (const grade of MATH_GRADES) {
    for (let level = 1; level <= 6; level += 1) {
      for (let index = 0; index < perStep; index += 1) out.push(generateGradeMath(grade, level, rng));
    }
  }
  return out;
}
