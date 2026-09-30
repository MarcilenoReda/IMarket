import { Link } from 'react-router';
import { useCategories } from '@/hooks/useCategories';
import { LogoMark } from './Logo';

export function Footer() {
  const { data: categories } = useCategories();
  return (
    <footer className="border-border bg-surface mt-24 border-t pb-20 md:pb-0">
      <div className="container-app grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Link to="/" className="inline-flex items-center gap-2">
            <LogoMark />
            <span className="font-display text-lg font-semibold">MarketHub</span>
          </Link>
          <p className="text-muted mt-3 max-w-xs text-sm">
            A local marketplace for buying and selling new and pre-loved things with people near
            you.
          </p>
          <p className="text-faint mt-4 text-xs">
            Portfolio project · Payments are simulated — no real charges are made.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold">Shop</h2>
          <ul className="text-muted mt-3 space-y-2 text-sm">
            <li>
              <Link className="hover:text-text" to="/marketplace">
                All products
              </Link>
            </li>
            {(categories ?? []).slice(0, 4).map((c) => (
              <li key={c.id}>
                <Link className="hover:text-text" to={`/marketplace?category=${c.slug}`}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold">Sell</h2>
          <ul className="text-muted mt-3 space-y-2 text-sm">
            <li>
              <Link className="hover:text-text" to="/sell">
                Become a seller
              </Link>
            </li>
            <li>
              <Link className="hover:text-text" to="/seller">
                Seller dashboard
              </Link>
            </li>
            <li>
              <Link className="hover:text-text" to="/seller/products/new">
                List a product
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold">Account</h2>
          <ul className="text-muted mt-3 space-y-2 text-sm">
            <li>
              <Link className="hover:text-text" to="/account">
                Profile
              </Link>
            </li>
            <li>
              <Link className="hover:text-text" to="/orders">
                Orders
              </Link>
            </li>
            <li>
              <Link className="hover:text-text" to="/favorites">
                Favorites
              </Link>
            </li>
            <li>
              <Link className="hover:text-text" to="/messages">
                Messages
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-border border-t">
        <div className="container-app text-faint flex flex-col gap-2 py-5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} MarketHub. Built with React, Hono, Prisma &amp; PostgreSQL.
          </p>
          <p>Made in Davao, Philippines</p>
        </div>
      </div>
    </footer>
  );
}
