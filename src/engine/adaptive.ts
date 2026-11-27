import type {
  AnswerInput,
  LevelDir,
  Mistake,
  Outcome,
  SessionState,
  WindowEntry,
  WorldId,
  WorldState,
} from './types.ts';

/**
 * Adaptive practice, following the design's section 6.
 * A fast answer is at or under FAST for that world and level.
 * Level up needs 80% weighted accuracy, a fast median, 4 fast correct
 * answers, and a cooldown (6, or 8 after a drop). At most two rises a session.
 * Level down at 50% after 5 counted answers, or after 3 total misses in a row.
 * A drop and a rise in the same session lock the level for the rest of it.
 * The first five questions place the child, starting at level 4.
 * A rise needs 3 fast correct answers inside a cooldown of 4.
 * A challenge miss counts only a little toward a later drop.
 */
export const RULES = {
  windowSize: 8,
  minRtMs: 700,
  maxRtMs: 30_000,
  levelUpAccuracy: 0.8,
  levelDownAccuracy: 0.5,
  wrongStreakToDrop: 3,
  cooldownUp: 4,
  cooldownUpAfterDown: 8,
  cooldownUpAfterBreak: 4,
  cooldownDown: 5,
  fastCorrectToRise: 3,
  maxLevelUpsPerSession: 2,
  placementCount: 5,
  placementStart: 4,
  sessionLength: 10,
  minLevel: 1,
  maxLevel: 6,
  mistakeCap: 30,
  breakDays: 10,
} as const;

const FAST_SEC: Record<WorldId, readonly number[]> = {
  words: [4, 5, 6, 7, 8, 9],
  syllables: [3, 4, 5, 6, 8, 10],
  math: [4, 5, 6, 7, 9, 11],
};

export function fastLimitMs(worldId: WorldId, level: number): number {
  const row = FAST_SEC[worldId];
  return (row[clampLevel(level) - 1] ?? row[0]!) * 1000;
}

export function freshWorld(): WorldState {
  return {
    level: RULES.placementStart,
    placed: false,
    placementCount: 0,
    window: [],
    wrongStreak: 0,
    sinceChange: 0,
    lastDirection: 'none',
    mistakeQueue: [],
    totalAnswered: 0,
    totalCorrect: 0,
    maxLevelReached: RULES.placementStart,
    lastPlayed: 0,
    returningAfterBreak: false,
  };
}

export function freshSession(): SessionState {
  return {
    asked: 0,
    stars: 0,
    levelUps: 0,
    lastItemId: null,
    lockedThisSession: false,
    changedThisSession: false,
    sinceStretch: 0,
    sinceWrong: 1,
    seenIds: [],
  };
}

export function beginSession(world: WorldState, now = Date.now()): { world: WorldState; session: SessionState } {
  let next = { ...world };
  if (next.placed && next.lastPlayed > 0 && next.level > 1) {
    const days = (now - next.lastPlayed) / 86_400_000;
    if (days > RULES.breakDays) {
      next = {
        ...next,
        level: next.level - 1,
        returningAfterBreak: true,
        window: [],
        sinceChange: 0,
        wrongStreak: 0,
      };
    }
  }
  next = { ...next, lastPlayed: now };
  return { world: next, session: freshSession() };
}

export function setStartingLevel(world: WorldState, level: number): WorldState {
  const next = clampLevel(level);
  return {
    ...world,
    level: next,
    placed: true,
    placementCount: RULES.placementCount,
    window: [],
    wrongStreak: 0,
    sinceChange: 0,
    lastDirection: 'none',
    returningAfterBreak: false,
    maxLevelReached: Math.max(world.maxLevelReached, next),
  };
}

export function replayPlacement(world: WorldState): WorldState {
  return {
    ...freshWorld(),
    mistakeQueue: world.mistakeQueue,
    totalAnswered: world.totalAnswered,
    totalCorrect: world.totalCorrect,
    maxLevelReached: world.maxLevelReached,
    lastPlayed: world.lastPlayed,
  };
}

export function clampLevel(level: number): number {
  return Math.min(RULES.maxLevel, Math.max(RULES.minLevel, Math.round(level)));
}

