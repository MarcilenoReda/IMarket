# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Common development commands:

- `npm run dev` — Start the app: API on :3001 + Vite on :5173 (proxied /api)
- `npm run build` — Build the app (tsc + vite build)
- `npm run lint` — Run ESLint
- `npm run format` — Format with Prettier
- `npm run typecheck` — Run TypeScript type checking
- `npm run db:migrate` — Run Prisma migrations locally (`prisma migrate dev`)
- `npm run db:deploy` — Deploy Prisma migrations to production
- `npm run db:seed` — Run Prisma seed (`prisma db seed`)
- `npm run db:reset` — Drop, re-migrate and re-seed (local only)
- `npm run preview` — Preview the production build

## Architecture Overview

**Full-stack marketplace** with these layers:

- **Frontend** (`src/`): React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, TanStack Query 5, React Hook Form + Zod
- **Backend** (`server/`): Hono REST API (v4), Zod validation, centralized error handling, Prisma client
- **Shared** (`shared/`): Code shared between client and server
  - `schemas/`: Zod validation schemas (one source of truth — client resolver + server validation)
  - `types/`: API DTO types
  - `constants.ts`: Shared constants (roles, statuses, limits, shipping, etc.)
- **Database** (PostgreSQL + Prisma ORM): schema.prisma, migrations, seed data
- **API envelope**: `{ success: true, data }` on success; `{ success: false, error: { code, message, fields? } }` on error
- **Authorization**: Server-side only. Seller routes scope queries by caller's seller profile. Admin routes require `ADMIN` role.

## Key Areas & Files

- `server/services/stats.service.ts` — Stats computations (revenue, orders, units sold, etc.). **Known bug**: KPI cards ignore the 7/30/90 filter; the queries lack a date filter.
- `server/services/product.service.ts` — Product creation, editing, stock management, images (up to 8 per product)
- `server/services/checkout.service.ts` — Checkout: one order per seller, stock reservation with conditional atomic decrements, payment gateway integration
- `server/services/order.service.ts` — Order management, status transitions, seller/cancel logic
- `server/services/seller.service.ts` — Seller dashboard: revenue, orders, units sold, ratings, low-stock alerts
- `server/services/admin.service.ts` — Admin panel: users, sellers, products, categories, orders, reports
- `shared/constants.ts` — Shared constants (ROLES, USER_STATUSES, PRODUCT_CONDITIONS, ORDER_STATUSES, PAYMENT_METHODS, LIMITS, SHIPPING, etc.)
- `prisma/schema.prisma` — 20 Prisma models defining the database
- `prisma/seed.ts` — Seed data (currently includes demo accounts — will be cleaned per Phase 3)

## Local Development Setup

1. Install: `npm install` (also runs `prisma generate`)
2. Environment: Copy `.env.example` to `.env` and fill in:
   - `DATABASE_URL` (pooled Postgres connection, e.g., Neon/Supabase)
   - `DIRECT_URL` (direct, non-pooled URL for Prisma Migrate)
   - `AUTH_SECRET` (random secret, ≥32 chars)
   - `APP_URL` (public origin for CORS/origin checks)
   - Optional: `STORAGE_PROVIDER`, `CLOUDINARY_*`, `EMAIL_PROVIDER`, `EXPOSE_DEV_RESET_LINKS`
3. Migrate: `npm run db:migrate`
4. Seed: `npm run db:seed`
5. Dev: `npm run dev` — API on :3001 + Vite on :5173

## Testing

- Test runner: Vitest (configured in package.json, look for test patterns)
- API testing: supertest for Hono endpoint tests
- Look for test files in `src/` and `server/` directories

## Deployment (Vercel + Neon)

1. Create a Neon project, copy pooled `DATABASE_URL` (add `?sslmode=require&pgbouncer=true` if needed) and direct `DIRECT_URL`
2. Run migrations and seed locally:
   ```
   DATABASE_URL="…pooled…" DIRECT_URL="…direct…" npx prisma migrate deploy
   DATABASE_URL="…pooled…" DIRECT_URL="…direct…" npm run db:seed
   ```
3. Import the GitHub repo in Vercel — it detects `vercel.json`: framework Vite, build `npm run build`, output `dist`
4. Set env vars in Vercel: `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `APP_URL`, `NODE_ENV=production`, `STORAGE_PROVIDER` (cloudinary or none), `EMAIL_PROVIDER=console`
5. Deploy. Preview deployments allowed via `VERCEL_URL`/`VERCEL_BRANCH_URL`.

## Known Bug (Phase 2 fix)

Dashboard KPI cards (revenue, totalOrders, unitsSold) in the seller/admin dashboards ignore the 7/30/90 day filter. The queries in `server/services/stats.service.ts` lack a date filter — they always compute over all time. Fix: add a `since` date filter based on the selected period to all aggregate queries in that file.

## Important Notes

- Money is stored as `Decimal(12,2)`. Order items snapshot title, price, and image at purchase time.
- Products are soft-deleted (`deletedAt`) so past orders stay intact.
- One review per order item, one favorite per user/product, one cart item per product.
- Payment is simulated (mock card) or manual (cash on delivery). No real card details are collected.
- All secrets come from environment variables. `.env` is git-ignored; only `.env.example` is committed.
- The Zod schemas in `shared/schemas` validate forms on the client and requests on the server.