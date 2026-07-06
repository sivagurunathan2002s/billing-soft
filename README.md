# Amuthan Cattle Feeds — Enterprise Dashboard

A Next.js + Postgres (Neon) point-of-sale, warehouse, vendor tracking, profit analytics, and CRM dashboard for a cattle feed business.

## Project structure

```
.
├── lib/
│   ├── db.js                      # Neon Postgres client + table auto-creation/migration
│   └── logo.js                    # Amuthan Cattle Feeds logo, embedded as a base64 data URI
├── pages/
│   ├── index.js                   # Main dashboard UI — sandwich-menu navigation across all tabs
│   └── api/
│       ├── products.js            # GET list / POST create product (requires vendor + both prices + cost)
│       ├── products/[id].js       # PATCH restock (requires vendor + cost price) / DELETE product
│       ├── vendors.js             # GET distinct vendor names, used for autofill
│       ├── vendor-analytics.js    # GET incoming-goods log + per-vendor summary
│       ├── profit-analytics.js    # GET overall + monthly revenue/cost/profit statistics
│       ├── credit.js              # GET credit book (list or one customer's ledger) / POST repayment
│       ├── customer-search.js     # GET — search customers by name or partial phone
│       ├── checkout.js            # POST — creates an order (cash or credit), snapshots cost price
│       ├── order/[id].js          # GET single order detail (for single-order invoices)
│       ├── crm-monthly-items.js   # GET itemized rows for one customer + month (combined PDF)
│       ├── analytics.js           # GET sales report (all-time or single day)
│       ├── crm.js                 # GET order history for a phone number
│       ├── crm-monthly.js         # GET month-by-month spend breakdown
│       ├── customer-lookup.js     # GET — auto-fill customer name from phone
│       └── send-sms.js            # Standalone SMS sender (not called automatically)
├── public/
│   ├── images/
│   │   └── logo.png               # Amuthan Cattle Feeds logo, used in navbar, menu & footer
│   └── videos/
│       └── cow-background.mp4     # Background video used on the dashboard
├── next.config.js
├── package.json
└── .env.example
```

## What's new in this version

- **Cash / Credit pricing**: every product now has two prices — a Cash price and a Credit price. In Billing you pick Cash or Credit before adding items, and the cart re-prices automatically if you switch.
- **Credit Book tab**: when a bill is billed as Credit, the full amount is saved as pending credit against that customer. The new Credit Book tab lists every customer with an outstanding balance, lets you search by name or phone to see their full charge/payment ledger, and lets you record a partial or full repayment — which reduces their pending balance and is logged in their history.
- **Search by name or phone, everywhere**: Customer CRM and the Credit Book both accept either a phone number or a customer's name. If multiple customers share a similar name, you'll get a pick-list before continuing.
- **Phone number is now compulsory and numeric-only in Billing**: the mobile number field strips out anything that isn't a digit as you type, and "Generate Bill" is blocked with a clear on-screen warning until a valid number is entered — the backend also rejects non-numeric or missing phone numbers as a safety net.
- **Vendor cost tracking**: adding a feed brand or restocking now requires the **cost price you paid the vendor per sack**, alongside both selling prices. This is stored per-product and snapshotted onto every order line item at the moment of sale, so profit can be calculated accurately even if cost prices change later.
- **Same product, different vendors**: since each product row keeps its own vendor name, if two vendors supply a product with the same name they show up as separate entries — Billing's product dropdown and the Inventory table both display the vendor name so they're never confused.
- **Vendor Analytics → Vendor Stock PDF**: pick a vendor from the dropdown and click **📄 Vendor Stock PDF** to generate a printable/downloadable PDF listing every product you carry from them and its current stock level.
- **"Profit & Revenue" tab**: overall Revenue / Cost / Net Profit / Sacks Sold stat cards plus a circular profit-margin gauge, and a month-by-month breakdown.
- **Sandwich menu navigation**: a hamburger (☰) button opens an animated slide-in drawer menu with all seven sections.
- **Logo replaced everywhere**, and every generated PDF (invoices, monthly statements, vendor stock reports) carries it as a 30%-opacity watermark.

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure your database**
   Copy `.env.example` to `.env.local` and set `DATABASE_URL` to a Postgres/Neon connection string:
   ```bash
   cp .env.example .env.local
   ```
   Tables and new columns (`cost_price_per_sack` on `products`, `cost_at_sale` on `order_items`, `cost_price` on `vendor_incoming`) are created/migrated automatically on first request to `/api/products` — safe to run against an existing database, it won't touch your current data.

3. **Run locally**
   ```bash
   npm run dev
   ```
   Visit http://localhost:3000

4. **Deploy**
   Works out of the box on Vercel — just add `DATABASE_URL` as an Environment Variable in your Vercel project settings.

## Notes on the UI

- Tap the ☰ icon top-right to open the menu — all six sections (Billing, Warehouse, Vendor Analytics, Profit & Revenue, Sales Analytics, Customer CRM) live there now.
- The background video sits at 40% opacity behind a colorful teal/blue/purple-tinted overlay.
- Cards tilt toward your cursor, buttons burst with sparkles on click.
- To swap the logo again later, replace `public/images/logo.png` and regenerate `lib/logo.js`'s base64 string from the new file (used for the PDF watermark).
- To swap the background video, replace `public/videos/cow-background.mp4` and keep the same filename.
