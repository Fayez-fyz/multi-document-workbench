import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, FileStack, X } from 'lucide-react';
import { AnalysisResultsCard } from './components/AnalysisResultsCard';
import { DocumentListCard } from './components/DocumentListCard';
import { DocumentUploadCard } from './components/DocumentUploadCard';
import { InstructionCard } from './components/InstructionCard';
import {
  deleteDocument,
  extractApiErrorMessage,
  fetchAnalyses,
  fetchDocuments,
  fetchHealth,
  runAnalysis,
  uploadDocuments,
} from './services/api';
import { AnalysisRecord, DocumentItem, HealthStatus } from './types/api';

const DEFAULT_INSTRUCTION =
  'Compare key facts, financial figures, and dates across all selected documents. Identify confirmed discrepancies separately from missing information, and cite document names and page numbers.';

export function App(): React.ReactElement {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [instruction, setInstruction] = useState<string>(DEFAULT_INSTRUCTION);

  const [recentAnalyses, setRecentAnalyses] = useState<AnalysisRecord[]>([]);
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisRecord | null>(null);

  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadInitialData = useCallback(async () => {
    setIsInitialLoading(true);
    try {
      const [healthData, docsData, analysesData] = await Promise.all([
        fetchHealth().catch(() => null),
        fetchDocuments(),
        fetchAnalyses(),
      ]);

      setHealth(healthData);
      setDocuments(docsData);
      setSelectedDocumentIds(
        docsData
          .filter((d) => d.processingStatus === 'PROCESSED')
          .map((d) => d.id)
      );
      setRecentAnalyses(analysesData);
      if (analysesData.length > 0) {
        setCurrentAnalysis(analysesData[0] ?? null);
      }
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error));
    } finally {
      setIsInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const handleUploadFiles = async (files: File[]) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsUploading(true);

    try {
      const response = await uploadDocuments(files);
      const newlyUploaded = response.documents;

      setDocuments((prev) => [...newlyUploaded, ...prev]);

      const newlyProcessedIds = newlyUploaded
        .filter((d) => d.processingStatus === 'PROCESSED')
        .map((d) => d.id);

      setSelectedDocumentIds((prev) =>
        Array.from(new Set([...prev, ...newlyProcessedIds]))
      );

      if (response.summary.failed > 0 && response.summary.processed > 0) {
        setSuccessMessage(
          `Uploaded ${response.summary.processed} document(s) successfully; ${response.summary.failed} failed processing (see details below).`
        );
      } else if (response.summary.failed > 0 && response.summary.processed === 0) {
        setErrorMessage(
          `All ${response.summary.failed} uploaded file(s) failed text extraction. Check the status details below.`
        );
      } else {
        setSuccessMessage(
          `Uploaded and extracted ${response.summary.processed} document(s).`
        );
      }
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error));
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setDeletingId(id);

    try {
      await deleteDocument(id);
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      setSelectedDocumentIds((prev) => prev.filter((docId) => docId !== id));
      setSuccessMessage('Document removed.');
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error));
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedDocumentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllProcessed = () => {
    setSelectedDocumentIds(
      documents
        .filter((d) => d.processingStatus === 'PROCESSED')
        .map((d) => d.id)
    );
  };

  const handleClearSelection = () => {
    setSelectedDocumentIds([]);
  };

  const handleAnalyze = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (selectedDocumentIds.length === 0) {
      setErrorMessage('Please select at least one processed document to analyze.');
      return;
    }

    if (instruction.trim().length < 3) {
      setErrorMessage('Please enter analysis instructions before running analysis.');
      return;
    }

    setIsAnalyzing(true);
    try {
      const created = await runAnalysis(selectedDocumentIds, instruction.trim());
      setCurrentAnalysis(created);
      setRecentAnalyses((prev) => [
        created,
        ...prev.filter((item) => item.id !== created.id),
      ]);
      setSuccessMessage('Multi-document analysis completed and saved.');
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectSavedAnalysis = (analysisId: string) => {
    const found = recentAnalyses.find((item) => item.id === analysisId);
    if (found) {
      setCurrentAnalysis(found);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <FileStack className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                Multi-Document Intelligence Workbench
              </h1>
              <p className="text-xs text-slate-500">
                Upload PDF, TXT, or CSV documents for grounded cross-document AI analysis
              </p>
            </div>
          </div>

          {health && (
            <div className="flex items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
                  health.database === 'connected'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    health.database === 'connected' ? 'bg-emerald-600' : 'bg-rose-600'
                  }`}
                />
                DB: {health.database}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
                  health.aiProvider.configured
                    ? 'border-slate-200 bg-slate-100 text-slate-700'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                AI: {health.aiProvider.provider.toUpperCase()} (
                {health.aiProvider.configured ? health.aiProvider.modelName : 'API key missing'})
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Main Single-Page Dashboard */}
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Feedback Banners */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error"
              className="rounded p-0.5 text-rose-600 hover:bg-rose-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              aria-label="Dismiss notice"
              className="rounded p-0.5 text-emerald-600 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {isInitialLoading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
            Loading workbench state...
          </div>
        ) : (
          <>
            {/* Top Grid: Upload & Documents | Analysis Instructions */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-6">
                <DocumentUploadCard
                  isUploading={isUploading}
                  onUploadFiles={handleUploadFiles}
                />
                <DocumentListCard
                  documents={documents}
                  selectedDocumentIds={selectedDocumentIds}
                  deletingId={deletingId}
                  onToggleSelect={handleToggleSelect}
                  onSelectAllProcessed={handleSelectAllProcessed}
                  onClearSelection={handleClearSelection}
                  onDeleteDocument={handleDeleteDocument}
                />
              </div>

              <div className="lg:col-span-6">
                <InstructionCard
                  instruction={instruction}
                  selectedCount={selectedDocumentIds.length}
                  isAnalyzing={isAnalyzing}
                  onChangeInstruction={setInstruction}
                  onAnalyze={handleAnalyze}
                />
              </div>
            </div>

            {/* Full-Width Results Section */}
            <AnalysisResultsCard
              analysis={currentAnalysis}
              recentAnalyses={recentAnalyses}
              isAnalyzing={isAnalyzing}
              onSelectAnalysis={handleSelectSavedAnalysis}
            />
          </>
        )}
      </main>
    </div>
  );
}

export default App;
