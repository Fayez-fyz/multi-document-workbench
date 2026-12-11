import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Copy,
  DollarSign,
  FileSearch,
  HelpCircle,
  Loader2,
  Scale,
} from 'lucide-react';
import { AnalysisRecord } from '../types/api';
import {
  formatAnalysisForClipboard,
  formatTimestamp,
} from '../utils/formatters';

interface AnalysisResultsCardProps {
  analysis: AnalysisRecord | null;
  recentAnalyses: AnalysisRecord[];
  isAnalyzing: boolean;
  onSelectAnalysis: (analysisId: string) => void;
}

const CONFIDENCE_STYLES: Record<string, string> = {
  high: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  low: 'bg-slate-100 text-slate-700 border-slate-200',
};

const COMPARISON_STATUS_STYLES: Record<string, string> = {
  match: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  mismatch: 'bg-rose-50 text-rose-700 border-rose-200',
  partial: 'bg-amber-50 text-amber-700 border-amber-200',
  not_found: 'bg-slate-100 text-slate-600 border-slate-200',
};

const SEVERITY_STYLES: Record<string, string> = {
  high: 'bg-rose-50 text-rose-700 border-rose-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  low: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const AnalysisResultsCard: React.FC<AnalysisResultsCardProps> = ({
  analysis,
  recentAnalyses,
  isAnalyzing,
  onSelectAnalysis,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopyResults = async () => {
    if (!analysis) return;
    const text = formatAnalysisForClipboard(analysis);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for environments where navigator.clipboard is restricted
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const result = analysis?.result ?? null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      {/* Header Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Analysis Results</h2>
          {analysis ? (
            <p className="text-xs text-slate-500">
              Generated {formatTimestamp(analysis.createdAt)} &bull; Provider:{' '}
              <span className="font-medium uppercase text-slate-700">
                {analysis.provider}
              </span>{' '}
              &bull; {analysis.documents.length}{' '}
              {analysis.documents.length === 1 ? 'document' : 'documents'}
            </p>
          ) : (
            <p className="text-xs text-slate-500">
              Structured multi-document intelligence output will appear here.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {recentAnalyses.length > 0 && (
            <select
              value={analysis?.id ?? ''}
              onChange={(e) => {
                if (e.target.value) {
                  onSelectAnalysis(e.target.value);
                }
              }}
              aria-label="Select saved analysis"
              className="max-w-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              {recentAnalyses.map((item) => (
                <option key={item.id} value={item.id}>
                  {formatTimestamp(item.createdAt)} — {item.instruction.slice(0, 42)}
                  {item.instruction.length > 42 ? '...' : ''}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={!result || isAnalyzing}
            onClick={() => void handleCopyResults()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Results
              </>
            )}
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isAnalyzing && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-6 py-14 text-center">
          <Loader2 className="mb-3 h-8 w-8 animate-spin text-blue-600" />
          <p className="text-sm font-semibold text-slate-800">
            Running multi-document LangChain analysis...
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Splitting large documents into chunks, analyzing each document independently,
            and performing grounded cross-document comparison.
          </p>
        </div>
      )}

      {/* Empty State */}
      {!isAnalyzing && !result && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-6 py-14 text-center">
          <FileSearch className="mb-2.5 h-8 w-8 text-slate-400" />
          <p className="text-sm font-medium text-slate-700">No analysis generated yet</p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Upload your documents, verify they are marked PROCESSED, enter an analysis
            instruction, and click <span className="font-medium">Analyze Documents</span>.
          </p>
        </div>
      )}

      {/* Structured Output */}
      {!isAnalyzing && result && (
        <div className="space-y-6">
          {/* Instruction & Analyzed Docs Banner */}
          {analysis && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Analysis Instruction
              </p>
              <p className="mt-1 text-sm text-slate-800">{analysis.instruction}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {analysis.documents.map((doc) => (
                  <span
                    key={doc.id}
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-700"
                  >
                    {doc.filename}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Consolidated Summary */}
          <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Consolidated Summary
            </h3>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {result.summary}
            </p>
          </div>

          {/* Key Findings */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-slate-900">
              Key Findings ({result.keyFindings.length})
            </h3>

            {result.keyFindings.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                No specific key findings were returned for this instruction.
              </p>
            ) : (
              <div className="space-y-3">
                {result.keyFindings.map((finding, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-white p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="text-sm font-semibold text-slate-900">
                        {finding.title}
                      </h4>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-700">
                          {finding.category}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                            finding.isInterpretation
                              ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                              : 'border-teal-200 bg-teal-50 text-teal-700'
                          }`}
                        >
                          {finding.isInterpretation
                            ? 'AI Interpretation'
                            : 'Extracted Fact'}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium capitalize ${
                            CONFIDENCE_STYLES[finding.confidence] ??
                            CONFIDENCE_STYLES.low
                          }`}
                        >
                          {finding.confidence} confidence
                        </span>
                      </div>
                    </div>

                    <p className="mt-2 text-sm text-slate-700">{finding.description}</p>

                    <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Source Evidence
                      </p>
                      {finding.sourceDocuments.map((src, sIdx) => (
                        <div
                          key={sIdx}
                          className="rounded bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
                        >
                          <span className="font-semibold text-slate-900">
                            {src.filename}
                          </span>
                          {src.pageNumber !== null && (
                            <span className="ml-1.5 text-slate-500">
                              (Page {src.pageNumber})
                            </span>
                          )}
                          <span className="mx-1.5 text-slate-400">&mdash;</span>
                          <span className="italic text-slate-600">
                            &ldquo;{src.evidence}&rdquo;
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Comparison Table */}
          <div>
            <div className="mb-3 flex items-center gap-2">
              <Scale className="h-4 w-4 text-slate-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Cross-Document Comparison ({result.comparisons.length})
              </h3>
            </div>

            {result.comparisons.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                No cross-document comparison items were generated.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">Field</th>
                      <th className="px-3.5 py-2.5 font-semibold">Document Values</th>
                      <th className="px-3.5 py-2.5 font-semibold">Status</th>
                      <th className="px-3.5 py-2.5 font-semibold">Explanation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {result.comparisons.map((comp, idx) => (
                      <tr key={idx} className="align-top">
                        <td className="px-3.5 py-3 font-medium text-slate-900">
                          {comp.field}
                        </td>
                        <td className="px-3.5 py-3">
                          <ul className="space-y-1">
                            {comp.values.map((val, vIdx) => (
                              <li key={vIdx} className="text-slate-700">
                                <span className="font-medium text-slate-900">
                                  {val.filename}
                                  {val.pageNumber !== null ? ` (p.${val.pageNumber})` : ''}
                                  :
                                </span>{' '}
                                {val.value}
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 text-[11px] font-medium uppercase ${
                              COMPARISON_STATUS_STYLES[comp.status] ??
                              COMPARISON_STATUS_STYLES.not_found
                            }`}
                          >
                            {comp.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-slate-600">
                          {comp.explanation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Discrepancies & Missing Information Grid */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Discrepancies */}
            <div className="rounded-lg border border-slate-200 p-4">
              <div className="mb-3 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Confirmed Discrepancies ({result.discrepancies.length})
                </h3>
              </div>

              {result.discrepancies.length === 0 ? (
                <p className="rounded bg-slate-50 p-3 text-xs text-slate-500">
                  No confirmed discrepancies were found between the analyzed documents.
                </p>
              ) : (
                <div className="space-y-3">
                  {result.discrepancies.map((disc, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-slate-900">
                          {disc.title}
                        </h4>
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            SEVERITY_STYLES[disc.severity] ?? SEVERITY_STYLES.low
                          }`}
                        >
                          {disc.severity}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-700">
                        {disc.description}
                      </p>
                      {disc.involvedDocuments.length > 0 && (
                        <ul className="mt-2 space-y-1 border-t border-slate-200 pt-2 text-xs text-slate-600">
                          {disc.involvedDocuments.map((inv, iIdx) => (
                            <li key={iIdx}>
                              <span className="font-medium text-slate-800">
                                {inv.filename}
                                {inv.pageNumber !== null ? ` (p.${inv.pageNumber})` : ''}
                                :
                              </span>{' '}
                              {inv.claim}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Missing Information */}
            <div className="rounded-lg border border-slate-200 p-4">
              <div className="mb-3 flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-amber-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Missing / Unavailable Information ({result.missingInformation.length})
                </h3>
              </div>

              {result.missingInformation.length === 0 ? (
                <p className="rounded bg-slate-50 p-3 text-xs text-slate-500">
                  No missing information gaps were flagged.
                </p>
              ) : (
                <div className="space-y-3">
                  {result.missingInformation.map((miss, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <h4 className="text-xs font-semibold text-slate-900">
                        {miss.topic}
                      </h4>
                      <p className="mt-1 text-xs text-slate-700">{miss.description}</p>
                      {miss.missingFromDocuments.length > 0 && (
                        <p className="mt-1.5 text-xs text-slate-600">
                          <span className="font-medium text-slate-800">
                            Missing from:
                          </span>{' '}
                          {miss.missingFromDocuments.map((d) => d.filename).join(', ')}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-500">
                        <span className="font-medium">Impact:</span> {miss.impact}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Key Dates & Financial Information */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Key Dates */}
            <div className="rounded-lg border border-slate-200 p-4">
              <div className="mb-3 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Key Dates ({result.keyDates.length})
                </h3>
              </div>

              {result.keyDates.length === 0 ? (
                <p className="rounded bg-slate-50 p-3 text-xs text-slate-500">
                  No key dates extracted.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {result.keyDates.map((item, idx) => (
                    <li
                      key={idx}
                      className="rounded-md border border-slate-200 bg-slate-50/60 p-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {item.date}
                        </span>
                        <span className="text-slate-500">
                          {item.filename}
                          {item.pageNumber !== null ? ` (p.${item.pageNumber})` : ''}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700">{item.event}</p>
                      <p className="mt-1 italic text-slate-500">
                        &ldquo;{item.evidence}&rdquo;
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Financial Information */}
            <div className="rounded-lg border border-slate-200 p-4">
              <div className="mb-3 flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-emerald-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Financial Information ({result.financialInformation.length})
                </h3>
              </div>

              {result.financialInformation.length === 0 ? (
                <p className="rounded bg-slate-50 p-3 text-xs text-slate-500">
                  No financial figures extracted.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {result.financialInformation.map((fin, idx) => (
                    <li
                      key={idx}
                      className="rounded-md border border-slate-200 bg-slate-50/60 p-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {fin.label}:{' '}
                          <span className="text-emerald-700">
                            {fin.value}
                            {fin.currencyOrUnit ? ` ${fin.currencyOrUnit}` : ''}
                          </span>
                        </span>
                        <span className="text-slate-500">
                          {fin.filename}
                          {fin.pageNumber !== null ? ` (p.${fin.pageNumber})` : ''}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700">{fin.context}</p>
                      <p className="mt-1 italic text-slate-500">
                        &ldquo;{fin.evidence}&rdquo;
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Overall Conclusion */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Overall Conclusion
            </h3>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {result.conclusion}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
