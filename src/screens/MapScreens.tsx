import { useEffect, useState } from 'react';
import { Dini, HeadIcon, Wings } from '../components/Dini.tsx';
import { StickerReveal } from '../components/StickerReveal.tsx';
import { GoalMoment, NavIcon, ScreenDressing, SlotImage, StarMark, StickerFace } from '../components/Sport.tsx';
import { stickerSets, stickers } from '../content/bank.ts';
import { RULES } from '../engine/adaptive.ts';
import { GRADE_LETTER, GRADE_NAME, WORLD_GRADES, type Grade } from '../engine/grades.ts';
import { nextStarSticker, roundScore, starsUntilNextWing, wingStage } from '../engine/rewards.ts';
import type { WorldId } from '../engine/types.ts';
import { cleanName, resetProgress, setWorldLevel, type SaveData, speechRate, unseenStickers } from '../storage/save.ts';

export const WORLDS: { id: WorldId; title: string; blurb: string; icon: string; emoji?: string }[] = [
  { id: 'words', title: 'אִי הַמִּלִּים', blurb: 'קוֹרְאִים מִלָּה וּבוֹחֲרִים תְּמוּנָה', icon: 'world_words' },
  { id: 'syllables', title: 'הַר הַהֲבָרוֹת', blurb: 'שׁוֹמְעִים וּמַתְאִימִים נִיקּוּד', icon: 'world_syllables' },
  { id: 'math', title: 'חֲלַל הַמִּסְפָּרִים', blurb: 'מוֹנִים, חִבּוּר וְחִסּוּר', icon: 'world_numbers' },
  { id: 'clock', title: 'מִגְדַּל הַשָּׁעוֹן', blurb: 'קוֹרְאִים שָׁעוֹן', icon: 'world_clock', emoji: '🕒' },
  { id: 'english', title: 'אִי הָאַנְגְּלִית', blurb: 'מִלִּים רִאשׁוֹנוֹת בְּאַנְגְּלִית', icon: 'world_english', emoji: '🔤' },
];

const WING_COPY = {
  small: 'כְּנָפַיִם קְטַנּוֹת. הֵן עוֹד יִגְדְּלוּ.',
  medium: 'הַכְּנָפַיִם גָּדְלוּ!',
  large: 'כְּנָפַיִם גְּדוֹלוֹת!',
} as const;

export function StartScreen({ onStart }: { onStart: () => void }) {
  return (
    <button type="button" className="screen start-screen" data-testid="start-button" onClick={onStart}>
      <Dini pose="idle" size={300} />
      <h1 className="vowels">דִּינִי</h1>
      <p>קוֹרְאִים, הֲבָרוֹת וּמִסְפָּרִים</p>
      <span className="start-cta"><NavIcon name="play" /> הַקֵּשׁ כְּדֵי לְהַתְחִיל</span>
    </button>
  );
}

