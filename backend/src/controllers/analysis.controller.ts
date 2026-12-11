import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  getAnalysisById,
  listAnalyses,
  runMultiDocumentAnalysis,
} from '../services/analysis.service';
import { CreateAnalysisRequestSchema } from '../validators/analysis.validator';

const AnalysisIdParamsSchema = z.object({
  id: z.string().trim().min(1, 'Analysis ID is required'),
});

export async function createAnalysisController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const payload = CreateAnalysisRequestSchema.parse(req.body);
    const analysis = await runMultiDocumentAnalysis(
      payload.documentIds,
      payload.instruction
    );

    res.status(201).json({
      success: true,
      data: { analysis },
    });
  } catch (error) {
    next(error);
  }
}

export async function listAnalysesController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const analyses = await listAnalyses();
    res.status(200).json({
      success: true,
      data: { analyses },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAnalysisByIdController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = AnalysisIdParamsSchema.parse(req.params);
    const analysis = await getAnalysisById(id);
    res.status(200).json({
      success: true,
      data: { analysis },
    });
  } catch (error) {
    next(error);
  }
}
