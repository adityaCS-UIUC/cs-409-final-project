import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './env';
import { passport } from './auth/passport';
import { attachUser } from './auth/middleware';
import { authRouter, meRouter } from './auth/routes';
import { adminRouter, templatesRouter } from './routes/templates';
import { bannersRouter } from './routes/banners';
import { shareRouter } from './routes/share';
import { assetsRouter } from './routes/assets';
import { HttpError } from './lib/http';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: [env.WEB_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'], credentials: true, exposedHeaders: ['Content-Disposition'] }));
  app.use(express.json({ limit: '3mb' }));
  app.use(cookieParser());
  app.use(passport.initialize());
  app.use(attachUser);

  app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'bannerly-api', time: new Date().toISOString() }));
  app.use('/api/auth', authRouter);
  app.use('/api/me', meRouter);
  app.use('/api/assets', assetsRouter);
  app.use('/api/templates', templatesRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/banners', bannersRouter);
  app.use('/api/share', shareRouter);

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    const e = err as { type?: string; status?: number; message?: string };
    if (e?.type === 'entity.too.large') return res.status(413).json({ error: 'Upload a background smaller than 2 MB.' });
    if (e?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body' });
    console.error(err);
    res.status(500).json({ error: env.isProd ? 'Something went wrong' : (e?.message ?? 'Unknown error') });
  });
  return app;
}
