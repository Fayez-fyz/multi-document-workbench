import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Loader2,
  Trash2,
} from 'lucide-react';
import { DocumentItem } from '../types/api';
import { formatFileSize, formatFileTypeLabel } from '../utils/formatters';

interface DocumentListCardProps {
  documents: DocumentItem[];
  selectedDocumentIds: string[];
  deletingId: string | null;
  onToggleSelect: (id: string) => void;
  onSelectAllProcessed: () => void;
  onClearSelection: () => void;
  onDeleteDocument: (id: string) => Promise<void>;
}

export const DocumentListCard: React.FC<DocumentListCardProps> = ({
  documents,
  selectedDocumentIds,
  deletingId,
  onToggleSelect,
  onSelectAllProcessed,
  onClearSelection,
  onDeleteDocument,
}) => {
  const processedDocs = documents.filter((d) => d.processingStatus === 'PROCESSED');
  const selectedSet = new Set(selectedDocumentIds);

  const renderIcon = (mimeType: string, filename: string) => {
    const label = formatFileTypeLabel(mimeType, filename);
    if (label === 'CSV') {
      return <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-600" />;
    }
    if (label === 'PDF') {
      return <FileText className="h-4 w-4 shrink-0 text-rose-600" />;
    }
    return <FileText className="h-4 w-4 shrink-0 text-slate-600" />;
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Uploaded Documents ({documents.length})
          </h2>
          <p className="text-xs text-slate-500">
            Select processed documents to include in the analysis.
          </p>
        </div>

        {processedDocs.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={onSelectAllProcessed}
              className="font-medium text-blue-600 hover:text-blue-700"
            >
              Select all ({processedDocs.length})
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={onClearSelection}
              className="font-medium text-slate-500 hover:text-slate-700"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {documents.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-8 text-center">
          <p className="text-sm font-medium text-slate-700">No documents uploaded yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Upload PDF, TXT, or CSV files above to inspect metadata and run analysis.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
          {documents.map((doc) => {
            const isProcessed = doc.processingStatus === 'PROCESSED';
            const isSelected = selectedSet.has(doc.id);
            const isDeleting = deletingId === doc.id;
            const fileType = formatFileTypeLabel(doc.mimeType, doc.filename);

            return (
              <li
                key={doc.id}
                className={`flex items-start justify-between gap-3 px-3.5 py-3 ${
                  isSelected ? 'bg-blue-50/40' : 'bg-white'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={!isProcessed}
                    onChange={() => onToggleSelect(doc.id)}
                    aria-label={`Select ${doc.filename}`}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {renderIcon(doc.mimeType, doc.filename)}
                      <span
                        className="truncate text-sm font-medium text-slate-900"
                        title={doc.filename}
                      >
                        {doc.filename}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                        {fileType}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatFileSize(doc.fileSize)}
                      </span>
                      {doc.pageCount !== null && (
                        <span className="text-xs text-slate-500">
                          &bull; {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {isProcessed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          PROCESSED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
                          <AlertCircle className="h-3.5 w-3.5" />
                          FAILED
                        </span>
                      )}

                      {isProcessed && (
                        <span className="text-xs text-slate-400">
                          {doc.characterCount.toLocaleString()} chars extracted
                        </span>
                      )}
                    </div>

                    {!isProcessed && doc.errorMessage && (
                      <p className="mt-1.5 text-xs text-rose-600">{doc.errorMessage}</p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void onDeleteDocument(doc.id)}
                  title={`Remove ${doc.filename}`}
                  aria-label={`Remove ${doc.filename}`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isDeleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">Remove</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
