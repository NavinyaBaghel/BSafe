/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useState } from 'react';
import {
  getCurrentSession,
  loginWithCredentials,
  logoutSession,
} from './lib/data/authRepo';
import { SavedCheck, SessionUser } from './lib/data/types';
import { AppShell, NavSection } from './components/AppShell';
import { ToastContainer, ToastItem } from './components/ToastContainer';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { CheckerPage, CheckerPrefill } from './pages/CheckerPage';
import { ReportFormPage } from './pages/ReportFormPage';
import { ReportsPage } from './pages/ReportsPage';
import { ReportDetailPage } from './pages/ReportDetailPage';
import { DefencePage } from './pages/DefencePage';
import { LearnPage } from './pages/LearnPage';
import { QuizzesPage } from './pages/QuizzesPage';
import { ProgressPage } from './pages/ProgressPage';

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(() => {
    const existing = getCurrentSession();
    if (existing) return existing;
    // Support ?autostart=1 for automated test shortcuts
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return loginWithCredentials('user@demo.com', 'user123').user ?? null;
      }
    }
    return null;
  });

  const [section, setSection] = useState<NavSection>('home');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [checkerPrefill, setCheckerPrefill] = useState<CheckerPrefill | null>(null);
  const [reportPrefillCheck, setReportPrefillCheck] = useState<SavedCheck | null>(null);
  const [reportPrefillMode, setReportPrefillMode] = useState<'fraud' | 'review-request'>('fraud');
  const [learnInitialModuleId, setLearnInitialModuleId] = useState<string | null>(null);
  const [quizInitialModuleId, setQuizInitialModuleId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-1), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  function handleAuthenticated(sessionUser: SessionUser) {
    setToasts([]);
    setUser(sessionUser);
    setSection('home');
    setSelectedReportId(null);
    pushToast('success', `Signed in as ${sessionUser.name} (${sessionUser.role}).`);
  }

  function handleLogout() {
    logoutSession();
    setToasts([]);
    setUser(null);
    setSection('home');
    setSelectedReportId(null);
    setCheckerPrefill(null);
    setReportPrefillCheck(null);
    pushToast('success', 'Signed out safely.');
  }

  function handleOpenReport(reportId: string) {
    setSelectedReportId(reportId);
    setSection('report-detail');
  }

  function handleOpenModule(moduleId: string) {
    setLearnInitialModuleId(moduleId);
    setSection('learn');
  }

  function handleOpenQuiz(moduleId: string) {
    setQuizInitialModuleId(moduleId);
    setSection('quizzes');
  }

  function handleReportFromChecker(savedCheck: SavedCheck) {
    setReportPrefillMode('fraud');
    setReportPrefillCheck(savedCheck);
    setSection('report-new');
  }

  function handleRequestReviewFromChecker(savedCheck: SavedCheck) {
    setReportPrefillMode('review-request');
    setReportPrefillCheck(savedCheck);
    setSection('report-new');
  }

  function handleTryInChecker(prefill: CheckerPrefill) {
    setCheckerPrefill(prefill);
    setSection('checker');
  }

  if (!user) {
    return (
      <>
        <AuthPage onAuthenticated={handleAuthenticated} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const pageTitles: Record<NavSection, string> = {
    home: user.role === 'reviewer' ? 'Reviewer Home' : 'Home',
    checker: 'Suspicious Content Checker',
    'report-new': 'Report Cyber Fraud',
    reports: user.role === 'reviewer' ? 'Reports Dashboard' : 'My Reports',
    'report-detail': selectedReportId ? `Report ${selectedReportId}` : 'Report Details',
    defence: 'Digital Defence Protocol',
    learn: 'Learn & Spot the Scam',
    quizzes: 'Cybersecurity Quizzes',
    progress: 'Learning Progress',
  };

  return (
    <>
      <AppShell
        user={user}
        activeSection={section}
        pageTitle={pageTitles[section]}
        onNavigate={(next) => {
          setSection(next);
          if (next !== 'report-detail') {
            setSelectedReportId(null);
          }
        }}
        onLogout={handleLogout}
      >
        {section === 'home' && (
          <DashboardPage
            user={user}
            onNavigate={setSection}
            onQuickCheck={(inputType, content) =>
              handleTryInChecker({ inputType, content, autoRun: true })
            }
            onOpenReport={handleOpenReport}
            onOpenModule={handleOpenModule}
          />
        )}

        {section === 'checker' && (
          <CheckerPage
            user={user}
            prefill={checkerPrefill}
            onClearPrefill={() => setCheckerPrefill(null)}
            onReportCheck={handleReportFromChecker}
            onRequestReview={handleRequestReviewFromChecker}
            onLearnModule={handleOpenModule}
            onToast={pushToast}
          />
        )}

        {section === 'report-new' && (
          <ReportFormPage
            user={user}
            prefillCheck={reportPrefillCheck}
            prefillMode={reportPrefillMode}
            onClearPrefill={() => setReportPrefillCheck(null)}
            onViewReport={handleOpenReport}
            onOpenModule={handleOpenModule}
            onOpenQuiz={handleOpenQuiz}
            onToast={pushToast}
          />
        )}

        {section === 'reports' && (
          <ReportsPage
            user={user}
            onOpenReport={handleOpenReport}
            onNewReport={() => setSection('report-new')}
          />
        )}

        {section === 'report-detail' && selectedReportId && (
          <ReportDetailPage
            key={`${user.id}-${selectedReportId}`}
            user={user}
            reportId={selectedReportId}
            onBack={() => setSection('reports')}
            onOpenModule={handleOpenModule}
            onOpenQuiz={handleOpenQuiz}
            onToast={pushToast}
          />
        )}

        {section === 'defence' && (
          <DefencePage
            user={user}
            onOpenReport={handleOpenReport}
            onTryDemoSample={handleTryInChecker}
            onToast={pushToast}
          />
        )}

        {section === 'learn' && (
          <LearnPage
            user={user}
            initialModuleId={learnInitialModuleId}
            onClearInitialModule={() => setLearnInitialModuleId(null)}
            onTryInChecker={handleTryInChecker}
            onStartQuiz={handleOpenQuiz}
            onToast={pushToast}
          />
        )}

        {section === 'quizzes' && (
          <QuizzesPage
            user={user}
            initialModuleId={quizInitialModuleId}
            onClearInitialModule={() => setQuizInitialModuleId(null)}
            onOpenProgress={() => setSection('progress')}
            onToast={pushToast}
          />
        )}

        {section === 'progress' && (
          <ProgressPage
            user={user}
            onOpenModule={handleOpenModule}
            onStartQuiz={handleOpenQuiz}
          />
        )}
      </AppShell>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
