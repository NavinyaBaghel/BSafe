import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearMemoryStorageForTests,
  readStorage,
  setStorageWriteFailureForTests,
  writeStorage,
} from './storage';
import { loginWithCredentials, registerUserAccount } from './authRepo';
import {
  calculateThreatIndicator,
  classifyReportAsReviewer,
  createFraudReport,
  getDefencePanelPlacement,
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

test('demo login works for user and reviewer and enforces role isolation on reports', async () => {
  clearMemoryStorageForTests();

  const userLogin = await loginWithCredentials('user@demo.com', 'user123');
  assert.ok(userLogin.user);
  assert.equal(userLogin.user.role, 'user');

  const reviewerLogin = await loginWithCredentials('reviewer@demo.com', 'review123');
  assert.ok(reviewerLogin.user);
  assert.equal(reviewerLogin.user.role, 'reviewer');

  // User only sees their own reports (6 seeded), Reviewer sees all 12 seeded reports
  const userReports = getReportsForActor(userLogin.user);
  const reviewerReports = getReportsForActor(reviewerLogin.user);
  assert.equal(userReports.length, 6);
  assert.equal(reviewerReports.length, 12);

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

test('registering a new user tracks quizzes, modules, simulations, and badges independently', async () => {
  clearMemoryStorageForTests();

  const reg = await registerUserAccount({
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

test('classifying a report never changes frozen automated snapshot and enforces reviewer role + reason', async () => {
  clearMemoryStorageForTests();

  const userLogin = (await loginWithCredentials('user@demo.com', 'user123')).user!;
  const reviewerLogin = (await loginWithCredentials('reviewer@demo.com', 'review123')).user!;

  const created = createFraudReport(userLogin, {
    category: 'Phishing',
    title: 'Overdue mobile bill reminder from jio.com',
    description: 'Received overdue reminder with official jio.com payment link.',
    incidentDate: '2026-12-09',
    suspiciousContent:
      'Dear Customer, your mobile bill of Rs.599 is overdue. Pay within 24 hours to avoid disconnection of services: https://www.jio.com/pay',
  });
  assert.ok(created.report);
  assert.ok(created.report.automated);
  const originalAutomated = JSON.stringify(created.report.automated);

  // User cannot classify
  const userBlocked = classifyReportAsReviewer(userLogin, created.report.id, {
    verdict: 'Legitimate',
    reason: 'Trying to clear my own report as legitimate',
  });
  assert.ok(userBlocked.error?.includes('Unauthorized'));

  // Reviewer cannot classify with short/empty reason
  const shortReason = classifyReportAsReviewer(reviewerLogin, created.report.id, {
    verdict: 'Legitimate',
    reason: 'short',
  });
  assert.ok(shortReason.error);

  // Reviewer classifies as Legitimate -> status Resolved, reviewHistory appended, automated untouched
  const classified = classifyReportAsReviewer(reviewerLogin, created.report.id, {
    verdict: 'Legitimate',
    reason: 'Verified official jio.com payment portal with no impersonation.',
  });
  assert.ok(classified.report);
  assert.equal(classified.report.manualReview?.verdict, 'Legitimate');
  assert.equal(classified.report.status, 'Resolved');
  assert.equal(classified.report.reviewHistory.length, 1);
  assert.equal(JSON.stringify(classified.report.automated), originalAutomated);
});

test('panel placement: Legitimate -> JARVIS; Inconclusive/no-review -> ULTRON; automated Low alone never lands in JARVIS', async () => {
  clearMemoryStorageForTests();

  const userLogin = (await loginWithCredentials('user@demo.com', 'user123')).user!;
  const reviewerLogin = (await loginWithCredentials('reviewer@demo.com', 'review123')).user!;

  // Report with clean official URL -> automated Low, no manualReview yet -> ULTRON
  const lowReportRes = createFraudReport(userLogin, {
    category: 'Other',
    title: 'Official SBI login page check',
    description: 'Checked official SBI domain to confirm how the rule engine scores it.',
    incidentDate: '2026-12-09',
    suspiciousContent: 'https://www.onlinesbi.sbi/retail/login',
  });
  const lowReport = lowReportRes.report!;
  assert.equal(lowReport.automated?.level, 'Low');
  assert.equal(getDefencePanelPlacement(lowReport), 'ultron');

  // Inconclusive stays in ULTRON
  const inconclusiveRes = classifyReportAsReviewer(reviewerLogin, lowReport.id, {
    verdict: 'Inconclusive',
    reason: 'Cannot verify sender context from URL alone without headers.',
  });
  assert.equal(getDefencePanelPlacement(inconclusiveRes.report!), 'ultron');

  // Legitimate moves to JARVIS
  const legitRes = classifyReportAsReviewer(reviewerLogin, lowReport.id, {
    verdict: 'Legitimate',
    reason: 'Confirmed official onlinesbi.sbi domain with valid HTTPS.',
  });
  assert.equal(getDefencePanelPlacement(legitRes.report!), 'jarvis');
});

test('threat indicator formula returns Calm, Elevated, and Critical levels accurately', async () => {
  clearMemoryStorageForTests();
  const userLogin = (await loginWithCredentials('user@demo.com', 'user123')).user!;
  const reviewerLogin = (await loginWithCredentials('reviewer@demo.com', 'review123')).user!;

  const r1 = createFraudReport(userLogin, {
    category: 'Other',
    title: 'Official link check one',
    description: 'Official link submitted for threat indicator calculation test.',
    incidentDate: '2026-12-09',
    suspiciousContent: 'https://www.onlinesbi.sbi/retail/login',
  }).report!;
  // r1 is Low (1 pt) -> Calm (1)
  assert.equal(calculateThreatIndicator([r1]).totalPoints, 1);
  assert.equal(calculateThreatIndicator([r1]).level, 'Calm');

  const r2 = createFraudReport(userLogin, {
    category: 'Phishing',
    title: 'High risk phishing link check',
    description: 'Phishing link submitted for Elevated threat indicator test.',
    incidentDate: '2026-12-09',
    suspiciousContent: 'http://sbi-kyc-verify-update.xyz/login',
  }).report!;
  // r2 is High (3 pts), plus confirm Suspicious (+1) = 4 pts -> Elevated (1 + 4 = 5)
  const r2Susp = classifyReportAsReviewer(reviewerLogin, r2.id, {
    verdict: 'Suspicious',
    reason: 'Confirmed phishing domain targeting SBI customers.',
  }).report!;
  const elevated = calculateThreatIndicator([r1, r2Susp]);
  assert.equal(elevated.totalPoints, 5);
  assert.equal(elevated.level, 'Elevated');

  // Add another confirmed High (+4) -> 9 pts -> Critical
  const r3 = createFraudReport(userLogin, {
    category: 'Phishing',
    title: 'Second high risk phishing link check',
    description: 'Second phishing link submitted for Critical threat indicator test.',
    incidentDate: '2026-12-09',
    suspiciousContent: 'http://hdfc-kyc-verify-update.xyz/login',
  }).report!;
  const r3Susp = classifyReportAsReviewer(reviewerLogin, r3.id, {
    verdict: 'Suspicious',
    reason: 'Confirmed phishing domain targeting HDFC customers.',
  }).report!;
  const critical = calculateThreatIndicator([r1, r2Susp, r3Susp]);
  assert.equal(critical.totalPoints, 9);
  assert.equal(critical.level, 'Critical');
});

test('auth stores PBKDF2 hashes with salt, discards v1 key, and rejects wrong passwords', async () => {
  clearMemoryStorageForTests();
  writeStorage('bsafe_accounts_v1', [{ email: 'old@example.com', password: 'plain' }]);

  const badLogin = await loginWithCredentials('user@demo.com', 'wrongpass');
  assert.equal(badLogin.user, undefined);
  assert.ok(badLogin.error);

  const okLogin = await loginWithCredentials('user@demo.com', 'user123');
  assert.ok(okLogin.user);

  const reg = await registerUserAccount({
    name: 'Test User',
    email: 'hashed@test.in',
    password: 'MySecretPassword99',
  });
  assert.ok(reg.user);

  // Legacy v1 key must be deleted
  assert.equal(readStorage('bsafe_accounts_v1', null), null);

  const stored = readStorage<Array<Record<string, unknown>>>('bsafe_accounts_v2', []);
  assert.equal(stored.length, 3);
  const serialized = JSON.stringify(stored);
  assert.equal(serialized.includes('user123'), false);
  assert.equal(serialized.includes('review123'), false);
  assert.equal(serialized.includes('MySecretPassword99'), false);
  for (const acc of stored) {
    assert.equal(typeof acc.passwordHash, 'string');
    assert.equal(typeof acc.salt, 'string');
    assert.ok(Number(acc.iterations) >= 100_000);
    assert.equal(acc.password, undefined);
  }
});

test('tampered session role to reviewer for a normal user is refused by reportsRepo', async () => {
  clearMemoryStorageForTests();
  const userLogin = (await loginWithCredentials('user@demo.com', 'user123')).user!;
  const tamperedSession = { ...userLogin, role: 'reviewer' as const };

  // Should still only see own 6 reports, not all 12
  assert.equal(getReportsForActor(tamperedSession).length, 6);

  const statusAttempt = updateReportAsReviewer(tamperedSession, 'RPT-2026-1001', {
    status: 'Resolved',
    note: 'Tampered session attempt',
  });
  assert.ok(statusAttempt.error?.includes('Unauthorized'));

  const classifyAttempt = classifyReportAsReviewer(tamperedSession, 'RPT-2026-1010', {
    verdict: 'Legitimate',
    reason: 'Tampered session classification attempt',
  });
  assert.ok(classifyAttempt.error?.includes('Unauthorized'));
});

test('failing storage write returns error and does not corrupt existing data', async () => {
  clearMemoryStorageForTests();
  const userLogin = (await loginWithCredentials('user@demo.com', 'user123')).user!;
  const before = getReportsForActor(userLogin);
  assert.equal(before.length, 6);

  setStorageWriteFailureForTests(
    'Browser storage is full. Remove old reports or use a smaller file.'
  );
  const failedCreate = createFraudReport(userLogin, {
    category: 'Phishing',
    title: 'Quota failure test report',
    description: 'Testing that quota failure does not throw or corrupt existing reports.',
    incidentDate: '2026-12-09',
  });
  assert.equal(failedCreate.report, undefined);
  assert.ok(failedCreate.error?.includes('storage is full'));

  setStorageWriteFailureForTests(null);
  const after = getReportsForActor(userLogin);
  assert.equal(after.length, 6);

  // Mismatched data-URL prefix is also rejected
  const badMime = createFraudReport(userLogin, {
    category: 'Phishing',
    title: 'Mismatched MIME evidence test',
    description: 'Testing that mismatched data URL prefix is rejected safely.',
    incidentDate: '2026-12-09',
    evidence: {
      name: 'fake.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 100,
      dataUrl: 'data:image/png;base64,AAAA',
    },
  });
  assert.equal(badMime.report, undefined);
  assert.ok(badMime.error?.includes('does not match'));
});
