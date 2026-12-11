import { Prisma } from "@prisma/client";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { prisma } from "../config/prisma";
import { AppError } from "../utils/appError";
import {
  AnalysisResult,
  AnalysisResultSchema,
  DocumentChunkExtraction,
  DocumentChunkExtractionSchema,
} from "../validators/analysis.validator";
import { getLlmProvider, invokeStructuredWithSchema } from "./llm/llm.factory";

const CHUNK_SIZE = 4500;
const CHUNK_OVERLAP = 300;
const CHUNK_CONCURRENCY = 3;

interface LoadedDocument {
  id: string;
  filename: string;
  mimeType: string;
  extractedText: string;
  pageCount: number | null;
}

interface TextChunkWithPages {
  chunkIndex: number;
  totalChunks: number;
  text: string;
  pageHint: string;
  defaultPageNumber: number | null;
}

interface SingleDocumentDigest {
  documentId: string;
  filename: string;
  mimeType: string;
  pageCount: number | null;
  summaries: string[];
  extractedFacts: DocumentChunkExtraction["extractedFacts"];
  keyDates: DocumentChunkExtraction["keyDates"];
  financialItems: DocumentChunkExtraction["financialItems"];
  notableGaps: string[];
}

export interface AnalysisRecordDto {
  id: string;
  instruction: string;
  provider: string;
  status: string;
  result: AnalysisResult | null;
  errorMessage: string | null;
  createdAt: string;
  documents: Array<{
    id: string;
    filename: string;
    mimeType: string;
    fileSize: number;
    pageCount: number | null;
  }>;
}

const CHUNK_EXTRACTION_JSON_HINT = `{
  "documentSummary": "string",
  "extractedFacts": [
    {
      "topic": "string",
      "fact": "string",
      "category": "string",
      "pageNumber": 1,
      "evidence": "verbatim quote from text"
    }
  ],
  "keyDates": [
    { "date": "string", "event": "string", "pageNumber": 1, "evidence": "verbatim quote" }
  ],
  "financialItems": [
    {
      "label": "string",
      "value": "string",
      "currencyOrUnit": null,
      "context": "string",
      "pageNumber": null,
      "evidence": "verbatim quote"
    }
  ],
  "notableGapsInSegment": ["string"]
}`;

const FINAL_ANALYSIS_JSON_HINT = `{
  "summary": "string",
  "keyFindings": [
    {
      "title": "string",
      "description": "string",
      "category": "financial | legal | operational | timeline | general",
      "isInterpretation": false,
      "sourceDocuments": [
        {
          "documentId": "exact documentId",
          "filename": "exact filename",
          "pageNumber": 1,
          "evidence": "verbatim extracted text"
        }
      ],
      "confidence": "high | medium | low"
    }
  ],
  "comparisons": [
    {
      "field": "string",
      "values": [
        {
          "documentId": "exact documentId",
          "filename": "exact filename",
          "value": "string",
          "pageNumber": 1
        }
      ],
      "status": "match | mismatch | partial | not_found",
      "explanation": "string"
    }
  ],
  "discrepancies": [
    {
      "title": "string",
      "description": "string",
      "severity": "high | medium | low",
      "involvedDocuments": [
        {
          "documentId": "exact documentId",
          "filename": "exact filename",
          "pageNumber": 1,
          "claim": "string"
        }
      ]
    }
  ],
  "missingInformation": [
    {
      "topic": "string",
      "description": "string",
      "missingFromDocuments": [
        { "documentId": "exact documentId", "filename": "exact filename" }
      ],
      "impact": "string"
    }
  ],
  "keyDates": [
    {
      "date": "string",
      "event": "string",
      "documentId": "exact documentId",
      "filename": "exact filename",
      "pageNumber": 1,
      "evidence": "string"
    }
  ],
  "financialInformation": [
    {
      "label": "string",
      "value": "string",
      "currencyOrUnit": "string or null",
      "context": "string",
      "documentId": "exact documentId",
      "filename": "exact filename",
      "pageNumber": 1,
      "evidence": "string"
    }
  ],
  "conclusion": "string"
}`;

