const os = require('os');
const QRCode = require('qrcode');
const db = require('../config/db');
const config = require('../config');
const { Batch, Shipment, Inventory } = require('../models');
const supply = require('./supplyService');
const chain = require('./chainService');
const { AppError } = require('../middleware/errors');

function lanIp() {
  const candidates = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const n of list || []) {
      if (n.family === 'IPv4' && !n.internal && !/vEthernet|VirtualBox|VMware|WSL|docker/i.test(name)) candidates.push(n.address);
    }
  }
  return candidates.find((a) => a.startsWith('192.168.')) || candidates[0] || 'localhost';
}

async function getSettings() {
  const rows = await db.many('SELECT key, value FROM settings');
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const lanUrl = `http://${lanIp()}:${config.frontendPort}`;
  return { ...s, lan_url: lanUrl, effective_base_url: s.public_base_url || lanUrl };
}

async function saveSettings(input) {
  const allowed = ['system_name', 'public_base_url', 'expiry_warning_days'];
  for (const k of allowed) {
    if (input[k] === undefined) continue;
    let v = String(input[k]).trim();
    if (k === 'public_base_url') {
      v = v.replace(/\/+$/, '');
      if (v && !/^https?:\/\/[^\s]+$/.test(v)) throw new AppError('Địa chỉ truy xuất phải bắt đầu bằng http:// hoặc https://');
    }
    if (k === 'expiry_warning_days' && !(Number(v) >= 0 && Number(v) <= 60)) throw new AppError('Số ngày cảnh báo không hợp lệ.');
    await db.query('INSERT INTO settings (key,value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value', [k, v]);
  }
  return getSettings();
}

