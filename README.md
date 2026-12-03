# Merch Predictor

A Next.js dashboard that helps a touring band see which merch items will run out before the end of a tour, plus tools to manage the band's Square catalog and inventory.

![Merch forecast table: past shows in black, predicted sales per upcoming show in green or red depending on whether stock covers them, with final stock and missed revenue per item](docs/screenshots/forecast.png)

This is the web half of a pair of companion projects. The React Native app is [native-merchinator](https://github.com/AaronMullan/native-merchinator).

## Features

- **Tour merch forecast.** For each item, the dashboard computes average sales per head of venue capacity from past shows, projects sales for each upcoming show, and tracks remaining stock city by city.
- **Shortage and revenue warnings.** Cells turn green or red depending on whether stock covers the projected sales. The table totals projected revenue and the revenue lost to stock-outs.
- **Square catalog management.** The Items page lists catalog items from Square with per-variation price and inventory counts, and lets you create, edit and delete items and variations.
- **Authentication.** Clerk handles sign-in. The forecast table is only shown to signed-in users, and the Items page, the `/seed` page and every API route require sign-in.

## How the forecast works

The forecast is a straightforward ratio model, not machine learning:

1. For every show before "today", divide each item's units sold by the venue capacity and average across shows (`calculateAverageSalesPerCapacity` in `lib/utils.ts`).
2. For each future show, projected sales = venue capacity x that ratio.
3. Walk the shows in date order, subtracting projected sales from starting stock (`calculateRemainingStock`). A negative final stock is priced as missed revenue.

## Technical highlights

- **Square SDK behind Next.js route handlers.** `app/api/catalog-items` lists catalog items and joins them with `inventory.batchGetCounts`, so the client gets price and stock in a single response. `app/api/upload-items` batch-upserts items (or deletes them) and then sets inventory with `PHYSICAL_COUNT` changes.
- **BigInt-safe API responses.** Square returns money amounts and versions as `BigInt`, which `JSON.stringify` cannot serialize. Each route maps responses into plain objects with string amounts before returning them.
- **Idempotent writes.** Catalog upserts and inventory changes send a UUID idempotency key, and new items use Square's `#temporary-id` convention so variations can be created in the same batch.
- **Pure, tested forecast logic.** The forecast math lives in plain functions in `lib/utils.ts`, separate from the UI, with Jest unit tests. React Testing Library covers `MerchTable` and `EditItemModal`.
- **Accessible UI primitives.** Dialogs, tables, toasts and form controls come from shadcn/ui (Radix UI) styled with Tailwind CSS v4.

## Tech stack

- Next.js 15 (App Router), React 19, TypeScript
- Square Node SDK (Sandbox environment)
- Clerk (`@clerk/nextjs`)
- shadcn/ui, Radix UI, Tailwind CSS v4, lucide-react
- Jest, React Testing Library
- ESLint, Prettier

## Status

This is a work in progress. The forecast currently runs on sample tour data in `data/data.ts` with a fixed "today" (2025-05-01) and is not yet connected to sales recorded in Square. The Square client is hard-coded to the Sandbox environment. A `/seed` page creates randomized paid sandbox orders, but Square timestamps orders when they are created, so they can't be spread across past dates yet.

## Running locally

Requires Node.js 20, Yarn, a [Square developer](https://developer.squareup.com) sandbox account and a [Clerk](https://clerk.com) application.

1. Clone and install:

   ```bash
   git clone https://github.com/AaronMullan/merch-predictor.git
   cd merch-predictor
   yarn install
   ```

2. Create `.env.local` with these variables:

   ```
   SQUARE_ACCESS_TOKEN=
   SQUARE_LOCATION_ID=
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
   CLERK_SECRET_KEY=
   ```

3. Start the dev server and open [http://localhost:3000](http://localhost:3000):

   ```bash
   yarn dev
   ```

Run the tests with `yarn test` (or `yarn test:watch`).
