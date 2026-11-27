import { writeFileSync } from 'node:fs';

const DAGESH = '\u05BC';
const SHIN = '\u05C1';
const SIN = '\u05C2';

const consonants = [
  { id: 'alef', ch: 'א', onset: 'glottal', common: true },
  { id: 'bet', ch: 'ב', onset: 'b', dagesh: true, common: true },
  { id: 'vet', ch: 'ב', onset: 'v', common: false },
  { id: 'gimel', ch: 'ג', onset: 'g', common: true },
  { id: 'dalet', ch: 'ד', onset: 'd', common: true },
  { id: 'he', ch: 'ה', onset: 'h', common: true },
  { id: 'vav', ch: 'ו', onset: 'v', common: true },
  { id: 'zayin', ch: 'ז', onset: 'z', common: true },
  { id: 'chet', ch: 'ח', onset: 'ch', common: false },
  { id: 'tet', ch: 'ט', onset: 't', common: false },
  { id: 'yod', ch: 'י', onset: 'y', common: true },
  { id: 'kaf', ch: 'כ', onset: 'k', dagesh: true, common: true },
  { id: 'chaf', ch: 'כ', onset: 'ch', common: false },
  { id: 'lamed', ch: 'ל', onset: 'l', common: true },
  { id: 'mem', ch: 'מ', onset: 'm', common: true },
  { id: 'nun', ch: 'נ', onset: 'n', common: true },
  { id: 'samekh', ch: 'ס', onset: 's', common: true },
  { id: 'ayin', ch: 'ע', onset: 'glottal', common: false },
  { id: 'pe', ch: 'פ', onset: 'p', dagesh: true, common: true },
  { id: 'fe', ch: 'פ', onset: 'f', common: false },
  { id: 'tsadi', ch: 'צ', onset: 'ts', common: false },
  { id: 'kuf', ch: 'ק', onset: 'k', common: false },
  { id: 'resh', ch: 'ר', onset: 'r', common: true },
  { id: 'shin', ch: 'ש', onset: 'sh', shin: true, common: true },
  { id: 'sin', ch: 'ש', onset: 's', sin: true, common: false },
  { id: 'tav', ch: 'ת', onset: 't', common: true },
];

const vowels = [
  { id: 'kamatz', sound: 'a', kind: 'mark', mark: '\u05B8' },
  { id: 'patach', sound: 'a', kind: 'mark', mark: '\u05B7' },
  { id: 'segol', sound: 'e', kind: 'mark', mark: '\u05B6' },
  { id: 'tsere', sound: 'e', kind: 'mark', mark: '\u05B5' },
  { id: 'chirik', sound: 'i', kind: 'mark', mark: '\u05B4' },
  { id: 'cholam', sound: 'o', kind: 'mark', mark: '\u05B9' },
  { id: 'kubutz', sound: 'u', kind: 'mark', mark: '\u05BB' },
  { id: 'shuruk', sound: 'u', kind: 'shuruk' },
  { id: 'cholamMale', sound: 'o', kind: 'cholamMale' },
  { id: 'chirikMale', sound: 'i', kind: 'chirikMale', mark: '\u05B4' },
];

const hatafVowels = [
  { id: 'chatafPatach', sound: 'a', kind: 'hataf', mark: '\u05B2' },
  { id: 'chatafSegol', sound: 'e', kind: 'hataf', mark: '\u05B1' },
  { id: 'chatafKamatz', sound: 'o', kind: 'hataf', mark: '\u05B3' },
];

const hatafLetters = new Set(['alef', 'he', 'chet', 'ayin']);
const shvaLetters = ['bet', 'gimel', 'dalet', 'kaf', 'lamed', 'mem', 'shin', 'nun'];

function compose(cons, mark) {
  let text = cons.ch;
  if (cons.dagesh) text += DAGESH;
  if (cons.shin) text += SHIN;
  if (cons.sin) text += SIN;
  if (mark) text += mark;
  return text;
}

function syllableText(cons, vowel) {
  if (vowel.kind === 'shuruk') return `${compose(cons)}${compose({ ch: 'ו', dagesh: true })}`;
  if (vowel.kind === 'cholamMale') return `${compose(cons)}${compose({ ch: 'ו' }, '\u05B9')}`;
  if (vowel.kind === 'chirikMale') return `${compose(cons, vowel.mark)}י`;
  return compose(cons, vowel.mark);
}

function levelFor(cons, vowel) {
  if (vowel.kind === 'hataf' || vowel.id === 'shva') return 6;
  const basic = new Set(['kamatz', 'patach']);
  const mid = new Set(['segol', 'tsere', 'chirik']);
  const round = new Set(['cholam', 'kubutz', 'shuruk']);
  const male = new Set(['cholamMale', 'chirikMale']);
  if (!cons.common) return 5;
  if (basic.has(vowel.id)) return 1;
  if (mid.has(vowel.id)) return 2;
  if (round.has(vowel.id)) return 3;
  if (male.has(vowel.id)) return 4;
  return 4;
}

const syllables = [];

