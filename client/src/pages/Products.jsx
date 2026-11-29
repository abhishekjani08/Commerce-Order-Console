import { useMemo, useState } from 'react';
import { PackageSearch, RefreshCw, Search } from 'lucide-react';
import { getProducts } from '../lib/api.js';
import { STOCK_LABELS, formatMoney } from '../lib/format.js';
import { useAsync } from '../hooks/useAsync.js';
import { Button, Card, EmptyState, ErrorState, PageHeader, SearchInput, SegmentedFilter, SkeletonRows, StockBadge, Td, Th, cx } from '../components/ui.jsx';

const STOCK_TEXT = { in_stock: 'text-stone-900', low_stock: 'text-amber-700', out_of_stock: 'text-red-700' };

export default function Products() {
  const { data, loading, error, reload } = useAsync(getProducts, []);
  const [query, setQuery] = useState('');
  const [availability, setAvailability] = useState('');

  const products = data ?? [];
  const counts = useMemo(
    () => products.reduce((acc, p) => ({ ...acc, [p.stockStatus]: (acc[p.stockStatus] || 0) + 1 }), {}),
    [products],
  );

  const visible = products.filter((p) => {
    const q = query.trim().toLowerCase();
    const matches = !q || [p.name, p.sku, p.category].some((v) => v.toLowerCase().includes(q));
    return matches && (!availability || p.stockStatus === availability);
  });

  const options = [
    { value: '', label: 'All', count: products.length },
    ...Object.keys(STOCK_LABELS).map((k) => ({ value: k, label: STOCK_LABELS[k], count: counts[k] || 0 })),
  ];

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Catalogue, pricing and current stock levels."
        actions={
          <Button variant="secondary" onClick={() => reload({ silent: true })}>
            <RefreshCw className="h-4 w-4" aria-hidden /> Refresh
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-stone-200 p-4 md:flex-row md:items-center md:justify-between">
          <SegmentedFilter label="Filter by availability" options={options} value={availability} onChange={setAvailability} />
          <SearchInput icon={Search} label="Search products" placeholder="Search name, SKU or category" value={query} onChange={setQuery} />
        </div>

        {loading && !data ? (
          <SkeletonRows cols={6} />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : visible.length === 0 ? (
          <EmptyState icon={PackageSearch} title="No products found" description={products.length ? 'Adjust your search or filter.' : 'Run the seed script to load the catalogue.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead className="border-b border-stone-200 bg-stone-50/60">
                <tr>
                  <Th>Product</Th>
                  <Th>SKU</Th>
                  <Th>Category</Th>
                  <Th className="text-right">Unit price</Th>
                  <Th className="text-right">Stock</Th>
                  <Th>Availability</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {visible.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50">
                    <Td className="max-w-sm">
                      <p className="font-medium text-stone-900">{p.name}</p>
                      <p className="truncate text-xs text-stone-500" title={p.description}>{p.description}</p>
                    </Td>
                    <Td className="font-mono text-xs text-stone-600">{p.sku}</Td>
                    <Td className="text-stone-600">{p.category}</Td>
                    <Td className="text-right tabular">{formatMoney(p.priceCents)}</Td>
                    <Td className={cx('text-right font-semibold tabular', STOCK_TEXT[p.stockStatus])}>{p.stock}</Td>
                    <Td><StockBadge status={p.stockStatus} /></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="mt-3 text-xs text-stone-500">Low stock is flagged at 5 units or fewer.</p>
    </>
  );
}
