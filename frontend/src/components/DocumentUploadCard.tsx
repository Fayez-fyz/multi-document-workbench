import React, { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';

interface DocumentUploadCardProps {
  isUploading: boolean;
  onUploadFiles: (files: File[]) => Promise<void>;
}

const ACCEPTED_EXTENSIONS = ['.pdf', '.txt', '.csv'];

export const DocumentUploadCard: React.FC<DocumentUploadCardProps> = ({
  isUploading,
  onUploadFiles,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleSelectedFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || isUploading) return;
    const files = Array.from(fileList);
    await onUploadFiles(files);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isUploading) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    await handleSelectedFiles(event.dataTransfer.files);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Upload Documents</h2>
          <p className="text-xs text-slate-500">
            Supported formats: PDF, TXT, CSV (multiple files supported)
          </p>
        </div>
      </div>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isUploading && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-7 text-center transition-colors ${
          isDragging
            ? 'border-blue-500 bg-blue-50/70'
            : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50'
        } ${isUploading ? 'cursor-not-allowed opacity-70' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_EXTENSIONS.join(',')}
          className="hidden"
          disabled={isUploading}
          onChange={(e) => void handleSelectedFiles(e.target.files)}
        />

        {isUploading ? (
          <>
            <Loader2 className="mb-2 h-7 w-7 animate-spin text-blue-600" />
            <p className="text-sm font-medium text-slate-700">
              Uploading and extracting text...
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Each document is processed independently.
            </p>
          </>
        ) : (
          <>
            <div className="mb-2 rounded-full bg-blue-50 p-2.5 text-blue-600">
              <Upload className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">
              Drag and drop files here, or{' '}
              <span className="text-blue-600 underline">browse</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Synthetic documents only &bull; Up to 10 MB per file
            </p>
          </>
        )}
      </div>
    </section>
  );
};
