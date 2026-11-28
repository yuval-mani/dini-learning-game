import { useEffect, useRef, useState } from 'react';
import { playSequence, softMiss, sparkle, stopAudio } from '../audio/audio.ts';
import { QuestionView, SpeakerIcon } from '../components/QuestionView.tsx';
import type { Choice } from '../game/build.ts';
import { Dini, type DiniPose } from '../components/Dini.tsx';
import { GoalMoment, NavIcon, ScreenDressing, StarMark } from '../components/Sport.tsx';
import { words, syllables } from '../content/bank.ts';
import { applyAnswer, beginSession, RULES } from '../engine/adaptive.ts';
import { buildFromPlan, type Question } from '../game/build.ts';
import { currentBias, planQuestion } from '../engine/select.ts';
import type { SessionState, WorldId, WorldState } from '../engine/types.ts';
import { speechRate, type SaveData } from '../storage/save.ts';

const PRAISE = ['כָּל הַכָּבוֹד!', 'מְעוּלֶּה!', 'יוֹפִי!', 'נָכוֹן מְאֹד!', 'אֵיזֶה יוֹפִי!'];

export function PlayScreen({
  worldId,
  save,
  onWorld,
  onExit,
  onDone,
}: {
  worldId: WorldId;
  save: SaveData;
  onWorld: (world: WorldState, star: boolean) => void;
  onExit: () => void;
  onDone: (summary: { worldState: WorldState; stars: number; asked: number; level: number; leveledUp: boolean }) => void;
}) {
  const [boot] = useState(() => beginSession(save.worlds[worldId]));
  const [world, setWorld] = useState<WorldState>(boot.world);
  const [session, setSession] = useState<SessionState>(boot.session);
  const [question, setQuestion] = useState<Question>(() => makeQuestion(worldId, boot.world, boot.session, null, save));
  const [pose, setPose] = useState<DiniPose>('pointing');
  const [attempt, setAttempt] = useState<1 | 2>(1);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [reveal, setReveal] = useState(false);
  const [feedback, setFeedback] = useState<{ correct: boolean; phrase: string; pickedId: string; goal?: boolean } | null>(null);
  const [misfire, setMisfire] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [reading, setReading] = useState(false);
  const [readingId, setReadingId] = useState<string | null>(null);
  const shownAt = useRef(0);
  // Every item asked this round, so a word is not asked twice (in any form) while fresh ones remain.
  const asked = useRef<string[]>([]);
  useEffect(() => {
    asked.current.push(question.itemId);
  }, [question.itemId]);
  const lock = useRef(false);
  const finished = useRef(false);
  const timer = useRef<number | null>(null);
  const live = useRef(true);
  const saveRef = useRef(save);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      if (timer.current) window.clearTimeout(timer.current);
      stopAudio();
    };
  }, []);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    shownAt.current = performance.now();
    const think = window.setTimeout(() => {
      setPose((current) => (current === 'pointing' ? 'thinking' : current));
    }, 8000);
    const current = saveRef.current;
    if (current.settings.sound) {
      setReading(true);
      void playSequence(question.speak, speechRate(current)).then(() => {
        if (live.current) setReading(false);
      });
    }
    return () => {
      window.clearTimeout(think);
      stopAudio();
      setReading(false);
      setReadingId(null);
    };
  }, [question]);

  function finishLater(nextWorld: WorldState, nextSession: SessionState, correct: boolean, leveledUp: boolean) {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (!live.current || finished.current) return;
      if (nextSession.asked >= RULES.sessionLength) {
        finished.current = true;
        onDone({ worldState: nextWorld, stars: nextSession.stars, asked: nextSession.asked, level: nextWorld.level, leveledUp });
        return;
      }
      lock.current = false;
      setFeedback(null);
      setAttempt(1);
      setWrongIds([]);
      setReveal(false);
      setPose('pointing');
      setQuestion(makeQuestion(worldId, nextWorld, nextSession, nextSession.lastItemId, save, asked.current));
    }, correct ? 1200 : 1800);
  }

  function speakLine(text: string, audioId?: string) {
    if (!saveRef.current.settings.sound) return;
    void playSequence([{ text, audioId }], speechRate(saveRef.current));
  }

  function answerSpeech(choice: Choice | undefined) {
    return { text: choice?.speakText ?? choice?.label ?? '', audioId: choice?.audioId, lang: choice?.speakLang };
  }

  async function readAloud() {
    if (reading) {
      stopAudio();
      setReading(false);
      setReadingId(null);
      return;
    }
    const rate = speechRate(saveRef.current);
    setReading(true);
    const heardQuestion = await playSequence(question.speak, rate);
    if (!heardQuestion) {
      setReading(false);
      setReadingId(null);
      return;
    }
    if (worldId !== 'words' && worldId !== 'english') {
      for (const choice of question.choices) {
        setReadingId(choice.id);
        const heard = await playSequence([answerSpeech(choice)], rate);
        if (!heard) {
          setReading(false);
          setReadingId(null);
          return;
        }
      }
    }
    setReadingId(null);
    setReading(false);
  }

  function choose(choiceId: string) {
    if (lock.current || reveal || wrongIds.includes(choiceId)) return;
    stopAudio();
    setReading(false);
    setReadingId(null);
    const rtMs = Math.max(0, performance.now() - shownAt.current);
    const correct = choiceId === question.correctId;
    if (!correct && rtMs < 700) {
      shownAt.current = performance.now();
      setMisfire(true);
      window.setTimeout(() => setMisfire(false), 1200);
      return;
    }
    if (attempt === 1) {
      const applied = applyAnswer(world, session, {
        firstTry: correct,
        secondTry: false,
        rtMs,
        itemId: question.itemId,
        level: question.level,
        kind: question.kind ?? 'current',
        worldId,
        grade: save.grades[worldId],
      });
      if (applied.outcome.type === 'misfire') {
        shownAt.current = performance.now();
        setMisfire(true);
        window.setTimeout(() => setMisfire(false), 1200);
        return;
      }
      setMisfire(false);
      setWorld(applied.world);
      setSession(applied.session);
      onWorld(applied.world, applied.outcome.star);
      const levelChange = applied.outcome.type === 'scored' ? applied.outcome.levelChange : null;
      if (!correct) {
        setAttempt(2);
        setWrongIds([choiceId]);
        setPose('encouraging');
        setFeedback({ correct: false, pickedId: choiceId, phrase: 'נַסֵּה שׁוּב' });
        if (save.settings.sound) softMiss();
        speakLine('נַסֵּה שׁוּב');
        shownAt.current = performance.now();
        return;
      }
      lock.current = true;
      const phrase = PRAISE[applied.session.asked % PRAISE.length]!;
      setPose(levelChange === 'up' ? 'celebrating' : 'happy');
      setFeedback({ correct: true, pickedId: choiceId, phrase, goal: levelChange === 'up' });
      if (save.settings.sound) sparkle();
      speakLine(phrase);
      finishLater(applied.world, applied.session, true, levelChange === 'up');
      return;
    }
    if (correct) {
      lock.current = true;
      setPose('happy');
      setFeedback({ correct: true, pickedId: choiceId, phrase: 'נָכוֹן!' });
      if (save.settings.sound) sparkle();
      speakLine('נָכוֹן!');
      finishLater(world, session, true, false);
      return;
    }
    lock.current = true;
    setReveal(true);
    setWrongIds((current) => [...current, choiceId]);
    setPose('encouraging');
    const answer = question.choices.find((choice) => choice.id === question.correctId);
    setFeedback({ correct: false, pickedId: choiceId, phrase: 'הִנֵּה הַתְּשׁוּבָה' });
    if (save.settings.sound) {
      softMiss();
      const spoken = answerSpeech(answer);
      if (spoken.text) void playSequence([spoken], speechRate(save));
    }
    finishLater(world, session, false, false);
  }

  return (
    <section className={`screen play dressed world-${worldId}`}>
      <ScreenDressing />
      <header className="topbar">
        <button type="button" className="icon-button" data-testid="home" onClick={() => setLeaving(true)} aria-label="לַמַּפָּה">
          <NavIcon name="home" />
        </button>
        <div className="dots" aria-label={`שְׁאֵלָה ${Math.min(session.asked + 1, RULES.sessionLength)} מִתּוֹךְ ${RULES.sessionLength}`}>
          {Array.from({ length: RULES.sessionLength }, (_, index) => (
            <StarMark key={index} filled={index < session.asked} />
          ))}
        </div>
      </header>
      <div className="play-main">
        <div className="dini-col">
          <Dini pose={pose} size={148} />
        </div>
        <div className="prompt-row">
          <button
            type="button"
            className={reading ? 'speaker-button is-on' : 'speaker-button'}
            data-testid="speaker"
            aria-label={reading ? 'לְהַפְסִיק' : 'לִשְׁמוֹעַ אֶת הַשְּׁאֵלָה'}
            onClick={() => void readAloud()}
          >
            <SpeakerIcon />
          </button>
        </div>
        <QuestionView
          question={question}
          pickedId={feedback?.pickedId ?? null}
          revealed={feedback?.correct === true || reveal}
          wrongIds={wrongIds}
          readingId={readingId}
          onChoose={choose}
          onSpeakChoice={(choice) => {
            stopAudio();
            setReading(false);
            setReadingId(choice.id);
            const spoken = answerSpeech(choice);
            if (spoken.text) {
              void playSequence([spoken], speechRate(save)).then(() => setReadingId(null));
            }
          }}
        />
      </div>
      {misfire ? <p className="toast">בּוֹא נִסְתַּכֵּל, וְאַחַר כָּךְ נִלְחַץ.</p> : null}
      {feedback ? (
        <div className="feedback" role="status">
          {feedback.goal ? <GoalMoment compact /> : null}
          <p>{feedback.phrase}</p>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              if (timer.current) window.clearTimeout(timer.current);
              if (finished.current) return;
              if (session.asked >= RULES.sessionLength) {
                finished.current = true;
                onDone({
                  worldState: world,
                  stars: session.stars,
                  asked: session.asked,
                  level: world.level,
                  leveledUp: pose === 'celebrating',
                });
                return;
              }
              lock.current = false;
              setFeedback(null);
              setAttempt(1);
              setWrongIds([]);
              setReveal(false);
              setQuestion(makeQuestion(worldId, world, session, session.lastItemId, save, asked.current));
            }}
          >
            הַמְשֵׁךְ
          </button>
        </div>
      ) : null}
      {leaving ? (
        <div className="sheet" role="dialog" aria-modal="true" aria-label="לָצֵאת">
          <p className="vowels">לָצֵאת לַמַּפָּה?</p>
          <div className="sheet-actions">
            <button type="button" className="text-button" onClick={() => setLeaving(false)}>
              לְהִשָּׁאֵר
            </button>
            <button type="button" className="text-button ghost" data-testid="leave" onClick={onExit}>
              לָצֵאת
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function makeQuestion(worldId: WorldId, world: WorldState, session: SessionState, avoidId: string | null, save: SaveData, recent: readonly string[] = []): Question {
  const plan = planQuestion(world, session, Math.random);
  return buildFromPlan(worldId, plan, {
    words,
    syllables,
    rng: Math.random,
    avoidId,
    grade: save.grades[worldId],
    soundOn: save.settings.sound,
    bias: currentBias(world),
    recent,
  });
}
