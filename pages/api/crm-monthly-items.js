import { getDb } from '../../lib/db';

export default async function handler(req, res) {
  const { phone, month } = req.query; // month format: YYYY-MM
  if (!phone || !phone.trim()) return res.status(200).json({ customer: null, items: [] });
  if (!month) return res.status(200).json({ customer: null, items: [] });
  const sql = getDb();

  const custRows = await sql`SELECT customer_name, phone_number FROM customers WHERE phone_number = ${phone.trim()} LIMIT 1`;

  const items = await sql`
    SELECT o.id as "orderId", o.order_date, o.order_time, o.total_bill,
           COALESCE(p.product_name, '[Deleted Brand]') AS product_name,
           oi.quantity_bought, oi.price_at_sale
    FROM orders o
    JOIN customers c ON o.customer_id = c.id
    JOIN order_items oi ON oi.order_id = o.id
    LEFT JOIN products p ON oi.product_id = p.id
    WHERE c.phone_number = ${phone.trim()} AND TO_CHAR(TO_DATE(o.order_date, 'YYYY-MM-DD'), 'YYYY-MM') = ${month}
    ORDER BY o.id ASC
  `;

  return res.status(200).json({ customer: custRows[0] || null, items: items || [] });
}
