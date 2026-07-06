import { neon } from '@neondatabase/serverless';

function getSQL() {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) throw new Error('No DATABASE_URL found. Add it in Vercel Environment Variables.');
  return neon(connectionString);
}

export async function initDB() {
  const sql = getSQL();
  await sql`CREATE TABLE IF NOT EXISTS products (id SERIAL PRIMARY KEY, product_name TEXT NOT NULL, stock_quantity INTEGER NOT NULL DEFAULT 0, price_per_sack NUMERIC(10,2) NOT NULL DEFAULT 0, vendor_name TEXT NOT NULL DEFAULT '', cost_price_per_sack NUMERIC(10,2) NOT NULL DEFAULT 0, credit_price_per_sack NUMERIC(10,2) NOT NULL DEFAULT 0)`;
  await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS vendor_name TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS cost_price_per_sack NUMERIC(10,2) NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS credit_price_per_sack NUMERIC(10,2) NOT NULL DEFAULT 0`;
  await sql`CREATE TABLE IF NOT EXISTS customers (id SERIAL PRIMARY KEY, customer_name TEXT NOT NULL, phone_number TEXT UNIQUE NOT NULL)`;
  await sql`CREATE TABLE IF NOT EXISTS orders (id SERIAL PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), total_bill NUMERIC(10,2) NOT NULL DEFAULT 0, order_date TEXT NOT NULL, order_time TEXT NOT NULL, payment_type TEXT NOT NULL DEFAULT 'cash')`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_type TEXT NOT NULL DEFAULT 'cash'`;
  await sql`CREATE TABLE IF NOT EXISTS order_items (id SERIAL PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER REFERENCES products(id), quantity_bought INTEGER NOT NULL, price_at_sale NUMERIC(10,2) NOT NULL, cost_at_sale NUMERIC(10,2) NOT NULL DEFAULT 0)`;
  await sql`ALTER TABLE order_items ADD COLUMN IF NOT EXISTS cost_at_sale NUMERIC(10,2) NOT NULL DEFAULT 0`;
  await sql`CREATE TABLE IF NOT EXISTS vendor_incoming (id SERIAL PRIMARY KEY, vendor_name TEXT NOT NULL, product_name TEXT NOT NULL, quantity INTEGER NOT NULL, incoming_date TEXT NOT NULL, incoming_time TEXT NOT NULL, cost_price NUMERIC(10,2) NOT NULL DEFAULT 0)`;
  await sql`ALTER TABLE vendor_incoming ADD COLUMN IF NOT EXISTS cost_price NUMERIC(10,2) NOT NULL DEFAULT 0`;
  await sql`CREATE TABLE IF NOT EXISTS credit_ledger (id SERIAL PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), order_id INTEGER REFERENCES orders(id), amount NUMERIC(10,2) NOT NULL, entry_type TEXT NOT NULL, entry_date TEXT NOT NULL, entry_time TEXT NOT NULL, note TEXT NOT NULL DEFAULT '')`;
}

export function getDb() {
  return getSQL();
}
