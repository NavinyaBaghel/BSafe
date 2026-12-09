import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeContent, extractUrlsWithOffsets, mapScoreToLevel } from './scorer';
import { isSupportedCheckerFile, parseUploadedCheckerText } from './fileParser';

test('maps risk scores to Low / Medium / High deterministically', () => {
  assert.equal(mapScoreToLevel(0), 'Low');
  assert.equal(mapScoreToLevel(24), 'Low');
  assert.equal(mapScoreToLevel(25), 'Medium');
  assert.equal(mapScoreToLevel(59), 'Medium');
  assert.equal(mapScoreToLevel(60), 'High');
  assert.equal(mapScoreToLevel(100), 'High');
});

test('flags official domain URL as Low risk with zero triggered rules', () => {
  const result = analyzeContent({
    inputType: 'url',
    content: 'https://www.onlinesbi.sbi/retail/login',
  });
  assert.equal(result.score, 0);
  assert.equal(result.level, 'Low');
  assert.equal(result.triggered.length, 0);
});

test('detects phishing URL with brand impersonation, hyphens, no HTTPS, suspicious TLD, and keywords', () => {
  const result = analyzeContent({
    inputType: 'url',
    content: 'http://sbi-kyc-verify-update.xyz/login',
  });
  const ids = result.triggered.map((r) => r.ruleId);
  assert.ok(ids.includes('url-no-https'));
  assert.ok(ids.includes('url-brand-impersonation'));
  assert.ok(ids.includes('url-hyphen-stuffed'));
  assert.ok(ids.includes('url-suspicious-tld'));
  assert.ok(ids.includes('url-suspicious-keywords'));
  assert.equal(result.level, 'High');
  assert.equal(result.score, 98);
});

test('detects IP address, @ symbol, punycode, shortener, and lookalike characters in URLs', () => {
  const ipRes = analyzeContent({ inputType: 'url', content: 'http://185.22.14.9/paytm/login' });
  assert.ok(ipRes.triggered.some((r) => r.ruleId === 'url-ip-address'));

  const atRes = analyzeContent({ inputType: 'url', content: 'https://hdfcbank.com@evil-login.top/auth' });
  assert.ok(atRes.triggered.some((r) => r.ruleId === 'url-at-symbol'));

  const punyRes = analyzeContent({ inputType: 'url', content: 'https://xn--paytm-9ve.com/kyc' });
  assert.ok(punyRes.triggered.some((r) => r.ruleId === 'url-punycode'));

  const shortRes = analyzeContent({ inputType: 'url', content: 'https://bit.ly/3xKycVerify' });
  assert.ok(shortRes.triggered.some((r) => r.ruleId === 'url-shortener'));

  const lookalikeRes = analyzeContent({ inputType: 'url', content: 'https://arnazon-reward.click/claim' });
  assert.ok(lookalikeRes.triggered.some((r) => r.ruleId === 'url-lookalike-chars'));
});

test('analyzes Indian scam SMS with embedded URL and maps highlights accurately', () => {
  const sms =
    'Dear Customer, URGENT NOTICE!! Your SBI KYC expired today. Update immediately within 24 hours or account will be blocked. Click http://sbi-kyc-update.xyz/verify and install AnyDesk.';
  const result = analyzeContent({
    inputType: 'message',
    content: sms,
  });

  const ids = result.triggered.map((r) => r.ruleId);
  assert.ok(ids.includes('text-generic-greeting'));
  assert.ok(ids.includes('text-urgency'));
  assert.ok(ids.includes('text-fake-kyc'));
  assert.ok(ids.includes('text-remote-access'));
  assert.ok(ids.includes('text-contains-link'));
  assert.ok(ids.includes('url-brand-impersonation'));
  assert.equal(result.level, 'High');

  // Verify shifted URL match offsets align with exact substring in original message
  const brandRule = result.triggered.find((r) => r.ruleId === 'url-brand-impersonation');
  assert.ok(brandRule && brandRule.matches.length > 0);
  const firstMatch = brandRule.matches[0];
  assert.equal(sms.slice(firstMatch.start, firstMatch.end).toLowerCase(), 'sbi');
});

test('detects UPI collect request PIN trick and suggests UPI Fraud category', () => {
  const result = analyzeContent({
    inputType: 'message',
    content: 'Your cashback of Rs. 2500 is approved! Accept collect request and enter UPI PIN to receive money now.',
  });
  assert.ok(result.triggered.some((r) => r.ruleId === 'text-upi-collect-trick'));
  assert.equal(result.suggestedCategory, 'UPI Fraud');
  assert.equal(result.recommendedModuleId, 'mod-upi-scams');
});

test('flags free-email sender impersonating a bank in email mode', () => {
  const result = analyzeContent({
    inputType: 'email',
    senderAddress: 'hdfc.kyc.support@gmail.com',
    content: 'Dear Customer, please update your PAN card KYC within 24 hours.',
  });
  assert.ok(result.triggered.some((r) => r.ruleId === 'sender-free-email-impersonation'));
  assert.equal(result.level, 'High');
});

test('extractUrlsWithOffsets ignores normal abbreviations like Rs.500', () => {
  const found = extractUrlsWithOffsets('Paid Rs.500 to Dr.Sharma at https://paytm.com/receipt.');
  assert.equal(found.length, 1);
  assert.equal(found[0].url, 'https://paytm.com/receipt');
});

