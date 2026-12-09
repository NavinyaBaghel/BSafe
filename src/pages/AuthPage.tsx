import { FormEvent, useState } from 'react';
import { Shield, Lock, FileWarning, BookOpen, ArrowRight } from 'lucide-react';
import {
  loginWithCredentials,
  registerUserAccount,
} from '../lib/data/authRepo';
import { SessionUser } from '../lib/data/types';

interface AuthPageProps {
  onAuthenticated: (user: SessionUser) => void;
}

export function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await loginWithCredentials(email, password);
        if (res.error || !res.user) {
          setError(res.error ?? 'Unable to sign in.');
          return;
        }
        onAuthenticated(res.user);
      } else {
        const res = await registerUserAccount({ name, email, password });
        if (res.error || !res.user) {
          setError(res.error ?? 'Unable to register.');
          return;
        }
        onAuthenticated(res.user);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickDemoLogin(demoEmail: string, demoPassword: string) {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await loginWithCredentials(demoEmail, demoPassword);
      if (res.user) {
        onAuthenticated(res.user);
      } else {
        setError(res.error ?? 'Demo login failed.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-white">
            <Shield className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            BSafe
          </span>
        </div>
        <span className="text-xs text-slate-500">
          Cybersecurity &amp; Digital Trust
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left editorial overview */}
          <section className="lg:col-span-6 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-8">
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-blue-700">
                  Digital Safety Workspace
                </p>
                <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                  Spot scams before they cost you.
                </h1>
                <p className="mt-3 text-base text-slate-600 leading-relaxed">
                  Analyze suspicious links, SMS texts, and emails with transparent rules, report cyber fraud with live status tracking, and practice real Indian scam scenarios.
                </p>
              </div>

              <div className="space-y-4 pt-2 border-t border-slate-200">
                <div className="flex items-start gap-3">
                  <Lock className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Transparent Rule-Based Checker
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Every score from 0 to 100 explains the exact suspicious phrases and URL patterns detected.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <FileWarning className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Structured Fraud Reporting &amp; Triage
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Submit incidents directly from checker results and follow reviewer status notes in real time.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <BookOpen className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Interactive Awareness &amp; Quizzes
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Practice spotting fake KYC alerts, UPI collect tricks, and courier phishing with instant feedback.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-slate-200 text-xs text-slate-600">
              Demo authentication runs locally in your browser—no real personal passwords required.
            </div>
          </section>

          {/* Right auth card */}
          <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col justify-center space-y-6">
            <div>
              <div
                className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100"
                role="tablist"
                aria-label="Authentication mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded-md py-2 text-sm font-medium transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`rounded-md py-2 text-sm font-medium transition-colors ${
                    mode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Register as User
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="block text-sm font-medium text-slate-800 mb-1"
                    >
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Rohan Mehta"
                      autoComplete="name"
                      className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-sm font-medium text-slate-800 mb-1"
                  >
                    Email Address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@demo.com"
                    autoComplete="email"
                    className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-slate-800 mb-1"
                  >
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
                >
                  <span>
                    {submitting
                      ? 'Signing in...'
                      : mode === 'login'
                        ? 'Sign In'
                        : 'Create User Account'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </div>

            {/* Visible demo accounts */}
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-slate-700">
                Demo Accounts (click to sign in immediately)
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleQuickDemoLogin('user@demo.com', 'user123')}
                  className="text-left rounded-lg border border-slate-200 bg-slate-50 p-3.5 hover:border-slate-400 hover:bg-slate-100/80 transition-colors"
                >
                  <div className="text-xs font-semibold text-slate-900">
                    1. Standard User
                  </div>
                  <div className="mt-1 font-mono text-xs text-slate-700">
                    user@demo.com
                  </div>
                  <div className="font-mono text-xs text-slate-500">
                    Password: user123
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickDemoLogin('reviewer@demo.com', 'review123')}
                  className="text-left rounded-lg border border-slate-200 bg-slate-50 p-3.5 hover:border-slate-400 hover:bg-slate-100/80 transition-colors"
                >
                  <div className="text-xs font-semibold text-slate-900">
                    2. Fraud Reviewer
                  </div>
                  <div className="mt-1 font-mono text-xs text-slate-700">
                    reviewer@demo.com
                  </div>
                  <div className="font-mono text-xs text-slate-500">
                    Password: review123
                  </div>
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 py-4 text-center text-xs text-slate-600">
        Educational tool. A rule-based checker cannot guarantee safety. If you lose money to fraud in India, call{' '}
        <span className="font-mono font-semibold text-slate-900">1930</span> or visit{' '}
        <a
          href="https://cybercrime.gov.in"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-blue-700 hover:underline"
        >
          cybercrime.gov.in
        </a>
        .
      </footer>
    </div>
  );
}
