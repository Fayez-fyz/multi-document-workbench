import { z } from 'zod';

export const CreateAnalysisRequestSchema = z.object({
  documentIds: z
    .array(z.string().trim().min(1, 'Document ID cannot be empty'))
    .min(1, 'Select at least one processed document to analyze')
    .max(20, 'Maximum 20 documents can be analyzed in a single request'),
  instruction: z
    .string()
    .trim()
    .min(3, 'Please enter an analysis instruction (at least 3 characters)')
    .max(4000, 'Analysis instruction must be 4000 characters or fewer'),
});

export type CreateAnalysisRequest = z.infer<typeof CreateAnalysisRequestSchema>;

// Intermediate schema for independent per-document / per-chunk extraction
export const DocumentChunkExtractionSchema = z.object({
  documentSummary: z
    .string()
    .describe('Concise factual summary of what is covered in this document segment.'),
  extractedFacts: z
    .array(
      z.object({
        topic: z.string().describe('Short label for the fact or topic'),
        fact: z.string().describe('Direct factual statement extracted from the text'),
        category: z
          .string()
          .describe('Category such as financial, legal, operational, timeline, general'),
        pageNumber: z
          .number()
          .int()
          .positive()
          .nullable()
          .describe('Page number where found if available, otherwise null'),
        evidence: z
          .string()
          .describe('Short verbatim quote from the text supporting this fact'),
      })
    )
    .default([]),
  keyDates: z
    .array(
      z.object({
        date: z.string(),
        event: z.string(),
        pageNumber: z.number().int().positive().nullable(),
        evidence: z.string(),
      })
    )
    .default([]),
  financialItems: z
    .array(
      z.object({
        label: z.string(),
        value: z.string(),
        currencyOrUnit: z.string().nullable(),
        context: z.string(),
        pageNumber: z.number().int().positive().nullable(),
        evidence: z.string(),
      })
    )
    .default([]),
  notableGapsInSegment: z
    .array(z.string())
    .default([])
    .describe('Items explicitly marked TBD, N/A, redacted, or missing in this text.'),
});

export type DocumentChunkExtraction = z.infer<typeof DocumentChunkExtractionSchema>;

// Final structured output schema matching Section 5 specification
export const SourceReferenceSchema = z.object({
  documentId: z.string().min(1),
  filename: z.string().min(1),
  pageNumber: z.number().int().positive().nullable().default(null),
  evidence: z.string().min(1),
});

export const KeyFindingSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  isInterpretation: z
    .boolean()
    .default(false)
    .describe(
      'false if directly stating extracted facts from documents; true if AI-generated interpretation or synthesis'
    ),
  sourceDocuments: z.array(SourceReferenceSchema).min(1),
  confidence: z.enum(['high', 'medium', 'low']),
});

export const ComparisonValueSchema = z.object({
  documentId: z.string().min(1),
  filename: z.string().min(1),
  value: z.string(),
  pageNumber: z.number().int().positive().nullable().default(null),
});

export const ComparisonItemSchema = z.object({
  field: z.string().min(1),
  values: z.array(ComparisonValueSchema),
  status: z.enum(['match', 'mismatch', 'partial', 'not_found']),
  explanation: z.string().min(1),
});

export const DiscrepancyItemSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  severity: z.enum(['high', 'medium', 'low']),
  involvedDocuments: z.array(
    z.object({
      documentId: z.string().min(1),
      filename: z.string().min(1),
      pageNumber: z.number().int().positive().nullable().default(null),
      claim: z.string().min(1),
    })
  ),
});

export const MissingInformationItemSchema = z.object({
  topic: z.string().min(1),
  description: z.string().min(1),
  missingFromDocuments: z.array(
    z.object({
      documentId: z.string().min(1),
      filename: z.string().min(1),
    })
  ),
  impact: z.string().min(1),
});

export const KeyDateItemSchema = z.object({
  date: z.string().min(1),
  event: z.string().min(1),
  documentId: z.string().min(1),
  filename: z.string().min(1),
  pageNumber: z.number().int().positive().nullable().default(null),
  evidence: z.string().min(1),
});

export const FinancialInformationItemSchema = z.object({
  label: z.string().min(1),
  value: z.string().min(1),
  currencyOrUnit: z.string().nullable().default(null),
  context: z.string().min(1),
  documentId: z.string().min(1),
  filename: z.string().min(1),
  pageNumber: z.number().int().positive().nullable().default(null),
  evidence: z.string().min(1),
});

export const AnalysisResultSchema = z.object({
  summary: z.string().min(1),
  keyFindings: z.array(KeyFindingSchema).default([]),
  comparisons: z.array(ComparisonItemSchema).default([]),
  discrepancies: z.array(DiscrepancyItemSchema).default([]),
  missingInformation: z.array(MissingInformationItemSchema).default([]),
  keyDates: z.array(KeyDateItemSchema).default([]),
  financialInformation: z.array(FinancialInformationItemSchema).default([]),
  conclusion: z.string().min(1),
});

export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;
