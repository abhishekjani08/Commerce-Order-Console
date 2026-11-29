import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Product } from '../src/models/Product.js';
import { runSeed } from '../src/seed/seedProducts.js';
import { seedProducts } from '../src/seed/products.js';
import { closeTestDb, connectTestDb, resetDb } from './helpers.js';

const app = createApp();

beforeAll(connectTestDb);
afterAll(closeTestDb);
beforeEach(resetDb);

describe('Seed', () => {
  it('is idempotent and never resets stock changed through orders', async () => {
    await runSeed();
    expect(await Product.countDocuments()).toBe(seedProducts.length);

    const kettle = seedProducts[0];
    await Product.updateOne({ sku: kettle.sku }, { $inc: { stock: -5 } });

    const second = await runSeed();
    expect(second.inserted).toBe(0);
    expect(await Product.countDocuments()).toBe(seedProducts.length);
    expect((await Product.findOne({ sku: kettle.sku })).stock).toBe(kettle.stock - 5);
  });

  it('includes at least six products and one out of stock', () => {
    expect(seedProducts.length).toBeGreaterThanOrEqual(6);
    expect(seedProducts.some((x) => x.stock === 0)).toBe(true);
  });
});

describe('Products API', () => {
  beforeEach(() => runSeed());

  it('lists products with stock status', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(seedProducts.length);
    const statuses = new Set(res.body.data.map((x) => x.stockStatus));
    expect(statuses).toEqual(new Set(['in_stock', 'low_stock', 'out_of_stock']));
  });

  it('gets a product by id and handles invalid / missing ids', async () => {
    const { body } = await request(app).get('/api/products');
    const one = await request(app).get(`/api/products/${body.data[0].id}`);
    expect(one.status).toBe(200);
    expect(one.body.data.sku).toBe(body.data[0].sku);

    expect((await request(app).get('/api/products/xyz')).status).toBe(400);
    const missing = await request(app).get('/api/products/507f1f77bcf86cd799439011');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ success: false, error: { code: 'NOT_FOUND', message: 'Product not found' } });
  });

  it('returns health and JSON 404 for unknown routes', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.data).toMatchObject({ status: 'ok', transactions: true });

    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
