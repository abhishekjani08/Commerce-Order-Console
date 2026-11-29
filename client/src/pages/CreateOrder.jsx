import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, PackageSearch, Plus, Search, ShoppingCart, Trash2 } from 'lucide-react';
import { createOrder, errorCode, errorDetails, errorMessage, getProducts } from '../lib/api.js';
import { formatMoney } from '../lib/format.js';
import { navigate } from '../lib/router.js';
import { useAsync } from '../hooks/useAsync.js';
import { useToast } from '../components/Toast.jsx';
import { Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, QuantityStepper, SearchInput, SegmentedFilter, StockBadge, cx } from '../components/ui.jsx';

function ProductCard({ product, inCart, onAdd, onChange }) {
  const out = product.stock <= 0;
  return (
    <div className={cx('flex flex-col rounded-lg border bg-white p-4 transition-colors', inCart ? 'border-brand-500 ring-1 ring-brand-500/30' : 'border-stone-200', out && 'bg-stone-50')}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-stone-500">{product.category}</p>
        <StockBadge status={product.stockStatus} stock={product.stock} />
      </div>
      <p className={cx('mt-1.5 text-sm font-semibold', out ? 'text-stone-500' : 'text-stone-900')}>{product.name}</p>
      <p className="font-mono text-[11px] text-stone-500">{product.sku}</p>
      <p className="mt-2 line-clamp-2 text-xs text-stone-500">{product.description}</p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <p className="text-base font-semibold tabular text-stone-900">{formatMoney(product.priceCents)}</p>
        {inCart ? (
          <QuantityStepper size="sm" value={inCart} max={product.stock} min={0} onChange={onChange} label={`quantity of ${product.name}`} />
        ) : (
          <Button size="sm" variant={out ? 'secondary' : 'primary'} disabled={out} onClick={onAdd} aria-label={out ? `${product.name} is out of stock` : `Add ${product.name} to order`}>
            {out ? 'Unavailable' : (<><Plus className="h-4 w-4" aria-hidden /> Add</>)}
          </Button>
        )}
      </div>
    </div>
  );
}

