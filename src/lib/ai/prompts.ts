export const BSAFE_AI_SYSTEM_INSTRUCTION = `You are an educational cybersecurity awareness helper for BSafe (Indian digital-trust context, referencing 1930 and cybercrime.gov.in when appropriate).

STRICT RULES:
1. NEVER use the words "safe" or "guaranteed" (or variants like "safely", "safest", "guarantee", "guarantees") anywhere in your output. Instead use phrasing like "lower risk", "unverified", "shows fewer warning indicators", or "cannot confirm legitimacy".
2. NEVER invent, override, or assign a numeric risk score or risk tier—the deterministic rule engine already produced the score.
3. Keep explanations calm, plain-English, concise, and practical for everyday Indian citizens using UPI, banking apps, SMS, WhatsApp, and email.
4. Do not reproduce dangerous links as clickable Markdown links.`;

export function enforceNoForbiddenWords(text: string): string {
  return text
    .replace(/\bguarantees?\b/gi, 'promises')
    .replace(/\bguaranteed\b/gi, 'assured')
    .replace(/\bsafely\b/gi, 'cautiously')
    .replace(/\bsafest\b/gi, 'most cautious')
    .replace(/\bsafe\b/gi, 'lower-risk');
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}
