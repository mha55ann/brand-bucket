# Brand Bucket

Brand Bucket is a modern Pakistani and Kashmiri fashion store built for
online product discovery, WhatsApp-based ordering, and simple store
management.

Customers can browse collections, view product details, choose sizes and
colors, add items to a bag, complete a checkout form, and continue the order
conversation on WhatsApp.

Store administrators can manage products, brands, images, categories, stock,
orders, reviews, store settings, and COD rules from the protected admin panel.

## What The Website Includes

### Storefront

- Homepage with featured collections and products
- Women, men, Pakistani, and Kashmiri collections
- Product search, filters, sorting, and wishlist
- Product galleries with multiple images
- Size, color, variant, and stock selection
- Sale pricing and discount display
- Cart drawer and checkout flow
- WhatsApp order handoff
- Cash on Delivery support
- Shipping, returns, privacy, terms, FAQ, and COD policy pages
- Newsletter signup

### Admin Panel

Open `/admin/login` to access the store dashboard.

From the admin panel you can:

- Add and edit products
- Add brand names
- Upload and reorder product images
- Replace the seeded placeholder images
- Add sizes, colors, variant SKUs, and stock quantities
- Set low-stock thresholds
- Publish or hide products
- Mark products as featured, trending, bestseller, or new arrival
- Create and enable/disable categories
- Search products by name, brand, or SKU
- Filter published and unpublished products
- Review and update orders
- Moderate customer reviews
- Change store information and WhatsApp settings
- Configure delivery fees and COD advance percentage

## Technology Used

- **Next.js 15** with the App Router
- **React 19** for the user interface
- **TypeScript** for type-safe application code
- **Tailwind CSS** for styling and responsive layouts
- **Framer Motion** for interface animation
- **Lucide React** for icons
- **Drizzle ORM** for database queries and schema management
- **SQLite/libSQL** for local development
- **Turso** as the recommended hosted database
- **Auth.js / NextAuth v5** for admin authentication
- **bcryptjs** for password hashing
- **Zod** for request and form validation
- **Zustand** for cart and wishlist state
- **Sharp** for image validation, resizing, and WebP conversion
- **Vitest** for automated tests
- **WhatsApp `wa.me` links** for customer communication

There is currently no online payment gateway. Payment and order confirmation
are handled manually through WhatsApp.

## Requirements

Install these before starting:

- Node.js 20 or newer
- npm
- Git, if you want to use GitHub

## Run The Project Locally

From the project folder:

```powershell
npm install
```

Create a local `.env` file in the project root. Do not commit this file:

```env
DATABASE_URL="file:./dev.db"
AUTH_SECRET="replace-with-a-long-random-secret"
NEXTAUTH_URL="http://localhost:3000"
WHATSAPP_DEFAULT_NUMBER="your_whatsapp_number_with_country_code"
SEED_ADMIN_EMAIL="admin@brandbucket.com"
SEED_ADMIN_PASSWORD="<generate a unique private password, at least 12 characters>"
```

Create the local database tables:

```powershell
npx drizzle-kit push
```

Add demo categories, products, images, settings, and an admin user:

```powershell
npm run seed
```

Start the development server:

```powershell
npm run dev
```

Open:

- Storefront: http://localhost:3000
- Admin login: http://localhost:3000/admin/login

The seed command requires `SEED_ADMIN_EMAIL` and
`SEED_ADMIN_PASSWORD`. Change it before using the project publicly.

## Useful Commands

```powershell
npm run dev       # Start the development server
npm run build     # Create a production build
npm run start     # Start the production build
npm run seed      # Add demo data and the first admin user
npm test          # Run the Vitest test suite
npx drizzle-kit push  # Apply the current schema to the database
```

## International Market Visibility

Brand Bucket supports three storefront markets: Pakistan (PK), United Kingdom (UK), and United States (US). The storefront remembers the visitor's selected market in a secure, HTTP-only cookie. Products are shown only in markets selected in the admin product editor. Each product stores independent PKR, GBP and USD amounts in integer minor units. A UK or US market cannot be enabled unless that product has a valid local-currency price. Product cards, detail pages, discounts, shop price filters and sorting use the selected market price. The UK and US views now provide market-specific catalog visibility and GBP/USD product pricing. Their checkout remains disabled until local shipping, taxes, payment processing and address validation are configured. New products default to Pakistan only.

Review product market assignments and local prices in Admin → Products before opening each market.

## Product Management

The easiest way to add a real product is:

1. Log in at `/admin/login`.
2. Open **Add product** from the dashboard.
3. Enter the product name, brand, SKU, description, category, and price.
4. Upload product images in the Images section.
5. Add at least one size/color variant with a unique variant SKU.
6. Enter stock for each variant.
7. Choose the product visibility and promotional flags.
8. Click **Create Product**.

When editing a seeded product, remove its placeholder image, upload your
real product images, and move the preferred thumbnail to the first position.

## Deploy For Free

The recommended free setup is:

- **Vercel** for the Next.js application
- **Turso** for the hosted database
- **Cloudinary or Vercel Blob** for permanent product images
- **GitHub** for source control

### Important Image Upload Note

Locally, uploaded images are written to `public/uploads`. This works on your
computer, but Vercel's serverless filesystem is temporary. Images uploaded
after deployment may disappear or fail to persist.

Before relying on admin image uploads in production, move the upload route to
Cloudinary or another object-storage provider. The affected file is:

```text
src/app/api/admin/upload/route.ts
```

The database can still be hosted on Turso while product image URLs are stored
in the product image table.

### Deploying The App

