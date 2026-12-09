import { ReactNode, useState } from 'react';
import {
  Award,
  BookOpen,
  FileWarning,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  SearchCheck,
  Shield,
  ShieldAlert,
  ClipboardList,
  X,
} from 'lucide-react';
import { SessionUser } from '../lib/data/types';

export type NavSection =
  | 'home'
  | 'checker'
  | 'report-new'
  | 'reports'
  | 'report-detail'
  | 'defence'
  | 'learn'
  | 'quizzes'
  | 'progress';

interface AppShellProps {
  user: SessionUser;
  activeSection: NavSection;
  pageTitle: string;
  onNavigate: (section: NavSection) => void;
  onLogout: () => void;
  children: ReactNode;
}

export function AppShell({
  user,
  activeSection,
  pageTitle,
  onNavigate,
  onLogout,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{
    id: NavSection;
    label: string;
    Icon: typeof Home;
  }> = [
    { id: 'home', label: 'Home', Icon: Home },
    { id: 'checker', label: 'Checker', Icon: SearchCheck },
    { id: 'report-new', label: 'Report Fraud', Icon: FileWarning },
    {
      id: 'reports',
      label: user.role === 'reviewer' ? 'Reports Dashboard' : 'My Reports',
      Icon: ClipboardList,
    },
    { id: 'defence', label: 'Triage Board', Icon: ShieldAlert },
    { id: 'learn', label: 'Learn', Icon: BookOpen },
    { id: 'quizzes', label: 'Quizzes', Icon: HelpCircle },
    { id: 'progress', label: 'Progress', Icon: Award },
  ];

  function handleSelect(section: NavSection) {
    onNavigate(section);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-slate-200 bg-white">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleSelect('home')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-white">
              <Shield className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              BSafe
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
          {navItems.map(({ id, label, Icon }) => {
            const isActive =
              activeSection === id ||
              (id === 'reports' && activeSection === 'report-detail');
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-600 space-y-1">
          <p className="font-semibold text-slate-800">India Cyber Helpline</p>
          <p className="font-mono tabular-nums text-slate-700">Dial 1930 · cybercrime.gov.in</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[80vw] bg-white h-full flex flex-col border-r border-slate-200">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white">
                  <Shield className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="font-display text-base font-bold text-slate-900">BSafe</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-slate-600 hover:text-slate-900"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Mobile navigation">
              {navItems.map(({ id, label, Icon }) => {
                const isActive =
                  activeSection === id ||
                  (id === 'reports' && activeSection === 'report-detail');
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelect(id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 rounded-md px-3 py-3 text-sm font-medium whitespace-nowrap ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-bold text-slate-900 shrink-0 lg:font-medium lg:text-slate-500">
                BSafe
              </span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">
                {pageTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden sm:flex items-center gap-2 text-sm text-slate-700">
              <span className="font-medium text-slate-900">{user.name}</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-xs font-medium text-slate-600 capitalize">
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-600">
            <p>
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
            </p>
            <span className="text-slate-400 shrink-0">BSafe Digital Trust</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
