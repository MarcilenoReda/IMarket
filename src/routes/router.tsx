import { lazy } from 'react';
import { createBrowserRouter, useRouteError } from 'react-router';
import { RootLayout } from '@/layouts/RootLayout';
import { ErrorState } from '@/components/ui';
import { GuestOnly, RequireAuth, RequireRole, RequireSeller } from './guards';

// Route-level code splitting keeps the initial bundle small.
const HomePage = lazy(() => import('@/pages/HomePage'));
const MarketplacePage = lazy(() => import('@/pages/MarketplacePage'));
const ProductDetailPage = lazy(() => import('@/pages/ProductDetailPage'));
const SellerProfilePage = lazy(() => import('@/pages/SellerProfilePage'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage'));
const CartPage = lazy(() => import('@/pages/CartPage'));
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage'));
const OrdersPage = lazy(() => import('@/pages/OrdersPage'));
const OrderDetailPage = lazy(() => import('@/pages/OrderDetailPage'));
const FavoritesPage = lazy(() => import('@/pages/FavoritesPage'));
const MessagesPage = lazy(() => import('@/pages/MessagesPage'));
const BecomeSellerPage = lazy(() => import('@/pages/BecomeSellerPage'));
const NotFoundPage = lazy(() =>
  import('@/pages/StatusPages').then((m) => ({ default: m.NotFoundPage })),
);
const ForbiddenPage = lazy(() =>
  import('@/pages/StatusPages').then((m) => ({ default: m.ForbiddenPage })),
);

const AccountLayout = lazy(() => import('@/pages/account/AccountLayout'));
const ProfilePage = lazy(() => import('@/pages/account/ProfilePage'));
const AddressesPage = lazy(() => import('@/pages/account/AddressesPage'));
const SecurityPage = lazy(() => import('@/pages/account/SecurityPage'));
const SellerSettingsPage = lazy(() => import('@/pages/account/SellerSettingsPage'));
const AccountOrders = lazy(() =>
  import('@/features/checkout/OrdersView').then((m) => ({
    default: () => (
      <>
        <h1 className="mb-6 text-2xl font-semibold">Orders</h1>
        <m.BuyerOrders />
      </>
    ),
  })),
);
const AccountFavorites = lazy(() =>
  import('@/pages/FavoritesPage').then((m) => ({
    default: () => (
      <>
        <h1 className="mb-6 text-2xl font-semibold">Favorites</h1>
        <m.FavoritesView />
      </>
    ),
  })),
);

const SellerLayout = lazy(() => import('@/pages/seller/SellerLayout'));
const SellerDashboardPage = lazy(() => import('@/pages/seller/SellerDashboardPage'));
const SellerProductsPage = lazy(() => import('@/pages/seller/SellerProductsPage'));
const NewProductPage = lazy(() =>
  import('@/pages/seller/ProductEditorPages').then((m) => ({ default: m.NewProductPage })),
);
const EditProductPage = lazy(() =>
  import('@/pages/seller/ProductEditorPages').then((m) => ({ default: m.EditProductPage })),
);
const SellerOrdersPage = lazy(() => import('@/pages/seller/SellerOrdersPage'));

const AdminLayout = lazy(() => import('@/pages/admin/AdminLayout'));
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage'));
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminUsersPage'));
const AdminSellersPage = lazy(() =>
  import('@/pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminSellersPage })),
);
const AdminProductsPage = lazy(() => import('@/pages/admin/AdminProductsPage'));
const AdminOrdersPage = lazy(() => import('@/pages/admin/AdminOrdersPage'));
const AdminCategoriesPage = lazy(() => import('@/pages/admin/AdminCategoriesPage'));
const AdminReportsPage = lazy(() => import('@/pages/admin/AdminReportsPage'));

function RouteError() {
  const error = useRouteError();
  // A failed lazy chunk usually means a new deploy — a reload fixes it.
  const chunkError =
    error instanceof Error && /dynamically imported module|Loading chunk/i.test(error.message);
  return (
    <div className="container-app py-20">
      <ErrorState
        title={chunkError ? 'A new version is available' : 'Something went wrong'}
        error={chunkError ? new Error('Reload the page to get the latest version.') : error}
        onRetry={() => window.location.reload()}
      />
    </div>
  );
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'marketplace', element: <MarketplacePage /> },
      { path: 'products/:id', element: <ProductDetailPage /> },
      { path: 'sellers/:id', element: <SellerProfilePage /> },
      {
        element: <GuestOnly />,
        children: [
          { path: 'login', element: <LoginPage /> },
          { path: 'register', element: <RegisterPage /> },
          { path: 'forgot-password', element: <ForgotPasswordPage /> },
        ],
      },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: 'cart', element: <CartPage /> },
          { path: 'checkout', element: <CheckoutPage /> },
          { path: 'orders', element: <OrdersPage /> },
          { path: 'orders/:id', element: <OrderDetailPage /> },
          { path: 'favorites', element: <FavoritesPage /> },
          { path: 'messages', element: <MessagesPage /> },
          { path: 'messages/:id', element: <MessagesPage /> },
          { path: 'sell', element: <BecomeSellerPage /> },
          {
            path: 'account',
            element: <AccountLayout />,
            children: [
              { index: true, element: <ProfilePage /> },
              { path: 'orders', element: <AccountOrders /> },
              { path: 'favorites', element: <AccountFavorites /> },
              { path: 'addresses', element: <AddressesPage /> },
              { path: 'security', element: <SecurityPage /> },
              { path: 'seller', element: <SellerSettingsPage /> },
            ],
          },
          {
            path: 'seller',
            element: (
              <RequireSeller>
                <SellerLayout />
              </RequireSeller>
            ),
            children: [
              { index: true, element: <SellerDashboardPage /> },
              { path: 'products', element: <SellerProductsPage /> },
              { path: 'products/new', element: <NewProductPage /> },
              { path: 'products/:id/edit', element: <EditProductPage /> },
              { path: 'orders', element: <SellerOrdersPage /> },
            ],
          },
          {
            path: 'admin',
            element: (
              <RequireRole roles={['ADMIN']}>
                <AdminLayout />
              </RequireRole>
            ),
            children: [
              { index: true, element: <AdminDashboardPage /> },
              { path: 'users', element: <AdminUsersPage /> },
              { path: 'sellers', element: <AdminSellersPage /> },
              { path: 'products', element: <AdminProductsPage /> },
              { path: 'orders', element: <AdminOrdersPage /> },
              { path: 'categories', element: <AdminCategoriesPage /> },
              { path: 'reports', element: <AdminReportsPage /> },
            ],
          },
        ],
      },
      { path: '403', element: <ForbiddenPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
