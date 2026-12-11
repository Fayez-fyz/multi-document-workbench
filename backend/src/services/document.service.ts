import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { sanitizeFilename } from '../utils/filename';
import {
  normalizeCanonicalMimeType,
  resolveSupportedFormat,
} from '../validators/document.validator';
import { extractTextFromBuffer } from './extraction.service';

export interface DocumentDto {
  id: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  pageCount: number | null;
  processingStatus: string;
  errorMessage: string | null;
  characterCount: number;
  createdAt: string;
}

function toDocumentDto(doc: {
  id: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  extractedText: string;
  pageCount: number | null;
  processingStatus: string;
  errorMessage: string | null;
  createdAt: Date;
}): DocumentDto {
  return {
    id: doc.id,
    filename: doc.filename,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    pageCount: doc.pageCount,
    processingStatus: doc.processingStatus,
    errorMessage: doc.errorMessage,
    characterCount: doc.extractedText.length,
    createdAt: doc.createdAt.toISOString(),
  };
}

/**
 * Processes and persists each uploaded document independently so document
 * boundaries, IDs, filenames, and extracted texts remain strictly separated.
 */
export async function processAndStoreDocuments(
  files: Express.Multer.File[]
): Promise<DocumentDto[]> {
  if (!files || files.length === 0) {
    throw new AppError('No files were uploaded.', 400, 'NO_FILES_UPLOADED');
  }

  const results: DocumentDto[] = [];

  for (const file of files) {
    const safeFilename = sanitizeFilename(file.originalname);
    const format = resolveSupportedFormat(safeFilename, file.mimetype);

    if (!format) {
      const failedDoc = await prisma.document.create({
        data: {
          filename: safeFilename,
          mimeType: file.mimetype || 'application/octet-stream',
          fileSize: file.size,
          extractedText: '',
          pageCount: null,
          processingStatus: 'FAILED',
          errorMessage: `Unsupported format for "${safeFilename}".`,
        },
      });
      results.push(toDocumentDto(failedDoc));
      continue;
    }

    const canonicalMime = normalizeCanonicalMimeType(format, file.mimetype);

    try {
      const extraction = await extractTextFromBuffer(file.buffer, format, safeFilename);
      const savedDoc = await prisma.document.create({
        data: {
          filename: safeFilename,
          mimeType: canonicalMime,
          fileSize: file.size,
          extractedText: extraction.extractedText,
          pageCount: extraction.pageCount,
          processingStatus: 'PROCESSED',
          errorMessage: null,
        },
      });
      results.push(toDocumentDto(savedDoc));
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to extract document text.';
      const failedDoc = await prisma.document.create({
        data: {
          filename: safeFilename,
          mimeType: canonicalMime,
          fileSize: file.size,
          extractedText: '',
          pageCount: null,
          processingStatus: 'FAILED',
          errorMessage,
        },
      });
      results.push(toDocumentDto(failedDoc));
    }
  }

  return results;
}

export async function listDocuments(): Promise<DocumentDto[]> {
  const docs = await prisma.document.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return docs.map(toDocumentDto);
}

export async function deleteDocumentById(id: string): Promise<void> {
  const existing = await prisma.document.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(`Document "${id}" was not found.`, 404, 'DOCUMENT_NOT_FOUND');
  }
  await prisma.document.delete({ where: { id } });
}
