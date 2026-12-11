import path from 'path';

const MAX_FILENAME_LENGTH = 180;

/**
 * Sanitizes an uploaded filename to prevent path traversal, null-byte injection,
 * and unsafe characters while preserving the human-readable original name.
 */
export function sanitizeFilename(rawFilename: string): string {
  const normalized = rawFilename.replace(/\\/g, '/');
  const baseName = path.posix.basename(normalized);

  // Strip control chars, null bytes, and filesystem-unsafe characters
  const cleaned = baseName
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\.\.+/g, '.')
    .trim();

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return `document_${Date.now()}.txt`;
  }

  if (cleaned.length <= MAX_FILENAME_LENGTH) {
    return cleaned;
  }

  const ext = path.posix.extname(cleaned);
  const nameWithoutExt = cleaned.slice(0, cleaned.length - ext.length);
  const truncatedBase = nameWithoutExt.slice(
    0,
    Math.max(1, MAX_FILENAME_LENGTH - ext.length)
  );
  return `${truncatedBase}${ext}`;
}
