import * as orderService from '../services/orderService.js';

export async function list(req, res) {
  const { orders, meta } = await orderService.listOrders(req.query);
  res.json({ success: true, data: orders, meta });
}

export async function stats(_req, res) {
  res.json({ success: true, data: await orderService.getOrderStats() });
}

export async function getById(req, res) {
  res.json({ success: true, data: await orderService.getOrderById(req.params.id) });
}

export async function create(req, res) {
  const order = await orderService.createOrder(req.body);
  res.status(201).location(`/api/orders/${order.id}`).json({ success: true, data: order });
}

export async function updateStatus(req, res) {
  const order = await orderService.updateOrderStatus(req.params.id, req.body);
  res.json({ success: true, data: order });
}
