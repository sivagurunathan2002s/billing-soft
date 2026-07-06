import { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import { LOGO_DATA_URI } from '../lib/logo';

const api = {
  get: (url) => fetch(url).then(r => r.json()),
  post: (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
  patch: (url, body) => fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()),
  del: (url) => fetch(url, { method: 'DELETE' }).then(r => r.json()),
};

function Toast({ msg, type, visible }) {
  return (
    <div style={{
      position: 'fixed', bottom: 40, left: '50%', transform: `translateX(-50%) translateY(${visible ? 0 : 20}px)`,
      padding: '16px 32px', borderRadius: 50, fontWeight: 700, fontSize: 15,
      zIndex: 99999, opacity: visible ? 1 : 0, transition: 'all 0.4s cubic-bezier(0.34,1.56,0.64,1)', pointerEvents: 'none',
      background: type === 'success' ? 'linear-gradient(135deg,#00e676,#00b09b)' : type === 'error' ? 'linear-gradient(135deg,#ff5252,#ff1744)' : 'linear-gradient(135deg,#00b0ff,#0091ea)',
      color: 'white', boxShadow: '0 8px 32px rgba(0,0,0,0.4)', backdropFilter: 'blur(10px)',
      letterSpacing: '0.3px',
    }}>{msg}</div>
  );
}

// Hand-rolled SVG ring gauge — no chart library needed. Used for profit-margin visuals.
function Donut({ pct, size = 120, strokeWidth = 12, color = '#00e676', trackColor = 'rgba(255,255,255,0.1)', label, sublabel }) {
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, isFinite(pct) ? pct : 0));
  const offset = c * (1 - clamped / 100);
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={strokeWidth} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={strokeWidth}
          strokeDasharray={c} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s cubic-bezier(.16,1,.3,1)', filter: `drop-shadow(0 0 6px ${color}88)` }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: size * 0.19, fontWeight: 900 }}>{label}</div>
        {sublabel && <div style={{ fontSize: size * 0.085, color: 'rgba(255,255,255,0.5)', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: 2 }}>{sublabel}</div>}
      </div>
    </div>
  );
}

// Shared print-document styling used by every generated PDF.
// Includes a fixed, centered logo watermark at 30% opacity behind all content.
function pdfBaseStyles() {
  return `
    *{box-sizing:border-box}
    body{font-family:'Segoe UI',Arial,sans-serif;padding:40px;color:#1a1a2e;background:#fff;max-width:760px;margin:0 auto;position:relative}
    .watermark{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:380px;height:380px;background-image:url('${LOGO_DATA_URI}');background-size:contain;background-repeat:no-repeat;background-position:center;opacity:0.3;z-index:-1;pointer-events:none}
    .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:30px;padding-bottom:20px;border-bottom:3px solid #00b09b}
    .brand-row{display:flex;align-items:center;gap:12px}
    .brand-logo{width:52px;height:52px;object-fit:contain;flex-shrink:0}
    .brand{font-size:22px;font-weight:900;background:linear-gradient(135deg,#00b09b,#096c2d);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
    .sub{color:#666;font-size:13px;margin-top:4px}
    table{width:100%;border-collapse:collapse;margin-top:16px}
    th{background:#f8f9fa;padding:12px 10px;text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#666;border-bottom:2px solid #eee}
    .total-row{display:flex;justify-content:flex-end;margin-top:20px;padding-top:15px;border-top:2px solid #1a1a2e}
    .total-box{background:linear-gradient(135deg,#00b09b,#096c2d);color:white;padding:16px 24px;border-radius:12px;text-align:right}
    .total-label{font-size:12px;opacity:0.8;text-transform:uppercase;letter-spacing:1px}
    .total-amount{font-size:28px;font-weight:900;margin-top:4px}
    .badge{background:#e8f5e9;color:#2e7d32;padding:4px 12px;border-radius:20px;font-size:12px;font-weight:600}
    .order-block{margin-top:24px}
    .order-head{display:flex;justify-content:space-between;align-items:center;background:#f8f9fa;padding:10px 14px;border-radius:8px 8px 0 0;border:1px solid #eee;border-bottom:none}
    @media print{body{padding:20px}}
  `;
}

function generateInvoicePDF(data) {
  const meta = data[0];
  let itemRows = '';
  let grandTotal = 0;
  data.forEach(item => {
    const subtotal = item.quantity_bought * item.price_at_sale;
    grandTotal += subtotal;
    itemRows += `<tr><td style="padding:12px 10px;border-bottom:1px solid #f0f0f0">${item.product_name || '[Deleted]'}</td><td style="padding:12px 10px;border-bottom:1px solid #f0f0f0;text-align:center">${item.quantity_bought}</td><td style="padding:12px 10px;border-bottom:1px solid #f0f0f0;text-align:right">Rs.${parseFloat(item.price_at_sale).toFixed(2)}</td><td style="padding:12px 10px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">Rs.${subtotal.toFixed(2)}</td></tr>`;
  });
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Invoice #INV-${meta.orderId}</title><style>${pdfBaseStyles()}</style></head><body>
    <div class="watermark"></div>
    <div class="header">
      <div class="brand-row">
        <img class="brand-logo" src="${LOGO_DATA_URI}" />
        <div><div class="brand">Amuthan Cattle Feeds</div><div class="sub">Madurai, Tamil Nadu &nbsp;|&nbsp; Premium Feed Supplier</div></div>
      </div>
      <div style="text-align:right"><div style="font-size:20px;font-weight:800">#INV-${meta.orderId}</div><div style="color:#666;font-size:13px;margin-top:4px">${meta.order_date} &nbsp;${meta.order_time}</div><div style="margin-top:8px"><span class="badge">PAID</span></div></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:25px;background:#f8f9fa;padding:16px;border-radius:10px">
      <div><div style="font-size:11px;color:#999;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Bill To</div><div style="font-weight:700;font-size:16px">${meta.customer_name}</div><div style="color:#666">${meta.phone_number}</div></div>
    </div>
    <table><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">Amount</th></tr></thead><tbody>${itemRows}</tbody></table>
    <div class="total-row"><div class="total-box"><div class="total-label">Grand Total</div><div class="total-amount">Rs.${grandTotal.toFixed(2)}</div></div></div>
    <div style="margin-top:30px;text-align:center;color:#999;font-size:12px;border-top:1px solid #eee;padding-top:20px">Thank you for choosing Amuthan Cattle Feeds! &nbsp;|&nbsp; For queries call us anytime</div>
    <script>window.onload=function(){window.print()}<\/script>
  </body></html>`;
  const pw = window.open('', '_blank', 'width=850,height=700');
  if (pw) { pw.document.write(html); pw.document.close(); }
}

// Combines every order a customer placed in a given month into ONE printable/downloadable PDF.
function generateMonthlyInvoicePDF(customer, monthLabel, items) {
  const orderMap = new Map();
  items.forEach(it => {
    if (!orderMap.has(it.orderId)) orderMap.set(it.orderId, { orderId: it.orderId, order_date: it.order_date, order_time: it.order_time, items: [] });
    orderMap.get(it.orderId).items.push(it);
  });
  const orders = Array.from(orderMap.values());
  let grandTotal = 0;
  let ordersHtml = '';
  orders.forEach(o => {
    let rows = '';
    let orderSubtotal = 0;
    o.items.forEach(item => {
      const subtotal = item.quantity_bought * item.price_at_sale;
      orderSubtotal += subtotal;
      rows += `<tr><td style="padding:10px;border-bottom:1px solid #f0f0f0">${item.product_name || '[Deleted]'}</td><td style="padding:10px;border-bottom:1px solid #f0f0f0;text-align:center">${item.quantity_bought}</td><td style="padding:10px;border-bottom:1px solid #f0f0f0;text-align:right">Rs.${parseFloat(item.price_at_sale).toFixed(2)}</td><td style="padding:10px;border-bottom:1px solid #f0f0f0;text-align:right;font-weight:600">Rs.${subtotal.toFixed(2)}</td></tr>`;
    });
    grandTotal += orderSubtotal;
    ordersHtml += `<div class="order-block">
      <div class="order-head"><strong>#INV-${o.orderId}</strong><span style="color:#666;font-size:12px">${o.order_date} ${o.order_time} &nbsp;·&nbsp; Rs.${orderSubtotal.toFixed(2)}</span></div>
      <table style="margin-top:0"><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rows}</tbody></table>
    </div>`;
  });
  const custName = customer?.customer_name || 'Customer';
  const custPhone = customer?.phone_number || '';
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Monthly Statement — ${custName} — ${monthLabel}</title><style>${pdfBaseStyles()}</style></head><body>
    <div class="watermark"></div>
    <div class="header">
      <div class="brand-row">
        <img class="brand-logo" src="${LOGO_DATA_URI}" />
        <div><div class="brand">Amuthan Cattle Feeds</div><div class="sub">Madurai, Tamil Nadu &nbsp;|&nbsp; Premium Feed Supplier</div></div>
      </div>
      <div style="text-align:right"><div style="font-size:18px;font-weight:800">Monthly Statement</div><div style="color:#666;font-size:13px;margin-top:4px">${monthLabel}</div><div style="margin-top:8px"><span class="badge">${orders.length} order${orders.length !== 1 ? 's' : ''}</span></div></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:10px;background:#f8f9fa;padding:16px;border-radius:10px">
      <div><div style="font-size:11px;color:#999;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Bill To</div><div style="font-weight:700;font-size:16px">${custName}</div><div style="color:#666">${custPhone}</div></div>
    </div>
    ${ordersHtml}
    <div class="total-row"><div class="total-box"><div class="total-label">Month Grand Total</div><div class="total-amount">Rs.${grandTotal.toFixed(2)}</div></div></div>
    <div style="margin-top:30px;text-align:center;color:#999;font-size:12px;border-top:1px solid #eee;padding-top:20px">Thank you for choosing Amuthan Cattle Feeds! &nbsp;|&nbsp; For queries call us anytime</div>
    <script>window.onload=function(){window.print()}<\/script>
  </body></html>`;
  const pw = window.open('', '_blank', 'width=850,height=700');
  if (pw) { pw.document.write(html); pw.document.close(); }
}

