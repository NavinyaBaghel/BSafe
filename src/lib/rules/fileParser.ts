import { CheckInputType } from './types';

export const ALLOWED_CHECKER_FILE_EXTENSIONS = [
  '.txt',
  '.eml',
  '.html',
  '.htm',
  '.csv',
  '.log',
  '.md',
  '.json',
];

export const MAX_CHECKER_FILE_BYTES = 512 * 1024;
const MAX_EXTRACTED_CHARS = 8000;

export interface ParsedCheckerFile {
  inputType: CheckInputType;
  content: string;
  senderAddress?: string;
}

export function isSupportedCheckerFile(fileName: string, mimeType: string): boolean {
  const lowerName = fileName.toLowerCase();
  if (ALLOWED_CHECKER_FILE_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return true;
  }
  const lowerMime = mimeType.toLowerCase();
  return (
    lowerMime.startsWith('text/') ||
    lowerMime === 'message/rfc822' ||
    lowerMime === 'application/json'
  );
}

export function parseUploadedCheckerText(
  fileName: string,
  rawText: string
): { parsed?: ParsedCheckerFile; error?: string } {
  const trimmed = rawText.replace(/\r\n/g, '\n').trim();
  if (!trimmed) {
    return { error: 'The uploaded file is empty.' };
  }

  const lowerName = fileName.toLowerCase();
  const fromMatch = trimmed.match(/^From:\s*(.+)$/im);
  const subjectMatch = trimmed.match(/^Subject:\s*(.+)$/im);

  if (lowerName.endsWith('.eml') || (fromMatch && subjectMatch)) {
    let senderAddress: string | undefined;
    if (fromMatch) {
      const emailMatch = fromMatch[1].match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
      if (emailMatch) {
        senderAddress = emailMatch[0].trim();
      }
    }

    const blankLineIdx = trimmed.indexOf('\n\n');
    const body =
      blankLineIdx >= 0 ? trimmed.slice(blankLineIdx + 2).trim() : trimmed;
    const subjectLine = subjectMatch ? `Subject: ${subjectMatch[1].trim()}\n\n` : '';
    const combined = `${subjectLine}${body || trimmed}`.slice(0, MAX_EXTRACTED_CHARS);

    return {
      parsed: {
        inputType: 'email',
        content: combined,
        senderAddress,
      },
    };
  }

  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    return {
      parsed: {
        inputType: 'url',
        content: trimmed.slice(0, MAX_EXTRACTED_CHARS),
      },
    };
  }

  return {
    parsed: {
      inputType: 'message',
      content: trimmed.slice(0, MAX_EXTRACTED_CHARS),
    },
  };
}
