# Servezy

Servezy is a QR-based restaurant pickup app. Customers scan the counter QR, customize a dish, place an order, and track it until pickup. Staff accept orders, manage preparation, record payment at the counter, and mark orders collected.

[Live menu](https://servezy-five.vercel.app/menu) · [Guest QR menu](https://servezy-five.vercel.app/menu?counter=1) · [60-second illustrated walkthrough](docs/servezy-demo.mp4)

## Pickup in action

![A guest tracking preparation beside the kitchen ticket for the same order](docs/pickup-kitchen.png)

A guest adds ₹30 extra cheese to a ₹149 burger. Staff accept the ₹179 order, prepare it and record counter payment. The guest bill and the sales dashboard agree on the amount after collection.

[View the collected order and sales report](docs/pickup-sales.png)

These screenshots use a temporary database seeded with sample orders. The two views are shown together for demonstration. Guests only see their own tracking page.

### Try it

- Scan the counter QR or copy its guest menu link from the staff workspace.
- Open Menu Concierge and try **300 tak sasta combo** for the cheapest combination within ₹300, or **500 tak jodi** for exactly two dishes. Recommendations use local rules and menu descriptions. Confirm dietary needs with staff.
- Switch the guest menu to dark mode with the moon button. The preference stays in this browser when storage is available.
- Track pickup from the private order link. The page checks every eight seconds while visible and can be refreshed manually. Keep the tracking link private.
- Review fulfilled value by day, average fulfilled order value and item quantities under **Sales**. These figures describe completed orders and do not reconcile bank deposits.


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
| `/admin/tables` | Copy the menu link, download or print the counter QR |
| `/admin/sales` | Review fulfilled value and popular dishes |

For local staff access, a database administrator can add the authorized Supabase Auth user ID to `servezy_private.staff`. Configure Supabase Auth callbacks for the origins you use, including `/login`, `/login?next=checkout`, and `/reset-password`. Google sign-in uses the Supabase Google provider configuration. Use the publishable key in the browser.
