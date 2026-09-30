# MarketHub

MarketHub is a full-stack local marketplace. People can browse and search products, save favorites, message sellers, check out with a simulated payment, and follow their orders. Any user can open a store and manage listings, inventory and orders from a seller dashboard. Admins moderate users, stores, products, orders and categories, and see platform reports.

Everything the UI shows comes from PostgreSQL through a typed REST API. The app has no static mock arrays, and the dashboards don't use hardcoded numbers.

> **Payments are simulated.** Card checkout uses a mock payment provider and no card details are collected. Cash on delivery is recorded as a manual payment. The UI and order history label both as simulated or manual, and neither claims a real processor charged anything.

---

## Features

**Buyers**

- Home page with featured, recent and popular products plus DB-backed categories
- Marketplace with debounced search, category, price range, condition, location and in-stock filters, sorting and pagination. Every filter lives in the URL, so results can be shared and bookmarked.
- Product detail page: image gallery, stock status, seller card, reviews with a rating breakdown, and related products
- Public seller store pages
- Favorites, cart (quantity capped at available stock), and a multi-seller checkout that creates one order per seller
- Checkout with a saved shipping address, card (simulated) or cash on delivery, and a "simulate a declined payment" switch for testing the failure path
- Order history with status tabs and an order timeline. Buyers can cancel while an order is still pending or confirmed.
- Reviews, allowed only for items the buyer actually received (one review per purchased item)
- Buyer ↔ seller messaging tied to a product, with unread badges (polling)
- Account: profile (avatar upload or image URL, name, phone, bio), email change (needs the current password), address book with a default address, password change, and signing out of other sessions

**Sellers**

- "Become a seller" flow: any user can open a store from the app
- Dashboard with revenue, orders, units sold, rating, sales and order charts (7/30/90 days), top products, low-stock alerts and recent orders. All figures are computed from real orders.
- Product management: create/edit with validation, up to 8 images (upload or URL, reorder, choose a cover), tags, condition, stock and location. Sellers can also hide/show, update inventory, soft-delete and search/filter/sort their listings.
- Order management: status filters and transitions (confirm → processing → shipped → delivered, or cancel with stock restored). Every step is recorded on the timeline.
- Store settings (name, bio, location, logo)

**Admins**

- Overview charts (user growth, new listings, order activity), products by category, orders by status
- Users: search, filter by role or status, view details, restrict/suspend/reactivate accounts, and approve a user as a seller. Admin accounts are protected from status changes.
- Sellers, products (hide/restore any listing), and all orders (with status intervention)
- Categories: create, edit, reorder and delete. A category that still has products can't be deleted.
- Reports: revenue over time, revenue by category, top sellers

**Across the app**

- Light and dark themes, responsive layouts with a dedicated mobile tab bar and filter sheet, skeleton loaders, empty and error states, toasts (no `alert()`), and accessible forms (labels, error text, focus management)
- Per-route document titles and meta descriptions

## Tech Stack

| Layer    | Tools                                                                                                                        |
| -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, TanStack Query 5, React Hook Form + Zod, Lucide icons, Recharts |
| Backend  | Node.js, TypeScript, Hono (REST API), Zod validation, centralized error handling                                             |
| Database | PostgreSQL + Prisma ORM (migrations and seed)                                                                                |
| Tooling  | ESLint (flat config), Prettier, npm, Git                                                                                     |
| Hosting  | Vercel (static SPA + one serverless function for `/api/*`), Neon or Supabase Postgres                                        |

## Architecture

```
markethub/
├── api/index.ts          # Vercel Function entry – wraps the Hono app
├── server/               # Backend (framework-agnostic Hono app)
│   ├── app.ts            # Route mounting, CORS, security headers, error handler
│   ├── dev.ts            # Local Node server (port 3001)
│   ├── env.ts            # Zod-validated environment variables
│   ├── middleware/       # auth (session → user, role guards), rate limiting, CSRF/origin checks
│   ├── routes/           # Thin HTTP layer: validate input → call service → JSON
│   ├── services/         # Business logic (checkout, inventory, orders, stats, …)
│   │   ├── payments/     # Payment gateway abstraction (mock + manual/COD)
│   │   ├── storage/      # Image storage abstraction (local / Cloudinary / none)
│   │   └── email/        # Email abstraction (console provider for dev)
│   ├── serializers/      # DB rows → API DTOs (never leaks password hashes)
│   └── lib/              # prisma client, errors, crypto, money helpers, logger
├── shared/               # Code shared by client and server
│   ├── schemas/          # Zod schemas (one source of truth for validation)
│   ├── types/            # API DTO types
│   └── constants.ts
├── src/                  # Frontend
│   ├── routes/           # Router, lazy routes, auth/role guards
│   ├── layouts/          # Root, dashboard layouts
│   ├── pages/            # Route pages (account/, seller/, admin/ sub-areas)
│   ├── features/         # Feature modules (auth, checkout, seller, messages, reviews…)
│   ├── components/       # UI kit, product/order/chart components, layout chrome
│   ├── services/         # Typed API clients
│   ├── hooks/, lib/      # Query helpers, debounced URL params, formatting
│   └── providers/        # Auth, theme, query, toast providers
└── prisma/               # schema.prisma, migrations, seed.ts
```