async function splitDocumentIntoChunks(
  doc: LoadedDocument,
): Promise<TextChunkWithPages[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: CHUNK_SIZE,
    chunkOverlap: CHUNK_OVERLAP,
    separators: ["\n--- Page ", "\n\n", "\n", " ", ""],
  });

  const rawChunks = await splitter.splitText(doc.extractedText);
  const chunksToProcess =
    rawChunks.length > 0 ? rawChunks : [doc.extractedText];

  let lastKnownPage: number | null = doc.pageCount ? 1 : null;

  return chunksToProcess.map((chunkText, index) => {
    const matches = Array.from(chunkText.matchAll(/---\s*Page\s+(\d+)\s*---/g));
    const pageNumbers = matches
      .map((m) => Number.parseInt(m[1] ?? "", 10))
      .filter((num) => Number.isFinite(num) && num > 0);

    let pageHint = "N/A";
    let defaultPageNumber: number | null = lastKnownPage;

    if (pageNumbers.length > 0) {
      const firstPage = pageNumbers[0] ?? 1;
      const lastPage = pageNumbers[pageNumbers.length - 1] ?? firstPage;
      pageHint =
        firstPage === lastPage
          ? `Page ${firstPage}`
          : `Pages ${firstPage}-${lastPage}`;
      defaultPageNumber = firstPage;
      lastKnownPage = lastPage;
    } else if (lastKnownPage !== null) {
      pageHint = `Page ${lastKnownPage}`;
    }

    return {
      chunkIndex: index + 1,
      totalChunks: chunksToProcess.length,
      text: chunkText,
      pageHint,
      defaultPageNumber,
    };
  });
}

