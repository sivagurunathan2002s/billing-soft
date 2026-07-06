import { getDb } from '../../lib/db';

export default async function handler(req, res) {
  const sql = getDb();

  const overallRows = await sql`
    SELECT
      COALESCE(SUM(oi.quantity_bought * oi.price_at_sale), 0) as revenue,
      COALESCE(SUM(oi.quantity_bought * oi.cost_at_sale), 0) as cost,
      COUNT(DISTINCT oi.order_id) as order_count,
      COALESCE(SUM(oi.quantity_bought), 0) as sacks_sold
    FROM order_items oi
  `;

  const monthlyRows = await sql`
    SELECT
      TO_CHAR(TO_DATE(o.order_date, 'YYYY-MM-DD'), 'Month YYYY') AS month_label,
      TO_CHAR(TO_DATE(o.order_date, 'YYYY-MM-DD'), 'YYYY-MM') AS month_key,
      COALESCE(SUM(oi.quantity_bought * oi.price_at_sale), 0) as revenue,
      COALESCE(SUM(oi.quantity_bought * oi.cost_at_sale), 0) as cost,
      COUNT(DISTINCT o.id) as order_count,
      COALESCE(SUM(oi.quantity_bought), 0) as sacks_sold
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    GROUP BY month_label, month_key
    ORDER BY month_key DESC
  `;

  const overall = overallRows[0] || { revenue: 0, cost: 0, order_count: 0, sacks_sold: 0 };
  const revenue = parseFloat(overall.revenue) || 0;
  const cost = parseFloat(overall.cost) || 0;

  const monthly = (monthlyRows || []).map(m => {
    const rev = parseFloat(m.revenue) || 0;
    const cst = parseFloat(m.cost) || 0;
    return {
      month_label: m.month_label,
      month_key: m.month_key,
      revenue: rev,
      cost: cst,
      profit: rev - cst,
      margin_pct: rev > 0 ? ((rev - cst) / rev) * 100 : 0,
      order_count: parseInt(m.order_count, 10) || 0,
      sacks_sold: parseInt(m.sacks_sold, 10) || 0,
    };
  });

  return res.status(200).json({
    overall: {
      revenue,
      cost,
      profit: revenue - cost,
      margin_pct: revenue > 0 ? ((revenue - cost) / revenue) * 100 : 0,
      order_count: parseInt(overall.order_count, 10) || 0,
      sacks_sold: parseInt(overall.sacks_sold, 10) || 0,
    },
    monthly,
  });
}
