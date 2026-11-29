import * as productService from '../services/productService.js';

export async function list(_req, res) {
  const products = await productService.listProducts();
  res.json({ success: true, data: products });
}

export async function getById(req, res) {
  const product = await productService.getProductById(req.params.id);
  res.json({ success: true, data: product });
}
