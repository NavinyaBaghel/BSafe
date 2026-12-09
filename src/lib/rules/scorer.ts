import {
  AnalysisResult,
  CheckInputType,
  ReportCategory,
  RiskLevel,
  RuleMatch,
  TriggeredRule,
} from './types';
import { URL_RULES } from './urlRules';
import { SENDER_RULES, TEXT_RULES } from './textRules';

const EMBEDDED_URL_REGEX =
  /(?:https?:\/\/[^\s<>"')]+|(?:www\.)?[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?::\d+)?(?:\/[^\s<>"')]*)?)/gi;

export function extractUrlsWithOffsets(text: string): Array<{ url: string; start: number; end: number }> {
  const results: Array<{ url: string; start: number; end: number }> = [];
  const regex = new RegExp(EMBEDDED_URL_REGEX.source, 'gi');
  let m: RegExpExecArray | null;

  while ((m = regex.exec(text)) !== null) {
    let candidate = m[0];
    let end = m.index + candidate.length;

    // Strip trailing sentence punctuation
    while (/[.,;:!?)]$/.test(candidate)) {
      candidate = candidate.slice(0, -1);
      end -= 1;
    }

    // Skip email addresses (preceded by @ or containing @ before domain unless explicit http://)
    const charBefore = m.index > 0 ? text[m.index - 1] : '';
    if (charBefore === '@' && !/^https?:\/\//i.test(candidate)) continue;

    // Skip numeric amounts like Rs.5000 or decimals like 12.50 unless valid IPv4
    if (/^\d+\.\d+$/.test(candidate)) continue;
    if (/^rs\.\d+/i.test(candidate)) continue;

    // Ensure valid-looking TLD or IPv4 or protocol
    const hasProtocol = /^https?:\/\//i.test(candidate);
    const isIp = /^(?:https?:\/\/)?(?:\d{1,3}\.){3}\d{1,3}(?:[/:]|$)/.test(candidate);
    const hasPlausibleTld = /\.[a-z]{2,12}(?:[/:?#]|$)/i.test(candidate);

    if (!hasProtocol && !isIp && !hasPlausibleTld) continue;
    // Skip common Indian abbreviations like "Mr.Sharma", "Dr.Rao", "Rs.100"
    if (!hasProtocol && /^(?:rs|mr|mrs|ms|dr|st|no|govt)\./i.test(candidate)) continue;

    results.push({ url: candidate, start: m.index, end });
  }

  return results;
}

export function mapScoreToLevel(score: number): RiskLevel {
  if (score >= 60) return 'High';
  if (score >= 25) return 'Medium';
  return 'Low';
}

function inferCategoryAndModule(
  inputType: CheckInputType,
  triggered: TriggeredRule[]
): { suggestedCategory: ReportCategory; recommendedModuleId: string } {
  const ids = new Set(triggered.map((t) => t.ruleId));

  if (ids.has('text-upi-collect-trick')) {
    return { suggestedCategory: 'UPI Fraud', recommendedModuleId: 'mod-upi-scams' };
  }
  if (ids.has('text-sensitive-credentials')) {
    return { suggestedCategory: 'Banking Scam', recommendedModuleId: 'mod-passwords-otp' };
  }
  if (ids.has('text-fake-kyc') || ids.has('text-remote-access') || ids.has('sender-free-email-impersonation')) {
    return { suggestedCategory: 'Banking Scam', recommendedModuleId: 'mod-fake-kyc' };
  }
  if (ids.has('text-prize-lottery-job') || ids.has('text-advance-fee')) {
    return { suggestedCategory: 'Fake Job/Lottery', recommendedModuleId: 'mod-social-engineering' };
  }
  if (ids.has('text-threats')) {
    return { suggestedCategory: 'Social Media Scam', recommendedModuleId: 'mod-social-engineering' };
  }
  if (inputType === 'url' || triggered.some((t) => t.type === 'url')) {
    return { suggestedCategory: 'Phishing', recommendedModuleId: 'mod-phishing-links' };
  }
  if (ids.has('text-urgency')) {
    return { suggestedCategory: 'Phishing', recommendedModuleId: 'mod-social-engineering' };
  }
  return { suggestedCategory: 'Phishing', recommendedModuleId: 'mod-phishing-links' };
}

export function analyzeContent(params: {
  inputType: CheckInputType;
  content: string;
  senderAddress?: string;
}): AnalysisResult {
  const { inputType, content, senderAddress } = params;
  const triggeredMap = new Map<string, TriggeredRule>();
  const extractedUrls: string[] = [];

  const addTriggered = (rule: TriggeredRule) => {
    const existing = triggeredMap.get(rule.ruleId);
    if (existing) {
      existing.matches.push(...rule.matches);
    } else {
      triggeredMap.set(rule.ruleId, {
        ...rule,
        matches: [...rule.matches],
      });
    }
  };

  if (inputType === 'url') {
    const trimmed = content.trim();
    if (trimmed) {
      extractedUrls.push(trimmed);
      for (const rule of URL_RULES) {
        const matches = rule.test(content);
        if (matches && matches.length > 0) {
          addTriggered({
            ruleId: rule.id,
            name: rule.name,
            type: rule.type,
            weight: rule.weight,
            explain: rule.explain,
            matches,
            relatedCategory: rule.relatedCategory,
            relatedModuleId: rule.relatedModuleId,
          });
        }
      }
    }
  } else {
    // Email or Message text rules
    for (const rule of TEXT_RULES) {
      const matches = rule.test(content, { sender: senderAddress, fullText: content });
      if (matches && matches.length > 0) {
        addTriggered({
          ruleId: rule.id,
          name: rule.name,
          type: rule.type,
          weight: rule.weight,
          explain: rule.explain,
          matches,
          relatedCategory: rule.relatedCategory,
          relatedModuleId: rule.relatedModuleId,
        });
      }
    }

    // Email sender rules
    if (inputType === 'email' && senderAddress && senderAddress.trim()) {
      for (const rule of SENDER_RULES) {
        const matches = rule.test(senderAddress, { fullText: content });
        if (matches && matches.length > 0) {
          addTriggered({
            ruleId: rule.id,
            name: rule.name,
            type: rule.type,
            weight: rule.weight,
            explain: rule.explain,
            matches,
            relatedCategory: rule.relatedCategory,
            relatedModuleId: rule.relatedModuleId,
          });
        }
      }
    }

    // Extract URLs inside message/email and run all URL rules on them
    const embedded = extractUrlsWithOffsets(content);
    if (embedded.length > 0) {
      const linkMatches: RuleMatch[] = embedded.map((item) => {
        extractedUrls.push(item.url);
        return {
          start: item.start,
          end: item.end,
          text: item.url,
          source: 'content',
        };
      });

      addTriggered({
        ruleId: 'text-contains-link',
        name: 'Embedded Link Inside Message',
        type: 'text',
        weight: 8,
        explain:
          'Unsolicited SMS, WhatsApp messages, or emails with clickable links are the primary delivery channel for phishing. Always open your bank app directly instead of tapping links.',
        matches: linkMatches,
        relatedCategory: 'Phishing',
        relatedModuleId: 'mod-phishing-links',
      });

      for (const item of embedded) {
        for (const urlRule of URL_RULES) {
          const urlMatches = urlRule.test(item.url);
          if (urlMatches && urlMatches.length > 0) {
            const shiftedMatches: RuleMatch[] = urlMatches.map((m) => ({
              start: item.start + m.start,
              end: item.start + m.end,
              text: m.text,
              source: 'content',
            }));
            addTriggered({
              ruleId: urlRule.id,
              name: urlRule.name,
              type: 'url',
              weight: urlRule.weight,
              explain: urlRule.explain,
              matches: shiftedMatches,
              relatedCategory: urlRule.relatedCategory,
              relatedModuleId: urlRule.relatedModuleId,
            });
          }
        }
      }
    }
  }

  const triggered = Array.from(triggeredMap.values()).sort((a, b) => b.weight - a.weight);
  const rawScore = triggered.reduce((sum, item) => sum + item.weight, 0);
  const score = Math.min(100, rawScore);
  const level = mapScoreToLevel(score);
  const { suggestedCategory, recommendedModuleId } = inferCategoryAndModule(inputType, triggered);

  return {
    inputType,
    content,
    senderAddress: senderAddress?.trim() || undefined,
    score,
    level,
    triggered,
    extractedUrls,
    suggestedCategory,
    recommendedModuleId,
  };
}
