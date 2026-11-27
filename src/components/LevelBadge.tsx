import { levelProgress, levelTitle } from '../engine/levels.ts';
import type { WorldState } from '../engine/types.ts';

export function LevelBadge({ world, compact = false }: { world: WorldState; compact?: boolean }) {
  const progress = Math.round(levelProgress(world) * 100);
  return (
    <div className={compact ? 'level-badge compact' : 'level-badge'} data-testid="level-badge">
      <span className="level-badge-title vowels">{levelTitle(world.level)}</span>
      <div
        className="level-track"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="הַדֶּרֶךְ לָרָמָה הַבָּאָה"
      >
        <span style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
