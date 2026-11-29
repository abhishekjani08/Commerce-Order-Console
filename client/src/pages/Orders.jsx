import { useState } from 'react';
import { Eye, Plus, ReceiptText, Search } from 'lucide-react';
import { getOrders, getOrderStats } from '../lib/api.js';
import { STATUSES, formatDate, formatMoney, formatTime } from '../lib/format.js';
import { navigate } from '../lib/router.js';
import { useAsync, useDebounced } from '../hooks/useAsync.js';
import OrderDetailsModal from '../components/OrderDetailsModal.jsx';
import { Button, Card, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, SegmentedFilter, SkeletonRows, StatusBadge, Td, Th } from '../components/ui.jsx';

const PAGE_SIZE = 10;

export default function Orders({ openOrderId }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search.trim());

  const orders = useAsync(
    () => getOrders({ page, limit: PAGE_SIZE, status: status || undefined, search: debouncedSearch || undefined }),
    [page, status, debouncedSearch],
  );
  const stats = useAsync(getOrderStats, []);

  const changeFilter = (setter) => (v) => {
    setter(v);
    setPage(1);
  };

  const refresh = () => {
    orders.reload({ silent: true });
    stats.reload({ silent: true });
  };

  const counts = stats.data?.byStatus ?? {};
  const filterOptions = [
    { value: '', label: 'All', count: stats.data?.total },
    ...STATUSES.map((s) => ({ value: s, label: s, count: counts[s] })),
  ];
  const rows = orders.data?.data ?? [];
  const hasFilters = Boolean(status || debouncedSearch);

  return (
    <>
      <PageHeader
        title="Orders"
        description="Track, fulfil and cancel customer orders."
        actions={
          <Button onClick={() => navigate('/orders/new')}>
            <Plus className="h-4 w-4" aria-hidden /> New order
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-stone-200 p-4 md:flex-row md:items-center md:justify-between">
          <SegmentedFilter label="Filter by status" options={filterOptions} value={status} onChange={changeFilter(setStatus)} />
          <SearchInput icon={Search} label="Search by order reference" placeholder="Search reference, e.g. ORD-100012" value={search} onChange={changeFilter(setSearch)} />
        </div>

        {orders.loading && !orders.data ? (
          <SkeletonRows />
        ) : orders.error ? (
          <ErrorState error={orders.error} onRetry={orders.reload} />
        ) : rows.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon={Search}
              title="No matching orders"
              description="Try a different reference or status filter."
              action={<Button variant="secondary" size="sm" onClick={() => { setSearch(''); setStatus(''); setPage(1); }}>Clear filters</Button>}
            />
          ) : (
            <EmptyState
              icon={ReceiptText}
              title="No orders yet"
              description="Orders taken over the phone will appear here."
              action={<Button size="sm" onClick={() => navigate('/orders/new')}>Create first order</Button>}
            />
          )
        ) : (
          <div className={orders.loading ? 'opacity-60 transition-opacity' : undefined}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="border-b border-stone-200 bg-stone-50/60">
                  <tr>
                    <Th>Reference</Th>
                    <Th>Created</Th>
                    <Th className="text-right">Items</Th>
                    <Th className="text-right">Total</Th>
                    <Th>Status</Th>
                    <Th className="w-px"><span className="sr-only">Actions</span></Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {rows.map((o) => (
                    <tr key={o.id} className="cursor-pointer hover:bg-stone-50" onClick={() => navigate(`/orders/${o.id}`)}>
                      <Td className="whitespace-nowrap font-mono font-medium text-stone-900">{o.reference}</Td>
                      <Td>
                        <span className="text-stone-800">{formatDate(o.createdAt)}</span>
                        <span className="ml-2 text-xs text-stone-500">{formatTime(o.createdAt)}</span>
                      </Td>
                      <Td className="text-right tabular text-stone-700">{o.itemCount}</Td>
                      <Td className="text-right font-medium tabular">{formatMoney(o.totalCents)}</Td>
                      <Td><StatusBadge status={o.status} /></Td>
                      <Td>
                        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); navigate(`/orders/${o.id}`); }} aria-label={`View order ${o.reference}`}>
                          <Eye className="h-4 w-4" aria-hidden /> View
                        </Button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={orders.data.meta} onPage={setPage} />
          </div>
        )}
      </Card>

      {openOrderId && (
        <OrderDetailsModal orderId={openOrderId} onClose={() => navigate('/orders')} onUpdated={refresh} />
      )}
    </>
  );
}
