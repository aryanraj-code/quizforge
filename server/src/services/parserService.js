import path from 'path';
import { createRequire } from 'module';
import mammoth from 'mammoth';

const require = createRequire(import.meta.url);
// Import pdf-parse implementation directly to avoid its debug test-file side effect under ESM
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

export const MAX_TEXT_CHARS = 25000;
export const MIN_DOCUMENT_CHARS = 100;
export const UNREADABLE_DOCUMENT_ERROR =
  'Unreadable or scanned document detected. Please upload a text-based PDF, DOCX, TXT, or MD file with sufficient content.';

/**
 * Clean excessive whitespace while preserving readable paragraph breaks.
 */
export function cleanWhitespace(rawText) {
  if (typeof rawText !== 'string') {
    return '';
  }

  return rawText
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extract plain text from an in-memory file buffer (.pdf, .docx, .txt, .md).
 */
export async function extractTextFromBuffer(file) {
  if (!file || !file.buffer) {
    const err = new Error('No file was uploaded.');
    err.statusCode = 400;
    throw err;
  }

  const ext = path.extname(file.originalname || '').toLowerCase();
  let rawText = '';

  if (ext === '.txt' || ext === '.md') {
    rawText = file.buffer.toString('utf-8');
  } else if (ext === '.pdf') {
    try {
      const parsed = await pdfParse(file.buffer);
      rawText = parsed?.text || '';
    } catch {
      const err = new Error(UNREADABLE_DOCUMENT_ERROR);
      err.statusCode = 400;
      throw err;
    }
  } else if (ext === '.docx') {
    try {
      const result = await mammoth.extractRawText({ buffer: file.buffer });
      rawText = result?.value || '';
    } catch {
      const err = new Error(UNREADABLE_DOCUMENT_ERROR);
      err.statusCode = 400;
      throw err;
    }
  } else {
    const err = new Error(
      `Unsupported file type "${ext || 'unknown'}". Only .pdf, .docx, .txt, and .md files are allowed.`
    );
    err.statusCode = 400;
    throw err;
  }

  const cleaned = cleanWhitespace(rawText);

  if (!cleaned || cleaned.length < MIN_DOCUMENT_CHARS) {
    const err = new Error(UNREADABLE_DOCUMENT_ERROR);
    err.statusCode = 400;
    throw err;
  }

  return cleaned.length > MAX_TEXT_CHARS ? cleaned.slice(0, MAX_TEXT_CHARS) : cleaned;
}

/**
 * Validate and prepare study input for any supported sourceType ('topic', 'notes', 'file').
 */
export async function parseStudyInput({ sourceType, content, file }) {
  if (sourceType === 'file' || file) {
    const extracted = await extractTextFromBuffer(file);
    return {
      sourceType: 'file',
      content: extracted,
    };
  }

  const cleaned = cleanWhitespace(content || '');

  if (sourceType === 'topic') {
    if (cleaned.length < 2) {
      const err = new Error('Please enter a study topic (at least 2 characters).');
      err.statusCode = 400;
      throw err;
    }
    return {
      sourceType: 'topic',
      content: cleaned.slice(0, 500),
    };
  }

  // sourceType === 'notes'
  if (cleaned.length < 50) {
    const err = new Error(
      'Study notes are too short. Please paste at least 50 characters of study material.'
    );
    err.statusCode = 400;
    throw err;
  }

  return {
    sourceType: 'notes',
    content: cleaned.length > MAX_TEXT_CHARS ? cleaned.slice(0, MAX_TEXT_CHARS) : cleaned,
  };
}
