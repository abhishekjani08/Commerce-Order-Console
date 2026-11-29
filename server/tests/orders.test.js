import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Order } from '../src/models/Order.js';
import { closeTestDb, connectTestDb, createProducts, resetDb, stockOf } from './helpers.js';

const app = createApp();
let p;

const placeOrder = (items) => request(app).post('/api/orders').send({ items });
const setStatus = (id, status) => request(app).patch(`/api/orders/${id}/status`).send({ status });

beforeAll(connectTestDb);
afterAll(closeTestDb);
beforeEach(async () => {
  await resetDb();
  p = await createProducts();
});

describe('POST /api/orders - order placement', () => {
  it('creates an order, deducts stock and computes the total on the server', async () => {
    const res = await placeOrder([
      { productId: p.kettle.id, quantity: 2 },
      { productId: p.lamp.id, quantity: 1 },
    ]);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const order = res.body.data;
    expect(order.reference).toMatch(/^ORD-\d{6}$/);
    expect(order.status).toBe('Placed');
    expect(order.itemCount).toBe(3);
    expect(order.totalCents).toBe(2 * 3499 + 5900);
    expect(order.items).toHaveLength(2);
    expect(order.items[0]).toMatchObject({ sku: 'T-KETTLE', name: 'Kettle', unitPriceCents: 3499, quantity: 2, lineTotalCents: 6998 });

    expect(await stockOf(p.kettle)).toBe(8);
    expect(await stockOf(p.lamp)).toBe(2);
    expect(await Order.countDocuments()).toBe(1);
  });

  it('ignores client-supplied prices and totals', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ totalCents: 1, items: [{ productId: p.kettle.id, quantity: 1, priceCents: 1, unitPriceCents: 1 }] });
    expect(res.status).toBe(201);
    expect(res.body.data.totalCents).toBe(3499);
    expect(res.body.data.items[0].unitPriceCents).toBe(3499);
  });

  it('merges duplicate product lines', async () => {
    const res = await placeOrder([
      { productId: p.kettle.id, quantity: 1 },
      { productId: p.kettle.id, quantity: 2 },
    ]);
    expect(res.status).toBe(201);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].quantity).toBe(3);
    expect(await stockOf(p.kettle)).toBe(7);
  });

  it('rejects the whole order on insufficient stock: no order created, no stock deducted anywhere', async () => {
    const res = await placeOrder([
      { productId: p.kettle.id, quantity: 2 },
      { productId: p.notebook.id, quantity: 5 },
      { productId: p.lamp.id, quantity: 4 }, // only 3 available
    ]);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(res.body.error.details).toEqual([
      expect.objectContaining({ sku: 'T-LAMP', requested: 4, available: 3 }),
    ]);
    expect(await Order.countDocuments()).toBe(0);
    expect(await stockOf(p.kettle)).toBe(10);
    expect(await stockOf(p.notebook)).toBe(50);
    expect(await stockOf(p.lamp)).toBe(3);
  });

  it('rejects out-of-stock products', async () => {
    const res = await placeOrder([{ productId: p.soldOut.id, quantity: 1 }]);
    expect(res.status).toBe(409);
    expect(await Order.countDocuments()).toBe(0);
  });

  it.each([
    ['empty items', []],
    ['zero quantity', () => [{ productId: p.kettle.id, quantity: 0 }]],
    ['negative quantity', () => [{ productId: p.kettle.id, quantity: -2 }]],
    ['fractional quantity', () => [{ productId: p.kettle.id, quantity: 1.5 }]],
    ['string quantity', () => [{ productId: p.kettle.id, quantity: '2' }]],
    ['malformed product id', [{ productId: 'abc', quantity: 1 }]],
  ])('rejects invalid payload: %s', async (_label, items) => {
    const res = await placeOrder(typeof items === 'function' ? items() : items);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await Order.countDocuments()).toBe(0);
    expect(await stockOf(p.kettle)).toBe(10);
  });

  it('rejects unknown product ids', async () => {
    const res = await placeOrder([{ productId: '507f1f77bcf86cd799439011', quantity: 1 }]);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PRODUCT_NOT_FOUND');
  });

  it('rejects a missing body', async () => {
    const res = await request(app).post('/api/orders').set('Content-Type', 'application/json').send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.error).not.toHaveProperty('stack');
  });
});

describe('Concurrency', () => {
  it('never oversells or drives stock negative under concurrent orders', async () => {
    // Lamp has 3 units; 10 concurrent requests for 1 unit each.
    const results = await Promise.all(
      Array.from({ length: 10 }, () => placeOrder([{ productId: p.lamp.id, quantity: 1 }])),
    );
    const created = results.filter((r) => r.status === 201);
    const rejected = results.filter((r) => r.status === 409);

    expect(created).toHaveLength(3);
    expect(rejected).toHaveLength(7);
    expect(await stockOf(p.lamp)).toBe(0);
    expect(await Order.countDocuments()).toBe(3);
  });

  it('keeps multi-item orders all-or-nothing under contention', async () => {
    // Each order needs 2 lamps + 1 kettle; only one can succeed on lamps (3 available).
    const results = await Promise.all(
      Array.from({ length: 6 }, () =>
        placeOrder([
          { productId: p.kettle.id, quantity: 1 },
          { productId: p.lamp.id, quantity: 2 },
        ]),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await stockOf(p.lamp)).toBe(1);
    expect(await stockOf(p.kettle)).toBe(9); // failed orders deducted no kettles
    expect(await Order.countDocuments()).toBe(1);
  });

  it('restores stock exactly once under concurrent cancellations', async () => {
    const { body } = await placeOrder([{ productId: p.kettle.id, quantity: 4 }]);
    expect(await stockOf(p.kettle)).toBe(6);

    const results = await Promise.all(Array.from({ length: 5 }, () => setStatus(body.data.id, 'Cancelled')));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(4);
    expect(await stockOf(p.kettle)).toBe(10);
  });

  it('does not consume a reference number for rejected orders', async () => {
    expect((await placeOrder([{ productId: p.soldOut.id, quantity: 1 }])).status).toBe(409);
    const ok = await placeOrder([{ productId: p.kettle.id, quantity: 1 }]);
    expect(ok.body.data.reference).toBe('ORD-100001');
  });

  it('assigns unique references under concurrency', async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, () => placeOrder([{ productId: p.notebook.id, quantity: 1 }])),
    );
    const refs = results.map((r) => r.body.data.reference);
    expect(new Set(refs).size).toBe(8);
  });
});

