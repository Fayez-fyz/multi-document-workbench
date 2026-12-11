import React from 'react';
import { Loader2, Sparkles } from 'lucide-react';

interface InstructionCardProps {
  instruction: string;
  selectedCount: number;
  isAnalyzing: boolean;
  onChangeInstruction: (value: string) => void;
  onAnalyze: () => Promise<void>;
}

const SAMPLE_INSTRUCTIONS = [
  'Compare financial figures, highlight discrepancies, and identify any missing information across the documents.',
  'Extract key dates, obligations, and summarize similarities and differences between each document.',
  'Audit all metrics across documents and separate confirmed mismatches from unavailable data.',
];

export const InstructionCard: React.FC<InstructionCardProps> = ({
  instruction,
  selectedCount,
  isAnalyzing,
  onChangeInstruction,
  onAnalyze,
}) => {
  const canAnalyze =
    !isAnalyzing && selectedCount > 0 && instruction.trim().length >= 3;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Analysis Instructions
          </h2>
          <p className="text-xs text-slate-500">
            Specify what you want the AI workbench to compare, verify, or extract.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
          {selectedCount} {selectedCount === 1 ? 'document' : 'documents'} selected
        </span>
      </div>

      <textarea
        rows={4}
        value={instruction}
        disabled={isAnalyzing}
        onChange={(e) => onChangeInstruction(e.target.value)}
        placeholder="e.g., Compare revenue, contract dates, and payment terms across all uploaded documents. Flag any discrepancies and list missing details."
        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50 disabled:text-slate-500"
      />

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-medium text-slate-500">Quick prompts:</span>
        {SAMPLE_INSTRUCTIONS.map((sample, idx) => (
          <button
            key={idx}
            type="button"
            disabled={isAnalyzing}
            onClick={() => onChangeInstruction(sample)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600 hover:border-slate-300 hover:bg-slate-100 disabled:opacity-50"
          >
            Preset {idx + 1}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          Documents are chunked and analyzed individually before cross-document comparison.
        </p>

        <button
          type="button"
          disabled={!canAnalyze}
          onClick={() => void onAnalyze()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing Documents...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Analyze Documents
            </>
          )}
        </button>
      </div>
    </section>
  );
};
