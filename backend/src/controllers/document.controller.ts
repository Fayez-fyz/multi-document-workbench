import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  deleteDocumentById,
  listDocuments,
  processAndStoreDocuments,
} from '../services/document.service';

const DocumentIdParamsSchema = z.object({
  id: z.string().trim().min(1, 'Document ID is required'),
});

export async function uploadDocumentsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const files = Array.isArray(req.files) ? req.files : [];
    const documents = await processAndStoreDocuments(files);
    const processedCount = documents.filter((d) => d.processingStatus === 'PROCESSED').length;
    const failedCount = documents.length - processedCount;

    res.status(201).json({
      success: true,
      data: {
        documents,
        summary: {
          total: documents.length,
          processed: processedCount,
          failed: failedCount,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function listDocumentsController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const documents = await listDocuments();
    res.status(200).json({
      success: true,
      data: { documents },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteDocumentController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = DocumentIdParamsSchema.parse(req.params);
    await deleteDocumentById(id);
    res.status(200).json({
      success: true,
      data: { id, deleted: true },
    });
  } catch (error) {
    next(error);
  }
}