describe('PATCH /api/orders/:id/status - fulfilment', () => {
  let order;
  beforeEach(async () => {
    const res = await placeOrder([
      { productId: p.kettle.id, quantity: 3 },
      { productId: p.notebook.id, quantity: 10 },
    ]);
    order = res.body.data;
  });

  it('rejects Placed -> Shipped and leaves status unchanged', async () => {
    const res = await setStatus(order.id, 'Shipped');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    expect((await Order.findById(order.id)).status).toBe('Placed');
  });

  it('allows Placed -> Packed -> Shipped and then treats Shipped as terminal', async () => {
    const packed = await setStatus(order.id, 'Packed');
    expect(packed.status).toBe(200);
    expect(packed.body.data.status).toBe('Packed');
    expect(packed.body.data.allowedTransitions).toEqual(['Shipped', 'Cancelled']);

    const shipped = await setStatus(order.id, 'Shipped');
    expect(shipped.status).toBe(200);
    expect(shipped.body.data.status).toBe('Shipped');
    expect(shipped.body.data.statusHistory.map((h) => h.status)).toEqual(['Placed', 'Packed', 'Shipped']);

    const cancel = await setStatus(order.id, 'Cancelled');
    expect(cancel.status).toBe(409);
    expect((await Order.findById(order.id)).status).toBe('Shipped');
    expect(await stockOf(p.kettle)).toBe(7); // shipped stock is not restored
  });

  it('cancels a Placed order and restores stock', async () => {
    expect(await stockOf(p.kettle)).toBe(7);
    expect(await stockOf(p.notebook)).toBe(40);

    const res = await setStatus(order.id, 'Cancelled');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('Cancelled');
    expect(await stockOf(p.kettle)).toBe(10);
    expect(await stockOf(p.notebook)).toBe(50);
  });

  it('cancels a Packed order and restores stock', async () => {
    await setStatus(order.id, 'Packed');
    const res = await setStatus(order.id, 'Cancelled');
    expect(res.status).toBe(200);
    expect(await stockOf(p.kettle)).toBe(10);
  });

  it('restores stock only once on duplicate cancellation', async () => {
    expect((await setStatus(order.id, 'Cancelled')).status).toBe(200);
    const again = await setStatus(order.id, 'Cancelled');
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    expect(await stockOf(p.kettle)).toBe(10);
    expect(await stockOf(p.notebook)).toBe(50);
  });

  it('treats Cancelled as terminal', async () => {
    await setStatus(order.id, 'Cancelled');
    for (const s of ['Placed', 'Packed', 'Shipped']) {
      expect((await setStatus(order.id, s)).status).toBe(409);
    }
    expect((await Order.findById(order.id)).status).toBe('Cancelled');
  });

  it('rejects unknown statuses, bad ids and missing orders', async () => {
    expect((await setStatus(order.id, 'Delivered')).status).toBe(400);
    expect((await setStatus('not-an-id', 'Packed')).status).toBe(400);
    expect((await setStatus('507f1f77bcf86cd799439011', 'Packed')).status).toBe(404);
  });
});

describe('Order snapshots and queries', () => {
  it('keeps original name and price after catalogue changes', async () => {
    const { body } = await placeOrder([{ productId: p.kettle.id, quantity: 1 }]);
    p.kettle.name = 'Renamed Kettle';
    p.kettle.priceCents = 9999;
    await p.kettle.save();

    const res = await request(app).get(`/api/orders/${body.data.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.items[0]).toMatchObject({ name: 'Kettle', unitPriceCents: 3499 });
    expect(res.body.data.totalCents).toBe(3499);
  });

  it('supports search, status filter and pagination', async () => {
    const refs = [];
    for (let i = 0; i < 5; i++) {
      const r = await placeOrder([{ productId: p.notebook.id, quantity: 1 }]);
      refs.push(r.body.data);
    }
    await setStatus(refs[0].id, 'Packed');

    const page1 = await request(app).get('/api/orders?page=1&limit=2');
    expect(page1.status).toBe(200);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.meta).toEqual({ page: 1, limit: 2, total: 5, totalPages: 3 });
    expect(page1.body.data[0]).not.toHaveProperty('items');

    const packed = await request(app).get('/api/orders?status=Packed');
    expect(packed.body.data.map((o) => o.reference)).toEqual([refs[0].reference]);

    const search = await request(app).get(`/api/orders?search=${refs[3].reference.slice(-3).toLowerCase()}`);
    expect(search.body.data.map((o) => o.reference)).toContain(refs[3].reference);

    expect((await request(app).get('/api/orders?status=Bogus')).status).toBe(400);
    expect((await request(app).get('/api/orders?page=0')).status).toBe(400);

    const stats = await request(app).get('/api/orders/stats');
    expect(stats.body.data.total).toBe(5);
    expect(stats.body.data.byStatus).toMatchObject({ Placed: 4, Packed: 1, Shipped: 0, Cancelled: 0 });
  });
});
