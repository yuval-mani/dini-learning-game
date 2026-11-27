import { useState } from 'react';
import { Dini, HeadIcon, Wings } from '../components/Dini.tsx';
import { HistoryChart } from '../components/HistoryChart.tsx';
import { LevelBadge } from '../components/LevelBadge.tsx';
import { GoalMoment, NavIcon, ScreenDressing, StarMark, StickerFace } from '../components/Sport.tsx';
import { stickers } from '../content/bank.ts';
import { RULES } from '../engine/adaptive.ts';
import { levelTitle } from '../engine/levels.ts';
import { starsUntilNextWing, wingStage } from '../engine/rewards.ts';
import type { WorldId } from '../engine/types.ts';
import { activeProfile, AVATARS, cleanName, exportBackup, importBackup, mergeImport, resetProgress, setWorldLevel, switchProfile, updateSettings, type SaveData } from '../storage/save.ts';

const WORLDS: { id: WorldId; title: string; blurb: string; icon: string }[] = [
  { id: 'words', title: 'אִי הַמִּלִּים', blurb: 'מִלִּים, מִשְׁפָּטִים וְחֲרוּזִים', icon: 'world_words' },
  { id: 'syllables', title: 'הַר הַהֲבָרוֹת', blurb: 'נִיקּוּד וְצֵרוּף הֲבָרוֹת', icon: 'world_syllables' },
  { id: 'math', title: 'חֲלַל הַמִּסְפָּרִים', blurb: 'חֶשְׁבּוֹן, דֶּגֶם וְסִפּוּר', icon: 'world_numbers' },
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
  onPlay: (world: WorldId) => void;
  onProgress: () => void;
  onAlbum: () => void;
  onParent: () => void;
}) {
  const profile = activeProfile(save);
  const name = profile?.name ?? '';
  const avatar = AVATARS.find((item) => item.id === profile?.avatar);
  return (
    <section className="screen map-screen dressed">
      <ScreenDressing />
      <header className="topbar">
        {avatar ? <img className="profile-chip" src={avatar.image} alt="" /> : <HeadIcon />}
        <div>
          <p className="hello">{name ? `שָׁלוֹם, ${name}!` : 'שָׁלוֹם!'}</p>
          <p className="stars-line"><StarMark /> {profile?.totalStars ?? 0} כּוֹכָבִים</p>
        </div>
      </header>
      <div className="map-hero">
        <Dini pose="idle" size={132} />
      </div>
      <div className="pitch">
        <div className="pitch-lines" aria-hidden="true" />
        <div className="worlds">
          {WORLDS.map((world) => (
            <button key={world.id} type="button" className={`world-card world-${world.id}`} data-testid={`world-${world.id}`} onClick={() => onPlay(world.id)}>
              <span className="world-mark"><img className="world-art" src={`/assets/icons/${world.icon}.png`} alt="" /></span>
              <span>
                <strong className="vowels">{world.title}</strong>
                <small>{world.blurb}</small>
                {profile ? <LevelBadge world={profile.worlds[world.id]} compact /> : null}
                <span className="lane" aria-hidden="true">
                  {Array.from({ length: 6 }, (_, index) => (
                    <StarMark key={index} filled={index < (profile?.worlds[world.id].maxLevelReached ?? 0)} />
                  ))}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <nav className="map-nav">
        <button type="button" className="text-button" onClick={onProgress}>הַהִתְקַדְּמוּת</button>
        <button type="button" className="text-button" data-testid="stickers" onClick={onAlbum}>הַמַּדְבֵּקוֹת</button>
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
}: {
  save: SaveData;
  celebrate: boolean;
  sessionStars?: number;
  newStickers: string[];
  world?: WorldId;
  onMap: () => void;
  onAgain?: () => void;
}) {
  const profile = activeProfile(save);
  const stage = wingStage(profile?.totalStars ?? 0);
  const remaining = starsUntilNextWing(profile?.totalStars ?? 0);
  const title = sessionStars == null ? 'הַהִתְקַדְּמוּת' : sessionStars >= 8 ? 'וָאוּ, אֵיזֶה סִבּוּב!' : sessionStars > 0 ? 'כָּל הַכָּבוֹד!' : 'נִסִּיתָ, וְזֶה מְעוּלֶה';
  return (
    <section className="screen progress-screen dressed" data-testid="progress">
      <ScreenDressing />
      {celebrate ? <GoalMoment /> : null}
      <h1 className="vowels">{title}</h1>
      {sessionStars != null ? <p className="stars-line"><StarMark /> אִסַּפְתָּ {sessionStars} כּוֹכָבִים</p> : <p className="stars-line"><StarMark /> {profile?.totalStars ?? 0} כּוֹכָבִים בְּסַךְ הַכֹּל</p>}
      {profile && world ? <LevelBadge world={profile.worlds[world]} /> : null}
      {profile ? <HistoryChart sessions={profile.sessions.filter((item) => !world || item.world === world)} /> : null}
      {profile && profile.sessions.length > 0 ? (
        <div className="history-list">
          {profile.sessions.slice().reverse().slice(0, 8).map((item) => {
            const accuracy = item.asked ? Math.round((100 * item.correct) / item.asked) : 0;
            const title = WORLDS.find((entry) => entry.id === item.world)?.title;
            return (
              <article key={item.id} className="history-row">
                <strong>{title}</strong>
                <span>{new Date(item.at).toLocaleDateString('he-IL')}</span>
                <span>{levelTitle(item.levelStart)} → {levelTitle(item.levelEnd)}</span>
                <span>{item.asked} שְׁאֵלוֹת · {accuracy}% · {item.challengesSolved} אֶתְגָּרִים</span>
              </article>
            );
          })}
        </div>
      ) : null}
      {celebrate ? null : (
        <div className="wing-stage">
          <Wings stage={stage} />
          <Dini pose="idle" size={220} />
        </div>
      )}
      <p>{WING_COPY[stage]}</p>
      {remaining != null ? <p className="soft">עוֹד {remaining} כּוֹכָבִים וְהַכְּנָפַיִם גְּדֵלוֹת.</p> : null}
      {newStickers.length > 0 ? (
        <div className="new-stickers">
          <p>מַדְבֵּקָה חֲדָשָׁה!</p>
          <div className="sticker-row">
            {newStickers.map((id) => {
              const sticker = stickers.find((item) => item.id === id);
              return (
                <span key={id} className="sticker-badge">
                  {sticker ? <StickerFace id={sticker.id} emoji={sticker.emoji} /> : null} {sticker?.name}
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

export function AlbumScreen({ save, onBack }: { save: SaveData; onBack: () => void }) {
  const profile = activeProfile(save);
  const owned = new Map((profile?.stickers ?? []).map((item) => [item.id, item]));
  return (
    <section className="screen album-screen">
      <header className="topbar">
        <button type="button" className="icon-button" onClick={onBack} aria-label="חֲזָרָה"><NavIcon name="back" /></button>
        <h1 className="vowels">הַמַּדְבֵּקוֹת שֶׁלִּי</h1>
      </header>
      <Dini pose="idle" size={120} />
      {owned.size === 0 ? <p>כָּל סִבּוּב מְקָרֵב מַדְבֵּקָה.</p> : null}
      <div className="album-grid">
        {stickers.map((sticker) => {
          const open = owned.has(sticker.id);
          return (
            <article key={sticker.id} className={open ? 'sticker open' : 'sticker locked'}>
              {open ? <StickerFace id={sticker.id} emoji={sticker.emoji} label={sticker.name} /> : <span>◌</span>}
              <strong>{open ? sticker.name : sticker.hint}</strong>
              {open ? <small>{owned.get(sticker.id)?.reason}</small> : null}
              {open ? <small>{new Date(owned.get(sticker.id)?.earnedAt ?? 0).toLocaleDateString('he-IL')}</small> : null}
            </article>
          );
        })}
      </div>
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
  onAddProfile,
}: {
  save: SaveData;
  onChange: (save: SaveData) => void;
  onBack: () => void;
  onAddProfile: () => void;
}) {
  const profile = activeProfile(save);
  const settings = profile?.settings;
  const [confirmReset, setConfirmReset] = useState(false);
  const [backup, setBackup] = useState('');
  const [backupNote, setBackupNote] = useState('');
  if (!profile || !settings) return null;
  return (
    <section className="screen settings-screen">
      <header className="topbar">
        <button type="button" className="icon-button" onClick={onBack} aria-label="חֲזָרָה"><NavIcon name="back" /></button>
        <h1>הַגְּדֵרוֹת</h1>
      </header>
      <section className="level-block">
        <h2>הַשַּׂחְקָנִים</h2>
        <div className="profile-switch">
          {save.profiles.map((item) => {
            const face = AVATARS.find((avatar) => avatar.id === item.avatar);
            return (
              <button
                key={item.id}
                type="button"
                className={item.id === profile.id ? 'avatar on' : 'avatar'}
                onClick={() => onChange(switchProfile(save, item.id))}
              >
                {face ? <img src={face.image} alt="" /> : null}
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>
        <button type="button" className="text-button" onClick={onAddProfile}>שַׂחְקָן חָדָשׁ</button>
      </section>
      <label className="field">
        שֵׁם
        <input
          value={settings.childName}
          maxLength={16}
          onChange={(event) => onChange(updateSettings(save, { ...settings, childName: cleanName(event.target.value) }))}
        />
      </label>
      <div className="setting-row">
        <span>קוֹל</span>
        <button type="button" className="text-button" onClick={() => onChange(updateSettings(save, { ...settings, sound: !settings.sound }))}>
          {settings.sound ? 'פָּעוּל' : 'כָּבוּי'}
        </button>
      </div>
      <div className="setting-row">
        <span>קֶצֶב דִּיבּוּר</span>
        <button
          type="button"
          className="text-button"
          onClick={() => onChange(updateSettings(save, { ...settings, rate: settings.rate === 'gentle' ? 'steady' : 'gentle' }))}
        >
          {settings.rate === 'gentle' ? 'רַךְ' : 'רָגִיל'}
        </button>
      </div>
      {(['words', 'syllables', 'math'] as WorldId[]).map((world) => {
        const state = profile.worlds[world];
        const title = WORLDS.find((item) => item.id === world)?.title;
        const accuracy = state.totalAnswered ? Math.round((100 * state.totalCorrect) / state.totalAnswered) : null;
        return (
          <section key={world} className="level-block">
            <h2 className="vowels">{title}</h2>
            <p className="soft">
              {state.placed ? levelTitle(state.level) : 'הֶכֵּרוּת'}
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
                  title={levelTitle(level)}
                  onClick={() => onChange(setWorldLevel(save, world, level))}
                >
                  {level}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <section className="level-block">
        <h2>גִּבּוּי</h2>
        <p className="soft">קֹד אֶחָד שׁוֹמֵר אֶת כָּל הַשַּׂחְקָנִים, גַּם אַחֲרֵי מְחִיקָה בְּסָפָארִי.</p>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            const code = exportBackup(save);
            setBackup(code);
            setBackupNote('הַקֹּד מוּכָן. אֶפְשָׁר לְהַעְתִּיק אוֹתוֹ.');
          }}
        >
          יִצּוּא קֹד
        </button>
        <label className="field">
          קֹד גִּבּוּי
          <textarea data-testid="backup-code" value={backup} rows={4} onChange={(event) => setBackup(event.target.value)} />
        </label>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            try {
              onChange(mergeImport(save, importBackup(backup)));
              setBackupNote('הַגִּבּוּי נִקְלַט.');
            } catch {
              setBackupNote('הַקֹּד לֹא תָּקִין.');
            }
          }}
        >
          יְבוּא קֹד
        </button>
        {backupNote ? <p>{backupNote}</p> : null}
      </section>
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
