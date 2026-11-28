import type { Choice, Question } from '../game/build.ts';
import { CountToken } from './Sport.tsx';
import { WordArt } from './WordArt.tsx';
import { ClockFace } from './ClockFace.tsx';

export function SpeakerIcon() {
  return <img className="speaker-icon" src="/assets/icons/speaker.png" alt="" />;
}

export function QuestionView({
  question,
  pickedId,
  revealed,
  wrongIds = [],
  readingId,
  onChoose,
  onSpeakChoice,
}: {
  question: Question;
  pickedId: string | null;
  revealed: boolean;
  wrongIds?: string[];
  readingId: string | null;
  onChoose: (id: string) => void;
  onSpeakChoice: (choice: Choice) => void;
}) {
  return (
    <div className="question">
      <p className="prompt">{question.prompt}</p>
      <Stimulus question={question} />
      <div className={`choices choices-${question.choiceMode}`} role="group" aria-label={question.prompt}>
        {question.choices.map((choice, index) => (
          <ChoiceButton
            key={choice.id}
            choice={choice}
            index={index}
            mode={question.choiceMode}
            picked={pickedId === choice.id}
            correct={revealed && choice.id === question.correctId}
            wrong={wrongIds.includes(choice.id)}
            reading={readingId === choice.id}
            disabled={revealed || wrongIds.includes(choice.id)}
            onChoose={onChoose}
            onSpeak={() => onSpeakChoice(choice)}
          />
        ))}
      </div>
    </div>
  );
}

function Stimulus({ question }: { question: Question }) {
  const stimulus = question.stimulus;
  if (stimulus.type === 'word') {
    return (
      <div className="stimulus paper">
        {stimulus.imageId ? <WordArt id={stimulus.imageId} alt="" /> : null}
        {!stimulus.imageId && stimulus.emoji ? <span className="word-emoji" aria-hidden="true">{stimulus.emoji}</span> : null}
        <p className={stimulus.plain ? 'stimulus-word plain-word' : 'vowels stimulus-word'} lang={stimulus.lang}>{stimulus.text}</p>
      </div>
    );
  }
  if (stimulus.type === 'clock') {
    return (
      <div className="stimulus paper clock-stimulus">
        <ClockFace hour={stimulus.hour} minute={stimulus.minute} />
      </div>
    );
  }
  if (stimulus.type === 'picture') {
    return (
      <div className="stimulus paper picture-only">
        {stimulus.imageId ? <WordArt id={stimulus.imageId} alt="" /> : <span className="word-emoji big" aria-hidden="true">{stimulus.emoji}</span>}
      </div>
    );
  }
  if (stimulus.type === 'syllable') {
    return (
      <div className="stimulus paper">
        {stimulus.hidden ? <span className="listen-mark" aria-hidden="true">♪</span> : <p className="vowels stimulus-word">{stimulus.text}</p>}
      </div>
    );
  }
  if (stimulus.type === 'count') {
    return (
      <div className="stimulus paper count-grid" aria-hidden="true">
        {Array.from({ length: stimulus.count }, (_, index) => (
          <span key={index}>{stimulus.icon ? <CountToken name={stimulus.icon} /> : stimulus.emoji}</span>
        ))}
      </div>
    );
  }
  if (stimulus.type === 'sequence') {
    return (
      <p className="stimulus expression" dir="ltr">
        {stimulus.values.join('  ,  ')} , __
      </p>
    );
  }
  if (stimulus.type === 'story') {
    return (
      <div className={stimulus.sentence ? 'stimulus paper story sentence' : 'stimulus paper story'}>
        <p className={stimulus.sentence ? 'vowels' : undefined}>{stimulus.text}</p>
        {stimulus.expression ? (
          <p className="expression" dir="ltr">
            {stimulus.expression}
          </p>
        ) : null}
      </div>
    );
  }
  if (stimulus.type === 'slots') {
    return (
      <div className="stimulus paper">
        {stimulus.imageId ? <WordArt id={stimulus.imageId} alt="" /> : null}
        <p className="slots" dir="rtl">
          {stimulus.parts.map((part, index) => (
            <span key={`${part}-${index}`} className={index === stimulus.blank ? 'slot blank' : 'slot'}>
              {index === stimulus.blank ? ' ' : part}
            </span>
          ))}
        </p>
      </div>
    );
  }
  if (!stimulus.text) return null;
  return (
    <p className="stimulus expression" dir="ltr">
      {stimulus.text}
    </p>
  );
}

function ChoiceButton({
  choice,
  index,
  mode,
  picked,
  correct,
  wrong,
  reading,
  disabled,
  onChoose,
  onSpeak,
}: {
  choice: Choice;
  index: number;
  mode: Question['choiceMode'];
  picked: boolean;
  correct: boolean;
  wrong: boolean;
  reading: boolean;
  disabled: boolean;
  onChoose: (id: string) => void;
  onSpeak: () => void;
}) {
  const className = ['choice', correct ? 'is-correct' : '', wrong ? 'is-wrong' : '', reading ? 'is-reading' : ''].filter(Boolean).join(' ');
  return (
    <div className={className} data-testid="choice" data-picked={picked ? 'true' : 'false'}>
      <button
        type="button"
        className="choice-hit"
        disabled={disabled}
        onClick={() => onChoose(choice.id)}
        aria-label={mode === 'image' ? `תְּמוּנָה ${index + 1}` : choice.label}
      >
        {mode === 'image' && choice.imageId ? <WordArt id={choice.imageId} alt="" /> : null}
        {mode === 'image' && !choice.imageId && choice.emoji ? <span className="word-emoji" aria-hidden="true">{choice.emoji}</span> : null}
        {mode === 'vowel' ? <span className="vowels vowel-sample">{choice.sample}</span> : null}
        {mode === 'cluster' ? (
          <span className="cluster" data-count={choice.label}>
            {choice.clusterIcon
              ? Array.from({ length: Number(choice.label) || 0 }, (_, token) => <CountToken key={token} name={choice.clusterIcon!} />)
              : choice.cluster}
          </span>
        ) : null}
        {mode === 'latin' ? (
          <span className="latin-label" dir="ltr" lang="en">
            {choice.label}
          </span>
        ) : null}
        {mode === 'text' || mode === 'number' || mode === 'vowel' ? (
          <span
            className={mode === 'number' ? 'num' : /^[\u05D0-\u05EA]$/.test(choice.label ?? '') ? 'vowels choice-label single-letter' : 'vowels choice-label'}
            dir={mode === 'number' ? 'ltr' : undefined}
          >
            {choice.label}
          </span>
        ) : null}
      </button>
      <button type="button" className="mini-speaker" data-testid="choice-speaker" aria-label="לִשְׁמוֹעַ אֶת הָאֶפְשָׁרוּת" onClick={onSpeak}>
        <SpeakerIcon />
      </button>
      {correct ? <img className="mark mark-yes" src="/assets/icons/check.png" alt="" /> : null}
      {wrong ? <img className="mark mark-no" src="/assets/icons/cross.png" alt="" /> : null}
    </div>
  );
}