export function median(values: number[]): number {
  if (values.length === 0) return Number.POSITIVE_INFINITY;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return (sorted[mid - 1]! + sorted[mid]!) / 2;
  return sorted[mid]!;
}

export function windowAccuracy(records: WindowEntry[]): number | null {
  const weight = records.reduce((sum, entry) => sum + entry.weight, 0);
  if (weight <= 0) return null;
  return records.reduce((sum, entry) => sum + entry.score * entry.weight, 0) / weight;
}

function pushWindow(records: WindowEntry[], entry: WindowEntry): WindowEntry[] {
  const next = [...records, entry];
  if (next.length > RULES.windowSize) next.shift();
  return next;
}

function resetWindow(world: WorldState): WorldState {
  return { ...world, window: [], sinceChange: 0, wrongStreak: 0 };
}

function touchReview(queue: Mistake[], itemId: string, level: number, readyAfter: number, score: number): Mistake[] {
  const existing = queue.find((item) => item.itemId === itemId);
  const rest = queue.filter((item) => item.itemId !== itemId);
  if (score === 1) {
    if (!existing) return queue;
    const successes = existing.successes + 1;
    if (successes >= 2) return rest;
    return [...rest, { ...existing, successes }];
  }
  return [...rest, {
    itemId,
    level,
    readyAfter,
    successes: 0,
  }].slice(-RULES.mistakeCap);
}

