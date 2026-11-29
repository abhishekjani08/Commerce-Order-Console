import mongoose from 'mongoose';

export const LOW_STOCK_THRESHOLD = 5;

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, default: '', trim: true },
    category: { type: String, required: true, trim: true },
    // Money is stored in minor units (pence) as integers to avoid floating point errors.
    priceCents: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: 'priceCents must be an integer' },
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: 'stock must be an integer' },
    },
    lowStockThreshold: { type: Number, default: LOW_STOCK_THRESHOLD, min: 0 },
  },
  { timestamps: true },
);

productSchema.index({ sku: 1 }, { unique: true });
productSchema.index({ category: 1, name: 1 });

export function stockStatusOf(product) {
  if (product.stock <= 0) return 'out_of_stock';
  if (product.stock <= (product.lowStockThreshold ?? LOW_STOCK_THRESHOLD)) return 'low_stock';
  return 'in_stock';
}

productSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    ret.id = String(ret._id);
    delete ret._id;
    ret.stockStatus = stockStatusOf(ret);
    return ret;
  },
});

export const Product = mongoose.model('Product', productSchema);
