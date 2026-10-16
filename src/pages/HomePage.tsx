import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BadgeCheck, MessageCircle, ShieldCheck, Store } from 'lucide-react';
import type { ProductCardDTO } from '@shared/types';
import { qk } from '@/lib/queryClient';
import { usePageMeta } from '@/lib/seo';
import { catalogService } from '@/services/catalog';
import { useCategories } from '@/hooks/useCategories';
import { useAuth } from '@/features/auth/AuthProvider';
import { ButtonLink, ErrorState, Skeleton } from '@/components/ui';
import { CategoryIcon } from '@/components/product/CategoryIcon';
import { ProductGrid, ProductGridSkeleton } from '@/components/product/ProductGrid';
import { SearchBar } from '@/components/product/SearchBar';

function Section({
  title,
  description,
  href,
  children,
}: {
  title: string;
  description?: string;
  href?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="container-app mt-16 sm:mt-20" aria-labelledby={title.replace(/\s+/g, '-')}>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h2 id={title.replace(/\s+/g, '-')} className="text-xl font-semibold sm:text-2xl">
            {title}
          </h2>
          {description && <p className="text-muted mt-1 text-sm">{description}</p>}
        </div>
        {href && (
          <Link
            to={href}
            className="text-primary inline-flex shrink-0 items-center gap-1 text-sm font-medium hover:underline"
          >
            View all <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function HeroCollage({ products }: { products: ProductCardDTO[] | undefined }) {
  const items = products?.filter((p) => p.image).slice(0, 3);
  if (!items) {
    return (
      <div className="grid grid-cols-2 gap-3" aria-hidden="true">
        <Skeleton className="row-span-2 aspect-[3/4] rounded-2xl" />
        <Skeleton className="aspect-square rounded-2xl" />
        <Skeleton className="aspect-square rounded-2xl" />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3">
      {items.map((p, i) => (
        <Link
          key={p.id}
          to={`/products/${p.id}`}
          className={`group border-border bg-surface-2 relative overflow-hidden rounded-2xl border ${i === 0 ? 'row-span-2' : 'aspect-square'}`}
        >
          <img
            src={p.image!.url}
            alt={p.title}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            fetchPriority={i === 0 ? 'high' : 'auto'}
          />
          <span className="bg-surface/90 absolute inset-x-2 bottom-2 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs shadow-sm backdrop-blur">
            <span className="truncate font-medium">{p.title}</span>
            <span className="tabular shrink-0 font-semibold">₱{p.price.toLocaleString()}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

export default function HomePage() {
  usePageMeta({
    title: '',
    description:
      'Discover new and pre-loved products from local sellers across Mindanao. Search, chat with sellers and check out securely on MarketHub.',
  });
  const { user, isSeller } = useAuth();
  const feed = useQuery({
    queryKey: [...qk.home, user?.id ?? 'anon'],
    queryFn: catalogService.home,
  });
  const categories = useCategories();

  return (
    <>
      <section className="market-glow border-border overflow-hidden border-b">
        <div className="container-app grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <div className="animate-fade-up">
            <p className="border-border bg-surface/80 text-muted inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] shadow-sm backdrop-blur">
              <span className="bg-primary size-1.5 rounded-full" aria-hidden="true" /> Your
              neighbourhood marketplace
            </p>
            <h1 className="mt-5 max-w-2xl text-4xl leading-[1.02] font-semibold tracking-[-0.04em] sm:text-6xl">
              Good finds, <span className="text-primary">closer to home.</span>
            </h1>
            <p className="text-muted mt-5 max-w-lg text-base leading-7 sm:text-lg">
              MarketHub connects local buyers and sellers. Find great deals on new and pre-loved
              items, message sellers directly and check out in a few taps.
            </p>
            <SearchBar size="lg" className="mt-8 max-w-2xl" />
            <div className="animate-fade-up animate-delay-1 mt-4 flex flex-wrap gap-2" aria-label="Popular categories">
              {(categories.data ?? []).slice(0, 5).map((c) => (
                <Link
                  key={c.id}
                  to={`/marketplace?category=${c.slug}`}
                  className="border-border bg-bg text-muted hover:border-border-strong hover:text-text rounded-full border px-3 py-1.5 text-xs font-medium transition-colors"
                >
                  {c.name}
                </Link>
              ))}
            </div>
            <ul className="text-muted mt-10 grid max-w-xl grid-cols-1 gap-4 text-sm sm:grid-cols-3">
              <li className="flex items-center gap-2">
                <ShieldCheck className="text-primary size-4" aria-hidden="true" /> Secure checkout
              </li>
              <li className="flex items-center gap-2">
                <MessageCircle className="text-primary size-4" aria-hidden="true" /> Chat with
                sellers
              </li>
              <li className="flex items-center gap-2">
                <BadgeCheck className="text-primary size-4" aria-hidden="true" /> Verified reviews
              </li>
            </ul>
          </div>
          <div className="animate-fade-up animate-delay-2 hidden sm:block">
            <HeroCollage products={feed.data?.featured} />
            <div className="mt-4 flex items-center justify-between gap-3 px-1">
              <div>
                <p className="text-text text-sm font-semibold">A better way to browse local</p>
                <p className="text-muted text-xs">Fresh listings, real sellers, zero noise.</p>
              </div>
              <Link to="/marketplace" className="text-primary inline-flex items-center gap-1 text-sm font-semibold hover:underline">
                Explore <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {feed.isError ? (
        <div className="container-app mt-12">
          <ErrorState error={feed.error} onRetry={() => feed.refetch()} />
        </div>
      ) : (
        <>
          <Section
            title="Featured products"
            description="Top-rated listings from trusted sellers"
            href="/marketplace?sort=rating"
          >
            {feed.data ? (
              <ProductGrid products={feed.data.featured} />
            ) : (
              <ProductGridSkeleton count={4} />
            )}
          </Section>

          <Section title="Popular categories" href="/marketplace">
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
              {(categories.data ?? Array.from({ length: 9 }, () => null)).map((c, i) => (
                <li key={c?.id ?? i}>
                  {c ? (
                    <Link
                      to={`/marketplace?category=${c.slug}`}
                      className="group border-border bg-surface hover:border-border-strong flex h-full flex-col items-center gap-2 rounded-xl border px-2 py-5 text-center transition-[border-color,box-shadow] hover:shadow-md"
                    >
                      <span className="bg-primary-soft text-primary flex size-11 items-center justify-center rounded-full transition-transform group-hover:scale-105">
                        <CategoryIcon name={c.icon} className="size-5" />
                      </span>
                      <span className="text-sm font-medium">{c.name}</span>
                      <span className="text-faint tabular text-xs">
                        {c.productCount ?? 0} items
                      </span>
                    </Link>
                  ) : (
                    <Skeleton className="h-32 rounded-xl" />
                  )}
                </li>
              ))}
            </ul>
          </Section>

          <Section
            title="Recently listed"
            description="Fresh finds added by sellers this week"
            href="/marketplace?sort=newest"
          >
            {feed.data ? (
              <ProductGrid products={feed.data.recent} priorityCount={0} />
            ) : (
              <ProductGridSkeleton />
            )}
          </Section>

          <Section
            title={feed.data?.personalised ? 'Recommended for you' : 'Popular right now'}
            description={
              feed.data?.personalised
                ? 'Based on your favorites and past orders'
                : 'What local buyers are picking up'
            }
            href="/marketplace?sort=popular"
          >
            {feed.data ? (
              <ProductGrid products={feed.data.recommended} priorityCount={0} />
            ) : (
              <ProductGridSkeleton />
            )}
          </Section>
        </>
      )}

      <section className="container-app mt-20 mb-4">
        <div className="bg-primary text-primary-fg relative grid items-center gap-8 overflow-hidden rounded-[2rem] px-6 py-10 shadow-lg sm:px-12 sm:py-14 lg:grid-cols-[1.4fr_1fr]">
          <div className="pointer-events-none absolute -right-16 -bottom-24 size-72 rounded-full border-[32px] border-primary-fg/10" aria-hidden="true" />
          <div>
            <Store className="size-8 opacity-90" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-semibold sm:text-3xl">
              Turn your extra stuff into income.
            </h2>
            <p className="text-primary-fg/80 mt-3 max-w-lg">
              Open a free store in under a minute. List products with photos, manage inventory,
              fulfil orders and track your sales from one dashboard.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
            <ButtonLink
              to={isSeller ? '/seller' : user ? '/sell' : '/register?next=/sell'}
              size="lg"
              className="bg-primary-fg text-primary hover:bg-primary-fg/90"
            >
              {isSeller ? 'Go to seller dashboard' : 'Start selling'}
            </ButtonLink>
            <ButtonLink
              to="/marketplace"
              size="lg"
              variant="ghost"
              className="text-primary-fg hover:bg-primary-fg/10"
            >
              Browse first
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
