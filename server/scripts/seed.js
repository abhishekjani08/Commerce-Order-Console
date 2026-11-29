import { config } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { runSeed } from '../src/seed/seedProducts.js';

try {
  await connectDatabase(config.mongoUri);
  const result = await runSeed();
  console.log(
    `Seed complete: ${result.inserted} inserted, ${result.updated} updated, ${result.total} products in seed set. ` +
      'Existing stock levels were preserved.',
  );
} catch (err) {
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
