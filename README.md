# Merch Predictor

[![CI](https://github.com/AaronMullan/merch-predictor/actions/workflows/ci.yml/badge.svg)](https://github.com/AaronMullan/merch-predictor/actions/workflows/ci.yml)

**Live demo: [merch-predictor.vercel.app](https://merch-predictor.vercel.app)**. The forecast and the item list are public. Sign in to add or edit items; changes reset every night.

A Next.js dashboard that helps a touring band see which merch items will run out before the end of a tour, plus tools to manage the band's Square catalog and inventory.

![Merch forecast table from Square sandbox sales: six past shows with recorded sales in black, six upcoming shows with predicted sales in green or red depending on whether stock covers them, then final stock and missed revenue per item](docs/screenshots/forecast.png)

This is the web half of a pair of companion projects. The React Native app is [native-merchinator](https://github.com/AaronMullan/native-merchinator).

## Features

- **Tour merch forecast from Square sales.** The dashboard reads completed orders from Square, assigns them to the tour's shows, and computes each item's average sales per head of venue capacity. It projects sales for every upcoming show and walks the current Square inventory down show by show.
- **Shortage and revenue warnings.** Cells turn green or red depending on whether stock covers the projected sales. The table totals projected revenue and the revenue lost to stock-outs.
- **Sales seeding for the sandbox.** The `/seed` page creates randomized paid orders for chosen past shows, so the forecast has a sales history to work from.
- **Square catalog management.** The Items page lists catalog items from Square with per-variation price and inventory counts, and lets you create, edit and delete items and variations.
- **Authentication.** Clerk handles sign-in. Normally the forecast, the Items page, the `/seed` page and every API route require sign-in. Demo mode (below) opens the read-only parts to everyone.
- **Forecast API.** `GET /api/forecast` returns the forecast table as JSON. The [native-merchinator](https://github.com/AaronMullan/native-merchinator) app reads it.

## Demo mode

The public deployment runs with `DEMO_MODE=true`, which only takes effect against the Square sandbox. In demo mode:

- Anyone can see the forecast, the Items list and `/api/forecast` (which also allows requests from other origins).
- Adding, editing and deleting items still needs a Clerk sign-in. The items in `data/demo-catalog.ts` can be edited but not deleted, and their original variations can't be removed, because past sales in Square point at their ids. Names are capped at 60 characters, and visitors can add at most 20 items.
- Seeding is limited to the Clerk user ids in `ADMIN_USER_IDS`. Seeded orders are completed Square orders, which can't be deleted, so nothing could undo a visitor's seeding.
- A Vercel Cron job calls `/api/cron/reset-demo` every night at 09:00 UTC. It deletes items and variations visitors added, restores the demo items' names and prices, and sets their stock back to the counts in `data/demo-catalog.ts` (`lib/demo-reset.ts`). It doesn't touch sales.

## How the forecast works

The forecast is a straightforward ratio model, not machine learning:

1. Load completed orders from Square and assign each one to a show (`assignOrdersToShows` in `lib/forecast.ts`). An order tagged with `metadata.show_date` goes to that show. Any other order goes to the show on its date in the Square location's time zone. Orders on days without a show are left out, and the dashboard says how many.
2. For each item, divide its units sold at past shows by the total capacity of those shows (`calculateAverageSalesPerCapacity`). Every past show that sold anything counts, including shows where that item sold none, so a show where an item sold nothing pulls its average down instead of being skipped.
3. For each upcoming show, projected sales = venue capacity × that ratio.
4. Starting from the current Square inventory, walk the upcoming shows in date order and subtract projected sales (`calculateRemainingStock`). Revenue counts only the units still in stock. A negative final stock is priced as missed revenue.

Each item variation (for example a T-shirt in Small and Medium) is forecast separately.

### The tour

Square has no concept of shows, so the tour lives in `data/tour.ts` as a list of cities, dates and venue capacities. A show has either a fixed `date` or `inDays`, a number of days after today. The example tour gives past shows fixed dates and upcoming shows relative ones, so it always has shows ahead of it without anyone editing dates. For a real tour, give every show a fixed date.

### Seeding past shows

Square stamps every order with the time it was created, and it can't backdate orders. Completed orders also can't be edited or deleted. So the seed page tags each order it creates with its show's date in `metadata.show_date`, and the forecast counts the order for that show. Seeding is refused unless the app is pointed at the Square sandbox, because it pays for orders with Square's sandbox test card.

## Decisions

- **A ratio model, not machine learning.** A tour has a dozen or two shows, and each one
  gives a single data point per item. That's far too little to train anything, and a
  band manager needs to see why the dashboard says the shirts will run out. Units per head
  of venue capacity is a number they can check by hand, and the whole model is a few pure,
  tested functions in [`lib/forecast.ts`](lib/forecast.ts).
- **Shows live in code, with relative dates.** Square has no concept of a show, and a tour
  editor would have been a whole second app. The tour is a typed list in
  [`data/tour.ts`](data/tour.ts). Upcoming shows are `inDays` from today, so the public
  demo always has shows ahead of it without anyone editing dates.
- **Square's write-once orders shaped the demo.** Square can't backdate orders, and a
  completed order can't be edited or deleted. So seeded orders carry their show's date in
  `metadata.show_date`. Seeding is limited to the admins in `ADMIN_USER_IDS`, because
  nothing could undo a visitor's seeding. The nightly reset restores only the catalog and
  never touches sales. Demo items can't be deleted because their sales point at their ids,
  and Square can't bring a deleted id back.
- **Sandbox-only, enforced in code.** `SQUARE_ENVIRONMENT` defaults to `sandbox`, so a
  missing setting can never point the app at real sales. Demo mode and seeding both refuse
  to run unless the app is talking to the sandbox, because seeding pays with Square's test
  card and demo mode makes the data public.
- **One forecast, computed on the server and shared.** The dashboard (a Server Component)
  and `GET /api/forecast` both run the same `buildForecast` on the server, and the endpoint
  returns its result as JSON. The [native-merchinator](https://github.com/AaronMullan/native-merchinator) Expo app
  reads that endpoint instead of re-implementing the math, so the web and mobile numbers
  can't drift apart.

## Technical highlights

- **Server-rendered forecast.** The dashboard is a React Server Component that reads Square directly on each request, after checking the Clerk session (skipped in demo mode). No sales data passes through a client-side fetch.
- **Square SDK behind Next.js route handlers.** `app/api/catalog-items` lists catalog items and joins them with `inventory.batchGetCounts`, so the client gets price and stock in a single response. `app/api/upload-items` batch-upserts items (or deletes them) and then sets inventory with `PHYSICAL_COUNT` changes.
- **BigInt-safe API responses.** Square returns money amounts and versions as `BigInt`, which `JSON.stringify` cannot serialize. Each route maps responses into plain objects with string amounts before returning them.
- **Idempotent writes.** Catalog upserts and inventory changes send a UUID idempotency key, and new items use Square's `#temporary-id` convention so variations can be created in the same batch.
- **Demo guards as pure functions.** The rules for what visitors may change and the nightly reset plan (`lib/demo-catalog-rules.ts`) are plain functions with unit tests, separate from the Square calls that carry them out.
- **Pure, tested forecast logic.** The forecast math and order-to-show matching live in plain functions in `lib/forecast.ts`, separate from Square and the UI, with Jest unit tests (including time-zone edge cases). React Testing Library covers `MerchTable` and `EditItemModal`.
- **Accessible UI primitives.** Dialogs, tables, toasts and form controls come from shadcn/ui (Radix UI) styled with Tailwind CSS v4.

## Tech stack

- Next.js 15 (App Router), React 19, TypeScript
- Square Node SDK (sandbox or production, set by `SQUARE_ENVIRONMENT`)
- Clerk (`@clerk/nextjs`)
- shadcn/ui, Radix UI, Tailwind CSS v4, lucide-react
- Jest, React Testing Library
- ESLint, Prettier

## Status

The forecast runs on live Square data and has been run against a Square sandbox account. It has not been used with a production Square account. The tour schedule is a file in the repo rather than something you edit in the app. Refunds and returns aren't subtracted from sales.

## Running locally

Requires Node.js 24, Yarn, a [Square developer](https://developer.squareup.com) sandbox account and a [Clerk](https://clerk.com) application.

1. Clone and install:

   ```bash
   git clone https://github.com/AaronMullan/merch-predictor.git
   cd merch-predictor
   yarn install
   ```

2. Create `.env.local` with these variables:

   ```
   SQUARE_ENVIRONMENT=sandbox
   SQUARE_ACCESS_TOKEN=
   SQUARE_LOCATION_ID=
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
   CLERK_SECRET_KEY=
   ```

   For demo mode, also set `DEMO_MODE=true`, `ADMIN_USER_IDS` (comma-separated Clerk user ids allowed to seed) and `CRON_SECRET` (any long random string; Vercel sends it to the cron route). Replace the ids in `data/demo-catalog.ts` with your sandbox's items first, because the reset deletes every other item.

   Use the **Sandbox** access token and location ID from the [Square Developer Console](https://developer.squareup.com/apps). `SQUARE_ENVIRONMENT` defaults to `sandbox`.

3. Start the dev server and open [http://localhost:3000](http://localhost:3000):

   ```bash
   yarn dev
   ```

To give the forecast some history, add a few items on the Items page, then open `/seed`, pick past shows and generate sales.

Run the tests with `yarn test` (or `yarn test:watch`).
