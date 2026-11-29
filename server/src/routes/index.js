import { Router } from 'express';
import mongoose from 'mongoose';
import * as products from '../controllers/productController.js';
import * as orders from '../controllers/orderController.js';
import { supportsTransactions } from '../config/db.js';

const router = Router();

router.get('/health', async (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  const transactions = connected ? await supportsTransactions() : false;
  res.status(connected ? 200 : 503).json({
    success: connected,
    data: { status: connected ? 'ok' : 'degraded', database: connected ? 'connected' : 'disconnected', transactions },
  });
});

router.get('/products', products.list);
router.get('/products/:id', products.getById);

router.get('/orders', orders.list);
router.get('/orders/stats', orders.stats);
router.get('/orders/:id', orders.getById);
router.post('/orders', orders.create);
router.patch('/orders/:id/status', orders.updateStatus);

export default router;
