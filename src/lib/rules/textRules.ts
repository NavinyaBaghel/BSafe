import { RuleDefinition, RuleMatch } from './types';
import { OFFICIAL_BRAND_DOMAINS, SUSPICIOUS_TLDS } from './urlRules';

export const FREE_EMAIL_PROVIDERS = [
  'gmail.com',
  'yahoo.com',
  'yahoo.co.in',
  'outlook.com',
  'hotmail.com',
  'rediffmail.com',
  'protonmail.com',
  'proton.me',
  'aol.com',
  'ymail.com',
  'mail.com',
];

const OFFICIAL_AUTHORITY_KEYWORDS = [
  'bank',
  'sbi',
  'hdfc',
  'icici',
  'axis',
  'kotak',
  'rbi',
  'npci',
  'paytm',
  'phonepe',
  'gpay',
  'kyc',
  'uidai',
  'aadhaar',
  'incometax',
  'epfo',
  'customs',
  'police',
  'cbi',
  'amazon',
  'flipkart',
  'irctc',
  'courier',
  'bluedart',
  'indiapost',
  'support',
  'helpdesk',
];

function collectRegexMatches(
  input: string,
  regex: RegExp,
  source: 'content' | 'sender' = 'content'
): RuleMatch[] | null {
  const matches: RuleMatch[] = [];
  const cloned = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`);
  let m: RegExpExecArray | null;
  while ((m = cloned.exec(input)) !== null) {
    if (m[0].length === 0) break;
    matches.push({
      start: m.index,
      end: m.index + m[0].length,
      text: m[0],
      source,
    });
  }
  return matches.length > 0 ? matches : null;
}

/**
 * Editable configuration array of deterministic message & email text rules.
 */
export const TEXT_RULES: RuleDefinition[] = [
  {
    id: 'text-urgency',
    name: 'Artificial Urgency & Panic Language',
    type: 'text',
    weight: 22,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-social-engineering',
    explain:
      'Phrases like "act now", "immediately", "within 24 hours", or "account blocked" pressure you to react before thinking or verifying through official channels.',
    test(input) {
      return collectRegexMatches(
        input,
        /\b(act now|immediately|urgent(?:ly)?|within \d+\s*(?:hours?|hrs?|minutes?|mins?)|account (?:will be |has been |is )?(?:blocked|suspended|frozen|closed|deactivated|hold)|last warning|final notice|expires? today|do not ignore|avoid suspension|avoid blocking)\b/gi
      );
    },
  },
  {
    id: 'text-sensitive-credentials',
    name: 'Request for OTP, PIN, CVV, Password, or Card Details',
    type: 'text',
    weight: 35,
    relatedCategory: 'Banking Scam',
    relatedModuleId: 'mod-passwords-otp',
    explain:
      'No genuine bank, UPI provider, or government official ever asks for your OTP, UPI PIN, ATM PIN, CVV, card number, or password over SMS, email, or call.',
    test(input) {
      const rawMatches = collectRegexMatches(
        input,
        /\b(share(?: your)? (?:otp|pin|cvv|password)|enter(?: your)? (?:otp|upi pin|mpin|atm pin|cvv|password|card number)|send(?: your)? (?:otp|pin|cvv|password)|(?:otp|upi pin|mpin|atm pin|cvv|card number|debit card|credit card|netbanking password)\s*(?:required|needed|here|to verify|to confirm|to unlock))\b/gi
      );
      if (!rawMatches) return null;
      const filtered = rawMatches.filter((m) => {
        const before = input.slice(Math.max(0, m.start - 20), m.start).toLowerCase();
        return !/\b(?:do\s+not|don't|never)\s+$/.test(before);
      });
      return filtered.length > 0 ? filtered : null;
    },
  },
  {
    id: 'text-upi-collect-trick',
    name: 'UPI Collect / Receive-Money PIN Trick',
    type: 'text',
    weight: 35,
    relatedCategory: 'UPI Fraud',
    relatedModuleId: 'mod-upi-scams',
    explain:
      'You NEVER need to enter a UPI PIN, scan a QR code, or approve a collect request to RECEIVE money. Entering your PIN always debits money from your account.',
    test(input) {
      return collectRegexMatches(
        input,
        /\b((?:enter|put|type)\s+(?:your\s+)?(?:upi\s+)?pin\s+to\s+(?:receive|get|claim|accept)|scan\s+(?:this\s+)?qr(?:\s+code)?\s+to\s+(?:receive|get|claim)|accept\s+(?:the\s+)?(?:collect|payment)\s+request\s+to\s+(?:receive|get)|click\s+pay\s+to\s+(?:receive|get)|approve\s+request\s+to\s+receive|refund\s+via\s+upi\s+pin|(?:upi\s+)?pin\s+(?:dalo|daalo|dalen|daalen|enter\s+karo)\s+(?:paise|money|refund)\s+(?:lene|paane|receive\s+karne)\s+ke\s+liye|qr\s+(?:code\s+)?scan\s+karo\s+(?:paise|refund)\s+(?:lene|paane)\s+ke\s+liye)\b/gi
      );
    },
  },
  {
    id: 'text-fake-kyc',
    name: 'Fake KYC / PAN / Account Expiry Claim',
    type: 'text',
    weight: 22,
    relatedCategory: 'Banking Scam',
    relatedModuleId: 'mod-fake-kyc',
    explain:
      'Scammers routinely send fake alerts claiming your bank KYC, PAN, SIM, or FASTag has expired to trick you into clicking a phishing link or calling a fake helpline.',
    test(input) {
      return collectRegexMatches(
        input,
        /\b((?:update|complete|verify)\s+(?:your\s+)?(?:e-?kyc|kyc|pan(?:\s+card)?|aadhaar)|(?:e-?kyc|kyc)\s+(?:expired|pending|suspended|incomplete|update|verification)|sim\s+(?:will be\s+)?(?:blocked|deactivated)|fastag\s+(?:kyc|blacklisted|blocked))\b/gi
      );
    },
  },
  {
    id: 'text-prize-lottery-job',
    name: 'Too-Good-To-Be-True Prize, Cashback, or Job Offer',
    type: 'text',
    weight: 22,
    relatedCategory: 'Fake Job/Lottery',
    relatedModuleId: 'mod-social-engineering',
    explain:
      'Unsolicited lottery wins, guaranteed cashback rewards, or effortless high-paying part-time task jobs are classic bait used to collect advance fees or steal credentials.',
    test(input) {
      return collectRegexMatches(
        input,
        /\b(congratulations[!,.]?\s+you(?:'ve| have)?\s+won|lucky\s+draw|lottery\s+(?:winner|lagi|jeeta)|aapne\s+(?:jeeta|jeete)|inaam\s+(?:mila|jeeta)|claim\s+(?:your\s+)?(?:prize|reward|cashback|bonus|gift)|won\s+(?:rs\.?|inr|₹)?\s*[\d,]+(?:\s*(?:lakh|lac|crore|cr))?|\d+\s*(?:lakh|lac|crore)\s+(?:lottery|prize|inaam|reward)|₹\s*[\d,]+(?:\s*(?:lakh|lac|crore))?\s+(?:lottery|prize|reward|cashback)|scratch\s+card\s+reward|earn\s+(?:rs\.?|inr|₹)?\s*[\d,]+\s*(?:daily|per day|weekly)|ghar\s+baithe\s+kamaye|part[- ]time\s+(?:online\s+)?job|like\s+youtube\s+videos\s+and\s+earn|registration\s+fee\s+for\s+job)\b/gi
      );
    },
  },
  {
    id: 'text-advance-fee',
    name: 'Advance Fee, Processing Charge, or Deposit Request',
    type: 'text',
    weight: 30,
    relatedCategory: 'Fake Job/Lottery',
    relatedModuleId: 'mod-social-engineering',
    explain:
      'Legitimate lotteries, refunds, jobs, and couriers never ask you to pay an upfront processing fee, registration fee, customs charge, or refundable security deposit to release money or a parcel.',
    test(input) {
      return collectRegexMatches(
        input,
        /\b(processing\s+(?:fee|charge)|registration\s+(?:fee|charge)|customs\s+(?:fee|charge|duty)|token\s+amount|refundable\s+(?:security\s+)?deposit|security\s+deposit\s+(?:to|for)\s+(?:claim|release|unlock|job)|pay\s+(?:[\w₹.,\s]{0,25})?(?:via\s+upi\s+)?to\s+(?:claim|release|unlock|receive)|claim\s+karne\s+ke\s+liye\s+(?:pay|charge|fee|paise)|parcel\s+chhudwane\s+ke\s+liye)\b/gi
      );
    },
  },
  {
    id: 'text-threats',
    name: 'Coercive Threats (Arrest, Legal Action, or Disconnection)',
    type: 'text',
    weight: 28,
    relatedCategory: 'Social Media Scam',
    relatedModuleId: 'mod-social-engineering',
    explain:
      'Threats of "digital arrest", police/CBI/customs action, seized parcels, or same-night electricity disconnection are high-pressure extortion scams.',
    test(input) {
      return collectRegexMatches(
        input,
        /\b(digital\s+arrest|arrest\s+warrant|legal\s+action|police\s+case|cbi\s+officer|customs\s+department|narcotics|parcel\s+(?:seized|held|confiscated)|electricity\s+(?:will be\s+)?disconnect(?:ed|ion)|power\s+(?:will be\s+)?cut\s+off|fir\s+(?:filed|registered)|court\s+summon|warrant\s+issued)\b/gi
      );
    },
  },
  {
    id: 'text-remote-access',
    name: 'Request to Install Remote Access App or Share Screen',
    type: 'text',
    weight: 34,
    relatedCategory: 'Banking Scam',
    relatedModuleId: 'mod-fake-kyc',
    explain:
      'Asking you to install AnyDesk, TeamViewer, QuickSupport, or an unknown APK file—or to share your screen—gives attackers full visibility over your banking apps and OTPs.',
    test(input) {
      return collectRegexMatches(
        input,
        /\b(anydesk|teamviewer|quicksupport|rustdesk|ultraviewer|airmirror|share\s+(?:your\s+)?screen|screen\s+shar(?:e|ing)|download\s+(?:this\s+)?(?:apk|support\s+app)|install\s+(?:the\s+)?(?:apk|support\s+app)|\.apk\b)\b/gi
      );
    },
  },
  {
    id: 'text-generic-greeting',
    name: 'Impersonal Generic Greeting',
    type: 'text',
    weight: 8,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'Bulk phishing campaigns rarely know your name and open with generic salutations like "Dear Customer" or "Dear User" instead of personalized account details.',
    test(input) {
      return collectRegexMatches(
        input,
        /\b(dear\s+(?:valued\s+)?(?:customer|user|account\s+holder|member|beneficiary|sir\/madam|client))\b/gi
      );
    },
  },
  {
    id: 'text-shouting-grammar',
    name: 'Aggressive ALL CAPS, Excess Exclamation Marks, or Broken Phishing Phrasing',
    type: 'text',
    weight: 10,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-social-engineering',
    explain:
      'Repeated exclamation marks, ALL CAPS shouting, or awkward phrasing are common hallmarks of mass-produced scam templates.',
    test(input) {
      const matches: RuleMatch[] = [];
      const exclam = collectRegexMatches(input, /!{2,}/g);
      if (exclam) matches.push(...exclam);

      const capsRuns = collectRegexMatches(
        input,
        /\b[A-Z]{4,}(?:\s+[A-Z]{4,}){1,}\b/g
      );
      if (capsRuns) {
        // Filter out normal short acronyms sequences if only 2 short acronyms like HDFC BANK
        const filtered = capsRuns.filter((m) => m.text.length >= 12);
        matches.push(...filtered);
      }

      const awkward = collectRegexMatches(
        input,
        /\b(click\s+below\s+link\s+for\s+avoid|kindly\s+update\s+immediately\s+otherwise|revert\s+back\s+urgent|your\s+account\s+is\s+block)\b/gi
      );
      if (awkward) matches.push(...awkward);

      return matches.length > 0 ? matches : null;
    },
  },
];

/**
 * Editable configuration array of deterministic Email Sender rules.
 */
export const SENDER_RULES: RuleDefinition[] = [
  {
    id: 'sender-free-email-impersonation',
    name: 'Free Email Provider Pretending to Be an Official Organization',
    type: 'sender',
    weight: 28,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-fake-kyc',
    explain:
      'Official banks, government agencies, and large companies send notices from their own verified corporate domain—never from free personal accounts like @gmail.com or @yahoo.com.',
    test(sender, context) {
      const trimmed = sender.trim().toLowerCase();
      const atIdx = trimmed.indexOf('@');
      if (atIdx === -1) return null;

      const localPart = trimmed.slice(0, atIdx);
      const domain = trimmed.slice(atIdx + 1);
      const isFreeProvider = FREE_EMAIL_PROVIDERS.includes(domain);
      if (!isFreeProvider) return null;

      const combinedContext = `${localPart} ${(context?.fullText ?? '').toLowerCase()}`;
      const mentionsAuthority = OFFICIAL_AUTHORITY_KEYWORDS.some((kw) =>
        combinedContext.includes(kw)
      );

      if (!mentionsAuthority) return null;
      return [
        {
          start: atIdx + 1,
          end: trimmed.length,
          text: sender.trim().slice(atIdx + 1),
          source: 'sender',
        },
      ];
    },
  },
  {
    id: 'sender-lookalike-domain',
    name: 'Lookalike or Unofficial Brand Domain in Sender Address',
    type: 'sender',
    weight: 30,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'The sender email domain mimics a trusted brand name or uses a high-risk domain extension instead of the official organization domain.',
    test(sender) {
      const trimmed = sender.trim().toLowerCase();
      const atIdx = trimmed.indexOf('@');
      if (atIdx === -1) return null;

      const domain = trimmed.slice(atIdx + 1);
      if (!domain || FREE_EMAIL_PROVIDERS.includes(domain)) return null;

      // Punycode or suspicious TLD
      if (domain.includes('xn--') || SUSPICIOUS_TLDS.some((tld) => domain.endsWith(tld))) {
        return [{ start: atIdx + 1, end: trimmed.length, text: sender.trim().slice(atIdx + 1), source: 'sender' }];
      }

      const normalized = domain
        .replace(/rn/g, 'm')
        .replace(/vv/g, 'w')
        .replace(/0/g, 'o')
        .replace(/1/g, 'l');

      for (const [brand, officialDomains] of Object.entries(OFFICIAL_BRAND_DOMAINS)) {
        const isOfficial = officialDomains.some(
          (d) => domain === d || domain.endsWith(`.${d}`)
        );
        if (isOfficial) return null;

        if (domain.includes(brand) || normalized.includes(brand)) {
          return [
            {
              start: atIdx + 1,
              end: trimmed.length,
              text: sender.trim().slice(atIdx + 1),
              source: 'sender',
            },
          ];
        }
      }

      return null;
    },
  },
];