export function applyAnswer(
  world: WorldState,
  session: SessionState,
  input: AnswerInput,
): { world: WorldState; session: SessionState; outcome: Outcome } {
  const score = input.firstTry ? 1 : input.secondTry ? 0.5 : 0;
  if (input.rtMs < RULES.minRtMs && score === 0) {
    return { world, session, outcome: { type: 'misfire' } };
  }

  const assisted = Boolean(input.assisted);
  const rtValid = input.rtMs >= RULES.minRtMs && input.rtMs <= RULES.maxRtMs && !input.backgrounded;
  const fast = rtValid && !assisted && input.rtMs <= fastLimitMs(input.worldId, input.level);
  const star = score === 1;
  const totalAnswered = world.totalAnswered + 1;
  let next: WorldState = {
    ...world,
    totalAnswered,
    totalCorrect: world.totalCorrect + (score === 1 ? 1 : 0),
    mistakeQueue: touchReview(
      world.mistakeQueue,
      input.itemId,
      input.level,
      totalAnswered + 3,
      score,
    ),
  };
  let nextSession: SessionState = {
    ...session,
    asked: session.asked + 1,
    stars: session.stars + (star ? 1 : 0),
    lastItemId: input.itemId,
    sinceStretch: input.kind === 'stretch' || input.kind === 'challenge'
      ? 0
      : input.kind === 'warmup'
        ? session.sinceStretch
        : session.sinceStretch + 1,
    sinceWrong: score === 0 ? 0 : session.sinceWrong + 1,
    seenIds: [...(session.seenIds ?? []), input.itemId].slice(-30),
  };

  if (input.kind === 'warmup' || input.kind === 'review') {
    return {
      world: next,
      session: nextSession,
      outcome: { type: 'scored', score, star, levelChange: null, lockedNow: nextSession.lockedThisSession, level: next.level },
    };
  }

  if (!next.placed) {
    let level = next.level;
    if (score === 1 && fast) level = Math.min(RULES.maxLevel, level + 1);
    else if (score === 0) level = Math.max(RULES.minLevel, level - 1);
    const placementCount = next.placementCount + 1;
    const placedNow = placementCount >= RULES.placementCount;
    next = {
      ...next,
      level,
      placementCount,
      placed: placedNow,
      maxLevelReached: Math.max(next.maxLevelReached, level),
      ...(placedNow ? { window: [], sinceChange: 0, wrongStreak: 0 } : {}),
    };
    return {
      world: next,
      session: nextSession,
      outcome: { type: 'placement', score, star, placedNow, level },
    };
  }

  if (input.kind === 'stretch' || input.kind === 'challenge') {
    const weight = input.kind === 'challenge'
      ? (score === 0 ? 0.35 : score === 1 && fast ? 1.5 : 0.75)
      : (score === 1 && fast ? 1.5 : 0);
    if (weight > 0) {
      next = {
        ...next,
        window: pushWindow(next.window, {
          score: score === 1 ? 1 : 0,
          weight,
          rtMs: input.rtMs,
          rtValid,
          fast: score === 1 && fast,
          assisted,
        }),
      };
    }
    return {
      world: next,
      session: nextSession,
      outcome: { type: 'scored', score, star, levelChange: null, lockedNow: nextSession.lockedThisSession, level: next.level },
    };
  }

  const entry: WindowEntry = {
    score: assisted ? Math.min(score, 1) : score,
    weight: rtValid ? 1 : 0.5,
    rtMs: input.rtMs,
    rtValid,
    fast,
    assisted,
  };
  const sinceChange = next.sinceChange + 1;
  const wrongStreak = score === 0 ? next.wrongStreak + 1 : 0;
  next = {
    ...next,
    sinceChange,
    wrongStreak,
    window: pushWindow(next.window, entry),
  };

  if (nextSession.lockedThisSession) {
    return {
      world: next,
      session: nextSession,
      outcome: { type: 'scored', score, star, levelChange: null, lockedNow: true, level: next.level },
    };
  }

  if (wrongStreak >= RULES.wrongStreakToDrop && next.level > 1) {
    const changed = changeLevel(next, nextSession, 'down');
    return {
      world: changed.world,
      session: changed.session,
      outcome: { type: 'scored', score, star, levelChange: 'down', lockedNow: changed.session.lockedThisSession, level: changed.world.level },
    };
  }

  const accuracy = windowAccuracy(next.window);
  const medRt = median(next.window.filter((item) => item.rtValid && !item.assisted).map((item) => item.rtMs));
  const fastCorrect = next.window.filter((item) => item.score === 1 && item.fast).length;
  const upCooldown = next.lastDirection === 'down'
    ? RULES.cooldownUpAfterDown
    : next.returningAfterBreak
      ? RULES.cooldownUpAfterBreak
      : RULES.cooldownUp;

  if (
    next.level < RULES.maxLevel &&
    sinceChange >= upCooldown &&
    nextSession.levelUps < RULES.maxLevelUpsPerSession &&
    accuracy != null &&
    accuracy >= RULES.levelUpAccuracy &&
    medRt <= fastLimitMs(input.worldId, next.level) &&
    fastCorrect >= RULES.fastCorrectToRise
  ) {
    const changed = changeLevel(next, nextSession, 'up');
    return {
      world: changed.world,
      session: changed.session,
      outcome: { type: 'scored', score, star, levelChange: 'up', lockedNow: changed.session.lockedThisSession, level: changed.world.level },
    };
  }

  if (next.level > 1 && sinceChange >= RULES.cooldownDown && accuracy != null && accuracy <= RULES.levelDownAccuracy) {
    const changed = changeLevel(next, nextSession, 'down');
    return {
      world: changed.world,
      session: changed.session,
      outcome: { type: 'scored', score, star, levelChange: 'down', lockedNow: changed.session.lockedThisSession, level: changed.world.level },
    };
  }

  return {
    world: next,
    session: nextSession,
    outcome: { type: 'scored', score, star, levelChange: null, lockedNow: false, level: next.level },
  };
}

function changeLevel(world: WorldState, session: SessionState, dir: Exclude<LevelDir, 'none'>): { world: WorldState; session: SessionState } {
  const locked = dir === 'up' && world.lastDirection === 'down' && session.changedThisSession;
  const level = clampLevel(world.level + (dir === 'up' ? 1 : -1));
  return {
    world: {
      ...resetWindow(world),
      level,
      lastDirection: dir,
      returningAfterBreak: false,
      maxLevelReached: Math.max(world.maxLevelReached, level),
    },
    session: {
      ...session,
      levelUps: session.levelUps + (dir === 'up' ? 1 : 0),
      changedThisSession: true,
      lockedThisSession: session.lockedThisSession || locked,
    },
  };
}
