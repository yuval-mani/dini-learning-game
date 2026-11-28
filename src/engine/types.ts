export type WorldId = 'words' | 'syllables' | 'math' | 'clock' | 'english';

export type LevelDir = 'up' | 'down' | 'none';

export type QuestionKind = 'placement' | 'warmup' | 'current' | 'review' | 'stretch';

export type WindowEntry = {
  score: number;
  weight: number;
  rtMs: number;
  rtValid: boolean;
  fast: boolean;
  assisted: boolean;
};

export type Mistake = {
  itemId: string;
  level: number;
  readyAfter: number;
  successes: number;
};

export type WorldState = {
  level: number;
  placed: boolean;
  placementCount: number;
  window: WindowEntry[];
  wrongStreak: number;
  sinceChange: number;
  lastDirection: LevelDir;
  mistakeQueue: Mistake[];
  totalAnswered: number;
  totalCorrect: number;
  maxLevelReached: number;
  lastPlayed: number;
  returningAfterBreak: boolean;
};

export type SessionState = {
  asked: number;
  stars: number;
  levelUps: number;
  lastItemId: string | null;
  lockedThisSession: boolean;
  changedThisSession: boolean;
  sinceStretch: number;
  sinceWrong: number;
};

export type AnswerInput = {
  firstTry: boolean;
  secondTry: boolean;
  assisted?: boolean;
  rtMs: number;
  itemId: string;
  level: number;
  kind: QuestionKind;
  worldId: WorldId;
  backgrounded?: boolean;
  grade?: number;
};

export type Outcome =
  | { type: 'misfire' }
  | {
      type: 'placement';
      score: number;
      star: boolean;
      placedNow: boolean;
      level: number;
    }
  | {
      type: 'scored';
      score: number;
      star: boolean;
      levelChange: 'up' | 'down' | null;
      lockedNow: boolean;
      level: number;
    };

export const WORLD_IDS: WorldId[] = ['words', 'syllables', 'math', 'clock', 'english'];