// Printable stock report handed to a vendor: what we currently stock from them and how much is left.
function generateVendorStockPDF(vendorName, productList) {
  let rows = '';
  productList.forEach(p => {
    rows += `<tr><td style="padding:12px 10px;border-bottom:1px solid #f0f0f0">${p.product_name}</td><td style="padding:12px 10px;border-bottom:1px solid #f0f0f0;text-align:center">${p.stock_quantity} sacks</td><td style="padding:12px 10px;border-bottom:1px solid #f0f0f0;text-align:right">Rs.${parseFloat(p.price_per_sack).toFixed(2)}</td></tr>`;
  });
  const now = new Date();
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Stock Report — ${vendorName}</title><style>${pdfBaseStyles()}</style></head><body>
    <div class="watermark"></div>
    <div class="header">
      <div class="brand-row">
        <img class="brand-logo" src="${LOGO_DATA_URI}" />
        <div><div class="brand">Amuthan Cattle Feeds</div><div class="sub">Madurai, Tamil Nadu &nbsp;|&nbsp; Premium Feed Supplier</div></div>
      </div>
      <div style="text-align:right"><div style="font-size:18px;font-weight:800">Stock Report</div><div style="color:#666;font-size:13px;margin-top:4px">${now.toLocaleDateString()}</div></div>
    </div>
    <div style="background:#f8f9fa;padding:16px;border-radius:10px;margin-bottom:10px">
      <div style="font-size:11px;color:#999;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Vendor</div>
      <div style="font-weight:700;font-size:18px">${vendorName}</div>
    </div>
    <table><thead><tr><th>Product</th><th style="text-align:center">Current Stock</th><th style="text-align:right">Selling Price</th></tr></thead><tbody>${rows}</tbody></table>
    <div style="margin-top:30px;text-align:center;color:#999;font-size:12px;border-top:1px solid #eee;padding-top:20px">Generated by Amuthan Cattle Feeds Enterprise Dashboard</div>
    <script>window.onload=function(){window.print()}<\/script>
  </body></html>`;
  const pw = window.open('', '_blank', 'width=850,height=700');
  if (pw) { pw.document.write(html); pw.document.close(); }
}

const TABS = [
  { id: 'billing', label: 'Billing', icon: '🧾' },
  { id: 'warehouse', label: 'Warehouse', icon: '📦' },
  { id: 'credit', label: 'Credit Book', icon: '💳' },
  { id: 'vendors', label: 'Vendor Analytics', icon: '🚚' },
  { id: 'profit', label: 'Profit & Revenue', icon: '💹' },
  { id: 'analytics', label: 'Sales Analytics', icon: '📊' },
  { id: 'crm', label: 'Customer CRM', icon: '👥' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('billing');
  const [menuOpen, setMenuOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [toast, setToast] = useState({ msg: '', type: 'info', visible: false });
  const toastTimer = useRef(null);

  // ── 3D tilt-on-hover for cards — follows the cursor for a playful, interactive feel ──
  function handleCardTilt(e) {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * 6;
    const rotateX = (0.5 - py) * 6;
    el.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
    el.style.setProperty('--glow-x', `${px * 100}%`);
    el.style.setProperty('--glow-y', `${py * 100}%`);
  }
  function resetCardTilt(e) {
    e.currentTarget.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0)';
  }

  // ── Sparkle burst on click for buttons — small, entertaining, non-blocking ──
  function spawnSparkles(e) {
    const emojis = ['✨', '🌾', '💫', '⭐'];
    const originX = e.clientX, originY = e.clientY;
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('span');
      s.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.6;
      const dist = 40 + Math.random() * 40;
      s.style.cssText = `position:fixed;left:${originX}px;top:${originY}px;font-size:${14 + Math.random() * 10}px;pointer-events:none;z-index:99998;transition:transform 0.7s cubic-bezier(.2,.8,.2,1),opacity 0.7s ease;opacity:1;`;
      document.body.appendChild(s);
      requestAnimationFrame(() => {
        s.style.transform = `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist - 20}px) rotate(${Math.random() * 180 - 90}deg)`;
        s.style.opacity = '0';
      });
      setTimeout(() => s.remove(), 750);
    }
  }

  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [knownCustomer, setKnownCustomer] = useState(false);
  const [selProduct, setSelProduct] = useState('');
  const [qty, setQty] = useState(1);
  const [paymentType, setPaymentType] = useState('cash');

  const [newName, setNewName] = useState('');
  const [newVendor, setNewVendor] = useState('');
  const [newStock, setNewStock] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newCreditPrice, setNewCreditPrice] = useState('');
  const [newCostPrice, setNewCostPrice] = useState('');
  const [addError, setAddError] = useState('');

  const [vendorsList, setVendorsList] = useState([]);

  const [restockModal, setRestockModal] = useState(false);
  const [restockTarget, setRestockTarget] = useState(null);
  const [restockQty, setRestockQty] = useState(10);
  const [restockVendor, setRestockVendor] = useState('');
  const [restockCostPrice, setRestockCostPrice] = useState('');

  const [invoiceModal, setInvoiceModal] = useState(false);
  const [invoiceData, setInvoiceData] = useState(null);

  const [filterMode, setFilterMode] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [analyticsRows, setAnalyticsRows] = useState([]);
  const [analyticsSummary, setAnalyticsSummary] = useState('');

  const [vendorFilterMode, setVendorFilterMode] = useState('all');
  const [vendorFilterDate, setVendorFilterDate] = useState('');
  const [vendorFilterName, setVendorFilterName] = useState('');
  const [vendorRows, setVendorRows] = useState([]);
  const [vendorSummary, setVendorSummary] = useState([]);

  const [profitOverall, setProfitOverall] = useState(null);
  const [profitMonthly, setProfitMonthly] = useState([]);

  const [creditList, setCreditList] = useState([]);
  const [creditSearch, setCreditSearch] = useState('');
  const [creditMatches, setCreditMatches] = useState([]);
  const [creditDetail, setCreditDetail] = useState(null);
  const [creditLedger, setCreditLedger] = useState([]);
  const [creditPending, setCreditPending] = useState(0);
  const [creditPaymentAmount, setCreditPaymentAmount] = useState('');

  const [crmPhone, setCrmPhone] = useState('');
  const [crmQuery, setCrmQuery] = useState('');
  const [crmMatches, setCrmMatches] = useState([]);
  const [crmView, setCrmView] = useState('list');
  const [crmRows, setCrmRows] = useState([]);
  const [crmSummary, setCrmSummary] = useState('');
  const [crmMonthly, setCrmMonthly] = useState([]);
  const [crmCustomer, setCrmCustomer] = useState(null);
  const [crmMonthlyOrders, setCrmMonthlyOrders] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(null);

  const showToast = useCallback((msg, type = 'info') => {
    setToast({ msg, type, visible: true });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(p => ({ ...p, visible: false })), 3500);
  }, []);

  const loadProducts = useCallback(async () => {
    const data = await api.get('/api/products');
    setProducts(Array.isArray(data) ? data : []);
  }, []);

  const loadVendors = useCallback(async () => {
    const data = await api.get('/api/vendors');
    setVendorsList(Array.isArray(data) ? data : []);
  }, []);

  useEffect(() => { loadProducts(); loadVendors(); }, []);

  const phoneDebounce = useRef(null);
  function handlePhoneChange(rawVal) {
    // Compulsory numeric-only phone field — strip any non-digit character as the user types.
    const val = rawVal.replace(/\D/g, '');
    setCustPhone(val);
    setKnownCustomer(false);
    if (phoneDebounce.current) clearTimeout(phoneDebounce.current);
    if (val.length >= 10) {
      setIsLookingUp(true);
      phoneDebounce.current = setTimeout(async () => {
        const data = await api.get(`/api/customer-lookup?phone=${encodeURIComponent(val)}`);
        setIsLookingUp(false);
        if (data && data.customer_name) {
          setCustName(data.customer_name);
          setKnownCustomer(true);
          showToast(`👤 Returning customer: ${data.customer_name}`, 'info');
        }
      }, 500);
    } else setIsLookingUp(false);
  }

  async function submitNewProduct() {
    setAddError('');
    if (!newName.trim()) { setAddError('Product name is required.'); return; }
    if (!newVendor.trim()) { setAddError('Vendor name is required.'); return; }
    if (newStock === '' || parseInt(newStock, 10) < 0) { setAddError('Stock must be 0 or more.'); return; }
    if (newCostPrice === '' || parseFloat(newCostPrice) < 0) { setAddError('Cost price (bought from vendor) is required.'); return; }
    if (!newPrice || parseFloat(newPrice) <= 0) { setAddError('Cash price must be greater than zero.'); return; }
    if (!newCreditPrice || parseFloat(newCreditPrice) <= 0) { setAddError('Credit price must be greater than zero.'); return; }
    const res = await api.post('/api/products', { name: newName, stock: parseInt(newStock, 10), price: parseFloat(newPrice), creditPrice: parseFloat(newCreditPrice), vendor: newVendor, costPrice: parseFloat(newCostPrice) });
    if (res.success) {
      setNewName(''); setNewStock(''); setNewPrice(''); setNewCreditPrice(''); setNewVendor(''); setNewCostPrice('');
      showToast(`✅ "${newName}" added to warehouse!`, 'success');
      await loadProducts(); await loadVendors();
    } else setAddError('Error: ' + res.message);
  }

  async function confirmRestock() {
    if (!restockQty || restockQty <= 0) { showToast('Enter a valid quantity.', 'error'); return; }
    if (!restockVendor.trim()) { showToast('Enter the vendor name.', 'error'); return; }
    if (restockCostPrice === '' || parseFloat(restockCostPrice) < 0) { showToast('Enter the cost price paid to the vendor.', 'error'); return; }
    const res = await api.patch(`/api/products/${restockTarget.id}`, { additionalStock: restockQty, vendorName: restockVendor, costPrice: parseFloat(restockCostPrice) });
    setRestockModal(false);
    if (res.success) { showToast('📦 Stock updated!', 'success'); await loadProducts(); await loadVendors(); }
    else showToast('Error: ' + res.message, 'error');
  }

  async function deleteProduct(id, name) {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    const res = await api.del(`/api/products/${id}`);
    if (res.success) { showToast('🗑️ Product deleted.', 'info'); await loadProducts(); }
    else showToast('Error: ' + res.message, 'error');
  }

  function priceFor(prod, type) { return type === 'credit' ? parseFloat(prod.credit_price_per_sack || 0) : parseFloat(prod.price_per_sack || 0); }

  function addToCart() {
    const pId = parseInt(selProduct);
    const q = parseInt(qty, 10);
    if (!pId || isNaN(pId)) { showToast('Select a product.', 'error'); return; }
    if (!q || q < 1) { showToast('Quantity must be at least 1.', 'error'); return; }
    const prod = products.find(x => x.id === pId);
    if (!prod) { showToast('Product not found.', 'error'); return; }
    const inCart = (cart.find(i => i.productId === pId) || {}).quantity || 0;
    if (prod.stock_quantity < inCart + q) { showToast(`Only ${prod.stock_quantity - inCart} sacks available.`, 'error'); return; }
    setCart(prev => {
      const ex = prev.find(i => i.productId === pId);
      if (ex) return prev.map(i => i.productId === pId ? { ...i, quantity: i.quantity + q } : i);
      return [...prev, { productId: pId, name: prod.product_name, vendorName: prod.vendor_name, price: priceFor(prod, paymentType), costPrice: parseFloat(prod.cost_price_per_sack || 0), quantity: q }];
    });
    setQty(1);
    showToast(`✅ Added ${q} × ${prod.product_name}`, 'success');
  }

  // If the payment type toggles after items are already in the cart, re-price every line
  // against the currently-loaded product list so Cash/Credit pricing always matches the toggle.
  useEffect(() => {
    setCart(prev => prev.map(item => {
      const prod = products.find(p => p.id === item.productId);
      if (!prod) return item;
      return { ...item, price: priceFor(prod, paymentType) };
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentType]);

  const cartTotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const cartCostTotal = cart.reduce((s, i) => s + i.costPrice * i.quantity, 0);

  async function checkout() {
    if (!custName.trim()) { showToast('Enter customer name.', 'error'); return; }
    if (!custPhone.trim()) { showToast('📵 Phone number is required to generate a bill.', 'error'); return; }
    if (!/^[0-9]+$/.test(custPhone.trim())) { showToast('Phone number must contain digits only.', 'error'); return; }
    if (cart.length === 0) { showToast('Cart is empty.', 'error'); return; }
    const res = await api.post('/api/checkout', { customerName: custName, phoneNumber: custPhone, items: cart, totalBill: parseFloat(cartTotal.toFixed(2)), paymentType });
    if (res.success) {
      if (paymentType === 'credit') showToast(`🧾 Credit bill generated — Rs.${cartTotal.toFixed(2)} added to their pending credit.`, 'info');
      const details = await api.get(`/api/order/${res.orderId}`);
      if (details && details.length > 0) { setInvoiceData(details); setInvoiceModal(true); }
      else { showToast('✅ Bill generated!', 'success'); resetBilling(); await loadProducts(); }
    } else showToast('Checkout failed: ' + res.message, 'error');
  }

  function resetBilling() { setCart([]); setCustName(''); setCustPhone(''); setQty(1); setKnownCustomer(false); setPaymentType('cash'); }
  function closeInvoice() { setInvoiceModal(false); setInvoiceData(null); resetBilling(); loadProducts(); }

  const loadAnalytics = useCallback(async () => {
    if (filterMode === 'day' && !filterDate) { showToast('Select a date.', 'error'); return; }
    const data = await api.get(`/api/analytics?${new URLSearchParams({ filterMode, specificDate: filterDate })}`);
    setAnalyticsRows(Array.isArray(data) ? data : []);
    if (data && data.length > 0) {
      const total = data.reduce((s, r) => s + parseFloat(r.total_bill || 0), 0);
      setAnalyticsSummary(`${data.length} orders · Total Revenue: Rs.${total.toFixed(2)}`);
    } else setAnalyticsSummary('');
  }, [filterMode, filterDate, showToast]);

  useEffect(() => { if (activeTab === 'analytics') loadAnalytics(); }, [activeTab]);

  const loadVendorAnalytics = useCallback(async () => {
    if (vendorFilterMode === 'day' && !vendorFilterDate) { showToast('Select a date.', 'error'); return; }
    const params = new URLSearchParams({ filterMode: vendorFilterMode, specificDate: vendorFilterDate });
    if (vendorFilterName) params.append('vendor', vendorFilterName);
    const data = await api.get(`/api/vendor-analytics?${params}`);
    setVendorRows(Array.isArray(data?.rows) ? data.rows : []);
    setVendorSummary(Array.isArray(data?.summary) ? data.summary : []);
  }, [vendorFilterMode, vendorFilterDate, vendorFilterName, showToast]);

  useEffect(() => { if (activeTab === 'vendors') loadVendorAnalytics(); }, [activeTab]);

  const loadProfitAnalytics = useCallback(async () => {
    const data = await api.get('/api/profit-analytics');
    setProfitOverall(data?.overall || null);
    setProfitMonthly(Array.isArray(data?.monthly) ? data.monthly : []);
  }, []);

  useEffect(() => { if (activeTab === 'profit') loadProfitAnalytics(); }, [activeTab]);

  function downloadVendorStockPDF() {
    if (!vendorFilterName) { showToast('Select a vendor first.', 'error'); return; }
    const vendorProducts = products.filter(p => p.vendor_name === vendorFilterName);
    if (vendorProducts.length === 0) { showToast('No products found for this vendor.', 'error'); return; }
    generateVendorStockPDF(vendorFilterName, vendorProducts);
  }

  // Accepts either a phone number or a customer name. Numeric input is treated as a phone
  // and looked up directly; anything else searches customers by name so history can be
  // found even if you don't remember the exact number.
  async function resolveCrmQuery(query) {
    const term = query.trim();
    if (!term) { showToast('Enter a name or phone number.', 'error'); return null; }
    if (/^[0-9]+$/.test(term)) { setCrmMatches([]); return term; }
    const matches = await api.get(`/api/customer-search?q=${encodeURIComponent(term)}`);
    if (!Array.isArray(matches) || matches.length === 0) { showToast('No customer found with that name.', 'error'); setCrmMatches([]); return null; }
    if (matches.length === 1) { setCrmMatches([]); return matches[0].phone_number; }
    setCrmMatches(matches);
    return null;
  }

  async function fetchCRM() {
    const phone = await resolveCrmQuery(crmQuery);
    if (!phone) return;
    setCrmPhone(phone);
    const data = await api.get(`/api/crm?phone=${encodeURIComponent(phone)}`);
    setCrmRows(Array.isArray(data) ? data : []);
    setCrmView('list'); setCrmMonthly([]); setCrmCustomer(null); setSelectedMonth(null);
    if (data && data.length > 0) {
      const total = data.reduce((s, r) => s + parseFloat(r.total_bill || 0), 0);
      setCrmSummary(`${data.length} orders · Total Spent: Rs.${total.toFixed(2)}`);
    } else setCrmSummary('');
  }

  async function selectCrmMatch(phone) {
    setCrmMatches([]); setCrmQuery(phone); setCrmPhone(phone);
    const data = await api.get(`/api/crm?phone=${encodeURIComponent(phone)}`);
    setCrmRows(Array.isArray(data) ? data : []);
    setCrmView('list'); setCrmMonthly([]); setCrmCustomer(null); setSelectedMonth(null);
    if (data && data.length > 0) {
      const total = data.reduce((s, r) => s + parseFloat(r.total_bill || 0), 0);
      setCrmSummary(`${data.length} orders · Total Spent: Rs.${total.toFixed(2)}`);
    } else setCrmSummary('');
  }

  async function loadMonthlyReport() {
    const phone = crmPhone || await resolveCrmQuery(crmQuery);
    if (!phone) { showToast('Enter a name or phone number first.', 'error'); return; }
    setCrmPhone(phone);
    const data = await api.get(`/api/crm-monthly?phone=${encodeURIComponent(phone)}`);
    setCrmCustomer(data.customer || null);
    setCrmMonthly(Array.isArray(data.monthly) ? data.monthly : []);
    setCrmMonthlyOrders(Array.isArray(data.orders) ? data.orders : []);
    setCrmView('monthly'); setSelectedMonth(null);
  }

  async function reprintOrder(orderId) {
    const data = await api.get(`/api/order/${orderId}`);
    if (data && data.length > 0) generateInvoicePDF(data);
    else showToast('Could not load invoice.', 'error');
  }

  // Fetches every item across every order the customer placed in a given month
  // and merges them into a single downloadable/printable PDF statement.
  async function downloadMonthlyPDF(monthKey, monthLabel, e) {
    if (e) e.stopPropagation();
    if (!crmPhone.trim()) { showToast('Enter a phone number first.', 'error'); return; }
    const data = await api.get(`/api/crm-monthly-items?phone=${encodeURIComponent(crmPhone)}&month=${monthKey}`);
    if (data && Array.isArray(data.items) && data.items.length > 0) {
      generateMonthlyInvoicePDF(data.customer || crmCustomer, monthLabel, data.items);
    } else showToast('No orders found for this month.', 'error');
  }

  const ordersForMonth = selectedMonth ? crmMonthlyOrders.filter(o => o.order_date && o.order_date.startsWith(selectedMonth)) : [];

  // ── Credit Book ──
  const loadCreditList = useCallback(async () => {
    const data = await api.get('/api/credit');
    setCreditList(Array.isArray(data?.list) ? data.list : []);
  }, []);

  useEffect(() => { if (activeTab === 'credit') { loadCreditList(); setCreditDetail(null); setCreditMatches([]); } }, [activeTab]);

  async function searchCredit() {
    const term = creditSearch.trim();
    if (!term) { showToast('Enter a name or phone number.', 'error'); return; }
    let phone = term;
    if (!/^[0-9]+$/.test(term)) {
      const matches = await api.get(`/api/customer-search?q=${encodeURIComponent(term)}`);
      if (!Array.isArray(matches) || matches.length === 0) { showToast('No customer found with that name.', 'error'); return; }
      if (matches.length > 1) { setCreditMatches(matches); return; }
      phone = matches[0].phone_number;
    }
    setCreditMatches([]);
    await loadCreditDetail(phone);
  }

  async function loadCreditDetail(phone) {
    const data = await api.get(`/api/credit?phone=${encodeURIComponent(phone)}`);
    if (!data.customer) { showToast('No credit history found for this customer.', 'error'); return; }
    setCreditDetail(data.customer);
    setCreditLedger(Array.isArray(data.ledger) ? data.ledger : []);
    setCreditPending(data.pending || 0);
    setCreditSearch(phone);
  }

  async function recordCreditPayment() {
    if (!creditDetail) return;
    const amt = parseFloat(creditPaymentAmount);
    if (!amt || amt <= 0) { showToast('Enter a valid payment amount.', 'error'); return; }
    const res = await api.post('/api/credit', { phone: creditDetail.phone_number, amount: amt, note: 'Credit repayment' });
    if (res.success) {
      showToast(`✅ Rs.${amt.toFixed(2)} payment recorded. Pending: Rs.${res.pending.toFixed(2)}`, 'success');
      setCreditPaymentAmount('');
      await loadCreditDetail(creditDetail.phone_number);
      await loadCreditList();
    } else showToast('Error: ' + res.message, 'error');
  }


  // ── Design tokens ──
  const C = {
    green: '#00e676', greenDark: '#00b09b', gold: '#ffd600', amber: '#ff9100',
    blue: '#00b0ff', red: '#ff5252', purple: '#e040fb',
    surface: 'rgba(255,255,255,0.04)',
    surfaceHover: 'rgba(255,255,255,0.08)',
    border: 'rgba(255,255,255,0.07)',
    text: '#f0f4f8', muted: 'rgba(255,255,255,0.45)',
  };

  const inp = {
    width: '100%', padding: '13px 16px',
    background: 'linear-gradient(135deg, rgba(0,150,120,0.32), rgba(0,110,200,0.30))',
    border: '1.5px solid rgba(0,230,118,0.35)',
    borderRadius: 10, color: C.text, boxSizing: 'border-box',
    marginTop: 6, fontSize: 14, outline: 'none',
    boxShadow: '0 2px 12px rgba(0,230,118,0.08), inset 0 1px 0 rgba(255,255,255,0.06)',
    transition: 'border-color 0.2s, box-shadow 0.2s, transform 0.15s',
  };
  const lbl = { fontSize: 12, color: '#7CFFC4', display: 'block', marginTop: 16, textTransform: 'uppercase', letterSpacing: '1.2px', fontWeight: 800, textShadow: '0 0 12px rgba(0,230,118,0.35)' };
  const card = {
    background: 'linear-gradient(160deg, rgba(0,140,120,0.16), rgba(0,90,160,0.14))',
    backdropFilter: 'blur(20px)',
    borderRadius: 20,
    padding: 28,
    border: '1px solid rgba(0,230,118,0.22)',
    boxShadow: '0 8px 40px rgba(0,20,15,0.35), inset 0 1px 0 rgba(255,255,255,0.04)',
  };
  const btn = (grad, color = 'white') => ({
    width: '100%', padding: '14px 20px', marginTop: 18,
    background: grad, color, border: 'none',
    fontSize: 15, fontWeight: 700, borderRadius: 12,
    cursor: 'pointer', transition: 'transform 0.15s, box-shadow 0.15s',
    letterSpacing: '0.3px',
  });
  const th = { padding: '12px 16px', textAlign: 'left', background: 'linear-gradient(90deg, rgba(0,150,120,0.30), rgba(0,110,200,0.26))', color: '#B8FFE0', fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px', borderBottom: `1px solid ${C.border}`, fontWeight: 700 };
  const td = { padding: '13px 16px', borderBottom: `1px solid ${C.border}`, fontSize: 14 };
  const overlay = { position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'linear-gradient(135deg, rgba(6,35,30,0.88), rgba(20,10,45,0.88))', backdropFilter: 'blur(12px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999 };
  const modal = { background: 'linear-gradient(145deg,#0f3d33 0%,#0d2137 55%,#1a0d37 100%)', border: '1px solid rgba(255,255,255,0.1)', padding: 36, borderRadius: 24, width: 560, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 30px 80px rgba(0,0,0,0.6)' };
  const miniBtn = (grad) => ({ padding: '6px 14px', background: grad, color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 12, marginRight: 6 });
  const statCard = { background: 'linear-gradient(160deg, rgba(0,150,120,0.18), rgba(0,90,160,0.14))', border: '1px solid rgba(0,230,118,0.2)', borderRadius: 14, padding: '14px 18px', minWidth: 150 };

  return (
    <>
      <Head>
        <title>Amuthan Cattle Feeds — Enterprise Dashboard</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/images/logo.png" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
        <style>{`
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Inter', 'Segoe UI', sans-serif !important; }
          input, select, button { font-family: inherit; }
          input::placeholder { color: rgba(255,255,255,0.55); }
          input:focus, select:focus { border-color: rgba(0,230,118,0.75) !important; box-shadow: 0 0 0 4px rgba(0,230,118,0.18), 0 0 20px rgba(0,230,118,0.15) !important; transform: translateY(-1px); }
          select option { background: #0d3b33; color: white; }
          ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 3px; }
          tr:hover td { background: rgba(255,255,255,0.02); }
          .card-hover:hover { border-color: rgba(0,230,118,0.2) !important; transform: translateY(-2px); transition: all 0.25s; }
          @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
          @keyframes pulse-glow { 0%,100%{opacity:0.6} 50%{opacity:1} }
          @keyframes fadeInUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
          @keyframes wiggle { 0%,100%{transform:rotate(0deg)} 25%{transform:rotate(-4deg)} 75%{transform:rotate(4deg)} }
          @keyframes drawerSlideIn { from { transform: translateX(100%); opacity: 0.4 } to { transform: translateX(0); opacity: 1 } }
          @keyframes backdropFade { from { opacity: 0 } to { opacity: 1 } }
          @keyframes menuItemIn { from { opacity: 0; transform: translateX(36px) scale(0.92); } to { opacity: 1; transform: translateX(0) scale(1); } }
          @keyframes menuHeaderIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
          .fade-in { animation: fadeInUp 0.4s ease forwards; }
          video { object-fit: cover; }
          .card-hover { transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease; will-change: transform; }
          .card-hover:hover { border-color: rgba(0,230,118,0.35) !important; box-shadow: 0 16px 50px rgba(0,230,118,0.12), 0 8px 40px rgba(0,0,0,0.35) !important; }
          .action-btn { position: relative; overflow: hidden; }
          .action-btn::after { content: ''; position: absolute; top: 0; left: -75%; width: 50%; height: 100%; background: linear-gradient(120deg, transparent, rgba(255,255,255,0.45), transparent); transform: skewX(-20deg); transition: left 0.5s ease; pointer-events: none; }
          .action-btn:hover::after { left: 130%; }
          .action-btn:hover { transform: translateY(-3px) scale(1.03) !important; box-shadow: 0 10px 30px rgba(0,230,118,0.35) !important; filter: brightness(1.08); }
          .action-btn:active { transform: translateY(-1px) scale(0.98) !important; }
          .action-btn:disabled { opacity: 0.4; cursor: not-allowed; filter: none !important; }
          .action-btn:disabled:hover { transform: none !important; box-shadow: none !important; }
          .glow-icon:hover { transform: scale(1.15) rotate(-6deg); transition: transform 0.2s ease; box-shadow: 0 0 25px currentColor; }
          tr:hover { background: rgba(0,230,118,0.03) !important; }
          .hamburger-btn:hover { background: rgba(0,230,118,0.15) !important; transform: scale(1.05); }
          .drawer-item { transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease; }
          .drawer-item:hover { transform: translateX(-6px); box-shadow: 0 6px 20px rgba(0,230,118,0.2); }
        `}</style>
      </Head>

      <div style={{ fontFamily: "'Inter', sans-serif", minHeight: '100vh', color: C.text, position: 'relative', overflow: 'hidden' }}>

        {/* ── VIDEO BACKGROUND ── */}
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', zIndex: 0 }}>
          <video autoPlay muted loop playsInline
            style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.42 }}>
            <source src="/videos/cow-background.mp4" type="video/mp4" />
          </video>
          {/* Deep gradient overlay */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(2,13,24,0.72) 0%, rgba(4,21,37,0.62) 40%, rgba(5,30,20,0.68) 70%, rgba(2,13,24,0.8) 100%)' }} />
        </div>

        <div style={{ position: 'relative', zIndex: 1 }}>
          <Toast msg={toast.msg} type={toast.type} visible={toast.visible} />

          {/* ── INVOICE MODAL ── */}
          {invoiceModal && invoiceData && (
            <div style={overlay}>
              <div style={{ ...modal, animation: 'fadeInUp 0.3s ease' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#00e676,#00b09b)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>🧾</div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Invoice #INV-{invoiceData[0].orderId}</h2>
                    <p style={{ margin: 0, color: C.muted, fontSize: 13 }}>{invoiceData[0].order_date} · {invoiceData[0].order_time}</p>
                  </div>
                </div>
                <div style={{ background: 'rgba(0,230,118,0.06)', border: '1px solid rgba(0,230,118,0.15)', borderRadius: 12, padding: '12px 16px', marginBottom: 16 }}>
                  <span style={{ color: C.muted, fontSize: 12 }}>Customer: </span>
                  <strong>{invoiceData[0].customer_name}</strong>
                  <span style={{ color: C.muted, marginLeft: 12, fontSize: 13 }}>{invoiceData[0].phone_number}</span>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr><th style={th}>Item</th><th style={th}>Qty</th><th style={th}>Rate</th><th style={th}>Total</th></tr></thead>
                  <tbody>
                    {invoiceData.map((item, i) => {
                      const cost = item.quantity_bought * item.price_at_sale;
                      return <tr key={i}><td style={td}>{item.product_name}</td><td style={td}>{item.quantity_bought}</td><td style={td}>Rs.{parseFloat(item.price_at_sale).toFixed(2)}</td><td style={{ ...td, color: C.green, fontWeight: 700 }}>Rs.{cost.toFixed(2)}</td></tr>;
                    })}
                  </tbody>
                </table>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, padding: '16px 20px', background: 'linear-gradient(135deg,rgba(0,230,118,0.1),rgba(0,176,155,0.1))', borderRadius: 12, border: '1px solid rgba(0,230,118,0.2)' }}>
                  <span style={{ fontWeight: 700, fontSize: 16 }}>Grand Total</span>
                  <span style={{ color: C.green, fontWeight: 900, fontSize: 24 }}>Rs.{invoiceData.reduce((s, i) => s + i.quantity_bought * i.price_at_sale, 0).toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#00e676,#00b09b)', '#0f2027'), flex: 1, marginTop: 0 }} onClick={() => { generateInvoicePDF(invoiceData); closeInvoice(); }}>🖨️ Print / Save PDF</button>
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('rgba(255,255,255,0.08)'), flex: 1, marginTop: 0 }} onClick={closeInvoice}>✕ Close</button>
                </div>
              </div>
            </div>
          )}

          {/* ── RESTOCK MODAL ── */}
          {restockModal && restockTarget && (
            <div style={overlay}>
              <div style={{ ...modal, width: 420, animation: 'fadeInUp 0.3s ease' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: 'linear-gradient(135deg,#00b0ff,#0091ea)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>📦</div>
                  <div><h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Restock</h2><p style={{ margin: 0, color: C.muted, fontSize: 13 }}>{restockTarget.name}</p></div>
                </div>
                <label style={lbl}>Vendor Name</label>
                <input style={inp} list="vendor-list-restock" placeholder="e.g. Sri Balaji Traders" value={restockVendor} onChange={e => setRestockVendor(e.target.value)} />
                <datalist id="vendor-list-restock">
                  {vendorsList.map(v => <option key={v} value={v} />)}
                </datalist>
                <label style={lbl}>Cost Price Paid Per Sack (Rs.)</label>
                <input style={inp} type="number" min="0" step="0.01" placeholder="e.g. 620" value={restockCostPrice} onChange={e => setRestockCostPrice(e.target.value)} />
                <label style={lbl}>Sacks to Add</label>
                <input style={inp} type="number" min="1" value={restockQty} onChange={e => setRestockQty(parseInt(e.target.value, 10))} />
                <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#00b0ff,#0091ea)'), flex: 1, marginTop: 0 }} onClick={confirmRestock}>✅ Add Stock</button>
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('rgba(255,255,255,0.08)'), flex: 1, marginTop: 0 }} onClick={() => setRestockModal(false)}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {/* ── NAVBAR ── */}
          <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 40px', height: 72, background: 'linear-gradient(90deg, rgba(4,35,28,0.75), rgba(4,20,45,0.72))', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(0,230,118,0.1)', position: 'sticky', top: 0, zIndex: 100 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <img className="glow-icon" src="/images/logo.png" alt="Amuthan Cattle Feeds" style={{ width: 46, height: 46, objectFit: 'contain', filter: 'drop-shadow(0 4px 14px rgba(0,230,118,0.35))' }} />
              <div>
                <div style={{ fontSize: 18, fontWeight: 900, background: 'linear-gradient(135deg,#00e676,#00b09b,#00b0ff)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.3px' }}>Amuthan Cattle Feeds</div>
                <div style={{ fontSize: 11, color: C.muted, letterSpacing: '1px', textTransform: 'uppercase' }}>Enterprise Dashboard</div>
              </div>
            </div>

            {/* Sandwich menu trigger — replaces the old horizontal tab bar */}
            <button className="hamburger-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu" style={{
              width: 46, height: 46, borderRadius: 13, border: '1px solid rgba(0,230,118,0.25)', background: 'rgba(0,230,118,0.08)',
              cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5,
              transition: 'transform 0.2s ease, background 0.2s ease',
            }}>
              <span style={{ width: 22, height: 2.5, background: C.green, borderRadius: 2 }} />
              <span style={{ width: 22, height: 2.5, background: C.green, borderRadius: 2 }} />
              <span style={{ width: 22, height: 2.5, background: C.green, borderRadius: 2 }} />
            </button>
          </nav>

          {/* ── SANDWICH MENU DRAWER ── */}
          {menuOpen && (
            <>
              <div onClick={() => setMenuOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(2,13,10,0.6)', backdropFilter: 'blur(6px)', zIndex: 998, animation: 'backdropFade 0.3s ease' }} />
              <div style={{
                position: 'fixed', top: 0, right: 0, height: '100vh', width: 'min(320px, 86vw)',
                background: 'linear-gradient(165deg, rgba(6,42,34,0.98), rgba(6,20,45,0.98))', backdropFilter: 'blur(24px)',
                borderLeft: '1px solid rgba(0,230,118,0.18)', zIndex: 999, boxShadow: '-16px 0 60px rgba(0,0,0,0.55)',
                animation: 'drawerSlideIn 0.5s cubic-bezier(.16,1,.3,1)', display: 'flex', flexDirection: 'column', padding: '26px 20px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 30, animation: 'menuHeaderIn 0.4s ease' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <img src="/images/logo.png" alt="" style={{ width: 42, height: 42, objectFit: 'contain' }} />
                    <div>
                      <div style={{ fontWeight: 900, fontSize: 15, background: 'linear-gradient(135deg,#00e676,#00b09b,#00b0ff)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Amuthan Cattle Feeds</div>
                      <div style={{ fontSize: 10, color: C.muted, textTransform: 'uppercase', letterSpacing: '1px' }}>Menu</div>
                    </div>
                  </div>
                  <button onClick={() => setMenuOpen(false)} style={{ width: 34, height: 34, borderRadius: 10, border: 'none', background: 'rgba(255,255,255,0.08)', color: C.text, cursor: 'pointer', fontSize: 16 }}>✕</button>
                </div>

                {TABS.map(({ id, label, icon }, i) => {
                  const active = activeTab === id;
                  return (
                    <button key={id} className="drawer-item" style={{
                      display: 'flex', alignItems: 'center', gap: 14, padding: '15px 16px', marginBottom: 8, borderRadius: 14, border: 'none', cursor: 'pointer', textAlign: 'left',
                      background: active ? 'linear-gradient(135deg,#00e676,#00b09b)' : 'rgba(255,255,255,0.045)',
                      color: active ? '#020d18' : C.text, fontWeight: 700, fontSize: 14,
                      boxShadow: active ? '0 6px 20px rgba(0,230,118,0.3)' : 'none',
                      animation: 'menuItemIn 0.45s cubic-bezier(.16,1,.3,1) both', animationDelay: `${i * 0.06}s`,
                    }} onClick={() => {
                      setActiveTab(id); setMenuOpen(false);
                      if (id === 'analytics') setTimeout(loadAnalytics, 60);
                      if (id === 'vendors') setTimeout(loadVendorAnalytics, 60);
                      if (id === 'profit') setTimeout(loadProfitAnalytics, 60);
                    }}>
                      <span style={{ fontSize: 20 }}>{icon}</span><span>{label}</span>
                    </button>
                  );
                })}

                <div style={{ marginTop: 'auto', textAlign: 'center', color: 'rgba(255,255,255,0.25)', fontSize: 11, paddingTop: 20, animation: 'menuHeaderIn 0.5s ease' }}>Madurai, Tamil Nadu</div>
              </div>
            </>
          )}

          {/* ── CONTENT ── */}
          <div style={{ padding: '36px 40px', minHeight: 'calc(100vh - 72px)' }} className="fade-in">

            {/* BILLING */}
            {activeTab === 'billing' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 28 }}>
                <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
                    <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#ff9100,#ff6d00)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🧾</div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>New Bill</h2>
                  </div>

                  <label style={lbl}>Payment Type</label>
                  <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                    <button type="button" onClick={() => setPaymentType('cash')} style={{
                      flex: 1, padding: '12px 14px', borderRadius: 10, cursor: 'pointer', fontWeight: 800, fontSize: 14,
                      border: paymentType === 'cash' ? '1.5px solid rgba(0,230,118,0.6)' : '1.5px solid rgba(255,255,255,0.1)',
                      background: paymentType === 'cash' ? 'linear-gradient(135deg,#00e676,#00b09b)' : 'rgba(255,255,255,0.04)',
                      color: paymentType === 'cash' ? '#020d18' : C.muted, transition: 'all 0.2s',
                    }}>💵 Cash</button>
                    <button type="button" onClick={() => setPaymentType('credit')} style={{
                      flex: 1, padding: '12px 14px', borderRadius: 10, cursor: 'pointer', fontWeight: 800, fontSize: 14,
                      border: paymentType === 'credit' ? '1.5px solid rgba(255,214,0,0.6)' : '1.5px solid rgba(255,255,255,0.1)',
                      background: paymentType === 'credit' ? 'linear-gradient(135deg,#ffd600,#ff9100)' : 'rgba(255,255,255,0.04)',
                      color: paymentType === 'credit' ? '#020d18' : C.muted, transition: 'all 0.2s',
                    }}>💳 Credit</button>
                  </div>
                  {paymentType === 'credit' && <p style={{ fontSize: 12, color: C.gold, marginTop: 8, fontWeight: 600 }}>⚠️ This bill amount will be added to the customer's pending credit.</p>}

                  <label style={lbl}>📱 Mobile Number <span style={{ color: C.red }}>*required, numbers only</span></label>
                  <div style={{ position: 'relative' }}>
                    <input style={{ ...inp, borderColor: knownCustomer ? 'rgba(0,230,118,0.6)' : !custPhone ? 'rgba(255,82,82,0.4)' : 'rgba(0,230,118,0.35)', paddingRight: 90 }}
                      placeholder="Auto-fills customer name" maxLength={15} type="tel" inputMode="numeric" pattern="[0-9]*"
                      value={custPhone} onChange={e => handlePhoneChange(e.target.value)} />
                    {isLookingUp && <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: C.blue, fontSize: 12, fontWeight: 600 }}>Searching...</span>}
                    {knownCustomer && <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: C.green, fontSize: 12, fontWeight: 700 }}>✓ Known</span>}
                  </div>
                  <label style={lbl}>👤 Customer Name</label>
                  <input style={{ ...inp, borderColor: knownCustomer ? 'rgba(0,230,118,0.55)' : 'rgba(0,230,118,0.35)', background: knownCustomer ? 'linear-gradient(135deg, rgba(0,230,118,0.18), rgba(0,176,155,0.14))' : inp.background }}
                    placeholder="Type or auto-filled" value={custName} onChange={e => { setCustName(e.target.value); setKnownCustomer(false); }} />
                  {knownCustomer && <p style={{ fontSize: 12, color: C.green, marginTop: 6, fontWeight: 600 }}>⚡ Returning customer detected</p>}
                  <div style={{ height: 1, background: C.border, margin: '20px 0' }} />
                  <label style={lbl}>🌾 Select Product</label>
                  <select style={inp} value={selProduct} onChange={e => setSelProduct(e.target.value)}>
                    <option value="">— Choose feed product —</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.product_name} — {p.vendor_name || 'Unknown vendor'} ({p.stock_quantity} left) · Rs.{paymentType === 'credit' ? p.credit_price_per_sack : p.price_per_sack} ({paymentType})</option>)}
                  </select>
                  <label style={lbl}>📦 Quantity (Sacks)</label>
                  <input style={inp} type="number" min="1" value={qty} onChange={e => setQty(parseInt(e.target.value, 10))} />
                  <button className="action-btn" onMouseDown={spawnSparkles} style={btn('linear-gradient(135deg,#ff9100,#ff6d00)')} onClick={addToCart}>⚡ Add to Cart</button>
                </div>

                <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#00e676,#00b09b)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🛒</div>
                      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Cart</h2>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <span style={{ background: paymentType === 'credit' ? 'rgba(255,214,0,0.15)' : 'rgba(0,230,118,0.15)', color: paymentType === 'credit' ? C.gold : C.green, padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>{paymentType === 'credit' ? '💳 Credit' : '💵 Cash'}</span>
                      {cart.length > 0 && <span style={{ background: 'rgba(255,145,0,0.15)', color: C.amber, padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>{cart.length} items</span>}
                    </div>
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead><tr><th style={th}>Product</th><th style={th}>Vendor</th><th style={th}>Bought For</th><th style={th}>Price</th><th style={th}>Qty</th><th style={th}>Sub</th><th style={th}></th></tr></thead>
                    <tbody>
                      {cart.length === 0
                        ? <tr><td colSpan={7} style={{ ...td, textAlign: 'center', color: C.muted, padding: '40px 0' }}>
                            <div style={{ fontSize: 32, marginBottom: 8 }}>🛒</div>
                            <div>Cart is empty</div>
                          </td></tr>
                        : cart.map(item => (
                          <tr key={item.productId}>
                            <td style={{ ...td, fontWeight: 600 }}>{item.name}</td>
                            <td style={{ ...td, color: C.muted, fontSize: 12 }}>{item.vendorName || '—'}</td>
                            <td style={{ ...td, color: C.muted, fontSize: 12 }}>Rs.{item.costPrice.toFixed(2)}</td>
                            <td style={td}>Rs.{item.price.toFixed(2)}</td>
                            <td style={{ ...td, color: C.green, fontWeight: 700 }}>{item.quantity}</td>
                            <td style={{ ...td, color: C.amber, fontWeight: 700 }}>Rs.{(item.price * item.quantity).toFixed(2)}</td>
                            <td style={td}><button onClick={() => setCart(c => c.filter(i => i.productId !== item.productId))} style={{ background: 'rgba(255,82,82,0.15)', color: C.red, border: '1px solid rgba(255,82,82,0.3)', padding: '4px 10px', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>✕</button></td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, padding: '18px 20px', background: 'linear-gradient(135deg,rgba(0,230,118,0.08),rgba(0,176,155,0.08))', borderRadius: 14, border: '1px solid rgba(0,230,118,0.15)' }}>
                    <span style={{ fontWeight: 700, fontSize: 15 }}>Net Total</span>
                    <span style={{ color: C.green, fontWeight: 900, fontSize: 28 }}>Rs.{cartTotal.toFixed(2)}</span>
                  </div>
                  {cart.length > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: C.muted, marginTop: 8, padding: '0 4px' }}>
                      <span>Bought for Rs.{cartCostTotal.toFixed(2)}</span>
                      <span style={{ color: C.green, fontWeight: 700 }}>Est. profit Rs.{(cartTotal - cartCostTotal).toFixed(2)}</span>
                    </div>
                  )}
                  {!custPhone && <p style={{ fontSize: 12, color: C.red, marginTop: 10, fontWeight: 600 }}>📵 A numeric phone number is required before you can generate a bill.</p>}
                  <button className="action-btn" onMouseDown={spawnSparkles} style={btn(paymentType === 'credit' ? 'linear-gradient(135deg,#ffd600,#ff9100)' : 'linear-gradient(135deg,#00e676,#00b09b)', '#020d18')} onClick={checkout}>{paymentType === 'credit' ? '💳 Generate Credit Bill' : '🧾 Generate Bill'}</button>
                </div>
              </div>
            )}

            {/* WAREHOUSE */}
            {activeTab === 'warehouse' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 28 }}>
                <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
                    <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#00e676,#00b09b)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>➕</div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Add Feed Brand</h2>
                  </div>
                  <label style={lbl}>Brand / Product Name</label>
                  <input style={inp} placeholder="e.g. Gold Cattle Mix" value={newName} onChange={e => setNewName(e.target.value)} />
                  <label style={lbl}>Vendor Name</label>
                  <input style={inp} list="vendor-list" placeholder="e.g. Sri Balaji Traders" value={newVendor} onChange={e => setNewVendor(e.target.value)} />
                  <datalist id="vendor-list">
                    {vendorsList.map(v => <option key={v} value={v} />)}
                  </datalist>
                  <label style={lbl}>Starting Inventory (Sacks)</label>
                  <input style={inp} type="number" placeholder="e.g. 100" min="0" value={newStock} onChange={e => setNewStock(e.target.value)} />
                  <label style={lbl}>Cost Price Per Sack — Bought From Vendor (Rs.)</label>
                  <input style={inp} type="number" placeholder="e.g. 620" min="0" step="0.01" value={newCostPrice} onChange={e => setNewCostPrice(e.target.value)} />
                  <label style={lbl}>💵 Cash Price Per Sack (Rs.)</label>
                  <input style={inp} type="number" placeholder="e.g. 850" min="0.01" step="0.01" value={newPrice} onChange={e => setNewPrice(e.target.value)} />
                  <label style={lbl}>💳 Credit Price Per Sack (Rs.)</label>
                  <input style={inp} type="number" placeholder="e.g. 900" min="0.01" step="0.01" value={newCreditPrice} onChange={e => setNewCreditPrice(e.target.value)} />
                  <button className="action-btn" onMouseDown={spawnSparkles} style={btn('linear-gradient(135deg,#00e676,#00b09b)', '#020d18')} onClick={submitNewProduct}>🚀 Deploy to Storefront</button>
                  {addError && <div style={{ color: C.red, marginTop: 12, fontSize: 13, background: 'rgba(255,82,82,0.08)', padding: '10px 14px', borderRadius: 8, border: '1px solid rgba(255,82,82,0.2)' }}>{addError}</div>}
                </div>

                <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#00b0ff,#0091ea)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>📦</div>
                      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Inventory</h2>
                    </div>
                    <span style={{ background: 'rgba(0,176,255,0.1)', color: C.blue, padding: '5px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>{products.length} products</span>
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead><tr><th style={th}>Product</th><th style={th}>Vendor</th><th style={th}>Stock</th><th style={th}>Cost</th><th style={th}>💵 Cash</th><th style={th}>💳 Credit</th><th style={th}>Margin</th><th style={th}>Actions</th></tr></thead>
                    <tbody>
                      {products.length === 0
                        ? <tr><td colSpan={8} style={{ ...td, textAlign: 'center', color: C.muted, padding: '40px 0' }}>
                            <div style={{ fontSize: 32, marginBottom: 8 }}>📦</div>
                            <div>No products yet. Add your first feed brand!</div>
                          </td></tr>
                        : products.map(p => {
                          const low = p.stock_quantity <= 5;
                          const cost = parseFloat(p.cost_price_per_sack || 0);
                          const sell = parseFloat(p.price_per_sack || 0);
                          const creditSell = parseFloat(p.credit_price_per_sack || 0);
                          const margin = sell - cost;
                          return (
                            <tr key={p.id}>
                              <td style={{ ...td, fontWeight: 600 }}>{p.product_name}</td>
                              <td style={{ ...td, color: C.muted, fontSize: 13 }}>{p.vendor_name || '—'}</td>
                              <td style={td}>
                                <span style={{ background: low ? 'rgba(255,82,82,0.12)' : 'rgba(0,230,118,0.1)', color: low ? C.red : C.green, padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>
                                  {low ? '⚠️ ' : ''}{p.stock_quantity} sacks
                                </span>
                              </td>
                              <td style={{ ...td, color: C.muted }}>Rs.{cost.toFixed(2)}</td>
                              <td style={{ ...td, color: C.amber, fontWeight: 600 }}>Rs.{sell.toFixed(2)}</td>
                              <td style={{ ...td, color: C.gold, fontWeight: 600 }}>Rs.{creditSell.toFixed(2)}</td>
                              <td style={{ ...td, color: margin >= 0 ? C.green : C.red, fontWeight: 700 }}>Rs.{margin.toFixed(2)}</td>
                              <td style={td}>
                                <button style={miniBtn('linear-gradient(135deg,#00b0ff,#0091ea)')} onClick={() => { setRestockTarget({ id: p.id, name: p.product_name }); setRestockQty(10); setRestockVendor(p.vendor_name || ''); setRestockCostPrice(p.cost_price_per_sack != null ? String(p.cost_price_per_sack) : ''); setRestockModal(true); }}>📦 Restock</button>
                                <button style={miniBtn('linear-gradient(135deg,#ff5252,#d32f2f)')} onClick={() => deleteProduct(p.id, p.product_name)}>🗑️</button>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* CREDIT BOOK */}
            {activeTab === 'credit' && (
              <div>
                <div className="card-hover" style={{ ...card, marginBottom: 24 }} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                    <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#ffd600,#ff9100)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>💳</div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Credit Book</h2>
                  </div>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <input style={{ ...inp, flex: 1, minWidth: 200, marginTop: 0 }} placeholder="Search by name or phone number..."
                      value={creditSearch} onChange={e => setCreditSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && searchCredit()} />
                    <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#ffd600,#ff9100)', '#020d18'), width: 'auto', marginTop: 0, padding: '12px 22px' }} onClick={searchCredit}>🔍 Search</button>
                  </div>

                  {creditMatches.length > 0 && (
                    <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <p style={{ color: C.muted, fontSize: 12, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600 }}>Multiple matches — pick one</p>
                      {creditMatches.map(m => (
                        <div key={m.phone_number} onClick={() => loadCreditDetail(m.phone_number)} style={{ background: 'rgba(255,255,255,0.04)', border: `1px solid ${C.border}`, borderRadius: 10, padding: '10px 14px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }}>
                          <strong>{m.customer_name}</strong><span style={{ color: C.muted }}>{m.phone_number}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {creditDetail && (
                    <div style={{ marginTop: 20 }}>
                      <div style={{ background: 'linear-gradient(135deg,rgba(255,214,0,0.08),rgba(255,145,0,0.05))', border: '1px solid rgba(255,214,0,0.2)', borderRadius: 14, padding: '16px 20px', marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                        <div>
                          <div style={{ fontSize: 18, fontWeight: 800 }}>{creditDetail.customer_name}</div>
                          <div style={{ color: C.muted, fontSize: 13, marginTop: 2 }}>{creditDetail.phone_number}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: 11, color: C.muted, textTransform: 'uppercase', letterSpacing: '1px' }}>Pending Credit</div>
                          <div style={{ color: creditPending > 0 ? C.red : C.green, fontWeight: 900, fontSize: 24 }}>Rs.{creditPending.toFixed(2)}</div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
                        <input style={{ ...inp, width: 200, marginTop: 0 }} type="number" min="0.01" step="0.01" placeholder="Payment amount" value={creditPaymentAmount} onChange={e => setCreditPaymentAmount(e.target.value)} />
                        <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#00e676,#00b09b)', '#020d18'), width: 'auto', marginTop: 0, padding: '12px 22px' }} onClick={recordCreditPayment}>✅ Record Payment</button>
                      </div>

                      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead><tr><th style={th}>Type</th><th style={th}>Invoice</th><th style={th}>Amount</th><th style={th}>Date &amp; Time</th><th style={th}>Note</th></tr></thead>
                        <tbody>
                          {creditLedger.length === 0
                            ? <tr><td colSpan={5} style={{ ...td, textAlign: 'center', color: C.muted, padding: '30px 0' }}>No credit history yet.</td></tr>
                            : creditLedger.map(l => (
                              <tr key={l.id}>
                                <td style={td}>{l.entry_type === 'charge' ? <span style={{ color: C.red, fontWeight: 700 }}>🧾 Charge</span> : <span style={{ color: C.green, fontWeight: 700 }}>💰 Payment</span>}</td>
                                <td style={{ ...td, color: C.blue }}>{l.orderId ? `#INV-${l.orderId}` : '—'}</td>
                                <td style={{ ...td, color: l.entry_type === 'charge' ? C.red : C.green, fontWeight: 700 }}>{l.entry_type === 'charge' ? '+' : ''}Rs.{parseFloat(l.amount).toFixed(2)}</td>
                                <td style={{ ...td, color: C.muted, fontSize: 13 }}>{l.entry_date} {l.entry_time}</td>
                                <td style={{ ...td, color: C.muted, fontSize: 13 }}>{l.note}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Customers With Pending Credit</h2>
                    <span style={{ background: 'rgba(255,82,82,0.1)', color: C.red, padding: '5px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>
                      Total Owed: Rs.{creditList.reduce((s, c) => s + (c.pending > 0 ? c.pending : 0), 0).toFixed(2)}
                    </span>
                  </div>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead><tr><th style={th}>Customer</th><th style={th}>Phone</th><th style={th}>Pending</th><th style={th}>Action</th></tr></thead>
                    <tbody>
                      {creditList.length === 0
                        ? <tr><td colSpan={4} style={{ ...td, textAlign: 'center', color: C.muted, padding: '50px 0' }}><div style={{ fontSize: 32, marginBottom: 8 }}>💳</div><div>No outstanding credit. Everyone's settled up!</div></td></tr>
                        : creditList.map(c => (
                          <tr key={c.phone_number}>
                            <td style={{ ...td, fontWeight: 600 }}>{c.customer_name}</td>
                            <td style={{ ...td, color: C.muted, fontSize: 13 }}>{c.phone_number}</td>
                            <td style={{ ...td, color: c.pending > 0 ? C.red : C.green, fontWeight: 800 }}>Rs.{c.pending.toFixed(2)}</td>
                            <td style={td}><button style={miniBtn('linear-gradient(135deg,#ffd600,#ff9100)')} onClick={() => loadCreditDetail(c.phone_number)}>👁️ View</button></td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* VENDOR ANALYTICS */}
            {activeTab === 'vendors' && (
              <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#00b0ff,#0091ea)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🚚</div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Vendor Analytics — Incoming Goods</h2>
                  </div>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                    <select style={{ ...inp, width: 'auto', marginTop: 0, minWidth: 160 }} value={vendorFilterName} onChange={e => setVendorFilterName(e.target.value)}>
                      <option value="">All Vendors</option>
                      {vendorsList.map(v => <option key={v} value={v}>{v}</option>)}
                    </select>
                    <select style={{ ...inp, width: 'auto', marginTop: 0, minWidth: 140 }} value={vendorFilterMode} onChange={e => setVendorFilterMode(e.target.value)}>
                      <option value="all">Entire History</option>
                      <option value="day">Day-Wise</option>
                    </select>
                    {vendorFilterMode === 'day' && <input style={{ ...inp, width: 'auto', marginTop: 0 }} type="date" value={vendorFilterDate} onChange={e => setVendorFilterDate(e.target.value)} />}
                    <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#00b0ff,#0091ea)'), width: 'auto', marginTop: 0, padding: '12px 22px' }} onClick={loadVendorAnalytics}>Generate</button>
                    <button className="action-btn" onMouseDown={spawnSparkles} disabled={!vendorFilterName} style={{ ...btn('linear-gradient(135deg,#ffd600,#ff9100)', '#020d18'), width: 'auto', marginTop: 0, padding: '12px 22px' }} onClick={downloadVendorStockPDF} title={vendorFilterName ? `Download stock report for ${vendorFilterName}` : 'Select a vendor first'}>📄 Vendor Stock PDF</button>
                  </div>
                </div>

                {vendorSummary.length > 0 && (
                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 24 }}>
                    {vendorSummary.map(v => (
                      <div key={v.vendor_name} style={statCard}>
                        <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 6 }}>{v.vendor_name}</div>
                        <div style={{ color: C.green, fontWeight: 900, fontSize: 20 }}>{v.total_quantity} sacks</div>
                        <div style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>{v.delivery_count} deliveries · {v.product_count} products</div>
                      </div>
                    ))}
                  </div>
                )}

                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr><th style={th}>Vendor</th><th style={th}>Product</th><th style={th}>Quantity</th><th style={th}>Cost Paid</th><th style={th}>Date &amp; Time</th></tr></thead>
                  <tbody>
                    {vendorRows.length === 0
                      ? <tr><td colSpan={5} style={{ ...td, textAlign: 'center', color: C.muted, padding: '50px 0' }}><div style={{ fontSize: 32, marginBottom: 8 }}>🚚</div><div>No incoming goods records found.</div></td></tr>
                      : vendorRows.map(r => (
                        <tr key={r.id}>
                          <td style={{ ...td, fontWeight: 700 }}>{r.vendor_name}</td>
                          <td style={td}>{r.product_name}</td>
                          <td style={{ ...td, color: C.green, fontWeight: 700 }}>{r.quantity} sacks</td>
                          <td style={{ ...td, color: C.amber }}>Rs.{parseFloat(r.cost_price || 0).toFixed(2)}</td>
                          <td style={{ ...td, color: C.muted, fontSize: 13 }}>{r.incoming_date} {r.incoming_time}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* PROFIT & REVENUE */}
            {activeTab === 'profit' && (
              <div>
                <div className="card-hover" style={{ ...card, marginBottom: 24 }} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
                    <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#00e676,#ffd600)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>💹</div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Overall Sales, Profit &amp; Revenue</h2>
                  </div>
                  {profitOverall ? (
                    <div style={{ display: 'flex', gap: 36, flexWrap: 'wrap', alignItems: 'center' }}>
                      <Donut pct={profitOverall.margin_pct} size={150} strokeWidth={14} color={C.green} label={`${profitOverall.margin_pct.toFixed(1)}%`} sublabel="Profit Margin" />
                      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', flex: 1 }}>
                        <div style={statCard}>
                          <div style={{ color: C.muted, fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px' }}>Revenue</div>
                          <div style={{ fontSize: 24, fontWeight: 900, color: C.blue, marginTop: 6 }}>Rs.{profitOverall.revenue.toFixed(2)}</div>
                        </div>
                        <div style={statCard}>
                          <div style={{ color: C.muted, fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px' }}>Cost (Vendor)</div>
                          <div style={{ fontSize: 24, fontWeight: 900, color: C.amber, marginTop: 6 }}>Rs.{profitOverall.cost.toFixed(2)}</div>
                        </div>
                        <div style={statCard}>
                          <div style={{ color: C.muted, fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px' }}>Net Profit</div>
                          <div style={{ fontSize: 24, fontWeight: 900, color: C.green, marginTop: 6 }}>Rs.{profitOverall.profit.toFixed(2)}</div>
                        </div>
                        <div style={statCard}>
                          <div style={{ color: C.muted, fontSize: 11, textTransform: 'uppercase', letterSpacing: '1px' }}>Sacks Sold</div>
                          <div style={{ fontSize: 24, fontWeight: 900, marginTop: 6 }}>{profitOverall.sacks_sold}</div>
                        </div>
                      </div>
                    </div>
                  ) : <p style={{ color: C.muted }}>Loading…</p>}
                </div>

                <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                  <h2 style={{ margin: '0 0 20px', fontSize: 18, fontWeight: 800 }}>Monthly Breakdown</h2>
                  {profitMonthly.length === 0 ? <p style={{ color: C.muted }}>No sales yet.</p> : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      {profitMonthly.map(m => (
                        <div key={m.month_key} style={{ display: 'flex', alignItems: 'center', gap: 20, background: 'rgba(255,255,255,0.03)', border: `1px solid ${C.border}`, borderRadius: 14, padding: '16px 20px', flexWrap: 'wrap' }}>
                          <Donut pct={m.margin_pct} size={64} strokeWidth={7} color={C.green} label={`${m.margin_pct.toFixed(0)}%`} />
                          <div style={{ flex: 1, minWidth: 160 }}>
                            <strong style={{ fontSize: 15 }}>{m.month_label}</strong>
                            <div style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>{m.order_count} orders · {m.sacks_sold} sacks</div>
                          </div>
                          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                            <div><div style={{ fontSize: 10, color: C.muted, textTransform: 'uppercase' }}>Revenue</div><div style={{ fontWeight: 800, color: C.blue }}>Rs.{m.revenue.toFixed(2)}</div></div>
                            <div><div style={{ fontSize: 10, color: C.muted, textTransform: 'uppercase' }}>Cost</div><div style={{ fontWeight: 800, color: C.amber }}>Rs.{m.cost.toFixed(2)}</div></div>
                            <div><div style={{ fontSize: 10, color: C.muted, textTransform: 'uppercase' }}>Profit</div><div style={{ fontWeight: 800, color: C.green }}>Rs.{m.profit.toFixed(2)}</div></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ANALYTICS */}
            {activeTab === 'analytics' && (
              <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#e040fb,#aa00ff)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>📊</div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Sales Analytics</h2>
                  </div>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                    <select style={{ ...inp, width: 'auto', marginTop: 0, minWidth: 160 }} value={filterMode} onChange={e => setFilterMode(e.target.value)}>
                      <option value="all">Entire History</option>
                      <option value="day">Day-Wise</option>
                    </select>
                    {filterMode === 'day' && <input style={{ ...inp, width: 'auto', marginTop: 0 }} type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} />}
                    <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#e040fb,#aa00ff)'), width: 'auto', marginTop: 0, padding: '12px 22px' }} onClick={loadAnalytics}>Generate</button>
                  </div>
                </div>
                {analyticsSummary && (
                  <div style={{ background: 'linear-gradient(135deg,rgba(224,64,251,0.08),rgba(170,0,255,0.05))', border: '1px solid rgba(224,64,251,0.2)', borderRadius: 12, padding: '14px 18px', marginBottom: 20, fontSize: 15, fontWeight: 600 }}>
                    📈 {analyticsSummary}
                  </div>
                )}
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr><th style={th}>Invoice</th><th style={th}>Date & Time</th><th style={th}>Customer</th><th style={th}>Items</th><th style={th}>Value</th><th style={th}>Action</th></tr></thead>
                  <tbody>
                    {analyticsRows.length === 0
                      ? <tr><td colSpan={6} style={{ ...td, textAlign: 'center', color: C.muted, padding: '50px 0' }}><div style={{ fontSize: 32, marginBottom: 8 }}>📊</div><div>No records found. Generate a report above.</div></td></tr>
                      : analyticsRows.map(r => (
                        <tr key={r.orderId}>
                          <td style={td}><span style={{ color: C.blue, fontWeight: 700 }}>#INV-{r.orderId}</span></td>
                          <td style={{ ...td, color: C.muted, fontSize: 13 }}>{r.order_date} {r.order_time}</td>
                          <td style={{ ...td, color: C.green, cursor: 'pointer', fontWeight: 600 }}
                            onClick={() => { setCrmPhone(r.phone_number); setActiveTab('crm'); setTimeout(loadMonthlyReport, 100); }}
                            title="View monthly report">{r.customer_name}</td>
                          <td style={{ ...td, maxWidth: 180, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: C.muted, fontSize: 13 }} title={r.items_summary}>{r.items_summary}</td>
                          <td style={{ ...td, color: C.amber, fontWeight: 700 }}>Rs.{parseFloat(r.total_bill).toFixed(2)}</td>
                          <td style={td}><button style={miniBtn('linear-gradient(135deg,#00b0ff,#0091ea)')} onClick={() => reprintOrder(r.orderId)}>🖨️ Print</button></td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* CRM */}
            {activeTab === 'crm' && (
              <div className="card-hover" style={card} onMouseMove={handleCardTilt} onMouseLeave={resetCardTilt}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
                  <div className="glow-icon" style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#ffd600,#ff9100)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>👥</div>
                  <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Customer CRM</h2>
                </div>
                <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
                  <input style={{ ...inp, flex: 1, minWidth: 200, marginTop: 0 }} placeholder="Search by name or mobile number..." maxLength={40}
                    value={crmQuery} onChange={e => setCrmQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && fetchCRM()} />
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#00b0ff,#0091ea)'), width: 'auto', marginTop: 0, padding: '12px 22px' }} onClick={fetchCRM}>🔍 Search</button>
                  <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('linear-gradient(135deg,#ffd600,#ff9100)', '#020d18'), width: 'auto', marginTop: 0, padding: '12px 22px' }} onClick={loadMonthlyReport}>📅 Monthly Report</button>
                </div>

                {crmMatches.length > 0 && (
                  <div style={{ marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <p style={{ color: C.muted, fontSize: 12, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600 }}>Multiple matches — pick one</p>
                    {crmMatches.map(m => (
                      <div key={m.phone_number} onClick={() => selectCrmMatch(m.phone_number)} style={{ background: 'rgba(255,255,255,0.04)', border: `1px solid ${C.border}`, borderRadius: 10, padding: '10px 14px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{m.customer_name}</strong><span style={{ color: C.muted }}>{m.phone_number}</span>
                      </div>
                    ))}
                  </div>
                )}

                {crmView === 'list' && (
                  <>
                    {crmSummary && <div style={{ background: 'rgba(255,214,0,0.06)', border: '1px solid rgba(255,214,0,0.2)', borderRadius: 12, padding: '14px 18px', marginBottom: 18, fontSize: 15, fontWeight: 600 }}>📋 {crmSummary}</div>}
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead><tr><th style={th}>Date & Time</th><th style={th}>Items</th><th style={th}>Total</th><th style={th}>Action</th></tr></thead>
                      <tbody>
                        {crmRows.length === 0
                          ? <tr><td colSpan={4} style={{ ...td, textAlign: 'center', color: C.muted, padding: '50px 0' }}><div style={{ fontSize: 32, marginBottom: 8 }}>👥</div><div>Search a customer by name or phone number above.</div></td></tr>
                          : crmRows.map(row => (
                            <tr key={row.orderId}>
                              <td style={{ ...td, color: C.muted, fontSize: 13 }}>{row.order_date} {row.order_time}</td>
                              <td style={td}>{row.description}</td>
                              <td style={{ ...td, color: C.amber, fontWeight: 700 }}>Rs.{parseFloat(row.total_bill).toFixed(2)}</td>
                              <td style={td}><button style={miniBtn('linear-gradient(135deg,#00b0ff,#0091ea)')} onClick={() => reprintOrder(row.orderId)}>🖨️ Bill</button></td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </>
                )}

                {crmView === 'monthly' && (
                  <>
                    {crmCustomer && (
                      <div style={{ background: 'linear-gradient(135deg,rgba(255,214,0,0.08),rgba(255,145,0,0.05))', border: '1px solid rgba(255,214,0,0.2)', borderRadius: 14, padding: '16px 20px', marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontSize: 18, fontWeight: 800 }}>{crmCustomer.customer_name}</div>
                          <div style={{ color: C.muted, fontSize: 13, marginTop: 2 }}>{crmCustomer.phone_number}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: 11, color: C.muted, textTransform: 'uppercase', letterSpacing: '1px' }}>All-Time Total</div>
                          <div style={{ color: C.gold, fontWeight: 900, fontSize: 22 }}>Rs.{crmMonthlyOrders.reduce((s, o) => s + parseFloat(o.total_bill || 0), 0).toFixed(2)}</div>
                        </div>
                      </div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: selectedMonth ? '1fr 1.4fr' : '1fr', gap: 20 }}>
                      <div>
                        <p style={{ color: C.muted, fontSize: 11, marginBottom: 14, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600 }}>Click a month to expand · use PDF to download the whole month as one bill</p>
                        {crmMonthly.length === 0
                          ? <p style={{ color: C.muted }}>No purchase history.</p>
                          : crmMonthly.map(m => (
                            <div key={m.month_key}
                              onClick={() => setSelectedMonth(selectedMonth === m.month_key ? null : m.month_key)}
                              style={{ background: selectedMonth === m.month_key ? 'rgba(0,230,118,0.08)' : 'rgba(255,255,255,0.03)', border: `1px solid ${selectedMonth === m.month_key ? 'rgba(0,230,118,0.3)' : C.border}`, borderRadius: 12, padding: '14px 18px', cursor: 'pointer', marginBottom: 10, transition: 'all 0.2s' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <strong style={{ fontSize: 15 }}>{m.month_label}</strong>
                                <span style={{ color: C.green, fontWeight: 800, fontSize: 16 }}>Rs.{parseFloat(m.total_spent).toFixed(2)}</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 5 }}>
                                <div style={{ color: C.muted, fontSize: 12 }}>{m.order_count} order{m.order_count != 1 ? 's' : ''} · {m.total_sacks} sacks</div>
                                <button style={miniBtn('linear-gradient(135deg,#ffd600,#ff9100)')} onClick={(e) => downloadMonthlyPDF(m.month_key, m.month_label, e)}>📄 PDF</button>
                              </div>
                            </div>
                          ))}
                      </div>
                      {selectedMonth && (
                        <div>
                          <p style={{ color: C.muted, fontSize: 11, marginBottom: 14, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600 }}>Orders · {crmMonthly.find(m => m.month_key === selectedMonth)?.month_label}</p>
                          {ordersForMonth.length === 0
                            ? <p style={{ color: C.muted }}>No orders this month.</p>
                            : ordersForMonth.map(o => (
                              <div key={o.orderId} style={{ background: 'rgba(255,255,255,0.03)', border: `1px solid ${C.border}`, borderRadius: 12, padding: '14px 16px', marginBottom: 10 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span style={{ color: C.blue, fontWeight: 700 }}>#INV-{o.orderId}</span>
                                  <span style={{ color: C.amber, fontWeight: 800 }}>Rs.{parseFloat(o.total_bill).toFixed(2)}</span>
                                </div>
                                <div style={{ color: C.muted, fontSize: 12, margin: '5px 0' }}>{o.order_date} · {o.order_time}</div>
                                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)' }}>{o.description}</div>
                                <button style={{ ...miniBtn('linear-gradient(135deg,#00b0ff,#0091ea)'), marginTop: 10 }} onClick={() => reprintOrder(o.orderId)}>🖨️ Print</button>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                    <button className="action-btn" onMouseDown={spawnSparkles} style={{ ...btn('rgba(255,255,255,0.05)'), marginTop: 20 }} onClick={() => { setCrmView('list'); setSelectedMonth(null); }}>← Back to Orders</button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div style={{ textAlign: 'center', padding: '20px', color: 'rgba(255,255,255,0.3)', fontSize: 12, borderTop: '1px solid rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <img src="/images/logo.png" alt="" style={{ width: 18, height: 18, objectFit: 'contain', opacity: 0.7 }} />
            Amuthan Cattle Feeds · Enterprise Dashboard · Madurai, Tamil Nadu
          </div>
        </div>
      </div>
    </>
  );
}