- **One validation source.** The Zod schemas in `shared/schemas` validate forms on the client (React Hook Form resolver) and requests on the server. Server-side field errors come back in a standard envelope and are mapped onto the form fields.
- **API envelope.** Success responses look like `{ success: true, data }`. Errors look like `{ success: false, error: { code, message, fields? } }`, and HTTP status codes are used correctly (400/401/403/404/409/422/429…).
- **Authorization lives on the server.** Every seller route scopes queries by the caller's seller profile. If you open `/seller/products/<someone-else's-id>/edit`, the API returns 404 and the UI shows "Product not found". Admin routes require the `ADMIN` role, and the client-side route guards only affect what's displayed.
- **Transactional checkout.** One transaction validates the cart, snapshots prices, creates one order per seller, reserves stock with conditional atomic decrements (so inventory can never go negative) and clears the cart. The payment gateway is called outside the transaction. A second transaction then either confirms the orders or cancels them, releases the stock and restores the cart.
- **Stateless serverless.** Nothing depends on a long-running process. Sessions, rate-limit counters and all state live in Postgres, so the API runs as one Vercel Function.

## Database

The main models are `User`, `Session`, `PasswordResetToken`, `SellerProfile`, `Category`, `Product`, `ProductImage`, `Favorite`, `Cart`/`CartItem`, `Address`, `Order`/`OrderItem`/`OrderStatusEvent`, `Payment`, `Review`, `Conversation`/`Message` and `RateLimit`.

- Money is stored as `Decimal(12,2)`. Order items keep a snapshot of the title, price and image taken at purchase time.
- Products are soft-deleted (`deletedAt`) so past orders stay intact.
- There are unique constraints for one review per order item, one favorite per user/product and one cart item per product. Common filters and sorts have indexes.

## Authentication

- Email + password, hashed with bcrypt. Sign-in takes the same time whether or not the email exists.
- Sessions are opaque random tokens kept in an `httpOnly`, `SameSite=Lax` cookie (`__Host-` prefixed and `Secure` in production). Only a SHA-256 hash of each token is stored in the database.
- Password reset uses single-use, expiring, hashed tokens. In development the reset link is logged, and it's returned to the UI when `EXPOSE_DEV_RESET_LINKS=true`. Resetting or changing a password signs out the other sessions.
- Login, registration, password reset, email change and uploads are rate-limited with DB-backed counters.
- State-changing requests must come from an allowed `Origin` (CSRF defence in depth).
- Roles are `USER`, `SELLER` and `ADMIN`. Account status can be `ACTIVE`, `RESTRICTED` (can't buy or sell) or `SUSPENDED` (can't sign in).

## Local Development

Requirements: Node.js 20+ and PostgreSQL 14+ (local or a Neon/Supabase dev branch).

```bash
git clone https://github.com/jazsajonia-pixel/markethub.git
cd markethub
npm install                 # also runs `prisma generate`
cp .env.example .env        # then fill in DATABASE_URL, DIRECT_URL and AUTH_SECRET
npm run db:migrate          # apply migrations
npm run db:seed             # load demo data
npm run dev                 # API on :3001 + Vite on :5173 (proxied /api)
```

Open http://localhost:5173.

Other scripts: `npm run build`, `npm run typecheck`, `npm run lint`, `npm run format`.

## Environment Variables

| Variable                                                                                       | Required              | Description                                                          |
| ---------------------------------------------------------------------------------------------- | --------------------- | -------------------------------------------------------------------- |
| `DATABASE_URL`                                                                                 | yes                   | Postgres connection string (the **pooled** URL on Neon/Supabase)     |
| `DIRECT_URL`                                                                                   | yes                   | Direct, non-pooled URL used by Prisma Migrate                        |
| `AUTH_SECRET`                                                                                  | yes                   | Long random secret (at least 32 characters)                          |
| `SESSION_TTL_DAYS`                                                                             | no                    | Session lifetime in days (default 30)                                |
| `APP_URL`                                                                                      | yes                   | Public origin, used for CORS/origin checks and reset links           |
| `CORS_ORIGINS`                                                                                 | no                    | Extra allowed origins, comma-separated                               |
| `STORAGE_PROVIDER`                                                                             | no                    | `local` (dev), `cloudinary` (production) or `none` (image URLs only) |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` / `CLOUDINARY_FOLDER` | when using Cloudinary | Upload credentials                                                   |
| `EMAIL_PROVIDER`                                                                               | no                    | `console` logs outgoing emails                                       |
| `EXPOSE_DEV_RESET_LINKS`                                                                       | no                    | `true` shows reset links in the UI. **Never enable in production.**  |

