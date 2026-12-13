import path from 'path';
import multer from 'multer';

export const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md']);

const ALLOWED_MIMETYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'text/x-markdown',
  'application/octet-stream', // Fallback sent by some browsers for .md or .docx
]);

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    const err = new Error(
      `Unsupported file type "${ext || 'unknown'}". Only .pdf, .docx, .txt, and .md files are allowed.`
    );
    err.statusCode = 400;
    return cb(err, false);
  }

  if (file.mimetype && !ALLOWED_MIMETYPES.has(file.mimetype)) {
    const err = new Error(
      `Unsupported MIME type "${file.mimetype}". Only .pdf, .docx, .txt, and .md files are allowed.`
    );
    err.statusCode = 400;
    return cb(err, false);
  }

  cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
});

/**
 * Accepts either multipart/form-data (with a single "file" field)
 * or application/json bodies, forwarding any Multer/validation errors to Express error middleware.
 */
export function handleStudyUpload(req, res, next) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }

  const singleUpload = upload.single('file');
  singleUpload(req, res, (err) => {
    if (err) {
      return next(err);
    }
    return next();
  });
}

export default upload;
