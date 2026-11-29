import { ArrowRight, Ban, ClipboardList, PackageCheck, Plus, ReceiptText, Truck } from 'lucide-react';
import { getOrders, getOrderStats, getProducts } from '../lib/api.js';
import { formatDate, formatMoney, formatTime } from '../lib/format.js';
import { navigate } from '../lib/router.js';
import { useAsync } from '../hooks/useAsync.js';
import { Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, SkeletonRows, StatusBadge, StockBadge, Td, Th, cx } from '../components/ui.jsx';

const STAT_CARDS = [
  { key: 'total', label: 'Total orders', icon: ReceiptText, tone: 'text-stone-700 bg-stone-100' },
  { key: 'Placed', label: 'Placed', icon: ClipboardList, tone: 'text-sky-700 bg-sky-50', filter: 'Placed' },
  { key: 'Packed', label: 'Packed', icon: PackageCheck, tone: 'text-amber-700 bg-amber-50', filter: 'Packed' },
  { key: 'Shipped', label: 'Shipped', icon: Truck, tone: 'text-emerald-700 bg-emerald-50', filter: 'Shipped' },
  { key: 'Cancelled', label: 'Cancelled', icon: Ban, tone: 'text-stone-500 bg-stone-100', filter: 'Cancelled' },
];

function StatCard({ label, value, icon: Icon, tone, loading }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-stone-500">{label}</p>
        <span className={cx('flex h-7 w-7 items-center justify-center rounded-md', tone)}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      {loading ? (
        <div className="mt-3 h-7 w-12 animate-pulse rounded bg-stone-100" />
      ) : (
        <p className="mt-2 text-2xl font-semibold tracking-tight tabular text-stone-900">{value}</p>
      )}
    </Card>
  );
}

export default function Dashboard() {
  const stats = useAsync(getOrderStats, []);
  const recent = useAsync(() => getOrders({ page: 1, limit: 6 }), []);
  const products = useAsync(getProducts, []);

  const s = stats.data;
  const valueOf = (key) => (key === 'total' ? s?.total : s?.byStatus?.[key]) ?? 0;

  const list = products.data ?? [];
  const summary = {
    in_stock: list.filter((p) => p.stockStatus === 'in_stock').length,
    low_stock: list.filter((p) => p.stockStatus === 'low_stock').length,
    out_of_stock: list.filter((p) => p.stockStatus === 'out_of_stock').length,
    units: list.reduce((n, p) => n + p.stock, 0),
  };
  const attention = list.filter((p) => p.stockStatus !== 'in_stock').sort((a, b) => a.stock - b.stock);

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Today’s order pipeline and stock position at a glance."
        actions={
          <Button onClick={() => navigate('/orders/new')}>
            <Plus className="h-4 w-4" aria-hidden /> New order
          </Button>
        }
      />

      {stats.error ? (
        <Card className="mb-6"><ErrorState error={stats.error} onRetry={stats.reload} /></Card>
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {STAT_CARDS.map((c) => (
            <StatCard key={c.key} {...c} value={valueOf(c.key)} loading={stats.loading} />
          ))}
          <Card className="col-span-2 p-4 sm:col-span-1">
            <p className="text-xs font-medium text-stone-500">Order value</p>
            {stats.loading ? (
              <div className="mt-3 h-7 w-20 animate-pulse rounded bg-stone-100" />
            ) : (
              <p className="mt-2 text-2xl font-semibold tracking-tight tabular text-stone-900">{formatMoney(s?.revenueCents)}</p>
            )}
            <p className="mt-0.5 text-[11px] text-stone-400">Excludes cancelled</p>
          </Card>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card className="min-w-0">
          <CardHeader
            title="Recent orders"
            description="Latest orders across all statuses"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/orders')}>
                View all <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            }
          />
          {recent.loading ? (
            <SkeletonRows rows={4} cols={4} />
          ) : recent.error ? (
            <ErrorState error={recent.error} onRetry={recent.reload} />
          ) : recent.data.data.length === 0 ? (
            <EmptyState icon={ReceiptText} title="No orders yet" description="New telephone orders will show up here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px]">
                <thead className="border-b border-stone-200 bg-stone-50/60">
                  <tr>
                    <Th>Reference</Th>
                    <Th>Created</Th>
                    <Th className="text-right">Total</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {recent.data.data.map((o) => (
                    <tr key={o.id} className="cursor-pointer hover:bg-stone-50" onClick={() => navigate(`/orders/${o.id}`)}>
                      <Td className="whitespace-nowrap font-mono font-medium">
                        <a href={`#/orders/${o.id}`} className="hover:text-brand-700 hover:underline" onClick={(e) => e.stopPropagation()}>{o.reference}</a>
                      </Td>
                      <Td className="text-stone-600">{formatDate(o.createdAt)} <span className="text-xs text-stone-400">{formatTime(o.createdAt)}</span></Td>
                      <Td className="text-right font-medium tabular">{formatMoney(o.totalCents)}</Td>
                      <Td><StatusBadge status={o.status} /></Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Stock summary"
            description={products.data ? `${list.length} products · ${summary.units} units on hand` : 'Inventory health'}
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/products')}>
                Inventory <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            }
          />
          {products.loading ? (
            <SkeletonRows rows={4} cols={2} />
          ) : products.error ? (
            <ErrorState error={products.error} onRetry={products.reload} />
          ) : (
            <div className="p-5">
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  ['In stock', summary.in_stock, 'text-emerald-700'],
                  ['Low', summary.low_stock, 'text-amber-700'],
                  ['Out', summary.out_of_stock, 'text-red-700'],
                ].map(([label, n, color]) => (
                  <div key={label} className="rounded-md border border-stone-200 py-2.5">
                    <p className={cx('text-xl font-semibold tabular', color)}>{n}</p>
                    <p className="text-[11px] text-stone-500">{label}</p>
                  </div>
                ))}
              </div>
              <h3 className="mt-5 mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">Needs attention</h3>
              {attention.length === 0 ? (
                <p className="text-sm text-stone-500">All products are well stocked.</p>
              ) : (
                <ul className="divide-y divide-stone-100">
                  {attention.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-stone-800">{p.name}</p>
                        <p className="font-mono text-[11px] text-stone-500">{p.sku}</p>
                      </div>
                      <StockBadge status={p.stockStatus} stock={p.stock} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