async function qrFor(code) {
  const b = await Batch.byCode(code);
  if (!b) throw new AppError('Không tìm thấy lô hàng.', 404);
  const { effective_base_url } = await getSettings();
  const url = `${effective_base_url}/trace/${encodeURIComponent(b.code)}`;
  const image = await QRCode.toDataURL(url, { width: 480, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0f3d2e', light: '#ffffff' } });
  return { code: b.code, url, image, ...(await supply.batchStatus(b)) };
}

async function alerts(enterpriseId = null) {
  const s = await getSettings();
  const warnDays = Number(s.expiry_warning_days || 3);
  const today = supply.localDate();
  const limit = supply.addDays(today, warnDays);
  const rows = await db.many(
    `SELECT i.enterprise_id AS holder_id, e.name AS holder_name, e.code AS holder_code, i.quantity AS stock, b.*
     FROM inventory i JOIN batches b ON b.id=i.batch_id JOIN enterprises e ON e.id=i.enterprise_id
     WHERE i.quantity > 0 ${enterpriseId ? 'AND i.enterprise_id=$1' : ''}`, enterpriseId ? [enterpriseId] : []);
  const out = [];
  for (const r of rows) {
    const sources = await supply.recallSources(r.id);
    if (sources.length) {
      out.push({ level: 'danger', type: 'RECALL', batch: r.code, holder: r.holder_name,
        message: `Lô ${r.code} (${r.product_name}) bị thu hồi${sources[0].code !== r.code ? ` do nguyên liệu ${sources[0].code}` : ''}: ${sources[0].recall_reason}` });
    } else if (r.expiry_date < today) {
      out.push({ level: 'danger', type: 'EXPIRED', batch: r.code, holder: r.holder_name, message: `Lô ${r.code} (${r.product_name}) đã hết hạn.` });
    } else if (r.expiry_date <= limit) {
      out.push({ level: 'warning', type: 'EXPIRING', batch: r.code, holder: r.holder_name, message: `Lô ${r.code} (${r.product_name}) sắp hết hạn (${r.expiry_date.split('-').reverse().join('/')}).` });
    }
  }
  const disc = await Shipment.list(`WHERE s.has_discrepancy ${enterpriseId ? 'AND (s.from_enterprise_id=$1 OR s.to_enterprise_id=$1)' : ''}`, enterpriseId ? [enterpriseId] : []);
  for (const d of disc.slice(0, 5)) {
    out.push({ level: 'info', type: 'DISCREPANCY', batch: d.items[0]?.batch_code, holder: d.to_name, message: `Phiếu ${d.code} nhận thiếu: ${d.receipt_note}` });
  }
  const order = { danger: 0, warning: 1, info: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

async function activity(enterpriseId = null) {
  return db.many(
    `SELECT to_char(d, 'DD/MM') AS day,
       (SELECT COUNT(*) FROM batch_events ev WHERE ev.occurred_at::date = d::date AND ev.type IN ('PRODUCED','CREATED') ${enterpriseId ? 'AND ev.enterprise_id=$1' : ''})::int AS batches,
       (SELECT COUNT(*) FROM shipments s WHERE s.shipped_at::date = d::date ${enterpriseId ? 'AND (s.from_enterprise_id=$1 OR s.to_enterprise_id=$1)' : ''})::int AS shipments,
       (SELECT COUNT(*) FROM blockchain_transactions t WHERE t.created_at::date = d::date ${enterpriseId ? 'AND t.enterprise_id=$1' : ''})::int AS transactions
     FROM generate_series(CURRENT_DATE - 13, CURRENT_DATE, interval '1 day') d ORDER BY d`, enterpriseId ? [enterpriseId] : []);
}

async function adminDashboard() {
  const counts = await db.one(`SELECT
    (SELECT COUNT(*) FROM enterprises)::int AS enterprises,
    (SELECT COUNT(*) FROM batches)::int AS batches,
    (SELECT COUNT(*) FROM shipments)::int AS shipments,
    (SELECT COUNT(*) FROM shipments WHERE status='PENDING')::int AS pending,
    (SELECT COUNT(*) FROM blockchain_transactions)::int AS transactions,
    (SELECT COUNT(*) FROM batches WHERE is_recalled)::int AS recalled`);
  const byType = await db.many('SELECT type, COUNT(*)::int AS count FROM enterprises GROUP BY type ORDER BY type');
  const byCategory = await db.many(`SELECT p.category, COUNT(b.id)::int AS count FROM products p JOIN batches b ON b.product_id=p.id GROUP BY p.category ORDER BY count DESC`);
  const recent = await db.many(`SELECT ev.*, b.code AS batch_code, e.code AS enterprise_code FROM batch_events ev JOIN batches b ON b.id=ev.batch_id
    LEFT JOIN enterprises e ON e.id=ev.enterprise_id ORDER BY ev.occurred_at DESC, ev.id DESC LIMIT 8`);
  return { counts, byType, byCategory, activity: await activity(), recent, alerts: await alerts(), chain: await chain.info() };
}

async function enterpriseDashboard(entId) {
  const inv = (await Inventory.ofEnterprise(entId)).filter((i) => i.stock > 0);
  const counts = await db.one(`SELECT
    (SELECT COUNT(*) FROM batches WHERE enterprise_id=$1)::int AS produced,
    (SELECT COUNT(*) FROM shipments WHERE to_enterprise_id=$1 AND status='PENDING')::int AS incoming,
    (SELECT COUNT(*) FROM shipments WHERE from_enterprise_id=$1 AND status='PENDING')::int AS outgoing,
    (SELECT COUNT(*) FROM blockchain_transactions WHERE enterprise_id=$1)::int AS transactions`, [entId]);
  const recent = await db.many(`SELECT ev.*, b.code AS batch_code, e.code AS enterprise_code FROM batch_events ev JOIN batches b ON b.id=ev.batch_id
    LEFT JOIN enterprises e ON e.id=ev.enterprise_id LEFT JOIN shipments s ON s.id=ev.shipment_id
    WHERE ev.enterprise_id=$1 OR s.from_enterprise_id=$1 OR s.to_enterprise_id=$1
    ORDER BY ev.occurred_at DESC, ev.id DESC LIMIT 8`, [entId]);
  return { counts: { ...counts, stockItems: inv.length }, inventory: inv.slice(0, 8), activity: await activity(entId), recent, alerts: await alerts(entId) };
}

module.exports = { getSettings, saveSettings, qrFor, alerts, adminDashboard, enterpriseDashboard };
