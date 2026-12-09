import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeContent, extractUrlsWithOffsets, mapScoreToLevel } from './scorer';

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
