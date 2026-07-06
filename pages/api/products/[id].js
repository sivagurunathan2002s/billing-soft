import { getDb } from '../../../lib/db';

export default async function handler(req, res) {
  const { id } = req.query;
  const sql = getDb();

  if (req.method === 'PATCH') {
    const { additionalStock, vendorName, costPrice } = req.body;
    const qty = parseInt(additionalStock, 10);
    const cleanCost = parseFloat(costPrice);
    if (isNaN(qty) || qty <= 0) return res.status(400).json({ success: false, message: 'Additional stock must be a positive number.' });
    if (!vendorName || !vendorName.trim()) return res.status(400).json({ success: false, message: 'Vendor name is required.' });
    if (isNaN(cleanCost) || cleanCost < 0) return res.status(400).json({ success: false, message: 'Cost price must be a non-negative number.' });
    const rows = await sql`
      UPDATE products
      SET stock_quantity = stock_quantity + ${qty}, vendor_name = ${vendorName.trim()}, cost_price_per_sack = ${cleanCost}
      WHERE id = ${id}
      RETURNING id, product_name
    `;
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Product not found.' });
    const now = new Date();
    await sql`
      INSERT INTO vendor_incoming (vendor_name, product_name, quantity, incoming_date, incoming_time, cost_price)
      VALUES (${vendorName.trim()}, ${rows[0].product_name}, ${qty}, ${now.toISOString().split('T')[0]}, ${now.toTimeString().split(' ')[0]}, ${cleanCost})
    `;
    return res.status(200).json({ success: true });
  }

  if (req.method === 'DELETE') {
    const rows = await sql`DELETE FROM products WHERE id = ${id} RETURNING id`;
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Product not found.' });
    return res.status(200).json({ success: true });
  }

  res.status(405).end();
}
