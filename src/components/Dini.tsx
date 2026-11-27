import { useState } from 'react';
import type { CSSProperties } from 'react';

export type DiniPose = 'idle' | 'happy' | 'encouraging' | 'celebrating' | 'thinking' | 'pointing';

const POSES: Record<Exclude<DiniPose, 'idle'>, string> = {
  happy: '/assets/character/happy.png',
  encouraging: '/assets/character/encouraging.png',
  celebrating: '/assets/character/celebrating.png',
  thinking: '/assets/character/thinking.png',
  pointing: '/assets/character/pointing_down.png',
};

const WINGS = {
  small: '/assets/character/wings_small.png',
  medium: '/assets/character/wings_medium.png',
  large: '/assets/character/wings_large.png',
} as const;

export function Dini({ pose, size = 220, label = 'דִּינִי' }: { pose: DiniPose; size?: number; label?: string }) {
  const [loadedPose, setLoadedPose] = useState<DiniPose | null>(null);
  const ready = loadedPose === pose;
  const style = { '--dini-size': `${size}px` } as CSSProperties;
  const hidden = ready ? undefined : { opacity: 0 };
  const reveal = (node: HTMLImageElement | null) => {
    if (node?.complete && node.naturalWidth > 0) setLoadedPose(pose);
  };
  return (
    <span className={pose === 'idle' && ready ? 'dini-slot dini-breathe' : 'dini-slot'} style={style}>
      {ready ? null : <DiniDrawing label={label} />}
      {pose === 'idle' ? (
        <>
          <img ref={reveal} src="/assets/character/idle_1.png" alt={label} className="frame-a" style={hidden} onLoad={() => setLoadedPose('idle')} />
          <img ref={reveal} src="/assets/character/idle_2.png" alt="" className="frame-b" style={hidden} onLoad={() => setLoadedPose('idle')} />
        </>
      ) : (
        <img ref={reveal} src={POSES[pose]} alt={label} style={hidden} onLoad={() => setLoadedPose(pose)} />
      )}
    </span>
  );
}

export function Wings({ stage }: { stage: 'small' | 'medium' | 'large' }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <img className={`wings wings-${stage}`} src={WINGS[stage]} alt="" onError={() => setFailed(true)} />;
}

export function HeadIcon({ size = 72 }: { size?: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="head-fallback" style={{ width: size, height: size }} aria-hidden="true" />;
  return (
    <img
      className="head-icon"
      src="/assets/character/head_icon_256.png"
      alt=""
      width={size}
      height={size}
      onError={() => setFailed(true)}
    />
  );
}

function DiniDrawing({ label }: { label: string }) {
  return (
    <svg className="dini-fallback" viewBox="0 0 120 120" role="img" aria-label={label || undefined} aria-hidden={label ? undefined : true}>
      <ellipse cx="60" cy="78" rx="34" ry="28" fill="#8ec4bc" />
      <ellipse cx="60" cy="86" rx="18" ry="14" fill="#f4e7d4" />
      <circle cx="60" cy="48" r="28" fill="#8ec4bc" />
      <circle cx="49" cy="46" r="4" fill="#3d3832" />
      <circle cx="71" cy="46" r="4" fill="#3d3832" />
      <path d="M50 58c4 5 16 5 20 0" fill="none" stroke="#3d3832" strokeWidth="2" strokeLinecap="round" />
      <path d="M34 40c6-14 14-16 18-8" fill="#b7ddd6" />
      <path d="M86 40c-6-14-14-16-18-8" fill="#b7ddd6" />
    </svg>
  );
}
