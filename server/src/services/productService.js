import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { assertObjectId } from '../utils/validation.js';

export async function listProducts() {
  return Product.find().sort({ category: 1, name: 1 });
}

export async function getProductById(id) {
  assertObjectId(id, 'product id');
  const product = await Product.findById(id);
  if (!product) throw AppError.notFound('Product not found');
  return product;
}
