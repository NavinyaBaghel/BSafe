import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  BSAFE_AI_SYSTEM_INSTRUCTION,
  cosineSimilarity,
  enforceNoForbiddenWords,
} from './src/lib/ai/prompts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_INPUT_LENGTH = 4000;
const AI_TIMEOUT_MS = 22000;
const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
const GEMINI_EMBEDDING_MODEL =
  process.env.GEMINI_EMBEDDING_MODEL?.trim() || 'gemini-embedding-001';

// Basic per-IP sliding window rate limiter (25 AI requests per 60s)
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 25;

function checkRateLimit(req: Request): boolean {
  const key = req.ip || 'local';
  const now = Date.now();
  const timestamps = (rateLimitMap.get(key) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX) {
    rateLimitMap.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitMap.set(key, timestamps);
  return true;
}

// Periodically prune expired rate-limit entries so the map cannot grow unbounded
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamps] of rateLimitMap.entries()) {
    const active = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (active.length === 0) {
      rateLimitMap.delete(key);
    } else {
      rateLimitMap.set(key, active);
    }
  }
}, RATE_LIMIT_WINDOW_MS).unref();

function parseTrustProxy(raw: string | undefined): boolean | number {
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed || trimmed === 'false' || trimmed === '0') return false;
  if (trimmed === 'true') return true;
  const num = Number(trimmed);
  return Number.isInteger(num) && num > 0 ? num : false;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error('AI_TIMEOUT')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function startServer() {
  const isProduction =
    process.env.NODE_ENV === 'production' || process.argv.includes('--production');
  if (isProduction) {
    process.env.NODE_ENV = 'production';
  }

  const app = express();
  app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    const scriptSrc = isProduction
      ? "script-src 'self'"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";
    const connectSrc = isProduction
      ? "connect-src 'self'"
      : "connect-src 'self' ws: wss:";
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        scriptSrc,
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob:",
        connectSrc,
        "frame-ancestors 'none'",
      ].join('; ')
    );
    next();
  });

  app.use(express.json({ limit: '256kb' }));

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, aiEnabled: Boolean(createGeminiClient()) });
  });

  // 1. Explain Simply (fast plain-language explanation & next steps via gemini-4-hydrogen)
  app.post('/api/ai/explain', async (req: Request, res: Response) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({
        unavailable: true,
        error: 'Rate limit reached. Please wait a minute and try again.',
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.json({ unavailable: true });
      return;
    }

    const { inputType, content, senderAddress, triggeredRules } = req.body ?? {};
    if (typeof content !== 'string' || !content.trim() || content.length > MAX_INPUT_LENGTH) {
      res.status(400).json({ error: 'Invalid content input.' });
      return;
    }

    const ruleSummary = Array.isArray(triggeredRules)
      ? triggeredRules
          .slice(0, 15)
          .map((r: { name?: string; explain?: string }) => `- ${String(r.name ?? '')}: ${String(r.explain ?? '')}`)
          .join('\n')
      : 'No deterministic rules triggered.';

    const prompt = `Input type: ${String(inputType || 'message')}
${senderAddress ? `Sender address: ${String(senderAddress).slice(0, 200)}` : ''}
Submitted text:
"""
${content.slice(0, MAX_INPUT_LENGTH)}
"""

Deterministic rules triggered:
${ruleSummary}

Write a short plain-language explanation (2-3 sentences) and 3 concrete next steps as a bullet list. Remember: never use the words "safe" or "guaranteed", and do not assign any risk score.`;

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction: BSAFE_AI_SYSTEM_INSTRUCTION,
          },
        }),
        AI_TIMEOUT_MS
      );

      const text = enforceNoForbiddenWords((response.text ?? '').trim());
      if (!text) {
        res.json({ unavailable: true });
        return;
      }
      res.json({ unavailable: false, explanation: text });
    } catch {
      res.json({ unavailable: true });
    }
  });

  // 2. AI Second Opinion (deep thinking with gemini-4-hydrogen + ThinkingLevel.HIGH)
  app.post('/api/ai/second-opinion', async (req: Request, res: Response) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({
        unavailable: true,
        error: 'Rate limit reached. Please wait a minute and try again.',
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.json({ unavailable: true });
      return;
    }

    const { inputType, content, senderAddress, triggeredRuleNames } = req.body ?? {};
    if (typeof content !== 'string' || !content.trim() || content.length > MAX_INPUT_LENGTH) {
      res.status(400).json({ error: 'Invalid content input.' });
      return;
    }

    const alreadyCaught = Array.isArray(triggeredRuleNames)
      ? triggeredRuleNames.slice(0, 15).map(String).join(', ')
      : 'None';

    const prompt = `Review this ${String(inputType || 'message')} as a cybersecurity second opinion.
${senderAddress ? `Sender: ${String(senderAddress).slice(0, 200)}` : ''}
Content:
"""
${content.slice(0, MAX_INPUT_LENGTH)}
"""
Rules already flagged by our deterministic engine: ${alreadyCaught}

List 2 to 4 subtle or contextual warning signs that static keyword rules may have missed (social-engineering framing, pretext inconsistencies, payment flow tricks, or verification steps to double-check). Never assign a score, and never use the words "safe" or "guaranteed".`;

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction: BSAFE_AI_SYSTEM_INSTRUCTION,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.HIGH,
            },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                extraSignals: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                verificationTip: { type: Type.STRING },
              },
              required: ['summary', 'extraSignals', 'verificationTip'],
            },
          },
        }),
        AI_TIMEOUT_MS
      );

      const raw = (response.text ?? '').trim();
      const parsed = JSON.parse(raw) as {
        summary?: string;
        extraSignals?: string[];
        verificationTip?: string;
      };

      res.json({
        unavailable: false,
        summary: enforceNoForbiddenWords(String(parsed.summary ?? '')),
        extraSignals: Array.isArray(parsed.extraSignals)
          ? parsed.extraSignals.slice(0, 5).map((s) => enforceNoForbiddenWords(String(s)))
          : [],
        verificationTip: enforceNoForbiddenWords(String(parsed.verificationTip ?? '')),
      });
    } catch {
      res.json({ unavailable: true });
    }
  });

  // 3. Google Search Grounded Threat Lookup (gemini-4-hydrogen + googleSearch)
  app.post('/api/ai/threat-search', async (req: Request, res: Response) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({
        unavailable: true,
        error: 'Rate limit reached. Please wait a minute and try again.',
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.json({ unavailable: true });
      return;
    }

    const { content, inputType } = req.body ?? {};
    if (typeof content !== 'string' || !content.trim() || content.length > MAX_INPUT_LENGTH) {
      res.status(400).json({ error: 'Invalid input for threat lookup.' });
      return;
    }

    const prompt = `Search for recent cybersecurity advisories, CERT-In alerts, RBI warnings, or reported scam campaigns in India related to the pattern, brand, or domain mentioned in this ${String(inputType || 'message')}:
"""
${content.slice(0, 800)}
"""
Summarize in 3 short sentences whether similar scam campaigns or official advisories exist, and cite official verification channels. Never use the words "safe" or "guaranteed".`;

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction: BSAFE_AI_SYSTEM_INSTRUCTION,
            tools: [{ googleSearch: {} }],
          },
        }),
        AI_TIMEOUT_MS
      );

      const text = enforceNoForbiddenWords((response.text ?? '').trim());
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: Array<{ title: string; uri: string }> = [];
      const seen = new Set<string>();

      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        const title = chunk?.web?.title;
        if (typeof uri === 'string' && isSafeHttpUrl(uri) && !seen.has(uri)) {
          seen.add(uri);
          sources.push({
            title: typeof title === 'string' && title.trim() ? title.trim() : uri,
            uri,
          });
        }
      }

      if (!text) {
        res.json({ unavailable: true });
        return;
      }

      res.json({
        unavailable: false,
        brief: text,
        sources: sources.slice(0, 5),
      });
    } catch {
      res.json({ unavailable: true });
    }
  });

  // 4. Generate a new AI practice quiz question for a module (gemini-4-hydrogen)
  app.post('/api/ai/quiz', async (req: Request, res: Response) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({
        unavailable: true,
        error: 'Rate limit reached. Please wait a minute and try again.',
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.json({ unavailable: true });
      return;
    }

    const { moduleTitle, moduleSummary } = req.body ?? {};
    if (typeof moduleTitle !== 'string' || !moduleTitle.trim()) {
      res.status(400).json({ error: 'Module title is required.' });
      return;
    }

    const prompt = `Create 1 original, realistic Indian-context multiple-choice cybersecurity practice question for the learning module "${moduleTitle.slice(0, 120)}".
Topic summary: ${String(moduleSummary ?? '').slice(0, 400)}

Provide:
- question: clear scenario question
- options: array of exactly 4 distinct answer choices
- correctIndex: integer 0-3
- explanation: concise plain-English explanation of why the right option protects the user

Never use the words "safe" or "guaranteed".`;

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction: BSAFE_AI_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctIndex: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
              },
              required: ['question', 'options', 'correctIndex', 'explanation'],
            },
          },
        }),
        AI_TIMEOUT_MS
      );

      const parsed = JSON.parse((response.text ?? '').trim()) as {
        question?: string;
        options?: string[];
        correctIndex?: number;
        explanation?: string;
      };

      if (
        !parsed.question ||
        !Array.isArray(parsed.options) ||
        parsed.options.length !== 4 ||
        typeof parsed.correctIndex !== 'number' ||
        parsed.correctIndex < 0 ||
        parsed.correctIndex > 3
      ) {
        res.json({ unavailable: true });
        return;
      }

      res.json({
        unavailable: false,
        practiceQuestion: {
          id: `ai-q-${Date.now()}`,
          question: enforceNoForbiddenWords(parsed.question),
          options: parsed.options.map((opt) => enforceNoForbiddenWords(String(opt))),
          correctIndex: parsed.correctIndex,
          explanation: enforceNoForbiddenWords(String(parsed.explanation ?? '')),
        },
      });
    } catch {
      res.json({ unavailable: true });
    }
  });

  // 5. Smart Semantic Search & Match using gemini-embedding-2 (server-side cosine similarity)
  app.post('/api/ai/semantic-match', async (req: Request, res: Response) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({
        unavailable: true,
        error: 'Rate limit reached. Please wait a minute and try again.',
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.json({ unavailable: true });
      return;
    }

    const { query, candidates } = req.body ?? {};
    if (
      typeof query !== 'string' ||
      !query.trim() ||
      query.length > MAX_INPUT_LENGTH ||
      !Array.isArray(candidates) ||
      candidates.length === 0
    ) {
      res.status(400).json({ error: 'Query and candidate items are required.' });
      return;
    }

    const limitedCandidates = candidates
      .slice(0, 20)
      .filter(
        (c: unknown): c is { id: string; text: string } =>
          typeof c === 'object' &&
          c !== null &&
          typeof (c as { id?: unknown }).id === 'string' &&
          typeof (c as { text?: unknown }).text === 'string'
      )
      .map((c) => ({ id: c.id, text: c.text.slice(0, 600) }));

    if (limitedCandidates.length === 0) {
      res.status(400).json({ error: 'No valid candidate entries.' });
      return;
    }

    try {
      const contents = [query.slice(0, 1000), ...limitedCandidates.map((c) => c.text)];
      const embedResult = await withTimeout(
        ai.models.embedContent({
          model: GEMINI_EMBEDDING_MODEL,
          contents,
        }),
        AI_TIMEOUT_MS
      );

      const embeddings = embedResult.embeddings ?? [];
      const queryVec = embeddings[0]?.values;
      if (!queryVec || embeddings.length !== contents.length) {
        res.json({ unavailable: true });
        return;
      }

      const ranked = limitedCandidates
        .map((candidate, idx) => {
          const vec = embeddings[idx + 1]?.values ?? [];
          const similarity = cosineSimilarity(queryVec, vec);
          return {
            id: candidate.id,
            similarity: Math.round(similarity * 1000) / 1000,
          };
        })
        .sort((a, b) => b.similarity - a.similarity);

      res.json({ unavailable: false, matches: ranked });
    } catch {
      res.json({ unavailable: true });
    }
  });

  // Mount Vite in dev or serve static dist in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Generic JSON error handler that never leaks stack traces
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof err === 'object' &&
      err !== null &&
      'status' in err &&
      typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    const message = status < 500 ? 'Invalid request payload.' : 'Internal server error.';
    res.status(status).json({ error: message });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BSafe server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
