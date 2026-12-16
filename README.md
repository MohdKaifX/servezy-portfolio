# Servezy

Servezy is a QR-based restaurant pickup app. Customers scan the counter QR, customize a dish, place an order, and track it until pickup. Staff accept orders, manage preparation, record payment at the counter, and mark orders collected.

[Live menu](https://servezy-five.vercel.app/menu) · [Guest QR menu](https://servezy-five.vercel.app/menu?counter=1) · [60-second illustrated walkthrough](docs/servezy-demo.mp4)

## How an order moves through Servezy

```mermaid
flowchart LR
  QR[Counter QR] --> Menu[React menu and checkout]
  Menu --> RPC[Supabase RPC]
  RPC --> DB[PostgreSQL validates and stores the order]
  DB --> Staff[Staff accepts order]
  Staff --> Kitchen[Kitchen marks order ready]
  Kitchen --> Counter[Counter records payment and collection]
  DB --> Track[Customer tracks pickup]
```

React and TypeScript render the customer and staff interfaces. Supabase provides authentication and API access. PostgreSQL functions validate dish availability and add-on prices, enforce status transitions and permissions, and save order lines. Vercel hosts the frontend. The Menu Concierge ranks budget-friendly combinations using TypeScript rules. Pickup estimates use prep time, quantity, and the kitchen queue.

## Interview demo

1. Open the guest QR menu and customize a burger with extra cheese.
2. Place the order and open its tracking page. An eligible unpaid order can be cancelled within the first 60 seconds, before preparation starts.
3. On the staff dashboard, accept the order. Show the pickup estimate on the tracking page.
4. Start preparation on the Kitchen board and mark the order ready.
5. Record payment at the counter, then mark the order collected. For the portfolio GST example, open the printable sample invoice on the tracking page.

## Run locally

1. Use Node.js 22.12+ or a newer supported LTS and run `npm ci`.
2. Apply the files in `supabase/migrations` in filename order and run `supabase/seed.sql` against a fresh development project.
3. Copy `.env.example` to `.env` and set the development project's Supabase URL and publishable key.
4. Run `npm run dev` and open `http://localhost:5173`.
5. Run `npm test` for pickup workflow checks, `npm run lint` for source checks, and `npm run build` for a production bundle.

The tests apply the real SQL migrations to a disposable local PGlite database with minimal Supabase Auth and Storage fixtures. They cover guest pickup, server-side add-on pricing, cancellation and expiry, staff authorization, and collection after payment.

## Routes

| Route | Purpose |
| --- | --- |
| `/menu` | Browse and customize dishes |
| `/menu?counter=1` | Start a guest pickup order |
| `/orders` | View and track account orders |
| `/admin/orders` | Accept orders and record counter payment and collection |
| `/admin/kitchen` | Start preparation and mark orders ready |
| `/admin/menu` | Manage dishes and preparation times |
| `/admin/tables` | Display, download, or print the counter QR |

For local staff access, a database administrator can add the authorized Supabase Auth user ID to `servezy_private.staff`. Configure Supabase Auth callbacks for the origins you use, including `/login`, `/login?next=checkout`, and `/reset-password`. Google sign-in uses the Supabase Google provider configuration. Use the publishable key in the browser.
