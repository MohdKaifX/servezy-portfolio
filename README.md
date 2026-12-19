# Servezy

Servezy is a portfolio demo of a QR-based restaurant pickup app. No real restaurant address, hours, or payment processing is configured. Customers scan the counter QR, customize a dish, place an order, and track it until pickup. Staff accept orders, manage preparation, record payment at the counter, and mark orders collected.

[Live menu](https://servezy-five.vercel.app/menu) · [Guest QR menu](https://servezy-five.vercel.app/menu?counter=1) · [Watch the 38-second pickup demo](docs/servezy-pickup.webm?raw=true)

## Pickup in action

[![Watch the pickup demo showing the guest and kitchen views side by side](docs/pickup-kitchen.png)](docs/servezy-pickup.webm?raw=true)

A guest adds ₹30 extra cheese to a ₹149 burger. Staff accept the ₹179 order, prepare it and record counter payment. The guest bill and the sales dashboard agree on the amount after collection.

[View the collected order and sales report](docs/pickup-sales.png)

The recording and screenshots use a temporary database with sample data and simulated sign-in. No real payment was taken. The two views are shown together for demonstration. Guests only see their own tracking page.

### Try it

- Scan the counter QR or copy its guest menu link from the staff workspace.
- Open Menu Concierge and try **300 tak sasta combo** for the cheapest combination within ₹300, or **500 tak jodi** for exactly two dishes. Recommendations use local rules and menu descriptions. Confirm dietary needs with staff.
- Switch the guest menu to dark mode with the moon button. The preference stays in this browser when storage is available.
- Track pickup from the private order link. The page checks every eight seconds while visible and can be refreshed manually. Keep the tracking link private.
- Review fulfilled value by day, average fulfilled order value and item quantities under **Sales**. These figures describe completed orders and do not reconcile bank deposits.


### Guest and staff tools

- Tap a heart to save a favourite on this browser. Choose **View** in the brief confirmation or open **Favourites** on the menu to see saved dishes. Anyone sharing that browser can see the same list.
- In **My Orders**, select **Order Again** to add available items at current prices. Review changed prices and skipped items in the cart before placing the order.
- To install Servezy, open the browser menu and choose **Install app** or **Add to Home Screen** where supported. The offline page offers a retry. Browsing and ordering require a connection.
- In **Orders**, enable **Order sound** and listen for the test chime. Keep the first page of **All orders** visible without a search. A new pending pickup triggers a chime on refresh. Leaving the page turns alerts off.
- In **Sales**, select a period and choose **Export CSV** for daily order counts and fulfilled values in INR. Dates use IST.

## How Servezy Works

1. Scan the counter QR code, browse the menu and tap **Add**. Choose any available add-ons before adding a customizable dish to the cart.
2. Place your order and open the private tracking link.
3. Staff accept the order and start preparing it in the kitchen.
4. Check the estimated pickup time and see when your order is ready.
5. Show your order reference, pay at the counter and collect your meal.

You can cancel an eligible unpaid order within 60 seconds of placing it, before preparation starts.

> **Sample invoice** — The printable sample illustrates GST calculations only. Use the order bill for the actual amount due.

## System architecture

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

## Operational safeguards

- Scheduled pickups must be in the next 24 hours (IST), enforced in PostgreSQL. The form limits date selection and shows the estimated preparation time before confirmation. Staff acceptance adds the kitchen queue estimate.
- Cart and checkout show the food subtotal, zero additional taxes/fees, and the amount payable at the counter. Cash/UPI recording is simulated for this portfolio project.
- Dish dietary and ingredient fields are staff-managed. Unverified recipes and allergen information are explicitly identified; dietary recommendations are not allergy guarantees.
- Staff can mark test orders for exclusion from sales, popular-dish metrics, and CSV exports. New dishes start hidden and unavailable; visible or available dishes require a positive price.
- Sales supports preset and custom date ranges. The custom range is limited to 366 days, and the chart displays the latest 31 days with the full range in the daily table and export.
- Public RPCs for guest ordering, private-token tracking and cancellation are deliberate. Privileged RPCs check staff membership. Deprecated table/delivery RPC grants are removed in the review migration.
- Back up app data outside the Git repository, protect backups from unauthorized access, and test restoration in a disposable database. Auth passwords and storage objects need separate backup procedures. Supabase Free does not include automatic database backups.

## Run locally

1. Use Node.js 22.12+ or a newer supported LTS and run `npm ci`.
2. Apply the files in `supabase/migrations` in filename order and run `supabase/seed.sql` against a fresh development project.
3. Copy `.env.example` to `.env` and set the development project's Supabase URL and publishable key.
4. Run `npm run dev` and open `http://localhost:5173`.
5. Run `npm test` for pickup workflow checks, `npm run lint` for source checks, and `npm run build` for a production bundle.

The tests apply the real SQL migrations to a disposable local PGlite database with minimal Supabase Auth and Storage fixtures. They cover guest pickup, server-side add-on pricing, cancellation and expiry, staff authorization, sold-out checkout and collection after payment. GitHub Actions runs these checks on pushes and pull requests targeting main.

## Routes

| Route | Purpose |
| --- | --- |
| `/menu` | Browse and customize dishes |
| `/menu?counter=1` | Start a guest pickup order |
| `/orders` | View and track account orders |
| `/admin/orders` | Accept orders and record counter payment and collection |
| `/admin/kitchen` | Start preparation and mark orders ready |
| `/admin/menu` | Manage dishes, preparation times and sold-out availability |
| `/admin/tables` | Copy the menu link, download or print the counter QR |
| `/admin/sales` | Review fulfilled value and popular dishes |

For local staff access, a database administrator can add the authorized Supabase Auth user ID to `servezy_private.staff`. Configure Supabase Auth callbacks for the origins you use, including `/login`, `/login?next=checkout`, and `/reset-password`. Google sign-in uses the Supabase Google provider configuration. Use the publishable key in the browser.
