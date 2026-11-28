import rosterData from '../content/english-roster.json' with { type: 'json' };

/**
 * Who may enter English with Dani: a child's first name with a parent's first name.
 * The list ships with the site, so this keeps casual visitors out; it is not a secret.
 * Matching forgives what children and parents type differently: spaces, upper/lower
 * case, nikud, geresh and quotes, and final letters typed as regular ones.
 */

export type RosterEntry = { child: string; parent: string };
export type Login = { child: string; parent: string; at: number };

export const roster = rosterData as RosterEntry[];

const LOGIN_KEY = 'dini-english-login-v1';

const FINALS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

export function normalizeName(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[֑-ׇ]/g, '')
    .replace(/['"׳״`’.\-_]/g, '')
    .replace(/\s+/g, '')
    .toLowerCase()
    .replace(/[ךםןףץ]/g, (ch) => FINALS[ch] ?? ch);
}

export function findStudent(child: string, parent: string, list: readonly RosterEntry[] = roster): RosterEntry | null {
  const wantChild = normalizeName(child);
  const wantParent = normalizeName(parent);
  if (!wantChild || !wantParent) return null;
  return list.find((entry) => normalizeName(entry.child) === wantChild && normalizeName(entry.parent) === wantParent) ?? null;
}

/** The save key for a student, so each child on a shared device keeps their own progress. */
export function studentSaveKey(entry: RosterEntry): string {
  return `dini-english-save-v1:${normalizeName(entry.child)}|${normalizeName(entry.parent)}`;
}

/** A remembered login, if it still matches the roster (a removed student is signed out). */
export function rememberedLogin(): Login | null {
  try {
    const raw = localStorage.getItem(LOGIN_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Login;
    return findStudent(value.child, value.parent) ? value : null;
  } catch {
    return null;
  }
}

export function rememberLogin(entry: RosterEntry): Login {
  const login = { child: entry.child, parent: entry.parent, at: Date.now() };
  try {
    localStorage.setItem(LOGIN_KEY, JSON.stringify(login));
  } catch {
    /* Private mode: the login lasts for this visit only. */
  }
  return login;
}

export function forgetLogin(): void {
  try {
    localStorage.removeItem(LOGIN_KEY);
  } catch {
    /* Nothing to forget. */
  }
}
