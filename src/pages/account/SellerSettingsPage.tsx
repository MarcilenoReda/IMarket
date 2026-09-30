import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, LayoutDashboard, Store } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthProvider';
import { sellerService } from '@/services/seller';
import { ButtonLink, Card, CardHeader, ErrorState, Skeleton, useToast } from '@/components/ui';
import { PageHeader } from '@/layouts/DashboardLayout';
import { StoreForm } from '@/features/seller/StoreForm';
import { useBecomeSeller } from '@/features/seller/useBecomeSeller';

function StoreSettings() {
  const profile = useQuery({ queryKey: ['seller', 'profile'], queryFn: sellerService.profile });
  const { user, setUser } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  if (profile.isError)
    return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;
  if (!profile.data) return <Skeleton className="h-80 rounded-xl" />;
  const p = profile.data;
  return (
    <Card>
      <CardHeader
        title="Store profile"
        description="This is what buyers see on your public store page."
        action={
          <ButtonLink to={`/sellers/${p.id}`} variant="ghost" size="sm">
            <ExternalLink className="size-4" /> View store
          </ButtonLink>
        }
      />
      <div className="p-5">
        <StoreForm
          submitLabel="Save store"
          defaultValues={{ storeName: p.storeName, bio: p.bio ?? '', location: p.location ?? '' }}
          onSubmit={async (v) => {
            const updated = await sellerService.updateProfile(v);
            qc.setQueryData(['seller', 'profile'], updated);
            void qc.invalidateQueries({ queryKey: ['sellers', p.id] });
            if (user)
              setUser({ ...user, sellerProfile: { id: updated.id, storeName: updated.storeName } });
            toast.success('Store updated');
          }}
        />
      </div>
    </Card>
  );
}

export default function SellerSettingsPage() {
  const { isSeller, user } = useAuth();
  const becomeSeller = useBecomeSeller();
  return (
    <>
      <PageHeader
        title="Seller settings"
        description={
          isSeller
            ? 'Manage how your store appears to buyers.'
            : 'Open a free store and start selling to local buyers.'
        }
        actions={
          isSeller ? (
            <ButtonLink to="/seller" variant="outline">
              <LayoutDashboard className="size-4" /> Seller dashboard
            </ButtonLink>
          ) : undefined
        }
      />
      {isSeller ? (
        <StoreSettings />
      ) : (
        <Card>
          <CardHeader
            title="Become a seller"
            description="No fees to list. Your account stays the same — you just get a store and a dashboard."
          />
          <div className="p-5">
            {user?.status !== 'ACTIVE' ? (
              <p className="text-muted flex items-center gap-2 text-sm">
                <Store className="size-4" aria-hidden="true" /> Your account is restricted, so you
                can't open a store right now. Contact support for help.
              </p>
            ) : (
              <StoreForm
                submitLabel="Open my store"
                defaultValues={{ storeName: user ? `${user.name.split(' ')[0]}'s Store` : '' }}
                onSubmit={becomeSeller}
              />
            )}
          </div>
        </Card>
      )}
    </>
  );
}
