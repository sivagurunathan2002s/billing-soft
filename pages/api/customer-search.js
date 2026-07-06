import { getDb } from '../../lib/db';

export default async function handler(req, res) {
  const { q } = req.query;
  if (!q || !q.trim()) return res.status(200).json([]);
  const sql = getDb();
  const term = `%${q.trim()}%`;
  const rows = await sql`
    SELECT customer_name, phone_number
    FROM customers
    WHERE customer_name ILIKE ${term} OR phone_number ILIKE ${term}
    ORDER BY customer_name ASC
    LIMIT 20
  `;
  return res.status(200).json(rows);
}
