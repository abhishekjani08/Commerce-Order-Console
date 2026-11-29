import { useEffect, useState } from 'react';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Orders from './pages/Orders.jsx';
import CreateOrder from './pages/CreateOrder.jsx';
import Products from './pages/Products.jsx';
import { currentPath } from './lib/router.js';


export default function App() {
  const [path, setPath] = useState(currentPath);

  useEffect(() => {
    const onChange = () => {
      setPath(currentPath());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  let page;
  if (path === '/orders/new') page = <CreateOrder />;
  else if (path.startsWith('/orders')) page = <Orders openOrderId={path.split('/')[2] || null} />;
  else if (path.startsWith('/products')) page = <Products />;
  else page = <Dashboard />;

  return <Layout path={path}>{page}</Layout>;
}
