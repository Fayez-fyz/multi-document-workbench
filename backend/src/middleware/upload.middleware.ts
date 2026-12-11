import multer from 'multer';
import { env } from '../config/env';
import { AppError } from '../utils/appError';
import { resolveSupportedFormat, SUPPORTED_EXTENSIONS } from '../validators/document.validator';

const maxFileSizeBytes = env.MAX_FILE_SIZE_MB * 1024 * 1024;

export const uploadDocumentsMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxFileSizeBytes,
    files: env.MAX_FILES_PER_UPLOAD,
  },
  fileFilter: (_req, file, callback) => {
    const format = resolveSupportedFormat(file.originalname, file.mimetype);
    if (!format) {
      callback(
        new AppError(
          `Unsupported file type for "${file.originalname}". Allowed formats: ${SUPPORTED_EXTENSIONS.join(', ')}.`,
          400,
          'UNSUPPORTED_FILE_TYPE'
        )
      );
      return;
    }
    callback(null, true);
  },
});