async function mapWithConcurrency<TInput, TOutput>(
  items: TInput[],
  concurrency: number,
  mapper: (item: TInput) => Promise<TOutput>,
): Promise<TOutput[]> {
  const results: TOutput[] = new Array(items.length);
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < items.length) {
      const currentIndex = cursor;
      cursor += 1;
      const item = items[currentIndex];
      if (item !== undefined) {
        results[currentIndex] = await mapper(item);
      }
    }
  }

  const workerCount = Math.min(concurrency, Math.max(1, items.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

async function analyzeSingleDocument(
  doc: LoadedDocument,
  instruction: string,
): Promise<SingleDocumentDigest> {
  const provider = getLlmProvider();
  const chunks = await splitDocumentIntoChunks(doc);

  const systemPrompt = [
    "You are an expert document analysis engine.",
    "Extract structured facts, dates, financial items, and explicit gaps from a single document segment.",
    "STRICT GROUNDING RULES:",
    "- Only extract information explicitly present in the provided segment.",
    "- Always include a short verbatim quote in `evidence`.",
    "- If page markers like `--- Page N ---` are present, cite the exact integer `pageNumber`; otherwise use the provided page hint or null.",
    "- Do not guess or infer unstated facts.",
    "- Use null when page numbers are unavailable.",
    "- Use empty arrays when no matching information exists.",
    "- Never fabricate evidence, dates, financial values, or page numbers.",
    "- Evidence must be copied from the supplied document segment.",
    "- Return complete, valid JSON.",
  ].join("\n");

  const chunkExtractions = await mapWithConcurrency(
    chunks,
    CHUNK_CONCURRENCY,
    async (chunk) => {
      const userPrompt = [
        `Document Metadata:`,
        `- documentId: ${doc.id}`,
        `- filename: ${doc.filename}`,
        `- mimeType: ${doc.mimeType}`,
        `- segment: ${chunk.chunkIndex} of ${chunk.totalChunks}`,
        `- pageHint: ${chunk.pageHint}`,
        "",
        `User's Overall Analysis Instruction (focus extraction on relevant details as well as core facts):`,
        instruction,
        "",
        `Document Segment Text:`,
        '"""',
        chunk.text,
        '"""',
      ].join("\n");

      const extraction = await invokeStructuredWithSchema(
        provider,
        DocumentChunkExtractionSchema,
        systemPrompt,
        userPrompt,
        CHUNK_EXTRACTION_JSON_HINT,
      );

      // Fill missing pageNumber using chunk's known page context for PDFs
      return {
        ...extraction,
        extractedFacts: extraction.extractedFacts.map((f) => ({
          ...f,
          pageNumber: f.pageNumber ?? chunk.defaultPageNumber,
        })),
        keyDates: extraction.keyDates.map((d) => ({
          ...d,
          pageNumber: d.pageNumber ?? chunk.defaultPageNumber,
        })),
        financialItems: extraction.financialItems.map((fin) => ({
          ...fin,
          pageNumber: fin.pageNumber ?? chunk.defaultPageNumber,
        })),
      };
    },
  );

  return {
    documentId: doc.id,
    filename: doc.filename,
    mimeType: doc.mimeType,
    pageCount: doc.pageCount,
    summaries: chunkExtractions.map((c) => c.documentSummary),
    extractedFacts: chunkExtractions.flatMap((c) => c.extractedFacts),
    keyDates: chunkExtractions.flatMap((c) => c.keyDates),
    financialItems: chunkExtractions.flatMap((c) => c.financialItems),
    notableGaps: Array.from(
      new Set(chunkExtractions.flatMap((c) => c.notableGapsInSegment)),
    ),
  };
}

function sanitizeAndVerifyResult(
  rawResult: AnalysisResult,
  docsById: Map<string, LoadedDocument>,
): AnalysisResult {
  const resolveDoc = (
    docId: string,
    filename: string,
  ): LoadedDocument | null => {
    const byId = docsById.get(docId);
    if (byId) return byId;

    const normalizedName = filename.trim().toLowerCase();
    for (const candidate of docsById.values()) {
      if (candidate.filename.toLowerCase() === normalizedName) {
        return candidate;
      }
    }
    return null;
  };

  const sanitizedKeyFindings = rawResult.keyFindings
    .map((finding) => {
      const validSources = finding.sourceDocuments
        .map((src) => {
          const matched = resolveDoc(src.documentId, src.filename);
          if (!matched) return null;
          return {
            documentId: matched.id,
            filename: matched.filename,
            pageNumber: matched.pageCount ? src.pageNumber : null,
            evidence: src.evidence,
          };
        })
        .filter((s): s is NonNullable<typeof s> => s !== null);

      if (validSources.length === 0) {
        return null;
      }

      return {
        ...finding,
        sourceDocuments: validSources,
      };
    })
    .filter((f): f is NonNullable<typeof f> => f !== null);

  const sanitizedComparisons = rawResult.comparisons.map((comp) => ({
    ...comp,
    values: comp.values
      .map((val) => {
        const matched = resolveDoc(val.documentId, val.filename);
        if (!matched) return null;
        return {
          documentId: matched.id,
          filename: matched.filename,
          value: val.value,
          pageNumber: matched.pageCount ? val.pageNumber : null,
        };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null),
  }));

  const sanitizedDiscrepancies = rawResult.discrepancies.map((disc) => ({
    ...disc,
    involvedDocuments: disc.involvedDocuments
      .map((inv) => {
        const matched = resolveDoc(inv.documentId, inv.filename);
        if (!matched) return null;
        return {
          documentId: matched.id,
          filename: matched.filename,
          pageNumber: matched.pageCount ? inv.pageNumber : null,
          claim: inv.claim,
        };
      })
      .filter((i): i is NonNullable<typeof i> => i !== null),
  }));

  const sanitizedMissing = rawResult.missingInformation.map((miss) => ({
    ...miss,
    missingFromDocuments: miss.missingFromDocuments
      .map((docRef) => {
        const matched = resolveDoc(docRef.documentId, docRef.filename);
        if (!matched) return null;
        return {
          documentId: matched.id,
          filename: matched.filename,
        };
      })
      .filter((d): d is NonNullable<typeof d> => d !== null),
  }));

  const sanitizedKeyDates = rawResult.keyDates
    .map((item) => {
      const matched = resolveDoc(item.documentId, item.filename);
      if (!matched) return null;
      return {
        ...item,
        documentId: matched.id,
        filename: matched.filename,
        pageNumber: matched.pageCount ? item.pageNumber : null,
      };
    })
    .filter((d): d is NonNullable<typeof d> => d !== null);

  const sanitizedFinancials = rawResult.financialInformation
    .map((item) => {
      const matched = resolveDoc(item.documentId, item.filename);
      if (!matched) return null;
      return {
        ...item,
        documentId: matched.id,
        filename: matched.filename,
        pageNumber: matched.pageCount ? item.pageNumber : null,
      };
    })
    .filter((f): f is NonNullable<typeof f> => f !== null);

  return AnalysisResultSchema.parse({
    summary: rawResult.summary,
    keyFindings: sanitizedKeyFindings,
    comparisons: sanitizedComparisons,
    discrepancies: sanitizedDiscrepancies,
    missingInformation: sanitizedMissing,
    keyDates: sanitizedKeyDates,
    financialInformation: sanitizedFinancials,
    conclusion: rawResult.conclusion,
  });
}

function toAnalysisRecordDto(record: {
  id: string;
  instruction: string;
  provider: string;
  status: string;
  result: unknown;
  errorMessage: string | null;
  createdAt: Date;
  documents: Array<{
    document: {
      id: string;
      filename: string;
      mimeType: string;
      fileSize: number;
      pageCount: number | null;
    };
  }>;
}): AnalysisRecordDto {
  const parsedResult = record.result
    ? AnalysisResultSchema.safeParse(record.result)
    : null;

  return {
    id: record.id,
    instruction: record.instruction,
    provider: record.provider,
    status: record.status,
    result: parsedResult?.success ? parsedResult.data : null,
    errorMessage: record.errorMessage,
    createdAt: record.createdAt.toISOString(),
    documents: record.documents.map((link) => ({
      id: link.document.id,
      filename: link.document.filename,
      mimeType: link.document.mimeType,
      fileSize: link.document.fileSize,
      pageCount: link.document.pageCount,
    })),
  };
}

/**
 * Executes the full multi-document analysis pipeline:
 * 1. Load & validate documents independently
 * 2. Chunk large documents and analyze each document separately
 * 3. Perform cross-document comparison guided by the user's instruction
 * 4. Validate output with Zod and verify document citations
 * 5. Persist Analysis and AnalysisDocument join rows in PostgreSQL
 */
export async function runMultiDocumentAnalysis(
  documentIds: string[],
  instruction: string,
): Promise<AnalysisRecordDto> {
  const uniqueDocIds = Array.from(new Set(documentIds));
  const provider = getLlmProvider();

  const docs = await prisma.document.findMany({
    where: { id: { in: uniqueDocIds } },
    select: {
      id: true,
      filename: true,
      mimeType: true,
      extractedText: true,
      pageCount: true,
      processingStatus: true,
    },
  });

  if (docs.length !== uniqueDocIds.length) {
    const foundIds = new Set(docs.map((d) => d.id));
    const missingIds = uniqueDocIds.filter((id) => !foundIds.has(id));
    throw new AppError(
      `Some selected documents were not found: ${missingIds.join(", ")}`,
      404,
      "DOCUMENTS_NOT_FOUND",
    );
  }

  const failedDocs = docs.filter(
    (d) => d.processingStatus !== "PROCESSED" || !d.extractedText.trim(),
  );
  if (failedDocs.length > 0) {
    throw new AppError(
      `Cannot analyze failed or empty documents: ${failedDocs.map((d) => d.filename).join(", ")}. Please remove them before running analysis.`,
      400,
      "INVALID_DOCUMENT_STATUS",
    );
  }

  const loadedDocs: LoadedDocument[] = docs.map((d) => ({
    id: d.id,
    filename: d.filename,
    mimeType: d.mimeType,
    extractedText: d.extractedText,
    pageCount: d.pageCount,
  }));

  const docsById = new Map<string, LoadedDocument>(
    loadedDocs.map((d) => [d.id, d]),
  );

  // Stage 1: Analyze each document independently (preserving document IDs & boundaries)
  const perDocumentDigests = await mapWithConcurrency(loadedDocs, 2, (doc) =>
    analyzeSingleDocument(doc, instruction),
  );

  const optimizedDigests = perDocumentDigests.map((doc) => ({
  ...doc,
  summaries: doc.summaries.slice(0, 10),
  extractedFacts: doc.extractedFacts.slice(0, 40),
  keyDates: doc.keyDates.slice(0, 20),
  financialItems: doc.financialItems.slice(0, 20),
  notableGaps: doc.notableGaps.slice(0, 20),
}));

  // Stage 2: Cross-document comparison & instruction synthesis
  const comparisonSystemPrompt = [
    "You are a Senior Multi-Document Intelligence Analyst.",
    "You receive independent structured extractions from multiple documents (each tagged with its exact documentId and filename) plus a user analysis instruction.",
    "Produce a comprehensive, strictly grounded cross-document analysis.",
    "",
    "CRITICAL ACCURACY & GROUNDING RULES:",
    "1. Every keyFinding MUST reference at least one supporting document in `sourceDocuments` using the EXACT `documentId` and `filename` provided.",
    "2. Include `pageNumber` whenever available from the extracted facts; use `null` if page numbers are not applicable (e.g., TXT/CSV).",
    "3. NEVER invent evidence, quotes, numbers, dates, or source references.",
    "4. Clearly distinguish directly extracted facts (`isInterpretation: false`) from AI-generated interpretations/syntheses (`isInterpretation: true`).",
    "5. If information is missing or unavailable in one or more documents, explicitly list it under `missingInformation`.",
    '6. NEVER treat missing information as a confirmed discrepancy. Only report an item in `discrepancies` (or status `"mismatch"`) when two or more documents actively state conflicting values or claims.',
    "7. Tailor the focus, comparisons, and conclusion directly to the user instruction.",
    "- Use null for unavailable page numbers.",
    "- Use empty arrays when no matching information exists.",
    "- Never invent document IDs, filenames, evidence, or financial values.",
    "- Only reference documents included in the supplied document list.",
    "- Return complete, valid JSON.",
  ].join("\n");

  const comparisonUserPrompt = [
    `USER ANALYSIS INSTRUCTION:`,
    instruction,
    "",
    `AVAILABLE DOCUMENTS (${loadedDocs.length}):`,
    ...loadedDocs.map(
      (d) =>
        `- documentId: "${d.id}" | filename: "${d.filename}" | type: ${d.mimeType} | pages: ${d.pageCount ?? "N/A"}`,
    ),
    "",
    `INDEPENDENT PER-DOCUMENT EXTRACTIONS (JSON):`,
    JSON.stringify(optimizedDigests, null, 2),
  ].join("\n");

  const rawComparisonResult = await invokeStructuredWithSchema(
    provider,
    AnalysisResultSchema,
    comparisonSystemPrompt,
    comparisonUserPrompt,
    FINAL_ANALYSIS_JSON_HINT,
  );

  const verifiedResult = sanitizeAndVerifyResult(rawComparisonResult, docsById);

  const createdAnalysis = await prisma.analysis.create({
    data: {
      instruction,
      provider: provider.provider,
      status: "COMPLETED",
      result: verifiedResult as unknown as Prisma.InputJsonValue,
      documents: {
        create: loadedDocs.map((doc) => ({
          documentId: doc.id,
        })),
      },
    },
    include: {
      documents: {
        include: {
          document: {
            select: {
              id: true,
              filename: true,
              mimeType: true,
              fileSize: true,
              pageCount: true,
            },
          },
        },
      },
    },
  });

  return toAnalysisRecordDto(createdAnalysis);
}

export async function listAnalyses(): Promise<AnalysisRecordDto[]> {
  const analyses = await prisma.analysis.findMany({
    orderBy: { createdAt: "desc" },
    take: 25,
    include: {
      documents: {
        include: {
          document: {
            select: {
              id: true,
              filename: true,
              mimeType: true,
              fileSize: true,
              pageCount: true,
            },
          },
        },
      },
    },
  });

  return analyses.map(toAnalysisRecordDto);
}

export async function getAnalysisById(id: string): Promise<AnalysisRecordDto> {
  const analysis = await prisma.analysis.findUnique({
    where: { id },
    include: {
      documents: {
        include: {
          document: {
            select: {
              id: true,
              filename: true,
              mimeType: true,
              fileSize: true,
              pageCount: true,
            },
          },
        },
      },
    },
  });

  if (!analysis) {
    throw new AppError(
      `Analysis "${id}" was not found.`,
      404,
      "ANALYSIS_NOT_FOUND",
    );
  }

  return toAnalysisRecordDto(analysis);
}
