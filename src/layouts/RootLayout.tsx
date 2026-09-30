import { Suspense } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import { Footer } from '@/components/layout/Footer';
import { MobileTabBar } from '@/components/layout/MobileTabBar';
import { Navbar } from '@/components/layout/Navbar';
import { LoadingSpinner } from '@/components/ui';

export function RootLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main id="main" className="flex-1 pb-24 md:pb-0">
        <Suspense fallback={<LoadingSpinner className="min-h-[60vh]" />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <MobileTabBar />
      {/* Fresh page loads all share the key "default"; key those by URL so a
          reload never restores another page's scroll position. */}
      <ScrollRestoration
        getKey={(loc) => (loc.key === 'default' ? loc.pathname + loc.search : loc.key)}
      />
    </div>
  );
}
