import mongoose from 'mongoose';

export const ORDER_STATUSES = ['Placed', 'Packed', 'Shipped', 'Cancelled'];

/** Single source of truth for the fulfilment state machine. */
export const STATUS_TRANSITIONS = Object.freeze({
  Placed: ['Packed', 'Cancelled'],
  Packed: ['Shipped', 'Cancelled'],
  Shipped: [],
  Cancelled: [],
});

export function canTransition(from, to) {
  return (STATUS_TRANSITIONS[from] || []).includes(to);
}

// Item snapshot: product details are copied at order time so history is immune to catalogue edits.
const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: { type: String, required: true },
    name: { type: String, required: true },
    unitPriceCents: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotalCents: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const statusHistorySchema = new mongoose.Schema(
  { status: { type: String, enum: ORDER_STATUSES, required: true }, at: { type: Date, default: Date.now } },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true },
    items: {
      type: [orderItemSchema],
      validate: { validator: (v) => Array.isArray(v) && v.length > 0, message: 'Order must contain items' },
    },
    itemCount: { type: Number, required: true, min: 1 },
    totalCents: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ORDER_STATUSES, default: 'Placed', required: true },
    statusHistory: { type: [statusHistorySchema], default: [] },
    // Guards exactly-once stock restoration on cancellation.
    stockRestored: { type: Boolean, default: false },
  },
  { timestamps: true },
);

orderSchema.index({ reference: 1 }, { unique: true });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

orderSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    ret.id = String(ret._id);
    delete ret._id;
    if (Array.isArray(ret.items)) {
      ret.items = ret.items.map((i) => ({ ...i, product: String(i.product) }));
    }
    ret.allowedTransitions = STATUS_TRANSITIONS[ret.status] || [];
    return ret;
  },
});

export const Order = mongoose.model('Order', orderSchema);
