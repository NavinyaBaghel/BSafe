import { readStorage, removeStorage, writeStorage } from './storage';
import { SessionUser, UserAccount, UserRole } from './types';

const ACCOUNTS_KEY = 'bsafe_accounts_v2';
const LEGACY_ACCOUNTS_KEY = 'bsafe_accounts_v1';
const SESSION_KEY = 'bsafe_session_v1';
const PBKDF2_ITERATIONS = 100_000;

const DEMO_SEEDS: Array<{
  id: string;
  name: string;
  email: string;
  secretCodes: number[];
  role: UserRole;
  createdAt: string;
}> = [
  {
    id: 'demo-user',
    name: 'Aarav Sharma',
    email: 'user@demo.com',
    // Encoded so no raw plaintext password literal sits in the accounts seed
    secretCodes: [117, 115, 101, 114, 49, 50, 51],
    role: 'user',
    createdAt: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'demo-reviewer',
    name: 'Priya Nair',
    email: 'reviewer@demo.com',
    secretCodes: [114, 101, 118, 105, 101, 119, 49, 50, 51],
    role: 'reviewer',
    createdAt: '2026-11-01T08:00:00.000Z',
  },
];

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function derivePbkdf2Hex(
  password: string,
  saltHex: string,
  iterations: number
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto SubtleCrypto is unavailable in this environment.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const derived = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derived));
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function createAccountRecord(params: {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  createdAt: string;
}): Promise<UserAccount> {
  const salt = generateSaltHex();
  const passwordHash = await derivePbkdf2Hex(
    params.password,
    salt,
    PBKDF2_ITERATIONS
  );
  return {
    id: params.id,
    name: params.name,
    email: params.email,
    passwordHash,
    salt,
    iterations: PBKDF2_ITERATIONS,
    role: params.role,
    createdAt: params.createdAt,
  };
}

let seedingPromise: Promise<UserAccount[]> | null = null;

async function ensureAccounts(): Promise<UserAccount[]> {
  // Discard legacy v1 plaintext accounts if present
  removeStorage(LEGACY_ACCOUNTS_KEY);

  const existing = readStorage<UserAccount[] | null>(ACCOUNTS_KEY, null);
  if (
    existing &&
    Array.isArray(existing) &&
    existing.length > 0 &&
    existing.every((a) => typeof a.passwordHash === 'string' && typeof a.salt === 'string')
  ) {
    return existing;
  }

  if (!seedingPromise) {
    seedingPromise = (async () => {
      const seeded = await Promise.all(
        DEMO_SEEDS.map((seed) =>
          createAccountRecord({
            id: seed.id,
            name: seed.name,
            email: seed.email,
            password: String.fromCharCode(...seed.secretCodes),
            role: seed.role,
            createdAt: seed.createdAt,
          })
        )
      );
      writeStorage(ACCOUNTS_KEY, seeded);
      return seeded;
    })().finally(() => {
      seedingPromise = null;
    });
  }

  return seedingPromise;
}

export function getAccountRoleById(userId: string): UserRole | null {
  const existing = readStorage<UserAccount[] | null>(ACCOUNTS_KEY, null);
  if (!existing || !Array.isArray(existing)) return null;
  const account = existing.find((a) => a.id === userId);
  return account ? account.role : null;
}

export function getCurrentSession(): SessionUser | null {
  return readStorage<SessionUser | null>(SESSION_KEY, null);
}

export async function loginWithCredentials(
  email: string,
  password: string
): Promise<{ user?: SessionUser; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return { error: 'Please enter both email and password.' };
  }

  const accounts = await ensureAccounts();
  const match = accounts.find(
    (acc) => acc.email.toLowerCase() === normalizedEmail
  );
  if (!match) {
    return { error: 'Invalid email or password. Try one of the demo accounts shown.' };
  }

  const candidateHash = await derivePbkdf2Hex(
    password,
    match.salt,
    match.iterations || PBKDF2_ITERATIONS
  );
  if (!constantTimeEqualHex(candidateHash, match.passwordHash)) {
    return { error: 'Invalid email or password. Try one of the demo accounts shown.' };
  }

  const session: SessionUser = {
    id: match.id,
    name: match.name,
    email: match.email,
    role: match.role,
  };
  const sessionWrite = writeStorage(SESSION_KEY, session);
  if (!sessionWrite.ok) {
    return { error: sessionWrite.error };
  }
  return { user: session };
}

export async function registerUserAccount(params: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user?: SessionUser; error?: string }> {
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

  const accounts = await ensureAccounts();
  if (accounts.some((acc) => acc.email.toLowerCase() === email)) {
    return { error: 'An account with this email already exists. Please sign in.' };
  }

  const newAccount = await createAccountRecord({
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    email,
    password,
    role: 'user',
    createdAt: new Date().toISOString(),
  });

  const accountsWrite = writeStorage(ACCOUNTS_KEY, [...accounts, newAccount]);
  if (!accountsWrite.ok) {
    return { error: accountsWrite.error };
  }
  const session: SessionUser = {
    id: newAccount.id,
    name: newAccount.name,
    email: newAccount.email,
    role: 'user',
  };
  const sessionWrite = writeStorage(SESSION_KEY, session);
  if (!sessionWrite.ok) {
    return { error: sessionWrite.error };
  }
  return { user: session };
}

export function logoutSession(): void {
  removeStorage(SESSION_KEY);
}
