import { config } from './config/env.js';
import { connectDatabase, disconnectDatabase, supportsTransactions } from './config/db.js';
import { createApp } from './app.js';
import { runSeed } from './seed/seedProducts.js';

async function start() {
  await connectDatabase(config.mongoUri);
  if (!(await supportsTransactions())) {
    console.error(
      'MongoDB is running in standalone mode. Transactions are required.\n' +
        'Configure a single-node replica set (see README: "MongoDB replica set").',
    );
    process.exit(1);
  }

  if (config.seedOnStart) {
    const result = await runSeed();
    console.log(`Seed on start: ${result.inserted} inserted; existing stock preserved.`);
  }

  const server = createApp().listen(config.port, () => {
    console.log(`Server listening on port ${config.port} (${config.nodeEnv})`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectDatabase();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
