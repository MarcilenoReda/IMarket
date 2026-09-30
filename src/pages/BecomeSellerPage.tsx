import { Navigate } from 'react-router';
import { BarChart3, Boxes, MessageCircle, Store } from 'lucide-react';
import { usePageMeta } from '@/lib/seo';
import { useAuth } from '@/features/auth/AuthProvider';
import { Card } from '@/components/ui';
import { StoreForm } from '@/features/seller/StoreForm';
import { useBecomeSeller } from '@/features/seller/useBecomeSeller';

const perks = [
  {
    icon: Boxes,
    title: 'List in minutes',
    text: 'Add photos, set a price and quantity — your listing goes live instantly.',
  },
  {
    icon: MessageCircle,
    title: 'Talk to buyers',
    text: 'Answer questions in your inbox without sharing your number.',
  },
  {
    icon: BarChart3,
    title: 'Track your sales',
    text: 'A dashboard with revenue, orders, top products and low-stock alerts.',
  },
];

export default function BecomeSellerPage() {
  usePageMeta({
    title: 'Start selling',
    description: 'Open a free store on MarketHub and sell to buyers near you.',
  });
  const { user, isSeller } = useAuth();
  const becomeSeller = useBecomeSeller();
  if (isSeller) return <Navigate to="/seller" replace />;
  return (
    <div className="container-app grid gap-10 py-10 lg:grid-cols-[1fr_440px] lg:py-16">
      <div>
        <span className="bg-primary-soft text-primary flex size-12 items-center justify-center rounded-xl">
          <Store className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-5 max-w-lg text-3xl font-semibold sm:text-4xl">
          Open your store on MarketHub.
        </h1>
        <p className="text-muted mt-3 max-w-lg">
          It's free, and you keep using the same account to buy. Sellers get a public store page and
          a dashboard for products, orders and sales.
        </p>
        <ul className="mt-10 space-y-6">
          {perks.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <Icon className="text-primary mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">{title}</p>
                <p className="text-muted text-sm">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <Card className="h-fit p-6">
        <h2 className="mb-5 text-lg font-semibold">Set up your store</h2>
        {user?.status !== 'ACTIVE' ? (
          <p className="text-muted text-sm">
            Your account is restricted, so you can't open a store right now.
          </p>
        ) : (
          <StoreForm
            submitLabel="Open my store"
            defaultValues={{ storeName: user ? `${user.name.split(' ')[0]}'s Store` : '' }}
            onSubmit={becomeSeller}
          />
        )}
      </Card>
    </div>
  );
}
