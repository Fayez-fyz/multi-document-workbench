import { Router } from 'express';
import {
  createAnalysisController,
  getAnalysisByIdController,
  listAnalysesController,
} from '../controllers/analysis.controller';

export const analysisRouter = Router();

analysisRouter.post('/', createAnalysisController);
analysisRouter.get('/', listAnalysesController);
analysisRouter.get('/:id', getAnalysisByIdController);
