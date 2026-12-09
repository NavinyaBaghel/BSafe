import test from 'node:test';
import assert from 'node:assert/strict';
import { clearMemoryStorageForTests } from './storage';
import { loginWithCredentials, registerUserAccount } from './authRepo';
import {
  createFraudReport,
  getReportsForActor,
  updateReportAsReviewer,
} from './reportsRepo';
import {
  getEarnedBadgesForUser,
  recordQuizAttempt,
  recordSimulationCompletion,
  toggleModuleComplete,
} from './learningRepo';
import { LEARNING_MODULES } from '../../content/modules';

test('demo login works for user and reviewer and enforces role isolation on reports', () => {
  clearMemoryStorageForTests();

  const userLogin = loginWithCredentials('user@demo.com', 'user123');
  assert.ok(userLogin.user);
  assert.equal(userLogin.user.role, 'user');

  const reviewerLogin = loginWithCredentials('reviewer@demo.com', 'review123');
  assert.ok(reviewerLogin.user);
  assert.equal(reviewerLogin.user.role, 'reviewer');

  // User only sees their own reports, Reviewer sees all 9 seeded reports
  const userReports = getReportsForActor(userLogin.user);
  const reviewerReports = getReportsForActor(reviewerLogin.user);
  assert.equal(userReports.length, 3);
  assert.equal(reviewerReports.length, 9);

  // User creates a new report
  const created = createFraudReport(userLogin.user, {
    category: 'Phishing',
    title: 'Fake KYC SMS targeting debit card',
    description: 'Received an SMS asking for PAN update on a suspicious .xyz domain.',
    incidentDate: '2026-12-08',
    amountLost: 0,
  });
  assert.ok(created.report);
  assert.equal(created.report.status, 'Submitted');

  // User CANNOT update report status (data-layer role enforcement)
  const blockedAttempt = updateReportAsReviewer(userLogin.user, created.report.id, {
    status: 'Resolved',
    note: 'Trying to self-approve',
  });
  assert.ok(blockedAttempt.error?.includes('Unauthorized'));

  // Reviewer CAN update status and add note, and User immediately sees it
  const updated = updateReportAsReviewer(reviewerLogin.user, created.report.id, {
    status: 'Under Review',
    note: 'Verified phishing domain pattern.',
  });
  assert.ok(updated.report);
  assert.equal(updated.report.status, 'Under Review');
  assert.equal(updated.report.notes.length, 1);

  const userReportsAfter = getReportsForActor(userLogin.user);
  const matched = userReportsAfter.find((r) => r.id === created.report!.id);
  assert.equal(matched?.status, 'Under Review');
  assert.equal(matched?.notes[0].reviewerName, 'Priya Nair');
});

test('registering a new user tracks quizzes, modules, simulations, and badges independently', () => {
  clearMemoryStorageForTests();

  const reg = registerUserAccount({
    name: 'Diya Patel',
    email: 'diya@test.in',
    password: 'password123',
  });
  assert.ok(reg.user);

  const quizRes = recordQuizAttempt({
    userId: reg.user.id,
    moduleId: 'mod-upi-scams',
    score: 5,
    total: 5,
  });
  assert.equal(quizRes.attempt.passed, true);
  assert.ok(quizRes.newlyEarnedBadges.includes('first-quiz'));
  assert.ok(quizRes.newlyEarnedBadges.includes('quiz-ace'));

  for (const mod of LEARNING_MODULES) {
    toggleModuleComplete(reg.user.id, mod.id);
  }
  for (let i = 1; i <= 4; i += 1) {
    recordSimulationCompletion({
      userId: reg.user.id,
      simulationId: `sim-${i}`,
      correct: true,
    });
  }

  const badges = getEarnedBadgesForUser(reg.user.id).map((b) => b.badgeKey);
  assert.ok(badges.includes('all-modules'));
  assert.ok(badges.includes('scam-spotter'));
});
