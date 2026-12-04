'use client';

import type { NavPage } from '@/components/Sidebar';
import CustomersPage from './pages/CustomersPage';
import InventoryPage from './pages/InventoryPage';
import OrdersPage from './pages/OrdersPage';
import ProductsPage from './pages/ProductsPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import SuppliersPage from './pages/SuppliersPage';
import type { PageProps } from './pages/types';

export default function AdminPages({ page, ...props }: PageProps & { page: NavPage }) {
  switch (page) {
    case 'Products': return <ProductsPage {...props} />;
    case 'Inventory': return <InventoryPage {...props} />;
    case 'Suppliers': return <SuppliersPage {...props} />;
    case 'Purchases': return <OrdersPage variant="purchases" {...props} />;
    case 'Sales': return <OrdersPage variant="sales" {...props} />;
    case 'Customers': return <CustomersPage {...props} />;
    case 'Reports': return <ReportsPage {...props} />;
    case 'Settings': return <SettingsPage {...props} />;
    default: return null;
  }
}
