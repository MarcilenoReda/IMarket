import {
  BarChart3,
  FolderTree,
  LayoutDashboard,
  Package,
  ShoppingCart,
  Store,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '@/layouts/DashboardLayout';

const items = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/sellers', label: 'Sellers', icon: Store },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
];

export default function AdminLayout() {
  return <DashboardLayout title="Admin" subtitle="Platform management" items={items} />;
}
