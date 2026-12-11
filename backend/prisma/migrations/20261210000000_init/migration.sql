-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "extractedText" TEXT NOT NULL,
    "pageCount" INTEGER,
    "processingStatus" TEXT NOT NULL DEFAULT 'PROCESSED',
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Analysis" (
    "id" TEXT NOT NULL,
    "instruction" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "result" JSONB,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Analysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalysisDocument" (
    "id" TEXT NOT NULL,
    "analysisId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,

    CONSTRAINT "AnalysisDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Document_createdAt_idx" ON "Document"("createdAt");

-- CreateIndex
CREATE INDEX "Analysis_createdAt_idx" ON "Analysis"("createdAt");

-- CreateIndex
CREATE INDEX "AnalysisDocument_analysisId_idx" ON "AnalysisDocument"("analysisId");

-- CreateIndex
CREATE INDEX "AnalysisDocument_documentId_idx" ON "AnalysisDocument"("documentId");

-- CreateIndex
CREATE UNIQUE INDEX "AnalysisDocument_analysisId_documentId_key" ON "AnalysisDocument"("analysisId", "documentId");

-- AddForeignKey
ALTER TABLE "AnalysisDocument" ADD CONSTRAINT "AnalysisDocument_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "Analysis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalysisDocument" ADD CONSTRAINT "AnalysisDocument_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;