All secrets come from environment variables. `.env` is git-ignored, and only `.env.example` is committed.

## Prisma Commands

```bash
npm run db:generate   # prisma generate
npm run db:migrate    # prisma migrate dev   (create/apply migrations locally)
npm run db:deploy     # prisma migrate deploy (production)
npm run db:seed       # prisma db seed
npm run db:reset      # drop, re-migrate and re-seed (local only)
npm run db:studio     # browse data
```

## Deployment (Vercel + Neon)

1. **Create a database.** Create a Neon project (or Supabase) and copy two connection strings: the pooled one for `DATABASE_URL` (add `?sslmode=require&pgbouncer=true` if Neon doesn't include it) and the direct one for `DIRECT_URL`.
2. **Run migrations and seed** against it from your machine:
   ```bash
   DATABASE_URL="…pooled…" DIRECT_URL="…direct…" npx prisma migrate deploy
   DATABASE_URL="…pooled…" DIRECT_URL="…direct…" npm run db:seed   # optional demo data
   ```
3. **Import the GitHub repo in Vercel.** It detects `vercel.json`: framework Vite, build command `npm run build`, output `dist`. `api/index.ts` becomes one Node.js serverless function, and the rewrites send `/api/*` to it and every other route to the SPA.
4. **Set the environment variables** in Vercel project settings: `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `APP_URL=https://<your-domain>`, `NODE_ENV=production`, `STORAGE_PROVIDER=cloudinary` plus the Cloudinary keys (or `none`), and `EMAIL_PROVIDER=console`. Leave `EXPOSE_DEV_RESET_LINKS` unset.
5. **Deploy.** Preview deployments are allowed automatically through `VERCEL_URL`/`VERCEL_BRANCH_URL`.

Vercel's filesystem is ephemeral, so the `local` storage provider is for development only. Use Cloudinary in production, or set `STORAGE_PROVIDER=none`. With `none`, sellers attach images by URL.

## Demo Accounts

Every seeded account uses the password **`MarketHub123`**.

| Role   | Email                                                           | Notes                                                  |
| ------ | --------------------------------------------------------------- | ------------------------------------------------------ |
| Admin  | `admin@markethub.dev`                                           | Full admin panel                                       |
| Seller | `maria@markethub.dev`                                           | Davao Tech Hub (electronics, gaming)                   |
| Seller | `carlo@markethub.dev`                                           | Mindanao Threads (fashion, beauty)                     |
| Seller | `ana@markethub.dev`                                             | Casa Verde Home (home, books)                          |
| Seller | `miguel@markethub.dev`                                          | Trailside Sports (sports, vehicles)                    |
| Buyer  | `jamie@markethub.dev`                                           | Has orders, favorites and a conversation               |
| Buyer  | `paolo@markethub.dev`, `bea@markethub.dev`, `kai@markethub.dev` | Buyers with order history                              |
| Buyer  | `rina@markethub.dev`                                            | **Restricted** account (shows how restrictions behave) |

The seed data includes 9 categories, 26 products with images, 30+ orders across every status, reviews, favorites, a cart and a message thread.

## Known Limitations

- **SEO.** This is a client-rendered SPA. Titles and meta descriptions are set per route, but crawlers that don't run JavaScript only see the base `index.html` metadata. Server-side rendering or pre-rendering would fix this.
- **Payments** are simulated (mock card) or manual (cash on delivery). The `PaymentGateway` interface is where a real provider would plug in.
- **Messaging** refreshes by polling, not WebSockets.
- **Email** uses a console provider. Reset links are logged rather than sent.

## Future Improvements

- Real payment provider (e.g. PayMongo or Stripe) with webhooks and refunds
- Transactional email provider for password resets and order notifications
- Real-time messaging and notifications (WebSockets or SSE)
- Server-side rendering or pre-rendering for product and store pages
- Full-text search (Postgres `tsvector`) and saved searches
- Seller payouts, shipping-rate rules and promo codes
- Automated end-to-end tests (Playwright) and API integration tests in CI
