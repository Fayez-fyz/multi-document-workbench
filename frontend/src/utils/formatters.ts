import { AnalysisRecord } from '../types/api';

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatFileTypeLabel(mimeType: string, filename: string): string {
  const lowerMime = mimeType.toLowerCase();
  const lowerName = filename.toLowerCase();

  if (lowerMime.includes('pdf') || lowerName.endsWith('.pdf')) return 'PDF';
  if (lowerMime.includes('csv') || lowerName.endsWith('.csv')) return 'CSV';
  if (lowerMime.includes('text/plain') || lowerName.endsWith('.txt')) return 'TXT';
  return mimeType || 'FILE';
}

export function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function formatAnalysisForClipboard(record: AnalysisRecord): string {
  if (!record.result) {
    return JSON.stringify(record, null, 2);
  }

  return JSON.stringify(
    {
      analysisId: record.id,
      createdAt: record.createdAt,
      provider: record.provider,
      instruction: record.instruction,
      analyzedDocuments: record.documents.map((d) => ({
        documentId: d.id,
        filename: d.filename,
      })),
      ...record.result,
    },
    null,
    2
  );
}
