import { LayoutDashboard, Package, PackagePlus, Settings, ShoppingCart } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthProvider';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { ButtonLink } from '@/components/ui';

const items = [
  { to: '/seller', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/seller/products', label: 'Products', icon: Package, end: true },
  { to: '/seller/products/new', label: 'Add product', icon: PackagePlus },
  { to: '/seller/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/account/seller', label: 'Store settings', icon: Settings },
];

export default function SellerLayout() {
  const { user } = useAuth();
  return (
    <DashboardLayout
      title="Seller"
      subtitle={user?.sellerProfile?.storeName}
      items={items}
      footer={
        user?.sellerProfile ? (
          <ButtonLink
            to={`/sellers/${user.sellerProfile.id}`}
            variant="outline"
            size="sm"
            className="w-full"
          >
            View public store
          </ButtonLink>
        ) : undefined
      }
    />
  );
}
