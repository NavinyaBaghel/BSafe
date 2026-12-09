import { RuleDefinition, RuleMatch } from './types';

export const OFFICIAL_BRAND_DOMAINS: Record<string, string[]> = {
  paytm: ['paytm.com', 'paytmbank.com', 'paytmpayments.com'],
  paytmpayments: ['paytmpayments.com'],
  bhim: ['bhimupi.org.in'],
  sbi: ['sbi.co.in', 'onlinesbi.sbi', 'onlinesbi.com', 'sbicard.com', 'yonosbi.com'],
  sbicard: ['sbicard.com'],
  hdfc: ['hdfcbank.com', 'hdfc.com', 'hdfcsec.com'],
  icici: ['icicibank.com', 'icicidirect.com', 'icicilombard.com'],
  npci: ['npci.org.in'],
  amazon: ['amazon.in', 'amazon.com', 'amzn.in', 'amzn.to'],
  google: ['google.com', 'google.co.in', 'accounts.google.com', 'pay.google.com'],
  github: ['github.com'],
  paypal: ['paypal.com'],
  microsoft: ['microsoft.com', 'live.com', 'office.com', 'outlook.com'],
  apple: ['apple.com', 'icloud.com'],
  netflix: ['netflix.com'],
  facebook: ['facebook.com', 'fb.com'],
  meta: ['meta.com'],
  instagram: ['instagram.com'],
  whatsapp: ['whatsapp.com'],
  linkedin: ['linkedin.com'],
  dropbox: ['dropbox.com'],
  dhl: ['dhl.com', 'dhl.co.in'],
  fedex: ['fedex.com'],
  ups: ['ups.com'],
  phonepe: ['phonepe.com'],
  axis: ['axisbank.com'],
  kotak: ['kotak.com', 'kotakbank.com'],
  pnb: ['pnbindia.in'],
  bankofbaroda: ['bankofbaroda.in'],
  canara: ['canarabank.com'],
  yesbank: ['yesbank.in'],
  indusind: ['indusind.com'],
  jio: ['jio.com'],
  airtel: ['airtel.in', 'airtel.com'],
  lic: ['licindia.in'],
  ola: ['olacabs.com', 'olaelectric.com'],
  swiggy: ['swiggy.com'],
  zomato: ['zomato.com'],
  flipkart: ['flipkart.com'],
  irctc: ['irctc.co.in'],
  uidai: ['uidai.gov.in', 'myaadhaar.uidai.gov.in'],
  epfo: ['epfindia.gov.in'],
  indiapost: ['indiapost.gov.in'],
  bluedart: ['bluedart.com'],
  delhivery: ['delhivery.com'],
  rbi: ['rbi.org.in'],
  incometax: ['incometax.gov.in'],
  cybercrime: ['cybercrime.gov.in'],
};

export const URL_SHORTENER_DOMAINS = [
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'rb.gy',
  'cutt.ly',
  'shorturl.at',
  'rebrand.ly',
  'tiny.cc',
  'bit.do',
  'v.gd',
  's.id',
  'short.link',
];

export const SUSPICIOUS_TLDS = [
  '.xyz',
  '.top',
  '.click',
  '.loan',
  '.gq',
  '.tk',
  '.ml',
  '.cf',
  '.work',
  '.zip',
  '.mov',
  '.buzz',
  '.club',
  '.win',
  '.vip',
  '.icu',
  '.online',
  '.site',
  '.pw',
  '.cc',
];

const SUSPICIOUS_URL_KEYWORDS = [
  'login',
  'signin',
  'verify',
  'secure',
  'update',
  'kyc',
  'reward',
  'refund',
  'unlock',
  'claim',
  'banking',
  'account',
  'pan',
  'aadhaar',
  'upi',
  'bonus',
  'cashback',
  'support',
  'helpdesk',
];

