import { Router } from 'express';
import { env } from '../config/env';
import {
  deleteDocumentController,
  listDocumentsController,
  uploadDocumentsController,
} from '../controllers/document.controller';
import { uploadDocumentsMiddleware } from '../middleware/upload.middleware';

export const documentRouter = Router();

documentRouter.post(
  '/upload',
  uploadDocumentsMiddleware.array('files', env.MAX_FILES_PER_UPLOAD),
  uploadDocumentsController
);
documentRouter.get('/', listDocumentsController);
documentRouter.delete('/:id', deleteDocumentController);