1. Push this project to GitHub.
2. Create a Turso database and token.
3. Apply the schema to Turso.
4. Seed the Turso database with your production admin credentials.
5. Import the GitHub repository into Vercel.
6. Add the production environment variables in Vercel.
7. Deploy and test the storefront and admin panel.

Apply the schema from PowerShell:

```powershell
$env:TURSO_DATABASE_URL="libsql://your-database.turso.io"
$env:TURSO_AUTH_TOKEN="your-turso-token"
npx drizzle-kit push
```

Seed the hosted database:

```powershell
$env:SEED_ADMIN_EMAIL="your-admin-email@example.com"
$env:SEED_ADMIN_PASSWORD="use-a-strong-private-password"
npm run seed
```

Add these variables to Vercel:

```text
TURSO_DATABASE_URL
TURSO_AUTH_TOKEN
AUTH_SECRET
NEXTAUTH_URL
WHATSAPP_DEFAULT_NUMBER
```

Set `NEXTAUTH_URL` to the deployed Vercel URL, for example:

```text
https://your-project.vercel.app
```

If you connect Cloudinary, also add:

```text
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
```

Never commit `.env`, database tokens, admin passwords, or Cloudinary secrets.

## GitHub: Replace The Existing README

This project is connected to:

```text
https://github.com/mha55ann/brand-bucket
```

After replacing this local README, run these commands from the project folder:

```powershell
cd D:\Downloads\brand-bucket
git status
git add README.md
git commit -m "Rewrite project documentation"
git push origin main
```

Refresh the GitHub repository page. The new README will replace the previous
one automatically.

If GitHub rejects the push because the remote has newer commits, update your
local branch first:

```powershell
git pull --rebase origin main
git push origin main
```

## Project Structure

```text
src/
  app/
    (storefront)/       Storefront pages and layouts
    admin/               Login and protected admin pages
    api/                 Auth, orders, products, uploads, and admin APIs
  components/            Storefront, cart, checkout, product, and admin UI
  db/                    Drizzle database client and schema
  lib/                   Validation, money, cart, wishlist, settings, and helpers
  server/                Catalog, orders, admin products, and dashboard queries
  auth.ts                Auth.js configuration
middleware.ts            Admin page and API protection
scripts/seed.ts          Demo data and first admin account
```

## Tests And Validation

Run the test suite with:

```powershell
npm test
```

The tests cover money calculations, COD totals, order creation, stock
protection, invalid input, IDOR protection, and admin authentication lockout.

Before a real launch, also manually test:

- Admin login
- Product creation and editing
- Product image upload
- Variant stock selection
- Cart and checkout
- WhatsApp handoff
- Order status updates
- Production image persistence

## Security Notes

- Admin pages and admin APIs require authentication.
- Admin passwords are hashed with bcrypt.
- Failed admin logins trigger a temporary lockout.
- Product prices and stock are recalculated on the server.
- Product image files are validated and re-encoded through Sharp.
- Security headers are configured in `next.config.mjs`.
- `.env` and local database files are excluded from Git.

For production, use a strong unique `AUTH_SECRET`, strong admin credentials,
hosted database credentials, and persistent object storage for images.

## Checkout and order rollout

For an existing database at the previous schema, take a backup and apply
`drizzle/0002_checkout_and_orders.sql` once before starting the new release.
For a new database, use `npm run db:push` and seed with explicit credentials.
Choose one schema setup path. Review saved delivery fees, the free delivery threshold,
and COD advance percentage before reopening checkout. New stores default to PKR 175
shipping, a PKR 120 COD surcharge, and zero COD advance.

Customers register with an email and password. Previous checkout cookies expire
on upgrade. Customer addresses are retained as order-time snapshots. New payment
receipts are normalized to WebP and held in the private database rather than sent
on WhatsApp. Restrict database backup access accordingly. Legacy Cloudinary receipts
retain their original access settings and require a separate storage review.

Checkout holds stock for 24 hours pending confirmation or recorded payment.
Run `npm run orders:expire` periodically under the normal database environment to
release expired reservations during quiet periods. Checkout and dashboard traffic
also trigger cleanup. Existing orders have no retroactive expiry. When migrating
existing orders, review outstanding stock reconciliations before cancelling them.
Cancellations and returned-to-stock orders restore quantity exactly once;
mark an order returned only after accepting its items back into inventory.

Set the trusted reverse proxy to overwrite client IP headers. Customer sign-in
and upload limits use the shared database. Production admin sessions require
a strong AUTH_SECRET. Resetting admin credentials revokes existing admin sessions.

## Regional checkout and customer accounts

For an existing store, back up the database and apply the outstanding migrations in order. After 0002, apply `drizzle/0003_storefront_growth.sql` before deploying the new application. It preserves existing orders as PK/PKR.

Customers can sign in at `/account` to see fulfillment and payment status and recover a saved bag for the current market. Recovery checks current stock and prices. Recovery happens in the storefront. Set `STORE_COUPONS_JSON` to a JSON object mapping uppercase coupon codes to integer percentage discounts from 1 to 90. An empty object disables coupons.

To enable hosted card checkout, set `NEXT_PUBLIC_SITE_URL` to the public HTTPS origin, configure `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`, and set `STRIPE_CHECKOUT_MARKETS` to a comma-separated list such as `UK,US`. Set `SHIPPING_UK_MINOR` in pence and `SHIPPING_US_MINOR` in cents. Zero enables free shipping. Configure card payments, Stripe Tax registrations and the default product tax code for the merchandise. The hosted order uses one merchandise line and a separate shipping charge. Connect `/api/card/webhook` to the checkout.session.completed and checkout.session.expired events. Verify payment, tax, delivery country and expired-session stock release in Stripe test mode before enabling live checkout. Refund money through the provider before recording a refund in admin.
