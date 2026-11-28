import { useState } from 'react';

export function SlotImage({
  srcs,
  emoji,
  className,
  label,
}: {
  srcs: string[];
  emoji: string;
  className?: string;
  label?: string;
}) {
  const [index, setIndex] = useState(0);
  if (index >= srcs.length) {
    return (
      <span className={className} role={label ? 'img' : undefined} aria-label={label}>
        {emoji}
      </span>
    );
  }
  return (
    <img
      className={className}
      src={srcs[index]}
      alt={label ?? ''}
      onError={() => setIndex(index + 1)}
    />
  );
}

const COUNT_EMOJI: Record<string, string> = {
  soccer_ball: '⚽',
  basketball: '🏀',
  ball: '⚾',
  apple: '🍎',
  fish: '🐟',
  star: '⭐',
  balloon: '🎈',
  car: '🚗',
  cookie: '🍪',
  bird: '🐦',
  ten_rod: '▭',
  unit_cube: '▢',
};

export function CountToken({ name }: { name: string }) {
  return (
    <SlotImage
      className={`count-token token-${name}`}
      emoji={COUNT_EMOJI[name] ?? '⚽'}
      srcs={[`/assets/counting/${name}.png`]}
    />
  );
}

export function StarMark({ filled = true }: { filled?: boolean }) {
  return (
    <img
      className="star-mark"
      src={filled ? '/assets/icons/star_full.png' : '/assets/icons/star_empty.png'}
      alt=""
    />
  );
}

export function NavIcon({ name }: { name: 'home' | 'back' | 'parent_lock' | 'play' }) {
  return <img className={`nav-icon nav-${name}`} src={`/assets/icons/${name}.png`} alt="" />;
}

export function ScreenDressing() {
  return (
    <div className="corners" aria-hidden="true">
      <img className="corner tl" src="/assets/ui/corner_tl.png" alt="" />
      <img className="corner tr" src="/assets/ui/corner_tr.png" alt="" />
      <img className="corner bl" src="/assets/ui/corner_bl.png" alt="" />
      <img className="corner br" src="/assets/ui/corner_br.png" alt="" />
    </div>
  );
}

export function StickerFace({ id, emoji, label, art }: { id: string; emoji: string; label?: string; art?: string }) {
  return (
    <SlotImage
      className="sticker-art"
      emoji={emoji}
      label={label}
      srcs={art ? [`/assets/words/${art}.png`] : [`/assets/stickers/${id}.png`, `/assets/stickers/${id}.svg`]}
    />
  );
}

export function GoalMoment({ compact = false }: { compact?: boolean }) {
  const [useScene, setUseScene] = useState(false);
  return (
    <div className={compact ? 'goal-moment compact' : 'goal-moment'} data-testid="goal">
      {useScene ? (
        <div className="goal-scene" aria-hidden="true">
          <img className="goal-net" src="/assets/ui/goal.svg" alt="" />
          <img className="goal-ball" src="/assets/ui/ball.svg" alt="" />
          <img className="trophy" src="/assets/ui/trophy.svg" alt="" />
        </div>
      ) : (
        <img
          className="goal-art"
          src="/assets/character/celebrating_soccer.png"
          alt=""
          onError={() => setUseScene(true)}
        />
      )}
      <p className="goal-word"><span dir="ltr">GOAL!</span></p>
      <span className="confetti c1" />
      <span className="confetti c2" />
      <span className="confetti c3" />
      <span className="confetti c4" />
      <span className="confetti c5" />
    </div>
  );
}
