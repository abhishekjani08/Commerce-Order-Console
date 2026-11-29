import { useState } from 'react';
import { Ban, PackageCheck, Truck } from 'lucide-react';
import { getOrder, updateOrderStatus, errorMessage } from '../lib/api.js';
import { formatDateTime, formatMoney } from '../lib/format.js';
import { useAsync } from '../hooks/useAsync.js';
import { useToast } from './Toast.jsx';
import { Button, ConfirmDialog, ErrorState, Modal, Spinner, StatusBadge, Td, Th, cx } from './ui.jsx';

const ACTIONS = {
  Packed: { label: 'Mark as packed', icon: PackageCheck, variant: 'primary' },
  Shipped: { label: 'Mark as shipped', icon: Truck, variant: 'primary' },
  Cancelled: { label: 'Cancel order', icon: Ban, variant: 'danger' },
};

function Timeline({ history }) {
  return (
    <ol className="space-y-3">
      {history.map((h, i) => (
        <li key={`${h.status}-${i}`} className="flex items-start gap-3">
          <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', i === history.length - 1 ? 'bg-brand-600' : 'bg-stone-300')} aria-hidden />
          <div>
            <p className="text-sm font-medium text-stone-800">{h.status}</p>
            <p className="text-xs text-stone-500">{formatDateTime(h.at)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function OrderDetailsModal({ orderId, onClose, onUpdated }) {
  const toast = useToast();
  const { data: order, loading, error, reload } = useAsync(() => getOrder(orderId), [orderId]);
  const [pending, setPending] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  async function transition(status) {
    setPending(status);
    try {
      const updated = await updateOrderStatus(order.id, status);
      toast.success(`Order ${updated.reference} ${status.toLowerCase()}`, status === 'Cancelled' ? 'Stock has been returned to inventory.' : undefined);
      setConfirmCancel(false);
      await reload({ silent: true });
      onUpdated?.(updated);
    } catch (err) {
      toast.error('Status update failed', errorMessage(err));
      setConfirmCancel(false);
      await reload({ silent: true });
      onUpdated?.();
    } finally {
      setPending(null);
    }
  }

  const actions = order?.allowedTransitions ?? [];
  const forward = actions.filter((a) => a !== 'Cancelled');

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={order ? `Order ${order.reference}` : 'Order details'}
        footer={
          order && (
            <>
              {actions.length === 0 && <p className="mr-auto self-center text-xs text-stone-500">This order is {order.status.toLowerCase()} — no further actions.</p>}
              {actions.includes('Cancelled') && (
                <Button variant="secondary" className="mr-auto text-red-700" onClick={() => setConfirmCancel(true)} disabled={!!pending}>
                  <Ban className="h-4 w-4" aria-hidden /> Cancel order
                </Button>
              )}
              <Button variant="secondary" onClick={onClose}>Close</Button>
              {forward.map((s) => {
                const { label, icon: Icon, variant } = ACTIONS[s];
                return (
                  <Button key={s} variant={variant} onClick={() => transition(s)} loading={pending === s} disabled={!!pending}>
                    {pending !== s && <Icon className="h-4 w-4" aria-hidden />} {label}
                  </Button>
                );
              })}
            </>
          )
        }
      >
        {loading && !order && <Spinner label="Loading order…" />}
        {error && !order && <ErrorState error={error} onRetry={reload} />}
        {order && (
          <div className="grid gap-6 p-5 md:grid-cols-[1fr_180px]">
            <div className="min-w-0 space-y-5">
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-stone-500">Reference</dt>
                  <dd className="mt-0.5 font-mono text-sm font-medium">{order.reference}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Order date</dt>
                  <dd className="mt-0.5 text-sm">{formatDateTime(order.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Status</dt>
                  <dd className="mt-1"><StatusBadge status={order.status} /></dd>
                </div>
              </dl>

              <div className="overflow-x-auto rounded-md border border-stone-200">
                <table className="w-full min-w-[480px]">
                  <thead className="bg-stone-50">
                    <tr>
                      <Th>Product</Th>
                      <Th className="text-right">Unit price</Th>
                      <Th className="text-right">Qty</Th>
                      <Th className="text-right">Line total</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {order.items.map((item) => (
                      <tr key={item.product}>
                        <Td>
                          <p className="font-medium text-stone-900">{item.name}</p>
                          <p className="font-mono text-xs text-stone-500">{item.sku}</p>
                        </Td>
                        <Td className="text-right tabular">{formatMoney(item.unitPriceCents)}</Td>
                        <Td className="text-right tabular">{item.quantity}</Td>
                        <Td className="text-right font-medium tabular">{formatMoney(item.lineTotalCents)}</Td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-stone-200 bg-stone-50">
                    <tr>
                      <Td colSpan={2} className="text-stone-500">{order.itemCount} {order.itemCount === 1 ? 'unit' : 'units'}</Td>
                      <Td className="text-right font-medium text-stone-700">Grand total</Td>
                      <Td className="text-right text-base font-semibold tabular">{formatMoney(order.totalCents)}</Td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="text-xs text-stone-400">Prices are captured at the time of order and are not affected by later catalogue changes.</p>
            </div>

            <div>
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-stone-500">History</h3>
              <Timeline history={order.statusHistory} />
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this order?"
        message={
          <>
            Order <span className="font-mono font-medium text-stone-900">{order?.reference}</span> will be cancelled and all{' '}
            {order?.itemCount} units returned to stock. This cannot be undone.
          </>
        }
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        loading={pending === 'Cancelled'}
        onConfirm={() => transition('Cancelled')}
        onCancel={() => setConfirmCancel(false)}
      />
    </>
  );
}
