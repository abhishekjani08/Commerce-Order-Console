import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import routes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { config } from './config/env.js';

export function createApp({ clientDist = config.clientDist } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', routes);

  // Serve the built UI from the same origin when available (production deploy).
  // The UI uses hash routing, so only index.html and hashed assets are needed.
  if (clientDist && fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(
      express.static(clientDist, {
        index: 'index.html',
        setHeaders(res, filePath) {
          res.setHeader(
            'Cache-Control',
            filePath.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
          );
        },
      }),
    );
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
