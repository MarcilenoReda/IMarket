import { usePageMeta } from '@/lib/seo';
import { BuyerOrders } from '@/features/checkout/OrdersView';

export default function OrdersPage() {
  usePageMeta({ title: 'My orders', noIndex: true });
  return (
    <div className="container-app max-w-4xl py-8">
      <h1 className="mb-6 text-2xl font-semibold sm:text-3xl">My orders</h1>
      <BuyerOrders />
    </div>
  );
}
