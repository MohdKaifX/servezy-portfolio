# Servezy

Servezy is a restaurant ordering app built with React, TypeScript, Vite, and Supabase. Customers can browse the menu, place orders, and track delivery. Restaurant staff can manage orders, dishes, categories, and sales.

## Run locally

1. Install the dependencies with `npm ci`.
2. Copy `.env.example` to `.env`. Set the Supabase project URL to the project origin, such as `https://example.supabase.co`, and set its publishable key. Keep secret and service-role keys out of browser environment variables.
3. Run `npm run dev` and open `http://localhost:5173`.
4. Run `npm run build` for a production bundle and `npm run lint` for source checks.

## Database setup

For a fresh Supabase project, apply the files in `supabase/migrations` in filename order, then run `supabase/seed.sql`. The seed preserves the menu IDs used by Servezy's cart and food detail routes. The current hosted Servezy project already has these migrations applied through SQL Editor. Preserve that project's existing data when applying future migrations.

The app's staff gate checks membership in `servezy_private.staff`. A database administrator grants membership by inserting the verified Supabase Auth user ID into that table. Grant it only to authorized staff because they can read customer order and delivery details.

## Key routes

| Route | Purpose |
| --- | --- |
| `/menu` | Browse the live menu |
| `/login` | Sign in, create an account, or request password recovery |
| `/reset-password` | Set a password after opening a valid recovery link |
| `/profile` | Manage display name and optional delivery details |
| `/orders` | View, track, reorder, or download a summary |
| `/admin/orders` | Find orders and update fulfillment status |
| `/admin/menu` | Manage categories, dish photos, and availability |
| `/admin/sales` | View sales totals and daily breakdowns in India Standard Time |

## Auth and hosting

- Configure Supabase Auth with the development site URL `http://localhost:5173` and the login and recovery callback URLs used by the app: `/login`, `/login?next=checkout`, and `/reset-password`.
- Public signup and recovery email delivery require an SMTP provider. The built-in sender is for project-team testing and has a shared email rate limit.
- Google sign-in requires a Google OAuth web client and a matching Supabase Google provider configuration. Verify Google's audience setting before making sign-in available to customers.
- Phone OTP requires a supported SMS provider. Twilio Verify upgrades are a billing decision.
- When hosting the frontend, add its origin and callback URLs to Supabase and configure the host to serve `index.html` for application routes. Servezy's hosted database and a local frontend are separate deployments.
