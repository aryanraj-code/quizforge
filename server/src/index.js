import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { connectDB, disconnectDB, getDBStatus } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import supportRoutes from './routes/supportRoutes.js';

function getAllowedOrigins() {
  const raw = process.env.CLIENT_URL || 'http://localhost:5173';
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors({
      origin(origin, callback) {
        // Allow requests with no origin (Render health checks, curl, server-to-server)
        if (!origin) {
          return callback(null, true);
        }
        const normalized = origin.trim().replace(/\/+$/, '');
        if (allowedOrigins.includes(normalized) || allowedOrigins.includes('*')) {
          return callback(null, true);
        }
        const err = new Error(`CORS blocked request from origin: ${origin}`);
        err.statusCode = 403;
        return callback(err);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '3mb' }));
  app.use(express.urlencoded({ extended: true, limit: '3mb' }));

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'quizforge-server',
      database: getDBStatus(),
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here'
      ),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/quizzes', quizRoutes);
  app.use('/api/support', supportRoutes);

  app.use('/api', (req, res) => {
    res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found.` });
  });

  // Centralized error-handling middleware (Multer errors, validation errors, etc.)
  app.use((err, req, res, _next) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          error: 'File exceeds the 5 MB size limit. Please upload a smaller document.',
        });
      }
      return res.status(400).json({
        error: `Upload error: ${err.message}`,
      });
    }

    const statusCode = err.statusCode || err.status || 500;
    const message =
      statusCode >= 500 && process.env.NODE_ENV === 'production'
        ? 'An unexpected server error occurred.'
        : err.message || 'Internal server error.';

    if (statusCode >= 500) {
      console.error('[QuizForge Error]', err);
    }

    return res.status(statusCode).json({ error: message });
  });

  return app;
}

const app = createApp();
const PORT = parseInt(process.env.PORT || '5000', 10);

async function startServer() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');
  } catch (err) {
    console.warn('MongoDB connection warning:', err.message);
    console.warn('Server started, but database operations require a valid MONGODB_URI.');
  }

  const server = app.listen(PORT, () => {
    console.log(`QuizForge API server running on http://localhost:${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

const isDirectRun =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (isDirectRun) {
  startServer();
}

export default app;
