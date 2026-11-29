import { Product } from '../models/Product.js';
import { seedProducts } from './products.js';

/**
 * Idempotent seed: upserts by SKU. Catalogue details are refreshed on every run,
 * but stock is only set when the product is first inserted ($setOnInsert),
 * so re-seeding never resets stock that has changed through orders.
 */
export async function runSeed(products = seedProducts) {
  const ops = products.map(({ stock, sku, ...details }) => ({
    updateOne: {
      filter: { sku },
      update: { $set: details, $setOnInsert: { sku, stock } },
      upsert: true,
    },
  }));
  const res = await Product.bulkWrite(ops);
  return { inserted: res.upsertedCount, updated: res.modifiedCount, total: products.length };
}
