import { Order, ORDER_STATUSES, STATUS_TRANSITIONS, canTransition } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { nextSequence } from '../models/Counter.js';
import { AppError } from '../utils/AppError.js';
import { withTransaction } from '../utils/transaction.js';
import { assertObjectId, escapeRegex, parseOrderItems, parsePagination } from '../utils/validation.js';

const REFERENCE_BASE = 100000;

async function generateReference(session) {
  // Atomic counter incremented inside the order transaction => unique, gapless and
  // human-readable (e.g. ORD-100042). Rejected orders roll the increment back.
  const seq = await nextSequence('order', session);
  return `ORD-${REFERENCE_BASE + seq}`;
}

/**
 * Places an order. Prices, totals and stock are derived exclusively from the database.
 * All stock deductions and the order insert happen in one transaction: either every
 * line is reserved and the order is created, or nothing is written.
 */
export async function createOrder(body) {
  const lines = parseOrderItems(body);

  return withTransaction(async (session) => {
    const ids = lines.map((l) => l.productId);
    const products = await Product.find({ _id: { $in: ids } }).session(session).lean();
    const byId = new Map(products.map((p) => [String(p._id), p]));

    const missing = lines.filter((l) => !byId.has(l.productId));
    if (missing.length) {
      throw new AppError(
        400,
        'PRODUCT_NOT_FOUND',
        'One or more products do not exist',
        missing.map((l) => ({ productId: l.productId })),
      );
    }

    const shortages = lines
      .map((l) => ({ line: l, product: byId.get(l.productId) }))
      .filter(({ line, product }) => product.stock < line.quantity)
      .map(({ line, product }) => ({
        productId: line.productId,
        sku: product.sku,
        name: product.name,
        requested: line.quantity,
        available: product.stock,
      }));
    if (shortages.length) {
      throw AppError.conflict('INSUFFICIENT_STOCK', 'Insufficient stock for one or more items', shortages);
    }

    // Conditional decrement: the stock >= qty guard makes overselling impossible even if
    // another transaction committed in between; concurrent writers on the same product
    // raise a WriteConflict which the driver retries against fresh data.
    for (const line of lines) {
      const res = await Product.updateOne(
        { _id: line.productId, stock: { $gte: line.quantity } },
        { $inc: { stock: -line.quantity } },
        { session },
      );
      if (res.modifiedCount !== 1) {
        const p = byId.get(line.productId);
        throw AppError.conflict('INSUFFICIENT_STOCK', 'Insufficient stock for one or more items', [
          { productId: line.productId, sku: p.sku, name: p.name, requested: line.quantity },
        ]);
      }
    }

    const reference = await generateReference(session);
    const items = lines.map((l) => {
      const p = byId.get(l.productId);
      return {
        product: p._id,
        sku: p.sku,
        name: p.name,
        unitPriceCents: p.priceCents,
        quantity: l.quantity,
        lineTotalCents: p.priceCents * l.quantity,
      };
    });

    const [order] = await Order.create(
      [
        {
          reference,
          items,
          itemCount: items.reduce((s, i) => s + i.quantity, 0),
          totalCents: items.reduce((s, i) => s + i.lineTotalCents, 0),
          status: 'Placed',
          statusHistory: [{ status: 'Placed', at: new Date() }],
        },
      ],
      { session },
    );
    return order;
  });
}

/**
 * Applies a status transition. The state machine is enforced here (not only in the UI).
 * Cancellation restores stock in the same transaction, exactly once (guarded by stockRestored
 * and the compare-and-set on the current status).
 */
export async function updateOrderStatus(id, body) {
  assertObjectId(id, 'order id');
  const nextStatus = body?.status;
  if (typeof nextStatus !== 'string' || !ORDER_STATUSES.includes(nextStatus)) {
    throw AppError.badRequest(`status must be one of: ${ORDER_STATUSES.join(', ')}`);
  }

  return withTransaction(async (session) => {
    const order = await Order.findById(id).session(session);
    if (!order) throw AppError.notFound('Order not found');

    if (!canTransition(order.status, nextStatus)) {
      throw AppError.conflict(
        'INVALID_STATUS_TRANSITION',
        `Cannot change status from ${order.status} to ${nextStatus}`,
        { from: order.status, to: nextStatus, allowed: STATUS_TRANSITIONS[order.status] },
      );
    }

    const restoreStock = nextStatus === 'Cancelled' && !order.stockRestored;
    const update = {
      $set: { status: nextStatus, ...(restoreStock ? { stockRestored: true } : {}) },
      $push: { statusHistory: { status: nextStatus, at: new Date() } },
    };

    // Compare-and-set on the status we validated against.
    const res = await Order.updateOne({ _id: order._id, status: order.status }, update, { session });
    if (res.modifiedCount !== 1) {
      throw AppError.conflict('CONCURRENT_UPDATE', 'Order was updated by another request. Please refresh.');
    }

    if (restoreStock) {
      for (const item of order.items) {
        await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session });
      }
    }

    return Order.findById(order._id).session(session);
  });
}

export async function getOrderById(id) {
  assertObjectId(id, 'order id');
  const order = await Order.findById(id);
  if (!order) throw AppError.notFound('Order not found');
  return order;
}

export async function listOrders(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};

  if (query.status !== undefined && query.status !== '') {
    if (!ORDER_STATUSES.includes(query.status)) {
      throw AppError.badRequest(`status must be one of: ${ORDER_STATUSES.join(', ')}`);
    }
    filter.status = query.status;
  }

  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 50) : '';
  if (search) filter.reference = { $regex: escapeRegex(search), $options: 'i' };

  const [orders, total] = await Promise.all([
    Order.find(filter).select('-items -statusHistory').sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);

  return { orders, meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
}

export async function getOrderStats() {
  const rows = await Order.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 }, totalCents: { $sum: '$totalCents' } } },
  ]);
  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  let total = 0;
  let revenueCents = 0;
  for (const r of rows) {
    byStatus[r._id] = r.count;
    total += r.count;
    if (r._id !== 'Cancelled') revenueCents += r.totalCents;
  }
  return { total, byStatus, revenueCents };
}
