export interface DocumentItem {
  id: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  pageCount: number | null;
  processingStatus: 'PROCESSED' | 'FAILED' | string;
  errorMessage: string | null;
  characterCount: number;
  createdAt: string;
}

export interface SourceReference {
  documentId: string;
  filename: string;
  pageNumber: number | null;
  evidence: string;
}

export interface KeyFinding {
  title: string;
  description: string;
  category: string;
  isInterpretation: boolean;
  sourceDocuments: SourceReference[];
  confidence: 'high' | 'medium' | 'low';
}

export interface ComparisonValue {
  documentId: string;
  filename: string;
  value: string;
  pageNumber: number | null;
}

export interface ComparisonItem {
  field: string;
  values: ComparisonValue[];
  status: 'match' | 'mismatch' | 'partial' | 'not_found';
  explanation: string;
}

export interface DiscrepancyItem {
  title: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
  involvedDocuments: Array<{
    documentId: string;
    filename: string;
    pageNumber: number | null;
    claim: string;
  }>;
}

export interface MissingInformationItem {
  topic: string;
  description: string;
  missingFromDocuments: Array<{
    documentId: string;
    filename: string;
  }>;
  impact: string;
}

export interface KeyDateItem {
  date: string;
  event: string;
  documentId: string;
  filename: string;
  pageNumber: number | null;
  evidence: string;
}

export interface FinancialInformationItem {
  label: string;
  value: string;
  currencyOrUnit: string | null;
  context: string;
  documentId: string;
  filename: string;
  pageNumber: number | null;
  evidence: string;
}

export interface AnalysisResult {
  summary: string;
  keyFindings: KeyFinding[];
  comparisons: ComparisonItem[];
  discrepancies: DiscrepancyItem[];
  missingInformation: MissingInformationItem[];
  keyDates: KeyDateItem[];
  financialInformation: FinancialInformationItem[];
  conclusion: string;
}

export interface AnalysisRecord {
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

export interface HealthStatus {
  status: 'ok' | 'degraded';
  database: 'connected' | 'disconnected';
  aiProvider: {
    provider: 'gemini' | 'groq';
    modelName: string;
    configured: boolean;
  };
  timestamp: string;
}

export interface UploadDocumentsResponse {
  documents: DocumentItem[];
  summary: {
    total: number;
    processed: number;
    failed: number;
  };
}
