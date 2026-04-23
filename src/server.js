import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import pinoHttp from 'pino-http';
import { connectMongo } from './config/db.js';
import { logger } from './config/logger.js';
import { rawBodySaver } from './middleware/rawBody.js';
import { errorHandler } from './middleware/error.js';
import webhookRouter from './webhooks/index.js';
import authRouter from './routes/auth.js';
import adminRouter from './routes/admin.js';
import publicReviewRouter from './routes/publicReview.js';
import widgetRouter from './routes/widget.js';
import { startWorkers } from './jobs/worker.js';

const app = express();

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: true, credentials: true }));
app.use(pinoHttp({ logger }));

// Webhooks need the raw body for HMAC verification â register BEFORE json parser.
app.use('/webhooks', express.raw({ type: 'application/json', verify: rawBodySaver }), webhookRouter);

app.use(express.json({ limit: '2mb' }));

app.get('/healthz', (_req, res) => res.json({ ok: true }));

app.use('/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api/reviews', publicReviewRouter);
app.use('/api/widget', widgetRouter);
app.use(errorHandler);

const port = process.env.PORT || 4000;
await connectMongo();
if (process.env.RUN_WORKER_INLINE === '1') startWorkers();
app.listen(port, () => logger.info({ port }, 'api up'));