for (const cons of consonants) {
  for (const vowel of vowels) {
    if (cons.id === 'vav' && (vowel.kind === 'shuruk' || vowel.kind === 'cholamMale')) continue;
    if (!cons.common && (vowel.kind === 'cholamMale' || vowel.kind === 'chirikMale')) continue;
    const text = syllableText(cons, vowel);
    syllables.push({
      id: `${cons.id}-${vowel.id}`,
      text,
      level: levelFor(cons, vowel),
      consonant: cons.id,
      vowel: vowel.id,
      vowelSound: vowel.sound,
      onset: cons.onset,
      homophoneGroup: `${cons.onset}|${vowel.sound}`,
      difficulty: Number((levelFor(cons, vowel) / 7 + (cons.common ? 0 : 0.15)).toFixed(2)),
    });
  }
  if (hatafLetters.has(cons.id)) {
    for (const vowel of hatafVowels) {
      syllables.push({
        id: `${cons.id}-${vowel.id}`,
        text: compose(cons, vowel.mark),
        level: 6,
        consonant: cons.id,
        vowel: vowel.id,
        vowelSound: vowel.sound,
        onset: cons.onset,
        homophoneGroup: `${cons.onset}|${vowel.sound}`,
        difficulty: 0.92,
      });
    }
  }
}

for (const id of shvaLetters) {
  const cons = consonants.find((item) => item.id === id);
  syllables.push({
    id: `${id}-shva`,
    text: compose(cons, '\u05B0'),
    level: 6,
    consonant: id,
    vowel: 'shva',
    vowelSound: 'e',
    onset: cons.onset,
    homophoneGroup: `${cons.onset}|shva`,
    difficulty: 0.95,
  });
}

const closed = [
  ['dag', 'דָּג', 'a'],
  ['yad', 'יָד', 'a'],
  ['gan', 'גַּן', 'a'],
  ['har', 'הַר', 'a'],
  ['pe', 'פֶּה', 'e'],
  ['etz', 'עֵץ', 'e'],
  ['ben', 'בֵּן', 'e'],
  ['bat', 'בַּת', 'a'],
  ['dov', 'דֹּב', 'o'],
  ['lev', 'לֵב', 'e'],
  ['af', 'אַף', 'a'],
  ['gag', 'גַּג', 'a'],
  ['kaf', 'כַּף', 'a'],
  ['or', 'אוֹר', 'o'],
  ['sus', 'סוּס', 'u'],
  ['kof', 'קוֹף', 'o'],
  ['tut', 'תּוּת', 'u'],
  ['tzav', 'צָב', 'a'],
  ['kos', 'כּוֹס', 'o'],
  ['of', 'עוֹף', 'o'],
];

for (const [id, text, sound] of closed) {
  syllables.push({
    id: `closed-${id}`,
    text,
    level: 6,
    consonant: id,
    vowel: 'closed',
    vowelSound: sound,
    onset: id,
    homophoneGroup: `closed|${id}`,
    difficulty: 0.88,
  });
}

function w(id, word, syllablesText, emoji, category, level, difficulty, art) {
  return {
    id,
    word,
    plain: word.replace(/[\u0591-\u05C7]/g, ''),
    syllables: syllablesText.split('/'),
    emoji,
    category,
    level,
    difficulty,
    art,
    distractors: [],
  };
}