export default function CreateOrder() {
  const toast = useToast();
  const products = useAsync(getProducts, []);
  const [cart, setCart] = useState({}); // productId -> quantity
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [serverIssues, setServerIssues] = useState({}); // productId -> message
  const [formError, setFormError] = useState(null);
  const [placed, setPlaced] = useState(null);

  const list = products.data ?? [];
  const byId = useMemo(() => new Map(list.map((p) => [p.id, p])), [list]);
  const categories = [...new Set(list.map((p) => p.category))];

  const visible = list.filter((p) => {
    const q = query.trim().toLowerCase();
    return (!category || p.category === category) && (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
  });

  const lines = Object.entries(cart)
    .map(([id, quantity]) => ({ product: byId.get(id), quantity }))
    .filter((l) => l.product);
  const subtotal = lines.reduce((s, l) => s + l.product.priceCents * l.quantity, 0);
  const units = lines.reduce((s, l) => s + l.quantity, 0);
  const lineIssue = (l) =>
    serverIssues[l.product.id] ||
    (l.product.stock <= 0 ? 'Now out of stock' : l.quantity > l.product.stock ? `Only ${l.product.stock} available` : null);
  const hasIssues = lines.some(lineIssue);

  function setQty(id, qty) {
    setFormError(null);
    setServerIssues(({ [id]: _removed, ...rest }) => rest);
    setCart(({ [id]: _old, ...rest }) => (qty > 0 ? { ...rest, [id]: qty } : rest));
  }

  async function submit() {
    if (lines.length === 0) return setFormError('Add at least one product to the order.');
    if (hasIssues) return setFormError('Resolve the highlighted stock issues before placing the order.');
    setSubmitting(true);
    setFormError(null);
    try {
      const order = await createOrder(lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })));
      toast.success(`Order ${order.reference} placed`, `${order.itemCount} units · ${formatMoney(order.totalCents)}`);
      setPlaced(order);
      setCart({});
      setServerIssues({});
      products.reload({ silent: true });
    } catch (err) {
      const details = errorDetails(err);
      if (errorCode(err) === 'INSUFFICIENT_STOCK' && Array.isArray(details)) {
        setServerIssues(
          Object.fromEntries(
            details.map((d) => [d.productId, d.available !== undefined ? `Only ${d.available} available` : 'Insufficient stock']),
          ),
        );
      }
      setFormError(errorMessage(err));
      toast.error('Order not placed', errorMessage(err));
      products.reload({ silent: true });
    } finally {
      setSubmitting(false);
    }
  }

  if (placed) {
    return (
      <>
        <PageHeader title="New order" />
        <Card className="mx-auto max-w-lg p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" aria-hidden />
          </div>
          <h2 className="mt-4 text-lg font-semibold">Order placed</h2>
          <p className="mt-1 text-sm text-stone-500">
            Reference <span className="font-mono font-medium text-stone-900">{placed.reference}</span> — read this back to the customer.
          </p>
          <dl className="mx-auto mt-5 grid max-w-xs grid-cols-2 gap-3 text-left">
            <div className="rounded-md bg-stone-50 p-3">
              <dt className="text-xs text-stone-500">Units</dt>
              <dd className="text-sm font-semibold tabular">{placed.itemCount}</dd>
            </div>
            <div className="rounded-md bg-stone-50 p-3">
              <dt className="text-xs text-stone-500">Total charged</dt>
              <dd className="text-sm font-semibold tabular">{formatMoney(placed.totalCents)}</dd>
            </div>
          </dl>
          <div className="mt-6 flex justify-center gap-2">
            <Button variant="secondary" onClick={() => navigate(`/orders/${placed.id}`)}>View order</Button>
            <Button onClick={() => setPlaced(null)}>
              <Plus className="h-4 w-4" aria-hidden /> Take another order
            </Button>
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="New order" description="Build a telephone order from the live catalogue. Prices and stock are confirmed by the server on submit." />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <section aria-label="Product catalogue" className="min-w-0">
          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <SegmentedFilter
              label="Filter by category"
              value={category}
              onChange={setCategory}
              options={[{ value: '', label: 'All' }, ...categories.map((c) => ({ value: c, label: c }))]}
            />
            <SearchInput icon={Search} label="Search catalogue" placeholder="Search name or SKU" value={query} onChange={setQuery} />
          </div>

          {products.loading && !products.data ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-44 animate-pulse rounded-lg bg-stone-100" />)}
            </div>
          ) : products.error && !products.data ? (
            <Card><ErrorState error={products.error} onRetry={products.reload} /></Card>
          ) : visible.length === 0 ? (
            <Card><EmptyState icon={PackageSearch} title="No products match" description="Try a different search or category." /></Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((p) => (
                <ProductCard key={p.id} product={p} inCart={cart[p.id]} onAdd={() => setQty(p.id, 1)} onChange={(q) => setQty(p.id, q)} />
              ))}
            </div>
          )}
        </section>

        <Card className="lg:sticky lg:top-6">
          <CardHeader
            title="Order summary"
            description={units ? `${lines.length} ${lines.length === 1 ? 'product' : 'products'} · ${units} units` : 'No items yet'}
            action={lines.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => { setCart({}); setServerIssues({}); setFormError(null); }}>Clear</Button>
            )}
          />

          {lines.length === 0 ? (
            <EmptyState icon={ShoppingCart} title="Cart is empty" description="Add products from the catalogue to start an order." />
          ) : (
            <ul className="max-h-[420px] divide-y divide-stone-100 overflow-y-auto">
              {lines.map((l) => {
                const issue = lineIssue(l);
                return (
                  <li key={l.product.id} className="px-5 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-stone-900">{l.product.name}</p>
                        <p className="text-xs text-stone-500">
                          <span className="font-mono">{l.product.sku}</span> · {formatMoney(l.product.priceCents)} each
                        </p>
                      </div>
                      <p className="text-sm font-semibold tabular">{formatMoney(l.product.priceCents * l.quantity)}</p>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <QuantityStepper size="sm" value={l.quantity} max={Math.max(l.product.stock, 1)} onChange={(q) => setQty(l.product.id, q)} label={`quantity of ${l.product.name}`} />
                      <Button variant="ghost" size="sm" className="text-stone-500 hover:text-red-700" onClick={() => setQty(l.product.id, 0)} aria-label={`Remove ${l.product.name}`}>
                        <Trash2 className="h-4 w-4" aria-hidden /> Remove
                      </Button>
                    </div>
                    {issue && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-700" role="alert">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> {issue}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="space-y-2 border-t border-stone-200 px-5 py-4">
            <div className="flex justify-between text-sm text-stone-600">
              <span>Subtotal</span>
              <span className="tabular">{formatMoney(subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-stone-600">
              <span>Delivery</span>
              <span>Free</span>
            </div>
            <div className="flex justify-between border-t border-dashed border-stone-200 pt-2 text-base font-semibold">
              <span>Total</span>
              <span className="tabular">{formatMoney(subtotal)}</span>
            </div>
            {formError && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert">{formError}</p>
            )}
            <Button className="mt-2 w-full justify-center" onClick={submit} loading={submitting} disabled={lines.length === 0 || hasIssues}>
              Place order
            </Button>
          </div>
        </Card>
      </div>
    </>
  );
}
