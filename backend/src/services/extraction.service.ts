import pdfParse from 'pdf-parse';
import { parse as csvParse } from 'csv-parse/sync';
import { AppError } from '../utils/appError';
import { SupportedDocumentFormat } from '../validators/document.validator';

export interface ExtractionResult {
  extractedText: string;
  pageCount: number | null;
}

interface PdfTextItem {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
}

interface PdfPageData {
  pageIndex?: number;
  pageNumber?: number;
  getTextContent: (options?: {
    normalizeWhitespace?: boolean;
    disableCombineTextItems?: boolean;
  }) => Promise<{ items: PdfTextItem[] }>;
}

/**
 * Extracts text independently for each supported file format while preserving
 * page boundaries (for PDFs) and tabular structure (for CSVs).
 */
export async function extractTextFromBuffer(
  buffer: Buffer,
  format: SupportedDocumentFormat,
  filename: string
): Promise<ExtractionResult> {
  if (!buffer || buffer.length === 0) {
    throw new AppError(`File "${filename}" is empty (0 bytes).`, 400, 'EMPTY_FILE');
  }

  switch (format) {
    case 'pdf':
      return extractPdfText(buffer, filename);
    case 'txt':
      return extractPlainText(buffer, filename);
    case 'csv':
      return extractCsvText(buffer, filename);
  }
}

async function extractPdfText(buffer: Buffer, filename: string): Promise<ExtractionResult> {
  const header = buffer.subarray(0, 5).toString('ascii');
  if (!header.startsWith('%PDF-')) {
    throw new AppError(
      `File "${filename}" does not have a valid PDF signature and may be corrupted.`,
      400,
      'CORRUPTED_PDF'
    );
  }

  let runningPageNumber = 0;

  try {
    const parsed = await pdfParse(buffer, {
      pagerender: async (pageData: PdfPageData): Promise<string> => {
        runningPageNumber += 1;
        const pageNum =
          typeof pageData.pageNumber === 'number'
            ? pageData.pageNumber
            : typeof pageData.pageIndex === 'number'
              ? pageData.pageIndex + 1
              : runningPageNumber;

        const textContent = await pageData.getTextContent({
          normalizeWhitespace: false,
          disableCombineTextItems: false,
        });

        let lastY: number | null = null;
        let pageText = '';

        for (const item of textContent.items) {
          const str = item.str ?? '';
          const currentY =
            Array.isArray(item.transform) && item.transform.length >= 6
              ? (item.transform[5] ?? null)
              : null;

          if (lastY !== null && currentY !== null && Math.abs(lastY - currentY) > 2) {
            pageText += '\n';
          } else if (pageText.length > 0 && !pageText.endsWith('\n') && !pageText.endsWith(' ')) {
            pageText += ' ';
          }

          pageText += str;
          if (item.hasEOL) {
            pageText += '\n';
          }
          lastY = currentY;
        }

        const cleaned = pageText.replace(/[ \t]+\n/g, '\n').trim();
        return cleaned ? `\n--- Page ${pageNum} ---\n${cleaned}\n` : `\n--- Page ${pageNum} ---\n`;
      },
    });

    const normalizedText = normalizeExtractedText(parsed.text ?? '');
    const textWithoutMarkers = normalizedText.replace(/---\s*Page\s+\d+\s*---/g, '').trim();

    if (!textWithoutMarkers) {
      throw new AppError(
        `No extractable text found in PDF "${filename}". It may be empty or scanned as images without OCR.`,
        400,
        'UNREADABLE_PDF_TEXT'
      );
    }

    return {
      extractedText: normalizedText,
      pageCount: parsed.numpages || runningPageNumber || 1,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    const message = error instanceof Error ? error.message : 'Unknown PDF error';
    throw new AppError(
      `Failed to parse PDF "${filename}": ${message}`,
      400,
      'PDF_PARSE_ERROR'
    );
  }
}

function extractPlainText(buffer: Buffer, filename: string): ExtractionResult {
  if (containsBinaryNullBytes(buffer)) {
    throw new AppError(
      `File "${filename}" appears to contain binary data rather than plain text.`,
      400,
      'INVALID_TEXT_FILE'
    );
  }

  const decoded = stripUtf8Bom(buffer.toString('utf-8'));
  const normalized = normalizeExtractedText(decoded);

  if (!normalized) {
    throw new AppError(
      `Text file "${filename}" contains no readable text.`,
      400,
      'EMPTY_FILE'
    );
  }

  return {
    extractedText: normalized,
    pageCount: null,
  };
}

function extractCsvText(buffer: Buffer, filename: string): ExtractionResult {
  if (containsBinaryNullBytes(buffer)) {
    throw new AppError(
      `CSV file "${filename}" appears to contain binary data and cannot be read.`,
      400,
      'INVALID_CSV_FILE'
    );
  }

  const rawContent = stripUtf8Bom(buffer.toString('utf-8')).trim();
  if (!rawContent) {
    throw new AppError(`CSV file "${filename}" is empty.`, 400, 'EMPTY_FILE');
  }

  try {
    const rows = csvParse(rawContent, {
      columns: false,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
      bom: true,
    }) as string[][];

    if (!rows || rows.length === 0) {
      throw new AppError(
        `CSV file "${filename}" contains no valid rows.`,
        400,
        'EMPTY_CSV'
      );
    }

    const headers = rows[0] ?? [];
    const formattedLines: string[] = [];

    if (headers.length > 0) {
      formattedLines.push(`Headers: ${headers.join(' | ')}`);
    }

    for (let i = 1; i < rows.length; i += 1) {
      const row = rows[i] ?? [];
      const rowPairs = row.map((cell, colIndex) => {
        const headerName = headers[colIndex]?.trim() || `Column_${colIndex + 1}`;
        return `${headerName}: ${cell}`;
      });
      formattedLines.push(`Row ${i}: ${rowPairs.join(' | ')}`);
    }

    // Handle single-row CSVs gracefully
    if (rows.length === 1) {
      formattedLines.push(`Row 1: ${headers.join(' | ')}`);
    }

    const extractedText = formattedLines.join('\n').trim();
    if (!extractedText) {
      throw new AppError(
        `CSV file "${filename}" yielded no readable data.`,
        400,
        'EMPTY_CSV'
      );
    }

    return {
      extractedText,
      pageCount: null,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    const message = error instanceof Error ? error.message : 'Malformed CSV';
    throw new AppError(
      `Failed to parse CSV "${filename}": ${message}`,
      400,
      'CSV_PARSE_ERROR'
    );
  }
}

function stripUtf8Bom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function containsBinaryNullBytes(buffer: Buffer): boolean {
  const sampleLimit = Math.min(buffer.length, 8192);
  for (let i = 0; i < sampleLimit; i += 1) {
    if (buffer[i] === 0) {
      return true;
    }
  }
  return false;
}

function normalizeExtractedText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
