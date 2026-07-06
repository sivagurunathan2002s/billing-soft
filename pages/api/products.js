import { getDb, initDB } from '../../lib/db';

export default async function handler(req, res) {
  await initDB();
  const sql = getDb();

  if (req.method === 'GET') {
    const rows = await sql`SELECT * FROM products ORDER BY id DESC`;
    return res.status(200).json(rows);
  }

  if (req.method === 'POST') {
    const { name, stock, price, creditPrice, vendor, costPrice } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ success: false, message: 'Product name cannot be empty.' });
    if (!vendor || !vendor.trim()) return res.status(400).json({ success: false, message: 'Vendor name is required.' });
    const cleanStock = parseInt(stock, 10);
    const cleanPrice = parseFloat(price);
    const cleanCreditPrice = parseFloat(creditPrice);
    const cleanCost = parseFloat(costPrice);
    if (isNaN(cleanStock) || cleanStock < 0) return res.status(400).json({ success: false, message: 'Stock must be a non-negative number.' });
    if (isNaN(cleanPrice) || cleanPrice <= 0) return res.status(400).json({ success: false, message: 'Cash price must be a positive number.' });
    if (isNaN(cleanCreditPrice) || cleanCreditPrice <= 0) return res.status(400).json({ success: false, message: 'Credit price must be a positive number.' });
    if (isNaN(cleanCost) || cleanCost < 0) return res.status(400).json({ success: false, message: 'Cost price must be a non-negative number.' });
    const rows = await sql`
      INSERT INTO products (product_name, stock_quantity, price_per_sack, credit_price_per_sack, vendor_name, cost_price_per_sack)
      VALUES (${name.trim()}, ${cleanStock}, ${cleanPrice}, ${cleanCreditPrice}, ${vendor.trim()}, ${cleanCost})
      RETURNING id
    `;
    if (cleanStock > 0) {
      const now = new Date();
      await sql`
        INSERT INTO vendor_incoming (vendor_name, product_name, quantity, incoming_date, incoming_time, cost_price)
        VALUES (${vendor.trim()}, ${name.trim()}, ${cleanStock}, ${now.toISOString().split('T')[0]}, ${now.toTimeString().split(' ')[0]}, ${cleanCost})
      `;
    }
    return res.status(200).json({ success: true, id: rows[0].id });
  }

  res.status(405).end();
}
