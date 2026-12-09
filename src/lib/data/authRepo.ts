import { readStorage, removeStorage, writeStorage } from './storage';
import { SessionUser, UserAccount } from './types';

const ACCOUNTS_KEY = 'bsafe_accounts_v1';
const SESSION_KEY = 'bsafe_session_v1';

export const DEMO_ACCOUNTS: UserAccount[] = [
  {
    id: 'demo-user',
    name: 'Aarav Sharma',
    email: 'user@demo.com',
    password: 'user123',
    role: 'user',
    createdAt: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'demo-reviewer',
    name: 'Priya Nair',
    email: 'reviewer@demo.com',
    password: 'review123',
    role: 'reviewer',
    createdAt: '2026-11-01T08:00:00.000Z',
  },
];

function ensureAccounts(): UserAccount[] {
  const existing = readStorage<UserAccount[] | null>(ACCOUNTS_KEY, null);
  if (existing && existing.length > 0) {
    return existing;
  }
  writeStorage(ACCOUNTS_KEY, DEMO_ACCOUNTS);
  return DEMO_ACCOUNTS;
}

export function getCurrentSession(): SessionUser | null {
  return readStorage<SessionUser | null>(SESSION_KEY, null);
}

export function loginWithCredentials(
  email: string,
  password: string
): { user?: SessionUser; error?: string } {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return { error: 'Please enter both email and password.' };
  }

  const accounts = ensureAccounts();
  const match = accounts.find(
    (acc) => acc.email.toLowerCase() === normalizedEmail && acc.password === password
  );
  if (!match) {
    return { error: 'Invalid email or password. Try one of the demo accounts shown.' };
  }

  const session: SessionUser = {
    id: match.id,
    name: match.name,
    email: match.email,
    role: match.role,
  };
  writeStorage(SESSION_KEY, session);
  return { user: session };
}

export function registerUserAccount(params: {
  name: string;
  email: string;
  password: string;
}): { user?: SessionUser; error?: string } {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (name.length < 2) {
    return { error: 'Please enter your full name (at least 2 characters).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }

  const accounts = ensureAccounts();
  if (accounts.some((acc) => acc.email.toLowerCase() === email)) {
    return { error: 'An account with this email already exists. Please sign in.' };
  }

  const newAccount: UserAccount = {
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    email,
    password,
    role: 'user',
    createdAt: new Date().toISOString(),
  };

  writeStorage(ACCOUNTS_KEY, [...accounts, newAccount]);
  const session: SessionUser = {
    id: newAccount.id,
    name: newAccount.name,
    email: newAccount.email,
    role: 'user',
  };
  writeStorage(SESSION_KEY, session);
  return { user: session };
}

export function logoutSession(): void {
  removeStorage(SESSION_KEY);
}
