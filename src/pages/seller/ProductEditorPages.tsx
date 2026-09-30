import { useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { qk } from '@/lib/queryClient';
import { usePageMeta } from '@/lib/seo';
import { sellerService } from '@/services/seller';
import { ButtonLink, EmptyState, ErrorState, Skeleton, useToast } from '@/components/ui';
import { PageHeader } from '@/layouts/DashboardLayout';
import { ProductForm } from '@/features/seller/ProductForm';

export function NewProductPage() {
  usePageMeta({ title: 'Add product', noIndex: true });
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  return (
    <>
      <PageHeader title="Add product" description="Listings go live as soon as you publish them." />
      <ProductForm
        submitLabel="Publish product"
        onCancel={() => navigate('/seller/products')}
        onSubmit={async (values) => {
          const p = await sellerService.create(values);
          void qc.invalidateQueries({ queryKey: ['seller'] });
          void qc.invalidateQueries({ queryKey: ['products'] });
          toast.success('Product published', p.title, {
            label: 'View',
            onClick: () => navigate(`/products/${p.id}`),
          });
          navigate('/seller/products');
        }}
      />
    </>
  );
}

export function EditProductPage() {
  const { id = '' } = useParams();
  usePageMeta({ title: 'Edit product', noIndex: true });
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  // The API only returns products owned by the signed-in seller — changing the URL id yields 404/403.
  const product = useQuery({
    queryKey: qk.sellerProduct(id),
    queryFn: () => sellerService.product(id),
    retry: false,
  });

  if (product.isLoading)
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  if (product.isError) {
    if (product.error instanceof ApiError && [400, 403, 404].includes(product.error.status)) {
      return (
        <EmptyState
          icon={<ShieldAlert />}
          title="Product not found"
          description="This product doesn't exist or doesn't belong to your store."
          action={<ButtonLink to="/seller/products">Back to products</ButtonLink>}
        />
      );
    }
    return <ErrorState error={product.error} onRetry={() => product.refetch()} />;
  }
  const p = product.data!;
  return (
    <>
      <PageHeader
        title="Edit product"
        description={p.title}
        actions={
          <ButtonLink to={`/products/${p.id}`} variant="outline" size="sm">
            View listing
          </ButtonLink>
        }
      />
      <ProductForm
        key={p.updatedAt}
        submitLabel="Save changes"
        onCancel={() => navigate('/seller/products')}
        defaultValues={{
          title: p.title,
          description: p.description,
          price: p.price,
          quantity: p.quantity,
          categoryId: p.categoryId,
          condition: p.condition,
          location: p.location ?? '',
          tags: p.tags,
          isActive: p.isActive,
          images: p.images.map((i) => ({
            url: i.url,
            storageKey: i.storageKey ?? undefined,
            provider: i.provider as 'external',
            alt: i.alt ?? undefined,
          })),
        }}
        onSubmit={async (values) => {
          const updated = await sellerService.update(p.id, values);
          qc.setQueryData(qk.sellerProduct(p.id), updated);
          void qc.invalidateQueries({ queryKey: ['seller', 'products'] });
          void qc.invalidateQueries({ queryKey: ['products'] });
          toast.success('Changes saved', updated.title);
          navigate('/seller/products');
        }}
      />
    </>
  );
}
