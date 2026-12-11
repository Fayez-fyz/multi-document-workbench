import path from 'path';

export type SupportedDocumentFormat = 'pdf' | 'txt' | 'csv';

const EXTENSION_TO_FORMAT: Record<string, SupportedDocumentFormat> = {
  '.pdf': 'pdf',
  '.txt': 'txt',
  '.csv': 'csv',
};

const ALLOWED_MIME_TYPES_BY_FORMAT: Record<SupportedDocumentFormat, Set<string>> = {
  pdf: new Set(['application/pdf', 'application/x-pdf']),
  txt: new Set(['text/plain', 'application/octet-stream']),
  csv: new Set([
    'text/csv',
    'application/csv',
    'text/x-csv',
    'application/x-csv',
    'application/vnd.ms-excel',
    'text/plain',
  ]),
};

export const SUPPORTED_EXTENSIONS = Object.keys(EXTENSION_TO_FORMAT);

export function resolveSupportedFormat(
  filename: string,
  mimeType: string
): SupportedDocumentFormat | null {
  const ext = path.extname(filename).toLowerCase();
  const format = EXTENSION_TO_FORMAT[ext];
  if (!format) {
    return null;
  }

  const normalizedMime = mimeType.toLowerCase().split(';')[0]?.trim() ?? '';
  const allowedMimes = ALLOWED_MIME_TYPES_BY_FORMAT[format];

  // Reject clearly mismatched MIME types (e.g. executable disguised as .txt)
  if (normalizedMime && !allowedMimes.has(normalizedMime)) {
    return null;
  }

  return format;
}

export function normalizeCanonicalMimeType(
  format: SupportedDocumentFormat,
  providedMimeType: string
): string {
  switch (format) {
    case 'pdf':
      return 'application/pdf';
    case 'csv':
      return 'text/csv';
    case 'txt':
      return 'text/plain';
    default:
      return providedMimeType || 'application/octet-stream';
  }
}