test('table-driven Phase 3 accuracy probes and false-positive guards', () => {
  const cases: Array<{
    name: string;
    inputType: 'url' | 'message' | 'email';
    content: string;
    senderAddress?: string;
    allowedLevels: Array<'Low' | 'Medium' | 'High'>;
    minScore?: number;
  }> = [
    {
      name: 'paypa1.com lookalike URL',
      inputType: 'url',
      content: 'https://paypa1.com/verify',
      allowedLevels: ['Medium', 'High'],
      minScore: 25,
    },
    {
      name: '25 lakh lottery + processing fee',
      inputType: 'message',
      content: 'You won Rs 25 lakh lottery. Pay processing fee via UPI to claim.',
      allowedLevels: ['Medium', 'High'],
      minScore: 25,
    },
    {
      name: 'shortener + keyword combo',
      inputType: 'url',
      content: 'https://bit.ly/sbi-kyc-verify-now',
      allowedLevels: ['Medium', 'High'],
      minScore: 25,
    },
    {
      name: 'punycode URL',
      inputType: 'url',
      content: 'https://xn--pypal-4ve.com/login',
      allowedLevels: ['Medium', 'High'],
      minScore: 25,
    },
    {
      name: 'IP URL',
      inputType: 'url',
      content: 'http://192.168.1.5/login',
      allowedLevels: ['High'],
      minScore: 60,
    },
    {
      name: '@-symbol URL',
      inputType: 'url',
      content: 'https://sbi.co.in@evil-phish.xyz/login',
      allowedLevels: ['High'],
      minScore: 60,
    },
    {
      name: 'lookalike sender domain',
      inputType: 'email',
      senderAddress: 'alerts@paypa1-support.com',
      content: 'Verify your account immediately.',
      allowedLevels: ['Medium', 'High'],
      minScore: 50,
    },
    {
      name: 'Hinglish KYC scam',
      inputType: 'message',
      content:
        'Aapka KYC pending hai, turant update KYC karein http://sbi-kyc-help.xyz/verify warna account will be blocked',
      allowedLevels: ['High'],
      minScore: 60,
    },
    {
      name: 'advance-fee customs parcel scam',
      inputType: 'message',
      content: 'Congratulations! Pay Rs 999 customs fee to release your prize parcel.',
      allowedLevels: ['Medium', 'High'],
      minScore: 25,
    },
    // False-positive guards — MUST remain Low
    {
      name: 'genuine bank OTP advisory',
      inputType: 'message',
      content: 'Your OTP is 482913. Do not share it with anyone.',
      allowedLevels: ['Low'],
    },
    {
      name: 'genuine bank OTP advisory mentioning OTP after do not share',
      inputType: 'message',
      content: 'Your OTP is 482913. Do not share your OTP with anyone.',
      allowedLevels: ['Low'],
    },
    {
      name: 'normal amazon.in order-shipped message',
      inputType: 'message',
      content: 'Your order has been shipped! Track at https://www.amazon.in/gp/your-account',
      allowedLevels: ['Low'],
    },
    {
      name: 'official sbi.co.in URL',
      inputType: 'url',
      content: 'https://www.sbi.co.in/web/personal-banking',
      allowedLevels: ['Low'],
    },
    {
      name: 'official accounts.google.com URL',
      inputType: 'url',
      content: 'https://accounts.google.com/signin',
      allowedLevels: ['Low'],
    },
    {
      name: 'official github.com/login URL',
      inputType: 'url',
      content: 'https://github.com/login',
      allowedLevels: ['Low'],
    },
    {
      name: 'official amazon.in account URL',
      inputType: 'url',
      content: 'https://www.amazon.in/gp/your-account',
      allowedLevels: ['Low'],
    },
    {
      name: 'urgent-but-harmless meeting message',
      inputType: 'message',
      content: 'Meeting moved to 4pm. Please confirm urgently, thanks',
      allowedLevels: ['Low'],
    },
  ];

  for (const tc of cases) {
    const res = analyzeContent({
      inputType: tc.inputType,
      content: tc.content,
      senderAddress: tc.senderAddress,
    });
    assert.ok(
      tc.allowedLevels.includes(res.level),
      `${tc.name}: expected ${tc.allowedLevels.join('/')}, got ${res.level} (score=${res.score})`
    );
    if (tc.minScore !== undefined) {
      assert.ok(
        res.score >= tc.minScore,
        `${tc.name}: expected score >= ${tc.minScore}, got ${res.score}`
      );
    }
  }
});

test('fileParser extracts .eml sender/body, single URL, and rejects unsupported/empty files', () => {
  assert.equal(isSupportedCheckerFile('phish.eml', 'message/rfc822'), true);
  assert.equal(isSupportedCheckerFile('notes.txt', 'text/plain'), true);
  assert.equal(isSupportedCheckerFile('malware.exe', 'application/octet-stream'), false);

  const eml = parseUploadedCheckerText(
    'alert.eml',
    'From: SBI Security <sbi.alerts@gmail.com>\nSubject: Urgent KYC\n\nUpdate KYC at http://sbi-kyc.xyz/login'
  );
  assert.equal(eml.parsed?.inputType, 'email');
  assert.equal(eml.parsed?.senderAddress, 'sbi.alerts@gmail.com');
  assert.ok(eml.parsed?.content.includes('Urgent KYC'));

  const urlFile = parseUploadedCheckerText('link.txt', 'https://paypa1.com/verify');
  assert.equal(urlFile.parsed?.inputType, 'url');

  const empty = parseUploadedCheckerText('empty.txt', '   ');
  assert.ok(empty.error);
});
