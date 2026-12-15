import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isAllowedCoverUrl } from './server/bookVerifier.ts';
import { generateVerifiedRecommendation } from './server/recommender.ts';
import type { OptionKey, ReaderAnswers } from './src/types/book.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const VALID_OPTIONS = new Set<OptionKey>(['A', 'B', 'C', 'D', 'E']);

function validateAnswers(body: unknown): body is {
  answers: ReaderAnswers;
  excludeTitles?: string[];
} {
  if (!body || typeof body !== 'object') return false;
  const obj = body as Record<string, unknown>;
  if (!obj.answers || typeof obj.answers !== 'object') return false;
  const ans = obj.answers as Record<string, unknown>;
  for (const key of ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7']) {
    if (typeof ans[key] !== 'string' || !VALID_OPTIONS.has(ans[key] as OptionKey)) {
      return false;
    }
  }
  return true;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Recommendation endpoint: Gemini profile analysis + real book verification
  app.post('/api/recommend', async (req, res) => {
    if (!validateAnswers(req.body)) {
      res.status(400).json({
        error: 'Please complete all seven reader profile questions before requesting a book.',
      });
      return;
    }

    const excludeTitles = Array.isArray(req.body.excludeTitles)
      ? req.body.excludeTitles
          .filter((t): t is string => typeof t === 'string')
          .slice(0, 10)
      : [];

    try {
      const recommendation = await generateVerifiedRecommendation(
        req.body.answers,
        excludeTitles
      );
      res.json(recommendation);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach the library curator.';
      console.error('[api/recommend] error:', message);
      const isKeyError =
        message.includes('GEMINI_API_KEY') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('PERMISSION_DENIED');
      res.status(isKeyError ? 503 : 500).json({
        error: isKeyError
          ? 'The curator service requires a valid Gemini API key in Settings > Secrets.'
          : message,
      });
    }
  });

  // Safe CORS-friendly cover image proxy for Three.js TextureLoader & editorial showcase
  app.get('/api/cover', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl || !isAllowedCoverUrl(rawUrl)) {
      res.status(400).send('Invalid cover URL');
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const upstream = await fetch(rawUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'ShashasBookReco/1.0' },
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(404).send('Cover not found');
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(415).send('Not an image');
        return;
      }

      const arrayBuf = await upstream.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.send(Buffer.from(arrayBuf));
    } catch {
      res.status(502).send('Failed to fetch cover');
    }
  });

  app.get('/healthz', (_req, res) => {
    res.status(200).send('ok');
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Shasha's Book Reco server listening on http://localhost:${PORT}`);
  });
}

createServer();
