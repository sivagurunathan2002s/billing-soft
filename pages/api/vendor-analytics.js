import { getDb } from '../../lib/db';

export default async function handler(req, res) {
  const { filterMode, specificDate, vendor } = req.query;
  const sql = getDb();

  let rows;
  if (filterMode === 'day' && specificDate && vendor) {
    rows = await sql`SELECT * FROM vendor_incoming WHERE incoming_date = ${specificDate} AND vendor_name = ${vendor} ORDER BY id DESC`;
  } else if (filterMode === 'day' && specificDate) {
    rows = await sql`SELECT * FROM vendor_incoming WHERE incoming_date = ${specificDate} ORDER BY id DESC`;
  } else if (vendor) {
    rows = await sql`SELECT * FROM vendor_incoming WHERE vendor_name = ${vendor} ORDER BY id DESC`;
  } else {
    rows = await sql`SELECT * FROM vendor_incoming ORDER BY id DESC`;
  }

  const summaryRows = await sql`
    SELECT vendor_name, COUNT(*) as delivery_count, SUM(quantity) as total_quantity, COUNT(DISTINCT product_name) as product_count
    FROM vendor_incoming
    GROUP BY vendor_name
    ORDER BY total_quantity DESC
  `;

  return res.status(200).json({ rows: rows || [], summary: summaryRows || [] });
}
