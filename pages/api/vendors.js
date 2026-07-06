import { getDb } from '../../lib/db';

export default async function handler(req, res) {
  const sql = getDb();
  const rows = await sql`
    SELECT DISTINCT vendor_name FROM vendor_incoming
    WHERE vendor_name <> ''
    ORDER BY vendor_name ASC
  `;
  return res.status(200).json(rows.map(r => r.vendor_name));
}
