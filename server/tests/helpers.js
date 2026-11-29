import '../src/config/env.js'; // load .env so MONGODB_URI_TEST can be configured there
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/db.js';
import { Product } from '../src/models/Product.js';
import { Order } from '../src/models/Order.js';
import { Counter } from '../src/models/Counter.js';

export const TEST_URI =
  process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/commerce_order_console_test?replicaSet=rs0';

export async function connectTestDb() {
  const dbName = new URL(TEST_URI.replace(/^mongodb(\+srv)?:/, 'http:')).pathname.slice(1);
  // Safety guard: never run destructive operations against a non-test database.
  if (!dbName.endsWith('_test')) {
    throw new Error(`Refusing to run tests against database "${dbName}". Test DB name must end with "_test".`);
  }
  await connectDatabase(TEST_URI);
}

export async function resetDb() {
  await Promise.all([Product.deleteMany({}), Order.deleteMany({}), Counter.deleteMany({})]);
}

export async function closeTestDb() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

export async function createProducts() {
  const [kettle, lamp, notebook, soldOut] = await Product.create([
    { sku: 'T-KETTLE', name: 'Kettle', category: 'Kitchen', priceCents: 3499, stock: 10 },
    { sku: 'T-LAMP', name: 'Lamp', category: 'Home', priceCents: 5900, stock: 3 },
    { sku: 'T-NOTE', name: 'Notebook', category: 'Office', priceCents: 1295, stock: 50 },
    { sku: 'T-THROW', name: 'Throw', category: 'Home', priceCents: 7800, stock: 0 },
  ]);
  return { kettle, lamp, notebook, soldOut };
}

export async function stockOf(product) {
  return (await Product.findById(product._id).lean()).stock;
}
