import mongoose from 'mongoose';
import { AppError } from './AppError.js';

export const MAX_QUANTITY_PER_LINE = 1000;
export const MAX_LINES_PER_ORDER = 50;

export function assertObjectId(id, label = 'id') {
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id) || !/^[a-f\d]{24}$/i.test(id)) {
    throw AppError.badRequest(`Invalid ${label}`);
  }
}

/**
 * Validates the order payload shape. Only productId and quantity are read from the client;
 * any price, total or stock fields sent by the client are ignored.
 * Duplicate product lines are merged.
 */
export function parseOrderItems(body) {
  const items = body?.items;
  if (!Array.isArray(items) || items.length === 0) {
    throw AppError.badRequest('Order must contain at least one item');
  }
  if (items.length > MAX_LINES_PER_ORDER) {
    throw AppError.badRequest(`Order cannot contain more than ${MAX_LINES_PER_ORDER} lines`);
  }

  const errors = [];
  const merged = new Map();
  items.forEach((item, index) => {
    const productId = item?.productId;
    const quantity = item?.quantity;
    if (typeof productId !== 'string' || !/^[a-f\d]{24}$/i.test(productId)) {
      errors.push({ index, field: 'productId', message: 'productId must be a valid id' });
      return;
    }
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity <= 0) {
      errors.push({ index, field: 'quantity', message: 'quantity must be a positive integer' });
      return;
    }
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  });

  if (errors.length) throw AppError.badRequest('Invalid order items', errors);

  for (const [productId, quantity] of merged) {
    if (quantity > MAX_QUANTITY_PER_LINE) {
      throw AppError.badRequest(`Quantity per product cannot exceed ${MAX_QUANTITY_PER_LINE}`, [
        { productId, field: 'quantity', message: `Maximum is ${MAX_QUANTITY_PER_LINE}` },
      ]);
    }
  }

  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
}

export function parsePagination(query, { defaultLimit = 10, maxLimit = 100 } = {}) {
  const page = Number.parseInt(query.page ?? '1', 10);
  const limit = Number.parseInt(query.limit ?? String(defaultLimit), 10);
  if (!Number.isInteger(page) || page < 1) throw AppError.badRequest('page must be a positive integer');
  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) {
    throw AppError.badRequest(`limit must be between 1 and ${maxLimit}`);
  }
  return { page, limit, skip: (page - 1) * limit };
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
