import { getDb } from '../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const sql = getDb();
  const { customerName, phoneNumber, items, totalBill, paymentType } = req.body;

  if (!customerName?.trim()) return res.status(400).json({ success: false, message: 'Customer name is required.' });

  const cleanPhone = (phoneNumber || '').trim();
  if (!cleanPhone) return res.status(400).json({ success: false, message: 'Phone number is required.' });
  if (!/^[0-9]+$/.test(cleanPhone)) return res.status(400).json({ success: false, message: 'Phone number must contain digits only.' });

  const type = paymentType === 'credit' ? 'credit' : 'cash';
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ success: false, message: 'No items in cart.' });

  try {
    const ids = items.map(i => i.productId);
    const prods = await sql`SELECT id, stock_quantity, cost_price_per_sack FROM products WHERE id = ANY(${ids})`;
    if (prods.length !== items.length) return res.status(400).json({ success: false, message: 'One or more products not found.' });

    for (const item of items) {
      const match = prods.find(p => p.id === item.productId);
      if (!match || match.stock_quantity < item.quantity)
        return res.status(400).json({ success: false, message: `Insufficient stock for "${item.name}". Available: ${match?.stock_quantity ?? 0}` });
    }

    await sql`
      INSERT INTO customers (customer_name, phone_number)
      VALUES (${customerName.trim()}, ${cleanPhone})
      ON CONFLICT (phone_number) DO UPDATE SET customer_name = EXCLUDED.customer_name
    `;
    const custRows = await sql`SELECT id FROM customers WHERE phone_number = ${cleanPhone}`;
    const customerId = custRows[0].id;

    const now = new Date();
    const orderDate = now.toISOString().split('T')[0];
    const orderTime = now.toTimeString().split(' ')[0];
    const orderRows = await sql`
      INSERT INTO orders (customer_id, total_bill, order_date, order_time, payment_type)
      VALUES (${customerId}, ${parseFloat(totalBill)}, ${orderDate}, ${orderTime}, ${type})
      RETURNING id
    `;
    const orderId = orderRows[0].id;

    for (const item of items) {
      const match = prods.find(p => p.id === item.productId);
      const costAtSale = match ? parseFloat(match.cost_price_per_sack) : 0;
      await sql`INSERT INTO order_items (order_id, product_id, quantity_bought, price_at_sale, cost_at_sale) VALUES (${orderId}, ${item.productId}, ${item.quantity}, ${item.price}, ${costAtSale})`;
      await sql`UPDATE products SET stock_quantity = stock_quantity - ${item.quantity} WHERE id = ${item.productId}`;
    }

    if (type === 'credit') {
      await sql`
        INSERT INTO credit_ledger (customer_id, order_id, amount, entry_type, entry_date, entry_time, note)
        VALUES (${customerId}, ${orderId}, ${parseFloat(totalBill)}, 'charge', ${orderDate}, ${orderTime}, ${'Invoice #INV-' + orderId})
      `;
    }

    return res.status(200).json({ success: true, orderId, paymentType: type });
  } catch (err) {
    console.error('checkout error:', err);
    return res.status(500).json({ success: false, message: err.message });
  }
}
