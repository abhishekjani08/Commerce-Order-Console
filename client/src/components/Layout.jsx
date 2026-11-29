import { useState } from 'react';
import { LayoutDashboard, Menu, Package, PlusCircle, ReceiptText, ShoppingBag, X } from 'lucide-react';
import { cx } from './ui.jsx';

export const NAV = [
  { href: '#/', label: 'Dashboard', icon: LayoutDashboard, match: (p) => p === '/' },
  { href: '#/orders', label: 'Orders', icon: ReceiptText, match: (p) => p.startsWith('/orders') && p !== '/orders/new' },
  { href: '#/orders/new', label: 'New order', icon: PlusCircle, match: (p) => p === '/orders/new' },
  { href: '#/products', label: 'Inventory', icon: Package, match: (p) => p.startsWith('/products') },
];

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-700 text-white">
        <ShoppingBag className="h-4 w-4" aria-hidden />
      </div>
      <div className="leading-tight">
        <p className="text-sm font-semibold text-stone-900">Order Console</p>
        <p className="text-[11px] text-stone-500">Store operations</p>
      </div>
    </div>
  );
}

function NavLinks({ path, onNavigate }) {
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {NAV.map(({ href, label, icon: Icon, match }) => {
        const active = match(path);
        return (
          <a
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cx(
              'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
              active ? 'bg-brand-50 text-brand-800' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900',
            )}
          >
            <Icon className={cx('h-4 w-4', active ? 'text-brand-700' : 'text-stone-400')} aria-hidden />
            {label}
          </a>
        );
      })}
    </nav>
  );
}

export default function Layout({ path, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-stone-200 bg-white px-4 py-5 lg:flex">
        <Brand />
        <div className="mt-8 mb-2 px-2.5 text-[11px] font-medium uppercase tracking-wider text-stone-400">Workspace</div>
        <NavLinks path={path} />
        <div className="mt-auto rounded-md border border-stone-200 bg-stone-50 p-3 text-xs text-stone-500">
          Telephone order desk
          <p className="mt-0.5 text-stone-400">Prices in GBP · stock updates live</p>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-stone-200 bg-white px-4 lg:hidden">
        <Brand />
        <button type="button" onClick={() => setOpen(true)} className="rounded-md p-2 text-stone-600 hover:bg-stone-100" aria-label="Open navigation">
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-stone-900/40" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute inset-y-0 left-0 w-64 bg-white px-4 py-5 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <Brand />
              <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100" aria-label="Close navigation">
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavLinks path={path} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main className="lg:pl-60">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