const words = [
  w('aba', 'אַבָּא', 'אַ/בָּא', '👨', 'family', 1, 0.12, 'a smiling father'),
  w('ima', 'אַמָּא', 'אַ/מָּא', '👩', 'family', 1, 0.12, 'a smiling mother'),
  w('saba', 'סַבָּא', 'סַ/בָּא', '👴', 'family', 1, 0.28, 'a kind grandfather'),
  w('ach', 'אָח', 'אָח', '👦', 'family', 1, 0.34, 'a boy, a brother'),
  w('bat', 'בַּת', 'בַּת', '👧', 'family', 1, 0.4, 'a girl, a daughter'),
  w('yad', 'יָד', 'יָד', '✋', 'body', 1, 0.18, 'an open hand'),
  w('af', 'אַף', 'אַף', '👃', 'body', 1, 0.32, 'a nose'),
  w('pe', 'פֶּה', 'פֶּה', '👄', 'body', 1, 0.36, 'a smiling mouth'),
  w('kaf', 'כַּף', 'כַּף', '🥄', 'home', 1, 0.42, 'a spoon'),
  w('yam', 'יָם', 'יָם', '🌊', 'nature', 1, 0.22, 'a blue sea'),
  w('har', 'הַר', 'הַר', '⛰️', 'nature', 1, 0.38, 'a green mountain'),
  w('gan', 'גַּן', 'גַּן', '🌷', 'nature', 1, 0.3, 'a small flower garden'),
  w('gag', 'גַּג', 'גַּג', '🏘️', 'home', 1, 0.46, 'a house roof'),
  w('dag', 'דָּג', 'דָּג', '🐟', 'animals', 1, 0.2, 'a friendly fish'),
  w('para', 'פָּרָה', 'פָּ/רָה', '🐄', 'animals', 1, 0.24, 'a spotted cow'),
  w('gamal', 'גָּמָל', 'גָּ/מָל', '🐫', 'animals', 1, 0.48, 'a camel'),
  w('tzav', 'צָב', 'צָב', '🐢', 'animals', 1, 0.5, 'a turtle'),
  w('chalav', 'חָלָב', 'חָ/לָב', '🥛', 'food', 1, 0.26, 'a glass of milk'),
  w('marak', 'מָרָק', 'מָ/רָק', '🍲', 'food', 1, 0.44, 'a bowl of soup'),
  w('salat', 'סָלָט', 'סָ/לָט', '🥗', 'food', 1, 0.52, 'a bowl of salad'),
  w('chala', 'חַלָּה', 'חַ/לָּה', '🍞', 'food', 1, 0.4, 'a braided challah'),
  w('basar', 'בָּשָׂר', 'בָּ/שָׂר', '🥩', 'food', 1, 0.56, 'a piece of meat on a plate'),
  w('daf', 'דַּף', 'דַּף', '📄', 'school', 1, 0.48, 'a sheet of paper'),
  w('pach', 'פַּח', 'פַּח', '🗑️', 'home', 1, 0.58, 'a small trash bin'),
  w('kelev', 'כֶּלֶב', 'כֶּ/לֶב', '🐶', 'animals', 1, 0.34, 'a friendly dog'),
  w('lechem', 'לֶחֶם', 'לֶ/חֶם', '🥖', 'food', 1, 0.36, 'a loaf of bread'),
  w('gever', 'גֶּבֶר', 'גֶּ/בֶר', '🧑', 'family', 1, 0.62, 'a man'),
  w('melech', 'מֶלֶךְ', 'מֶ/לֶךְ', '👑', 'people', 1, 0.7, 'a simple crown for a king'),
  w('degel', 'דֶּגֶל', 'דֶּ/גֶל', '🚩', 'school', 2, 0.62, 'a flag'),
  w('ben', 'בֵּן', 'בֵּן', '🧒', 'family', 2, 0.22, 'a child, a son'),
  w('dov', 'דֹּב', 'דֹּב', '🐻‍❄️', 'animals', 2, 0.2, 'a round bear'),
  w('sus', 'סוּס', 'סוּס', '🐴', 'animals', 2, 0.18, 'a horse'),
  w('lev', 'לֵב', 'לֵב', '❤️', 'body', 2, 0.24, 'a heart'),
  w('etz', 'עֵץ', 'עֵץ', '🌳', 'nature', 2, 0.28, 'a leafy tree'),
  w('or', 'אוֹר', 'אוֹר', '✨', 'nature', 2, 0.3, 'a glowing light'),
  w('kos', 'כּוֹס', 'כּוֹס', '🍵', 'home', 2, 0.26, 'a drinking cup'),
  w('tut', 'תּוּת', 'תּוּת', '🍓', 'food', 2, 0.34, 'a strawberry'),
  w('pil', 'פִּיל', 'פִּיל', '🐘', 'animals', 2, 0.32, 'an elephant'),
  w('dod', 'דּוֹד', 'דּוֹד', '🧔', 'family', 2, 0.38, 'an uncle waving'),
  w('doda', 'דּוֹדָה', 'דּוֹ/דָה', '🧕', 'family', 2, 0.4, 'an aunt smiling'),
  w('bayit', 'בַּיִת', 'בַּ/יִת', '🏡', 'home', 2, 0.22, 'a small house'),
  w('mayim', 'מַיִם', 'מַ/יִם', '💧', 'nature', 2, 0.2, 'a drop of water'),
  w('kadur', 'כַּדּוּר', 'כַּ/דּוּר', '⚽', 'toys', 2, 0.24, 'a ball'),
  w('balon', 'בַּלּוֹן', 'בַּ/לּוֹן', '🎈', 'toys', 2, 0.28, 'a red balloon'),
  w('chatul', 'חָתוּל', 'חָ/תוּל', '🐱', 'animals', 2, 0.3, 'a cat'),
  w('sefer', 'סֵפֶר', 'סֵ/פֶר', '📖', 'school', 2, 0.26, 'an open book'),
  w('regel', 'רֶגֶל', 'רֶ/גֶל', '🦶', 'body', 2, 0.36, 'a foot'),
  w('beten', 'בֶּטֶן', 'בֶּ/טֶן', '🔶', 'body', 2, 0.55, 'a child holding a round tummy, no other focus'),
  w('delet', 'דֶּלֶת', 'דֶּ/לֶת', '🚪', 'home', 2, 0.42, 'a door'),
  w('gezer', 'גֶּזֶר', 'גֶּ/זֶר', '🥕', 'food', 2, 0.33, 'a carrot'),
  w('beitza', 'בֵּיצָה', 'בֵּי/צָה', '🥚', 'food', 2, 0.44, 'an egg'),
  w('pita', 'פִּיתָה', 'פִּי/תָה', '🫓', 'food', 2, 0.48, 'a pita bread'),
  w('mitz', 'מֵיץ', 'מֵיץ', '🧃', 'food', 2, 0.4, 'a cup of juice'),
  w('rosh', 'רֹאשׁ', 'רֹאשׁ', '🗣️', 'body', 2, 0.46, 'a head in profile'),
  w('shen', 'שֵׁן', 'שֵׁן', '🦷', 'body', 2, 0.5, 'a tooth'),
  w('ozen', 'אֹזֶן', 'אֹ/זֶן', '👂', 'body', 2, 0.52, 'an ear'),
  w('kise', 'כִּסֵּא', 'כִּ/סֵא', '💺', 'home', 2, 0.38, 'a chair'),
  w('mita', 'מִטָּה', 'מִ/טָּה', '🛏️', 'home', 2, 0.42, 'a bed'),
  w('sir', 'סִיר', 'סִיר', '🥘', 'home', 2, 0.58, 'a cooking pot'),
  w('tzipor', 'צִפּוֹר', 'צִ/פּוֹר', '🐦', 'animals', 3, 0.34, 'a small bird'),
  w('kof', 'קוֹף', 'קוֹף', '🐵', 'animals', 3, 0.3, 'a monkey'),
  w('arnav', 'אַרְנָב', 'אַרְ/נָב', '🐰', 'animals', 3, 0.4, 'a rabbit'),
  w('parpar', 'פַּרְפַּר', 'פַּרְ/פַּר', '🦋', 'animals', 3, 0.46, 'a butterfly'),
  w('nemala', 'נְמָלָה', 'נְ/מָ/לָה', '🐜', 'animals', 3, 0.62, 'an ant'),
  w('dvora', 'דְּבוֹרָה', 'דְּ/בוֹ/רָה', '🐝', 'animals', 3, 0.66, 'a bee'),
  w('barvaz', 'בַּרְוָז', 'בַּרְ/וָז', '🦆', 'animals', 3, 0.58, 'a duck'),
  w('ez', 'עֵז', 'עֵז', '🐐', 'animals', 3, 0.5, 'a goat'),
  w('tarnegol', 'תַּרְנְגוֹל', 'תַּרְ/נְגוֹל', '🐓', 'animals', 3, 0.7, 'a rooster'),
  w('savta', 'סַבְתָּא', 'סַבְ/תָּא', '👵', 'family', 3, 0.36, 'a grandmother'),
  w('tinok', 'תִּינוֹק', 'תִּי/נוֹק', '👶', 'family', 3, 0.48, 'a baby'),
  w('achot', 'אָחוֹת', 'אָ/חוֹת', '👩‍🦱', 'family', 3, 0.52, 'a sister'),
  w('chalon', 'חַלּוֹן', 'חַ/לּוֹן', '🪟', 'home', 3, 0.44, 'a window'),
  w('shulchan', 'שֻׁלְחָן', 'שֻׁלְ/חָן', '🪵', 'home', 3, 0.6, 'a wooden table'),
  w('mafteach', 'מַפְתֵּחַ', 'מַפְ/תֵ/חַ', '🔑', 'home', 3, 0.68, 'a key'),
  w('shaon', 'שָׁעוֹן', 'שָׁ/עוֹן', '⏰', 'home', 3, 0.5, 'a clock'),
  w('karit', 'כַּרִּית', 'כַּ/רִּית', '🤍', 'home', 3, 0.64, 'a soft pillow'),
  w('smicha', 'שְׂמִיכָה', 'שְׂמִי/כָה', '🧶', 'home', 3, 0.72, 'a folded blanket'),
  w('bakbuk', 'בַּקְבּוּק', 'בַּקְ/בּוּק', '🍼', 'home', 3, 0.56, 'a bottle'),
  w('shemesh', 'שֶׁמֶשׁ', 'שֶׁ/מֶשׁ', '☀️', 'nature', 3, 0.22, 'a warm sun'),
  w('yareach', 'יָרֵחַ', 'יָ/רֵ/חַ', '🌙', 'nature', 3, 0.38, 'a crescent moon'),
  w('kochav', 'כּוֹכָב', 'כּוֹ/כָב', '⭐', 'nature', 3, 0.28, 'a star'),
  w('anan', 'עָנָן', 'עָ/נָן', '☁️', 'nature', 3, 0.42, 'a cloud'),
  w('geshem', 'גֶּשֶׁם', 'גֶּ/שֶׁם', '🌧️', 'nature', 3, 0.48, 'rain falling'),
  w('perach', 'פֶּרַח', 'פֶּ/רַח', '🌸', 'nature', 3, 0.32, 'a flower'),
  w('deshe', 'דֶּשֶׁא', 'דֶּ/שֶׁא', '🌱', 'nature', 3, 0.58, 'green grass'),
  w('ruach', 'רוּחַ', 'רוּ/חַ', '💨', 'nature', 3, 0.54, 'a puff of wind'),
  w('nahar', 'נָהָר', 'נָהָר', '🏞️', 'nature', 3, 0.6, 'a river'),
  w('uga', 'עוּגָה', 'עוּ/גָה', '🎂', 'food', 3, 0.3, 'a birthday cake'),
  w('glida', 'גְּלִידָה', 'גְּ/לִי/דָה', '🍦', 'food', 3, 0.46, 'a scoop of ice cream'),
  w('tapuach', 'תַּפּוּחַ', 'תַּ/פּוּ/חַ', '🍎', 'food', 3, 0.4, 'a red apple'),
  w('banana', 'בָּנָנָה', 'בָּ/נָ/נָה', '🍌', 'food', 3, 0.36, 'a banana'),
  w('gvina', 'גְּבִינָה', 'גְּ/בִי/נָה', '🧀', 'food', 3, 0.64, 'a wedge of cheese'),
  w('dvash', 'דְּבַשׁ', 'דְּבַשׁ', '🍯', 'food', 3, 0.7, 'a jar of honey'),
  w('iparon', 'עִפָּרוֹן', 'עִ/פָּ/רוֹן', '✏️', 'school', 3, 0.5, 'a pencil'),
  w('machberet', 'מַחְבֶּרֶת', 'מַחְ/בֶּ/רֶת', '📓', 'school', 4, 0.55, 'a notebook'),
  w('yalkut', 'יַלְקוּט', 'יַלְ/קוּט', '🎒', 'school', 4, 0.48, 'a school bag'),
  w('mora', 'מוֹרָה', 'מוֹ/רָה', '👩‍🏫', 'school', 4, 0.34, 'a teacher'),
  w('more', 'מוֹרֶה', 'מוֹ/רֶה', '👨‍🏫', 'school', 4, 0.36, 'a teacher'),
  w('kita', 'כִּתָּה', 'כִּ/תָּה', '🏫', 'school', 4, 0.4, 'a classroom'),
  w('luach', 'לוּחַ', 'לוּ/חַ', '🟩', 'school', 4, 0.52, 'a classroom board'),
  w('tzeva', 'צֶבַע', 'צֶ/בַע', '🎨', 'school', 4, 0.44, 'paints and a brush'),
  w('devek', 'דֶּבֶק', 'דֶּ/בֶק', '🧴', 'school', 4, 0.58, 'a glue bottle'),
  w('niyar', 'נְיָר', 'נְ/יָר', '📃', 'school', 4, 0.46, 'a piece of paper'),
  w('tik', 'תִּיק', 'תִּיק', '👜', 'school', 4, 0.42, 'a satchel'),
  w('madbeka', 'מַדְבֵּקָה', 'מַדְ/בֵּ/קָה', '🏷️', 'school', 4, 0.66, 'a sticker'),
  w('mechonit', 'מְכוֹנִית', 'מְ/כוֹ/נִית', '🚗', 'vehicles', 4, 0.4, 'a car'),
  w('otobus', 'אוֹטוֹבּוּס', 'אוֹ/טוֹ/בּוּס', '🚌', 'vehicles', 4, 0.5, 'a bus'),
  w('matos', 'מָטוֹס', 'מָ/טוֹס', '✈️', 'vehicles', 4, 0.32, 'an airplane'),
  w('rakevet', 'רַכֶּבֶת', 'רַ/כֶּ/בֶת', '🚂', 'vehicles', 4, 0.56, 'a train'),
  w('ofanayim', 'אוֹפַנַּיִם', 'אוֹ/פַ/נַּיִם', '🚲', 'vehicles', 4, 0.62, 'a bicycle'),
  w('sira', 'סִירָה', 'סִי/רָה', '⛵', 'vehicles', 4, 0.48, 'a sailboat'),
  w('kova', 'כּוֹבַע', 'כּוֹ/בַע', '🧢', 'clothes', 4, 0.3, 'a cap'),
  w('chultza', 'חוּלְצָה', 'חוּלְ/צָה', '👕', 'clothes', 4, 0.46, 'a t-shirt'),
  w('simla', 'שִׂמְלָה', 'שִׂמְ/לָה', '👗', 'clothes', 4, 0.58, 'a dress'),
  w('meil', 'מְעִיל', 'מְ/עִיל', '🧥', 'clothes', 4, 0.52, 'a coat'),
  w('gerev', 'גֶּרֶב', 'גֶּ/רֶב', '🧦', 'clothes', 4, 0.5, 'a sock'),
  w('naalayim', 'נַעֲלַיִם', 'נַ/עֲ/לַיִם', '👟', 'clothes', 5, 0.6, 'a pair of shoes'),
  w('michnasayim', 'מִכְנָסַיִם', 'מִכְ/נָ/סַיִם', '👖', 'clothes', 5, 0.7, 'a pair of pants'),
  w('tzaiif', 'צָעִיף', 'צָ/עִיף', '🧣', 'clothes', 5, 0.64, 'a scarf'),
  w('chagora', 'חֲגוֹרָה', 'חֲ/גוֹ/רָה', '🎗️', 'clothes', 5, 0.72, 'a belt'),
  w('buba', 'בּוּבָה', 'בּוּ/בָה', '🧸', 'toys', 4, 0.28, 'a doll'),
  w('tof', 'תֹּף', 'תֹּף', '🥁', 'toys', 4, 0.38, 'a drum'),
  w('paamon', 'פַּעֲמוֹן', 'פַּ/עֲ/מוֹן', '🔔', 'toys', 5, 0.66, 'a bell'),
  w('nadneda', 'נַדְנֵדָה', 'נַדְ/נֵ/דָה', '🪢', 'toys', 5, 0.58, 'a swing'),
  w('maglesha', 'מַגְלֵשָׁה', 'מַגְ/לֵ/שָׁה', '🛝', 'toys', 5, 0.74, 'a playground slide'),
  w('ohel', 'אֹהֶל', 'אֹ/הֶל', '⛺', 'toys', 4, 0.6, 'a tent'),
  w('mishpacha', 'מִשְׁפָּחָה', 'מִשְׁ/פָּ/חָה', '👨‍👩‍👧', 'family', 4, 0.57, 'a family together'),
  w('ratz', 'רָץ', 'רָץ', '🏃', 'actions', 4, 0.24, 'a child running'),
  w('yoshev', 'יוֹשֵׁב', 'יוֹ/שֵׁב', '🧘', 'actions', 4, 0.34, 'a child sitting'),
  w('ochel', 'אוֹכֵל', 'אוֹ/כֵל', '😋', 'actions', 4, 0.36, 'a child eating'),
  w('shote', 'שׁוֹתֶה', 'שׁוֹ/תֶה', '🥤', 'actions', 4, 0.4, 'a child drinking'),
  w('yashen', 'יָשֵׁן', 'יָ/שֵׁן', '😴', 'actions', 4, 0.32, 'a child sleeping'),
  w('kofetz', 'קוֹפֵץ', 'קוֹ/פֵץ', '🤸', 'actions', 4, 0.44, 'a child jumping'),
  w('roked', 'רוֹקֵד', 'רוֹ/קֵד', '💃', 'actions', 4, 0.46, 'a child dancing'),
  w('tzochek', 'צוֹחֵק', 'צוֹ/חֵק', '😄', 'actions', 4, 0.5, 'a child laughing'),
  w('boche', 'בּוֹכֶה', 'בּוֹ/כֶה', '😢', 'actions', 4, 0.48, 'a child crying, gently'),
  w('kore', 'קוֹרֵא', 'קוֹ/רֵא', '📕', 'actions', 4, 0.42, 'a child reading a book'),
  w('kotev', 'כּוֹתֵב', 'כּוֹ/תֵב', '✍️', 'actions', 4, 0.52, 'a child writing'),
  w('holech', 'הוֹלֵךְ', 'הוֹ/לֵךְ', '🚶', 'actions', 4, 0.38, 'a child walking'),
  w('shar', 'שָׁר', 'שָׁר', '🎤', 'actions', 4, 0.56, 'a child singing'),
  w('adom', 'אָדוֹם', 'אָ/דוֹם', '🔴', 'colors', 2, 0.42, 'a red circle'),
  w('kachol', 'כָּחֹל', 'כָּ/חֹל', '🔵', 'colors', 2, 0.46, 'a blue circle'),
  w('yarok', 'יָרוֹק', 'יָ/רוֹק', '🟢', 'colors', 2, 0.44, 'a green circle'),
  w('tzahov', 'צָהֹב', 'צָ/הֹב', '🟡', 'colors', 2, 0.48, 'a yellow circle'),
  w('lavan', 'לָבָן', 'לָ/בָן', '⚪', 'colors', 2, 0.4, 'a white circle'),
  w('shachor', 'שָׁחוֹר', 'שָׁ/חוֹר', '⚫', 'colors', 3, 0.52, 'a black circle'),
  w('varod', 'וָרוֹד', 'וָ/רוֹד', '🩷', 'colors', 3, 0.5, 'a pink circle'),
  w('sagol', 'סָגוֹל', 'סָ/גוֹל', '🟣', 'colors', 3, 0.56, 'a purple circle'),
  w('katom', 'כָּתֹם', 'כָּ/תֹם', '🟠', 'colors', 3, 0.54, 'an orange circle'),
  w('chum', 'חוּם', 'חוּם', '🟤', 'colors', 3, 0.48, 'a brown circle'),
  w('agvaniya', 'עֲגָבָנִיָּה', 'עֲ/גָ/בָ/נִיָּה', '🍅', 'food', 6, 0.7, 'a tomato'),
  w('melafefon', 'מְלָפְפוֹן', 'מְ/לָפְ/פוֹן', '🥒', 'food', 5, 0.68, 'a cucumber'),
  w('avatiach', 'אֲבַטִּיחַ', 'אֲ/בַ/טִּי/חַ', '🍉', 'food', 6, 0.62, 'a slice of watermelon'),
  w('tapuz', 'תַּפּוּז', 'תַּ/פּוּז', '🍊', 'food', 4, 0.36, 'an orange'),
  w('limon', 'לִימוֹן', 'לִי/מוֹן', '🍋', 'food', 4, 0.34, 'a lemon'),
  w('agas', 'אֲגַס', 'אֲ/גַס', '🍐', 'food', 5, 0.5, 'a pear'),
  w('anavim', 'עֲנָבִים', 'עֲ/נָ/בִים', '🍇', 'food', 5, 0.6, 'a bunch of grapes'),
  w('afarsek', 'אֲפַרְסֵק', 'אֲ/פַרְ/סֵק', '🍑', 'food', 6, 0.74, 'a peach'),
  w('chasa', 'חַסָּה', 'חַ/סָּה', '🥬', 'food', 4, 0.58, 'a head of lettuce'),
  w('orez', 'אֹרֶז', 'אֹ/רֶז', '🍚', 'food', 4, 0.54, 'a bowl of rice'),
  w('sukarya', 'סוּכָרִיָּה', 'סוּ/כָּ/רִיָּה', '🍬', 'food', 5, 0.64, 'a wrapped candy'),
  w('ugiyah', 'עוּגִיָּה', 'עוּ/גִיָּה', '🍪', 'food', 5, 0.48, 'a cookie'),
  w('shokolad', 'שׁוֹקוֹלָד', 'שׁוֹ/קוֹ/לָד', '🍫', 'food', 5, 0.42, 'a bar of chocolate'),
  w('pitriya', 'פִּטְרִיָּה', 'פִּטְ/רִיָּה', '🍄', 'nature', 6, 0.72, 'a mushroom'),
  w('nachash', 'נָחָשׁ', 'נָ/חָשׁ', '🐍', 'animals', 4, 0.46, 'a friendly snake'),
  w('dolfin', 'דּוֹלְפִין', 'דּוֹלְ/פִין', '🐬', 'animals', 5, 0.55, 'a dolphin'),
  w('karish', 'כָּרִישׁ', 'כָּ/רִישׁ', '🦈', 'animals', 5, 0.7, 'a shark'),
  w('yanshuf', 'יַנְשׁוּף', 'יַנְ/שׁוּף', '🦉', 'animals', 5, 0.66, 'an owl'),
  w('achbar', 'עַכְבָּר', 'עַכְ/בָּר', '🐭', 'animals', 5, 0.58, 'a mouse'),
  w('chamor', 'חֲמוֹר', 'חֲ/מוֹר', '🫏', 'animals', 5, 0.52, 'a donkey'),
  w('keves', 'כֶּבֶשׂ', 'כֶּ/בֶשׂ', '🐑', 'animals', 4, 0.6, 'a sheep'),
  w('tzfardea', 'צְפַרְדֵּעַ', 'צְפַרְ/דֵּ/עַ', '🐸', 'animals', 6, 0.8, 'a frog'),
  w('chipushit', 'חִפּוּשִׁית', 'חִ/פּוּ/שִׁית', '🐞', 'animals', 6, 0.76, 'a ladybug'),
  w('shablul', 'שַׁבְלוּל', 'שַׁבְ/לוּל', '🐌', 'animals', 6, 0.78, 'a snail'),
  w('zebra', 'זֶבְּרָה', 'זֶ/בְּרָה', '🦓', 'animals', 5, 0.46, 'a zebra'),
  w('jirafa', 'גִּירָפָה', 'גִּי/רָ/פָה', '🦒', 'animals', 5, 0.5, 'a giraffe'),
  w('pingvin', 'פִּינְגְּוִין', 'פִּינְ/גְּוִין', '🐧', 'animals', 6, 0.68, 'a penguin'),
  w('kanguru', 'קַנְגּוּרוּ', 'קַנְ/גּוּ/רוּ', '🦘', 'animals', 6, 0.64, 'a kangaroo'),
  w('arye', 'אַרְיֵה', 'אַרְ/יֵה', '🦁', 'animals', 5, 0.56, 'a lion'),
  w('dubon', 'דֻּבּוֹן', 'דֻּ/בּוֹן', '🐻', 'toys', 5, 0.6, 'a teddy bear'),
  w('matzlema', 'מַצְלֵמָה', 'מַצְ/לֵ/מָה', '📷', 'home', 6, 0.7, 'a camera'),
  w('mekarer', 'מְקָרֵר', 'מְ/קָ/רֵר', '🧊', 'home', 5, 0.62, 'a refrigerator'),
  w('tanur', 'תַּנּוּר', 'תַּ/נּוּר', '🔥', 'home', 4, 0.64, 'an oven'),
  w('mara', 'מַרְאָה', 'מַרְ/אָה', '🪞', 'home', 4, 0.6, 'a mirror'),
  w('mazleg', 'מַזְלֵג', 'מַזְ/לֵג', '🍴', 'home', 4, 0.5, 'a fork'),
  w('tzalachat', 'צַלַּחַת', 'צַ/לַּ/חַת', '🍽️', 'home', 5, 0.54, 'a plate'),
  w('miklachat', 'מִקְלַחַת', 'מִקְ/לַ/חַת', '🚿', 'home', 6, 0.66, 'a shower'),
  w('ambatya', 'אַמְבַּטְיָה', 'אַמְ/בַּטְ/יָה', '🛁', 'home', 6, 0.72, 'a bathtub'),
  w('sapa', 'סַפָּה', 'סַ/פָּה', '🪑', 'home', 4, 0.42, 'a long sofa'),
  w('vilon', 'וִילוֹן', 'וִי/לוֹן', '🎏', 'home', 5, 0.58, 'a hanging curtain'),
  w('menora', 'מְנוֹרָה', 'מְ/נוֹ/רָה', '💡', 'home', 5, 0.5, 'a lamp'),
  w('mitbach', 'מִטְבָּח', 'מִטְ/בָּח', '🍳', 'home', 4, 0.62, 'a kitchen'),
  w('cheder', 'חֶדֶר', 'חֶ/דֶר', '🛋️', 'home', 3, 0.46, 'a small bedroom'),
  w('sheleg', 'שֶׁלֶג', 'שֶׁ/לֶג', '❄️', 'nature', 4, 0.44, 'falling snow'),
  w('keshet', 'קֶשֶׁת', 'קֶ/שֶׁת', '🌈', 'nature', 4, 0.4, 'a rainbow'),
  w('chol', 'חוֹל', 'חוֹל', '🏖️', 'nature', 4, 0.38, 'a sandy beach'),
  w('even', 'אֶבֶן', 'אֶ/בֶן', '🪨', 'nature', 4, 0.48, 'a stone'),
  w('ale', 'עָלֶה', 'עָ/לֶה', '🍃', 'nature', 4, 0.42, 'a leaf'),
  w('yaar', 'יַעַר', 'יַ/עַר', '🌲', 'nature', 4, 0.5, 'a forest'),
  w('agam', 'אֲגַם', 'אֲ/גַם', '🛶', 'nature', 5, 0.56, 'a quiet lake'),
  w('shamayim', 'שָׁמַיִם', 'שָׁ/מַ/יִם', '🌌', 'nature', 4, 0.46, 'a sky with soft clouds'),
  w('oniya', 'אֳנִיָּה', 'אֳ/נִיָּה', '🚢', 'vehicles', 6, 0.6, 'a ship'),
  w('masaIt', 'מַשָּׂאִית', 'מַ/שָּׂ/אִית', '🚚', 'vehicles', 6, 0.74, 'a truck'),
  w('helikopter', 'הֶלִיקוֹפְּטֶר', 'הֶ/לִי/קוֹפְּ/טֶר', '🚁', 'vehicles', 6, 0.82, 'a helicopter'),
  w('ofanoa', 'אוֹפַנּוֹעַ', 'אוֹ/פַ/נּוֹ/עַ', '🛵', 'vehicles', 6, 0.78, 'a scooter'),
  w('misparayim', 'מִסְפָּרַיִם', 'מִסְ/פָּ/רַיִם', '✂️', 'school', 5, 0.68, 'a pair of scissors'),
  w('sargel', 'סַרְגֵּל', 'סַרְ/גֵּל', '📏', 'school', 5, 0.64, 'a ruler'),
  w('machak', 'מַחַק', 'מַ/חַק', '🧼', 'school', 3, 0.5, 'an eraser'),
  w('etzba', 'אֶצְבַּע', 'אֶצְ/בַּע', '👆', 'body', 5, 0.62, 'a pointing finger'),
  w('katef', 'כָּתֵף', 'כָּ/תֵף', '💪', 'body', 5, 0.66, 'a shoulder'),
  w('lashon', 'לָשׁוֹן', 'לָ/שׁוֹן', '👅', 'body', 4, 0.56, 'a tongue'),
  w('sear', 'שֵׂעָר', 'שֵׂ/עָר', '💇', 'body', 4, 0.54, 'a head of hair'),
  w('berech', 'בֶּרֶךְ', 'בֶּ/רֶךְ', '🦵', 'body', 5, 0.7, 'a knee'),
  w('gav', 'גַּב', 'גַּב', '🧍', 'body', 2, 0.6, 'a child seen from the back'),
  w('ayin', 'עַיִן', 'עַ/יִן', '👁️', 'body', 3, 0.36, 'an eye'),
  w('mishkafayim', 'מִשְׁקָפַיִם', 'מִשְׁ/קָ/פַ/יִם', '👓', 'clothes', 6, 0.8, 'a pair of glasses'),
  w('pijama', 'פִּיגָ׳מָה', 'פִּי/גָ׳/מָה', '🛌', 'clothes', 5, 0.48, 'pajamas'),
  w('kaftor', 'כַּפְתּוֹר', 'כַּפְ/תּוֹר', '🔘', 'clothes', 5, 0.72, 'a button'),
  w('matana', 'מַתָּנָה', 'מַ/תָּ/נָה', '🎁', 'toys', 4, 0.4, 'a wrapped gift'),
  w('neirot', 'נֵרוֹת', 'נֵ/רוֹת', '🕯️', 'home', 4, 0.58, 'two candles'),
  w('yoman', 'יוֹמָן', 'יוֹ/מָן', '📔', 'school', 4, 0.5, 'a diary'),
];

