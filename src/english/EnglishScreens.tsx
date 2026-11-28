import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Dini } from '../components/Dini.tsx';
import { NavIcon, StarMark } from '../components/Sport.tsx';
import { GRADE_LETTER, GRADE_NAME, WORLD_GRADES, type Grade } from '../engine/grades.ts';
import type { WorldState } from '../engine/types.ts';
import { PlayScreen } from '../screens/PlayScreen.tsx';
import { ProgressScreen } from '../screens/MapScreens.tsx';
import { loadSave, recordAnswer, recordSession, switchGrade, writeSave, type SaveData } from '../storage/save.ts';
import { findStudent, forgetLogin, rememberLogin, studentSaveKey, type Login } from './roster.ts';

/** The English with Dani logo. Until the file is in public/assets/brand, the name is written out. */
export function BrandLogo({ className = 'brand-logo' }: { className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className={`${className} brand-text`} dir="ltr" lang="en">
        English <small>with</small> Dani
      </span>
    );
  }
  return <img className={className} src="/assets/brand/englishwithdani.png" alt="English with Dani" onError={() => setFailed(true)} />;
}

/** The first screen: Dini's game, or English with Dani. */
export function ChooseScreen({ onDini, onEnglish }: { onDini: () => void; onEnglish: () => void }) {
  return (
    <section className="screen choose-screen" data-testid="choose">
      <button type="button" className="choose-card" data-testid="choose-dini" onClick={onDini}>
        <Dini pose="idle" size={170} />
        <strong className="vowels">דִּינִי</strong>
        <span>קוֹרְאִים, הֲבָרוֹת, מִסְפָּרִים וְשָׁעוֹן</span>
      </button>
      <button type="button" className="choose-card english" data-testid="choose-english" onClick={onEnglish}>
        <BrandLogo />
        <span>לְתַלְמִידֵי אַנְגְּלִית</span>
      </button>
    </section>
  );
}

/** Child's first name and a parent's first name. Wrong names get a gentle message, never a lock-out. */
export function EnglishLogin({ onBack, onIn }: { onBack: () => void; onIn: (login: Login) => void }) {
  const [child, setChild] = useState('');
  const [parent, setParent] = useState('');
  const [error, setError] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    const entry = findStudent(child, parent);
    if (!entry) {
      setError(true);
      return;
    }
    onIn(rememberLogin(entry));
  }
  return (
    <section className="screen english-login" data-testid="english-login">
      <header className="topbar">
        <button type="button" className="icon-button" onClick={onBack} aria-label="חֲזָרָה"><NavIcon name="back" /></button>
      </header>
      <BrandLogo />
      <form className="login-form" onSubmit={submit}>
        <label>
          <span>הַשֵּׁם שֶׁלִּי</span>
          <input data-testid="login-child" value={child} onChange={(event) => { setChild(event.target.value); setError(false); }} autoComplete="off" autoCapitalize="off" spellCheck={false} />
        </label>
        <label>
          <span>הַשֵּׁם שֶׁל אַבָּא אוֹ אִמָּא</span>
          <input data-testid="login-parent" value={parent} onChange={(event) => { setParent(event.target.value); setError(false); }} autoComplete="off" autoCapitalize="off" spellCheck={false} />
        </label>
        {error ? <p className="login-error" role="alert" data-testid="login-error">לֹא מָצָאנוּ אֶת הַשֵּׁמוֹת הָאֵלֶּה. כְּדַאי לִבְדֹּק עִם הַהוֹרִים.</p> : null}
        <button type="submit" className="start-cta" data-testid="login-submit" disabled={!child.trim() || !parent.trim()}>
          <NavIcon name="play" /> נִכְנָסִים
        </button>
      </form>
    </section>
  );
}

type EnglishScreen = { name: 'home' } | { name: 'play' } | { name: 'progress'; stars: number; newStickers: string[] };

/**
 * The English-only game for a signed-in student. For now it plays the English world;
 * the full English with Dani design replaces this home screen once its spec arrives.
 */
export function EnglishApp({ login, onLeave }: { login: Login; onLeave: () => void }) {
  const key = studentSaveKey(login);
  const [save, setSave] = useState<SaveData>(() => loadSave(key));
  const [screen, setScreen] = useState<EnglishScreen>({ name: 'home' });
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
    writeSave(save, key);
  }, [save, key]);
  const update = (next: SaveData) => {
    saveRef.current = next;
    setSave(next);
  };

  if (screen.name === 'play') {
    return (
      <PlayScreen
        key={`english:${save.grades.english}`}
        worldId="english"
        save={save}
        onWorld={(worldState: WorldState, star: boolean) => update(recordAnswer(saveRef.current, 'english', worldState, star))}
        onExit={() => setScreen({ name: 'home' })}
        onDone={(summary) => {
          const result = recordSession(saveRef.current, { ...summary, world: 'english' });
          update(result.save);
          setScreen({ name: 'progress', stars: summary.stars, newStickers: result.newly });
        }}
      />
    );
  }
  if (screen.name === 'progress') {
    return (
      <ProgressScreen
        save={save}
        celebrate
        sessionStars={screen.stars}
        newStickers={screen.newStickers}
        world="english"
        onMap={() => setScreen({ name: 'home' })}
        onAgain={() => setScreen({ name: 'play' })}
      />
    );
  }
  return (
    <section className="screen english-home" data-testid="english-home">
      <BrandLogo />
      <p className="hello">שָׁלוֹם, {login.child}!</p>
      <p className="stars-line"><StarMark /> {save.starsByWorld.english} כּוֹכָבִים</p>
      <p>בְּאֵיזוֹ רָמָה מְשַׂחֲקִים?</p>
      <div className="grade-keys">
        {WORLD_GRADES.english.map((grade: Grade) => (
          <button
            key={grade}
            type="button"
            className={save.grades.english === grade ? 'key on' : 'key'}
            aria-label={GRADE_NAME[grade]}
            data-testid={`english-grade-${grade}`}
            onClick={() => {
              update(switchGrade(saveRef.current, 'english', grade));
              setScreen({ name: 'play' });
            }}
          >
            {GRADE_LETTER[grade]}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="text-button ghost leave-english"
        data-testid="english-logout"
        onClick={() => {
          forgetLogin();
          onLeave();
        }}
      >
        לֹא {login.child}? יְצִיאָה
      </button>
    </section>
  );
}