export function parseUrlParts(raw: string): {
  normalized: string;
  protocol: string;
  host: string;
  hostStart: number;
  hostEnd: number;
  pathAndQuery: string;
} | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const hasProtocol = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  const candidate = hasProtocol ? trimmed : `http://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    const lowerRaw = raw.toLowerCase();
    const hostStart = lowerRaw.indexOf(host);
    const hostEnd = hostStart >= 0 ? hostStart + host.length : Math.min(raw.length, host.length);
    return {
      normalized: candidate,
      protocol: hasProtocol ? parsed.protocol.toLowerCase() : '',
      host,
      hostStart: hostStart >= 0 ? hostStart : 0,
      hostEnd,
      pathAndQuery: `${parsed.pathname}${parsed.search}${parsed.hash}`,
    };
  } catch {
    return null;
  }
}

export function isOfficialDomain(host: string): boolean {
  const cleanHost = host.toLowerCase().replace(/^www\./, '');
  return Object.values(OFFICIAL_BRAND_DOMAINS).some((domains) =>
    domains.some((d) => cleanHost === d || cleanHost.endsWith(`.${d}`))
  );
}

function getRegistrableParts(host: string): {
  subdomains: string[];
  sld: string;
  tld: string;
} {
  const labels = host.toLowerCase().split('.').filter(Boolean);
  if (labels.length <= 2) {
    return {
      subdomains: [],
      sld: labels[0] ?? '',
      tld: labels.length === 2 ? `.${labels[1]}` : '',
    };
  }
  // Handle common two-part public suffixes like .co.in, .org.in, .gov.in
  const lastTwo = `.${labels.slice(-2).join('.')}`;
  const twoPartSuffixes = ['.co.in', '.org.in', '.gov.in', '.net.in', '.ac.in', '.co.uk', '.com.au'];
  if (twoPartSuffixes.includes(lastTwo) && labels.length >= 3) {
    return {
      subdomains: labels.slice(0, -3),
      sld: labels[labels.length - 3],
      tld: lastTwo,
    };
  }
  return {
    subdomains: labels.slice(0, -2),
    sld: labels[labels.length - 2],
    tld: `.${labels[labels.length - 1]}`,
  };
}

/**
 * Editable configuration array of deterministic URL rules.
 * Adjusting weights, regexes, or explanations automatically updates the analyzer without touching UI code.
 */
export const URL_RULES: RuleDefinition[] = [
  {
    id: 'url-ip-address',
    name: 'IP Address Used Instead of Domain',
    type: 'url',
    weight: 30,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'Legitimate banks and services use registered domain names rather than raw numeric IP addresses. Attackers use raw IPs to hide the host identity and evade domain filters.',
    test(input) {
      const ipMatch = input.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/);
      if (!ipMatch || ipMatch.index === undefined) return null;
      return [
        {
          start: ipMatch.index,
          end: ipMatch.index + ipMatch[0].length,
          text: ipMatch[0],
          source: 'content',
        },
      ];
    },
  },
  {
    id: 'url-no-https',
    name: 'Unencrypted HTTP Link (No HTTPS)',
    type: 'url',
    weight: 15,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'This link uses plain HTTP instead of HTTPS. Sensitive login or payment portals always enforce HTTPS encryption.',
    test(input) {
      const m = input.match(/^(\s*)(http:\/\/)/i);
      if (!m || m.index === undefined) return null;
      const start = m.index + m[1].length;
      return [{ start, end: start + m[2].length, text: m[2], source: 'content' }];
    },
  },
  {
    id: 'url-at-symbol',
    name: 'Deceptive "@" Symbol in URL',
    type: 'url',
    weight: 28,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'In URLs, browsers ignore everything before the "@" symbol and actually open the site after it. Scammers put a trusted bank name before "@" to disguise a malicious destination.',
    test(input) {
      const idx = input.indexOf('@');
      if (idx === -1) return null;
      return [{ start: idx, end: idx + 1, text: '@', source: 'content' }];
    },
  },
  {
    id: 'url-punycode',
    name: 'Punycode / Internationalized Lookalike Domain ("xn--")',
    type: 'url',
    weight: 30,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'Domains containing "xn--" use internationalized punycode encoding, often abused to render foreign characters that look visually identical to trusted English brand names.',
    test(input) {
      const m = input.match(/xn--[a-z0-9-]+/i);
      if (!m || m.index === undefined) return null;
      return [{ start: m.index, end: m.index + m[0].length, text: m[0], source: 'content' }];
    },
  },
  {
    id: 'url-shortener',
    name: 'URL Shortener Hiding True Destination',
    type: 'url',
    weight: 20,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'Shortened links (such as bit.ly or tinyurl) hide the real website address until you click. Scammers use them to mask fake banking and delivery domains.',
    test(input) {
      const parts = parseUrlParts(input);
      if (!parts) return null;
      const host = parts.host.replace(/^www\./, '');
      const matched = URL_SHORTENER_DOMAINS.find((d) => host === d || host.endsWith(`.${d}`));
      if (!matched) return null;
      return [
        {
          start: parts.hostStart,
          end: parts.hostEnd,
          text: input.slice(parts.hostStart, parts.hostEnd) || matched,
          source: 'content',
        },
      ];
    },
  },
  {
    id: 'url-brand-impersonation',
    name: 'Trusted Brand Name in Unofficial Domain',
    type: 'url',
    weight: 32,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'The link contains the name of a major bank, UPI app, or service inside a domain that is NOT its official website—a classic phishing impersonation tactic.',
    test(input) {
      const parts = parseUrlParts(input);
      if (!parts) return null;
      const cleanHost = parts.host.replace(/^www\./, '');
      const matches: RuleMatch[] = [];
      const lowerInput = input.toLowerCase();

      for (const [brand, officialDomains] of Object.entries(OFFICIAL_BRAND_DOMAINS)) {
        const isOfficial = officialDomains.some(
          (d) => cleanHost === d || cleanHost.endsWith(`.${d}`)
        );
        if (isOfficial) continue;

        if (cleanHost.includes(brand)) {
          const idx = lowerInput.indexOf(brand, parts.hostStart);
          if (idx >= 0) {
            matches.push({
              start: idx,
              end: idx + brand.length,
              text: input.slice(idx, idx + brand.length),
              source: 'content',
            });
          }
          continue;
        }

        // Also catch brand impersonation inside path/query on a foreign domain
        if (brand.length >= 4 && !isOfficialDomain(cleanHost)) {
          const pathRegex = new RegExp(`\\b${brand}\\b`, 'i');
          const pathMatch = pathRegex.exec(parts.pathAndQuery);
          if (pathMatch) {
            const pathIdx = lowerInput.indexOf(brand, parts.hostEnd);
            if (pathIdx >= 0) {
              matches.push({
                start: pathIdx,
                end: pathIdx + brand.length,
                text: input.slice(pathIdx, pathIdx + brand.length),
                source: 'content',
              });
            }
          }
        }
      }
      return matches.length > 0 ? matches : null;
    },
  },
  {
    id: 'url-lookalike-chars',
    name: 'Lookalike / Typosquatting Characters in Domain',
    type: 'url',
    weight: 28,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'The domain swaps characters like "rn" for "m", "0" for "o", or "1" for "l" (or uses non-Latin lookalike characters) to imitate a well-known brand.',
    test(input) {
      const parts = parseUrlParts(input);
      if (!parts) return null;
      const host = parts.host.replace(/^www\./, '');
      if (isOfficialDomain(host)) return null;

      const matches: RuleMatch[] = [];
      const normalized = host
        .replace(/rn/g, 'm')
        .replace(/vv/g, 'w')
        .replace(/0/g, 'o')
        .replace(/1/g, 'l')
        .replace(/5/g, 's')
        .replace(/3/g, 'e');

      const hasSuspiciousSubstitution =
        normalized !== host &&
        Object.keys(OFFICIAL_BRAND_DOMAINS).some(
          (brand) => normalized.includes(brand) && !host.includes(brand)
        );

      const nonAsciiMatch = input.match(/[^\x00-\x7F]+/);
      if (nonAsciiMatch && nonAsciiMatch.index !== undefined) {
        matches.push({
          start: nonAsciiMatch.index,
          end: nonAsciiMatch.index + nonAsciiMatch[0].length,
          text: nonAsciiMatch[0],
          source: 'content',
        });
      }

      if (hasSuspiciousSubstitution) {
        matches.push({
          start: parts.hostStart,
          end: parts.hostEnd,
          text: input.slice(parts.hostStart, parts.hostEnd) || host,
          source: 'content',
        });
      }

      return matches.length > 0 ? matches : null;
    },
  },
  {
    id: 'url-suspicious-tld',
    name: 'High-Risk / Suspicious Top-Level Domain',
    type: 'url',
    weight: 20,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'Domains ending in low-cost extensions like .xyz, .top, .click, or .loan are disproportionately used for disposable phishing pages.',
    test(input) {
      const parts = parseUrlParts(input);
      if (!parts) return null;
      const matchedTld = SUSPICIOUS_TLDS.find((tld) => parts.host.endsWith(tld));
      if (!matchedTld) return null;
      const tldStart = parts.hostEnd - matchedTld.length;
      return [
        {
          start: Math.max(0, tldStart),
          end: parts.hostEnd,
          text: input.slice(Math.max(0, tldStart), parts.hostEnd) || matchedTld,
          source: 'content',
        },
      ];
    },
  },
  {
    id: 'url-excessive-subdomains',
    name: 'Excessive Subdomains',
    type: 'url',
    weight: 16,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'Stacking three or more subdomains (e.g., secure.verify.login.bank.example.com) pushes the actual root domain out of view on small mobile screens.',
    test(input) {
      const parts = parseUrlParts(input);
      if (!parts) return null;
      const { subdomains } = getRegistrableParts(parts.host);
      const meaningful = subdomains.filter((s) => s !== 'www');
      if (meaningful.length < 2) return null;
      const subStr = meaningful.join('.');
      const idx = input.toLowerCase().indexOf(subStr, parts.hostStart);
      return [
        {
          start: idx >= 0 ? idx : parts.hostStart,
          end: idx >= 0 ? idx + subStr.length : parts.hostEnd,
          text: idx >= 0 ? input.slice(idx, idx + subStr.length) : subStr,
          source: 'content',
        },
      ];
    },
  },
  {
    id: 'url-hyphen-stuffed',
    name: 'Hyphen-Stuffed Domain Name',
    type: 'url',
    weight: 16,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'Official organizations rarely use domains packed with multiple hyphens (like sbi-kyc-update-now.com). Attackers register hyphenated variations to look official.',
    test(input) {
      const parts = parseUrlParts(input);
      if (!parts) return null;
      const hyphenCount = (parts.host.match(/-/g) || []).length;
      if (hyphenCount < 2) return null;
      return [
        {
          start: parts.hostStart,
          end: parts.hostEnd,
          text: input.slice(parts.hostStart, parts.hostEnd) || parts.host,
          source: 'content',
        },
      ];
    },
  },
  {
    id: 'url-very-long',
    name: 'Unusually Long URL',
    type: 'url',
    weight: 12,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'Very long URLs (over 90 characters) are frequently used to obscure the real domain or conceal tracking and redirect parameters.',
    test(input) {
      const trimmed = input.trim();
      if (trimmed.length <= 90) return null;
      const start = input.indexOf(trimmed);
      return [
        {
          start: start + 75,
          end: start + trimmed.length,
          text: trimmed.slice(75),
          source: 'content',
        },
      ];
    },
  },
  {
    id: 'url-suspicious-keywords',
    name: 'Sensitive Action Keywords in Unofficial Link',
    type: 'url',
    weight: 15,
    relatedCategory: 'Phishing',
    relatedModuleId: 'mod-phishing-links',
    explain:
      'Words like "kyc", "verify", "login", "secure", "update", or "reward" in an unverified URL strongly correlate with credential-harvesting pages.',
    test(input) {
      const parts = parseUrlParts(input);
      if (!parts || isOfficialDomain(parts.host)) return null;

      const matches: RuleMatch[] = [];
      const regex = new RegExp(`\\b(${SUSPICIOUS_URL_KEYWORDS.join('|')})\\b`, 'gi');
      let m: RegExpExecArray | null;
      while ((m = regex.exec(input)) !== null) {
        matches.push({
          start: m.index,
          end: m.index + m[0].length,
          text: m[0],
          source: 'content',
        });
      }
      // Also catch keywords glued with hyphens or slashes inside hostname/path
      if (matches.length === 0) {
        const looseRegex = new RegExp(`(${SUSPICIOUS_URL_KEYWORDS.join('|')})`, 'gi');
        while ((m = looseRegex.exec(input)) !== null) {
          matches.push({
            start: m.index,
            end: m.index + m[0].length,
            text: m[0],
            source: 'content',
          });
          if (matches.length >= 3) break;
        }
      }
      return matches.length > 0 ? matches : null;
    },
  },
];
