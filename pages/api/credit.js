import { getDb, initDB } from '../../lib/db';

export default async function handler(req, res) {
  await initDB();
  const sql = getDb();

  if (req.method === 'GET') {
    const { phone } = req.query;

    if (phone && phone.trim()) {
      const cleanPhone = phone.trim();
      const custRows = await sql`SELECT id, customer_name, phone_number FROM customers WHERE phone_number = ${cleanPhone} LIMIT 1`;
      if (custRows.length === 0) return res.status(200).json({ customer: null, ledger: [], pending: 0 });
      const customer = custRows[0];
      const ledger = await sql`
        SELECT id, order_id as "orderId", amount, entry_type, entry_date, entry_time, note
        FROM credit_ledger WHERE customer_id = ${customer.id}
        ORDER BY id DESC
      `;
      const pending = ledger.reduce((s, r) => s + parseFloat(r.amount), 0);
      return res.status(200).json({ customer, ledger, pending });
    }

    // No phone given — return every customer with a non-zero outstanding balance
    const rows = await sql`
      SELECT c.id, c.customer_name, c.phone_number, COALESCE(SUM(cl.amount), 0) as pending
      FROM customers c
      JOIN credit_ledger cl ON cl.customer_id = c.id
      GROUP BY c.id, c.customer_name, c.phone_number
      HAVING COALESCE(SUM(cl.amount), 0) <> 0
      ORDER BY pending DESC
    `;
    return res.status(200).json({ list: rows.map(r => ({ ...r, pending: parseFloat(r.pending) })) });
  }

  if (req.method === 'POST') {
    const { phone, amount, note } = req.body;
    if (!phone || !phone.trim()) return res.status(400).json({ success: false, message: 'Phone number is required.' });
    const cleanAmount = parseFloat(amount);
    if (isNaN(cleanAmount) || cleanAmount <= 0) return res.status(400).json({ success: false, message: 'Enter a valid payment amount.' });

    const custRows = await sql`SELECT id FROM customers WHERE phone_number = ${phone.trim()} LIMIT 1`;
    if (custRows.length === 0) return res.status(404).json({ success: false, message: 'Customer not found.' });
    const customerId = custRows[0].id;

    const now = new Date();
    await sql`
      INSERT INTO credit_ledger (customer_id, order_id, amount, entry_type, entry_date, entry_time, note)
      VALUES (${customerId}, NULL, ${-cleanAmount}, 'payment', ${now.toISOString().split('T')[0]}, ${now.toTimeString().split(' ')[0]}, ${note || 'Credit repayment'})
    `;
    const ledger = await sql`SELECT amount FROM credit_ledger WHERE customer_id = ${customerId}`;
    const pending = ledger.reduce((s, r) => s + parseFloat(r.amount), 0);
    return res.status(200).json({ success: true, pending });
  }

  res.status(405).end();
}