export function MapScreen({
  save,
  onPlay,
  onProgress,
  onAlbum,
  onParent,
}: {
  save: SaveData;
  onPlay: (world: WorldId, grade: Grade) => void;
  onProgress: () => void;
  onAlbum: () => void;
  onParent: () => void;
}) {
  const name = save.settings.childName;
  const [picking, setPicking] = useState<WorldId | null>(null);
  const pickingWorld = WORLDS.find((world) => world.id === picking);
  return (
    <section className="screen map-screen dressed">
      <ScreenDressing />
      <header className="topbar">
        <HeadIcon />
        <div>
          <p className="hello">{name ? `שָׁלוֹם, ${name}!` : 'שָׁלוֹם!'}</p>
          <button type="button" className="stars-line stars-link" onClick={onProgress} data-testid="stars-link"><StarMark /> {save.totalStars} כּוֹכָבִים</button>
        </div>
      </header>
      <div className="map-hero">
        <Dini pose="idle" size={132} />
      </div>
      <div className="pitch">
        <div className="pitch-lines" aria-hidden="true" />
        <div className="worlds">
          {WORLDS.map((world) => (
            <button key={world.id} type="button" className={`world-card world-${world.id}`} data-testid={`world-${world.id}`} onClick={() => {
              if (WORLD_GRADES[world.id].length > 1) setPicking(world.id);
              else onPlay(world.id, save.grades[world.id]);
            }}>
              <span className="world-mark"><SlotImage className="world-art" srcs={[`/assets/icons/${world.icon}.png`]} emoji={world.emoji ?? '⭐'} /></span>
              <span>
                <strong className="vowels">{world.title}</strong>
                <small>{world.blurb}</small>
                {WORLD_GRADES[world.id].length > 1 || save.settings.showLevels ? (
                  <small className="level-pill">
                    {WORLD_GRADES[world.id].length > 1 ? GRADE_NAME[save.grades[world.id]] : null}
                    {WORLD_GRADES[world.id].length > 1 && save.settings.showLevels ? ' · ' : null}
                    {save.settings.showLevels ? `רָמָה ${save.worlds[world.id].level}` : null}
                  </small>
                ) : null}
                <span className="lane" aria-hidden="true">
                  {Array.from({ length: 6 }, (_, index) => (
                    <StarMark key={index} filled={index < save.worlds[world.id].maxLevelReached} />
                  ))}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
      {pickingWorld ? (
        <div className="sheet grade-sheet" role="dialog" aria-modal="true" aria-label="בְּחִירַת כִּתָּה" data-testid="grade-sheet">
          <p className="vowels">{pickingWorld.title}</p>
          <p>בְּאֵיזוֹ כִּתָּה מְשַׂחֲקִים?</p>
          <div className="grade-keys">
            {WORLD_GRADES[pickingWorld.id].map((grade) => (
              <button
                key={grade}
                type="button"
                className={save.grades[pickingWorld.id] === grade ? 'key on' : 'key'}
                data-testid={`grade-${grade}`}
                aria-label={GRADE_NAME[grade]}
                onClick={() => {
                  setPicking(null);
                  onPlay(pickingWorld.id, grade);
                }}
              >
                {GRADE_LETTER[grade]}
              </button>
            ))}
          </div>
          <div className="sheet-actions">
            <button type="button" className="text-button ghost" onClick={() => setPicking(null)}>חֲזָרָה</button>
          </div>
        </div>
      ) : null}
      <nav className="map-nav">
        <button type="button" className="text-button" data-testid="activity-button" onClick={onProgress}>הַפְּעִילוּת שֶׁלִּי</button>
        <button type="button" className="text-button album-button" data-testid="stickers" onClick={onAlbum}>
          הַמַּדְבֵּקוֹת
          {unseenStickers(save).length > 0 ? <span className="new-count" data-testid="new-count" aria-label={`${unseenStickers(save).length} חֲדָשׁוֹת`}>{unseenStickers(save).length}</span> : null}
        </button>
        <button type="button" className="text-button ghost parent-lock" data-testid="parent" onClick={onParent}><NavIcon name="parent_lock" /> לְמְבֻגָּרִים</button>
      </nav>
    </section>
  );
}

export function ProgressScreen({
  save,
  celebrate,
  sessionStars,
  newStickers,
  onMap,
  onAgain,
  world,
  onAlbum,
}: {
  save: SaveData;
  celebrate: boolean;
  sessionStars?: number;
  newStickers: string[];
  world?: WorldId;
  onMap: () => void;
  onAgain?: () => void;
  onAlbum?: (id: string) => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const stage = wingStage(save.totalStars);
  const remaining = starsUntilNextWing(save.totalStars);
  const next = nextStarSticker(stickers, save.stickers, save.totalStars);
  const title = sessionStars == null ? 'הַהִתְקַדְּמוּת' : sessionStars >= 8 ? 'וָאוּ, אֵיזֶה סִבּוּב!' : sessionStars > 0 ? 'כָּל הַכָּבוֹד!' : 'נִסִּיתָ, וְזֶה מְעוּלֶה';
  return (
    <section className="screen progress-screen dressed" data-testid="progress">
      <ScreenDressing />
      {celebrate ? <GoalMoment /> : null}
      {newStickers.length > 0 && !revealed ? (
        <StickerReveal
          ids={newStickers}
          owned={save.stickers}
          soundOn={save.settings.sound}
          rate={speechRate(save)}
          onAlbum={onAlbum}
          onDone={() => setRevealed(true)}
        />
      ) : null}
      <h1 className="vowels">{title}</h1>
      {sessionStars != null ? (
        <div className="round-score" aria-label={`צִיּוּן ${roundScore(sessionStars)} מִתּוֹךְ 3`} data-testid="round-score">
          {[1, 2, 3].map((place) => (
            <span key={place} className={place <= roundScore(sessionStars) ? 'score-star on' : 'score-star'}><StarMark filled={place <= roundScore(sessionStars)} /></span>
          ))}
        </div>
      ) : null}
      {sessionStars != null ? <p className="stars-line"><StarMark /> אִסַּפְתָּ {sessionStars} כּוֹכָבִים</p> : <p className="stars-line"><StarMark /> {save.totalStars} כּוֹכָבִים בְּסַךְ הַכֹּל</p>}
      {celebrate ? null : (
        <div className="wing-stage">
          <Wings stage={stage} />
          <Dini pose="idle" size={220} />
        </div>
      )}
      <p>{WING_COPY[stage]}</p>
      {remaining != null ? <p className="soft">עוֹד {remaining} כּוֹכָבִים וְהַכְּנָפַיִם גְּדֵלוֹת.</p> : null}
      {remaining == null && next ? <p className="soft">עוֹד {next.remaining} כּוֹכָבִים לַמַּדְבֵּקָה הַבָּאָה: {next.def.name}</p> : null}
      {newStickers.length > 0 ? (
        <div className="new-stickers">
          <p>מַדְבֵּקָה חֲדָשָׁה!</p>
          <div className="sticker-row">
            {newStickers.map((id) => {
              const sticker = stickers.find((item) => item.id === id);
              return (
                <span key={id} className="sticker-badge">
                  {sticker ? <StickerFace id={sticker.id} emoji={sticker.emoji} art={sticker.art} /> : null} {sticker?.name}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}
      <div className="sheet-actions">
        {onAgain && world ? (
          <button type="button" className="text-button" onClick={onAgain}>עוֹד סִבּוּב</button>
        ) : null}
        <button type="button" className="text-button ghost" onClick={onMap}>לַמַּפָּה</button>
      </div>
    </section>
  );
}

export function AlbumScreen({
  save,
  onBack,
  onSeen,
  highlight,
}: {
  save: SaveData;
  onBack: () => void;
  onSeen?: () => void;
  highlight?: string;
}) {
  const owned = new Set(save.stickers);
  // What was new when the album opened stays marked for this visit, then counts as seen.
  const [fresh] = useState(() => new Set(unseenStickers(save)));
  useEffect(() => {
    onSeen?.();
    if (highlight) document.querySelector(`[data-sticker="${highlight}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className="screen album-screen">
      <header className="topbar">
        <button type="button" className="icon-button" onClick={onBack} aria-label="חֲזָרָה"><NavIcon name="back" /></button>
        <h1 className="vowels">הַמַּדְבֵּקוֹת שֶׁלִּי</h1>
      </header>
      <Dini pose="idle" size={120} />
      {owned.size === 0 ? <p>כָּל סִבּוּב מְקָרֵב מַדְבֵּקָה.</p> : <p className="soft">{owned.size} מִתּוֹךְ {stickers.length} מַדְבֵּקוֹת</p>}
      {stickerSets.map((set) => {
        const inSet = stickers.filter((sticker) => (sticker.set ?? 'adventure') === set.id);
        const have = inSet.filter((sticker) => owned.has(sticker.id)).length;
        const full = have === inSet.length;
        return (
          <section key={set.id} className={full ? 'sticker-set full' : 'sticker-set'} data-testid={`set-${set.id}`}>
            <h2 className="vowels">
              {set.name} <small>{have}/{inSet.length}</small>
              {full ? <span className="set-done"> · הָאַלְבּוֹם מָלֵא! <StarMark filled /></span> : null}
            </h2>
            <div className="album-grid">
              {inSet.map((sticker) => {
                const open = owned.has(sticker.id);
                return (
                  <article
                    key={sticker.id}
                    data-sticker={sticker.id}
                    className={[open ? 'sticker open' : 'sticker locked', fresh.has(sticker.id) ? 'fresh' : '', highlight === sticker.id ? 'just-stuck' : ''].join(' ').trim()}
                  >
                    {fresh.has(sticker.id) ? <span className="new-ribbon">חָדָשׁ</span> : null}
                    {open ? <StickerFace id={sticker.id} emoji={sticker.emoji} art={sticker.art} label={sticker.name} /> : <span className="locked-mark" aria-hidden="true">?</span>}
                    <strong>{open ? sticker.name : sticker.hint}</strong>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </section>
  );
}

const GATES: [number, number][] = [
  [13, 4],
  [14, 6],
  [17, 3],
  [16, 5],
  [12, 7],
  [18, 4],
];

export function GateScreen({ onCancel, onPass }: { onCancel: () => void; onPass: () => void }) {
  const [problem] = useState(() => GATES[Math.floor(Math.random() * GATES.length)] ?? GATES[0]!);
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState(false);
  const answer = problem[0] * problem[1];
  function submit() {
    if (Number(typed) === answer) onPass();
    else {
      setWrong(true);
      setTyped('');
    }
  }
  return (
    <section className="screen gate-screen">
      <Dini pose="thinking" size={160} />
      <h1>רַק מְבֻגָּרִים</h1>
      <p>כַּמָּה זֶה?</p>
      <p className="expression gate-sum" dir="ltr">{problem[0]} × {problem[1]}</p>
      <p className="typed" dir="ltr" data-testid="gate-typed">{typed || '–'}</p>
      {wrong ? <p>נַסּוּ שׁוּב</p> : null}
      <div className="keypad" dir="ltr">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].map((key) => (
          <button
            key={key}
            type="button"
            className="key"
            onClick={() => {
              setWrong(false);
              if (key === '⌫') setTyped((value) => value.slice(0, -1));
              else if (key === '✓') submit();
              else setTyped((value) => (value + key).slice(0, 3));
            }}
          >
            {key}
          </button>
        ))}
      </div>
      <button type="button" className="text-button ghost" onClick={onCancel}>חֲזָרָה</button>
    </section>
  );
}

export function SettingsScreen({
  save,
  onChange,
  onBack,
}: {
  save: SaveData;
  onChange: (save: SaveData) => void;
  onBack: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <section className="screen settings-screen">
      <header className="topbar">
        <button type="button" className="icon-button" onClick={onBack} aria-label="חֲזָרָה"><NavIcon name="back" /></button>
        <h1>הַגְּדֵרוֹת</h1>
      </header>
      <label className="field">
        שֵׁם
        <input
          value={save.settings.childName}
          maxLength={16}
          onChange={(event) => onChange({ ...save, settings: { ...save.settings, childName: cleanName(event.target.value) } })}
        />
      </label>
      <div className="setting-row">
        <span>קוֹל</span>
        <button type="button" className="text-button" onClick={() => onChange({ ...save, settings: { ...save.settings, sound: !save.settings.sound } })}>
          {save.settings.sound ? 'פָּעוּל' : 'כָּבוּי'}
        </button>
      </div>
      <div className="setting-row">
        <span>קֶצֶב דִּיבּוּר</span>
        <button
          type="button"
          className="text-button"
          onClick={() => onChange({
            ...save,
            settings: { ...save.settings, rate: save.settings.rate === 'gentle' ? 'steady' : 'gentle' },
          })}
        >
          {save.settings.rate === 'gentle' ? 'רַךְ' : 'רָגִיל'}
        </button>
      </div>
      <div className="setting-row">
        <span>הַצָּגַת רָמָה</span>
        <button type="button" className="text-button" onClick={() => onChange({ ...save, settings: { ...save.settings, showLevels: !save.settings.showLevels } })}>
          {save.settings.showLevels ? 'כֵּן' : 'לֹא'}
        </button>
      </div>
      {WORLDS.map((item) => item.id).map((world) => {
        const state = save.worlds[world];
        const title = WORLDS.find((item) => item.id === world)?.title;
        const accuracy = state.totalAnswered ? Math.round((100 * state.totalCorrect) / state.totalAnswered) : null;
        return (
          <section key={world} className="level-block">
            <h2 className="vowels">{title} · {GRADE_NAME[save.grades[world]]}</h2>
            <p className="soft">
              {state.placed ? `רָמָה ${state.level}` : 'הֶכֵּרוּת'}
              {` · הֲכִי גָּבוֹהַּ ${state.maxLevelReached}`}
              {accuracy != null ? ` · ${accuracy}%` : ''}
              {state.mistakeQueue.length ? ` · לַחֲזָרָה ${state.mistakeQueue.length}` : ''}
            </p>
            <div className="level-keys">
              <button type="button" className={!state.placed ? 'key on' : 'key'} onClick={() => onChange(setWorldLevel(save, world, 'adaptive'))}>
                מִבְחָן
              </button>
              {Array.from({ length: RULES.maxLevel }, (_, index) => index + 1).map((level) => (
                <button
                  key={level}
                  type="button"
                  className={state.placed && state.level === level ? 'key on' : 'key'}
                  onClick={() => onChange(setWorldLevel(save, world, level))}
                >
                  {level}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      {confirmReset ? (
        <div className="sheet">
          <p>לִמְחוֹק אֶת כָּל הַהִתְקַדְּמוּת?</p>
          <div className="sheet-actions">
            <button type="button" className="text-button" onClick={() => setConfirmReset(false)}>לֹא</button>
            <button
              type="button"
              className="text-button ghost"
              onClick={() => {
                onChange(resetProgress(save));
                setConfirmReset(false);
              }}
            >
              כֵּן, לִמְחוֹק
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="text-button ghost" onClick={() => setConfirmReset(true)}>אִפּוּס הִתְקַדְּמוּת</button>
      )}
    </section>
  );
}
