import { Heart, KeyRound, MapPin, Package, Store, UserRound } from 'lucide-react';
import { DashboardLayout } from '@/layouts/DashboardLayout';

const items = [
  { to: '/account', label: 'Profile', icon: UserRound, end: true },
  { to: '/account/orders', label: 'Orders', icon: Package },
  { to: '/account/favorites', label: 'Favorites', icon: Heart },
  { to: '/account/addresses', label: 'Addresses', icon: MapPin },
  { to: '/account/security', label: 'Security', icon: KeyRound },
  { to: '/account/seller', label: 'Seller settings', icon: Store },
];

export default function AccountLayout() {
  return <DashboardLayout title="Account" items={items} />;
}