const byCategory = new Map();
for (const word of words) {
  const list = byCategory.get(word.category) ?? [];
  list.push(word);
  byCategory.set(word.category, list);
}

for (const word of words) {
  const same = (byCategory.get(word.category) ?? []).filter((item) => item.id !== word.id);
  same.sort((a, b) => Math.abs(a.level - word.level) - Math.abs(b.level - word.level));
  const start = words.indexOf(word) % Math.max(1, same.length);
  const picked = [];
  for (let index = 0; index < same.length && picked.length < 3; index += 1) {
    picked.push(same[(start + index) % same.length].id);
  }
  if (picked.length < 3) {
    for (const other of words) {
      if (other.id !== word.id && !picked.includes(other.id)) picked.push(other.id);
      if (picked.length === 3) break;
    }
  }
  word.distractors = picked;
}

const dupes = words.map((word) => word.id).filter((id, index, all) => all.indexOf(id) !== index);
if (dupes.length) throw new Error(`duplicate word ids: ${dupes.join(',')}`);
const syllableDupes = syllables.map((item) => item.id).filter((id, index, all) => all.indexOf(id) !== index);
if (syllableDupes.length) throw new Error(`duplicate syllable ids: ${syllableDupes.join(',')}`);

for (const level of [1, 2, 3, 4, 5, 6]) {
  const wordCount = words.filter((word) => word.level === level).length;
  const syllableCount = syllables.filter((item) => item.level === level).length;
  console.log(`level ${level}: ${wordCount} words, ${syllableCount} syllables`);
  if (wordCount < 12) throw new Error(`not enough words at level ${level}`);
  if (syllableCount < 12) throw new Error(`not enough syllables at level ${level}`);
}

const mismatches = [];
for (const word of words) {
  const joined = word.syllables.join('').replace(/[\u0591-\u05C7]/g, '');
  if (joined !== word.plain) mismatches.push(`${word.id}: ${word.plain} vs ${joined}`);
  if (word.distractors.length < 3) mismatches.push(`distractors ${word.id}`);
}
if (mismatches.length) {
  console.error(mismatches.join('\n'));
  process.exit(1);
}

writeFileSync(new URL('../src/content/words.json', import.meta.url), `${JSON.stringify(words, null, 2)}\n`);
writeFileSync(new URL('../src/content/syllables.json', import.meta.url), `${JSON.stringify(syllables, null, 2)}\n`);
writeFileSync(
  new URL('../src/content/illustrations.json', import.meta.url),
  `${JSON.stringify(words.map(({ id, word, plain, art, emoji, level }) => ({ id, word, plain, emoji, level, art, file: `/assets/words/${id}.png` })), null, 2)}\n`,
);
console.log(`words ${words.length}, syllables ${syllables.length}`);
