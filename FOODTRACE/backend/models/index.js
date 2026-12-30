const { one, many, pool } = require('../config/db');

const BATCH_SELECT = `
  SELECT b.*, e.code AS enterprise_code, e.name AS enterprise_name, e.type AS enterprise_type,
         e.address AS enterprise_address, e.latitude AS enterprise_lat, e.longitude AS enterprise_lng,
         e.wallet_address AS enterprise_wallet,
         p.category, p.code AS product_code,
         COALESCE(NULLIF(b.image_url, ''), p.image_url) AS display_image
  FROM batches b
  JOIN enterprises e ON e.id = b.enterprise_id
  JOIN products p ON p.id = b.product_id`;

const SHIPMENT_SELECT = `
  SELECT s.*, f.code AS from_code, f.name AS from_name, f.address AS from_address,
         t.code AS to_code, t.name AS to_name, t.address AS to_address
  FROM shipments s
  JOIN enterprises f ON f.id = s.from_enterprise_id
  JOIN enterprises t ON t.id = s.to_enterprise_id`;

const Enterprise = {
  all: (db = pool) => many('SELECT * FROM enterprises ORDER BY code', [], db),
  byId: (id, db = pool) => one('SELECT * FROM enterprises WHERE id = $1', [id], db),
  byCode: (code, db = pool) => one('SELECT * FROM enterprises WHERE code = $1', [code], db),
};

const User = {
  byUsername: (u, db = pool) => one('SELECT * FROM users WHERE lower(username) = lower($1)', [u], db),
  byId: (id, db = pool) => one('SELECT * FROM users WHERE id = $1', [id], db),
};

const Product = {
  all: (db = pool) => many('SELECT * FROM products ORDER BY code', [], db),
  byId: (id, db = pool) => one('SELECT * FROM products WHERE id = $1', [id], db),
  byCode: (code, db = pool) => one('SELECT * FROM products WHERE code = $1', [code], db),
};

const Batch = {
  byId: (id, db = pool) => one(`${BATCH_SELECT} WHERE b.id = $1`, [id], db),
  byCode: (code, db = pool) => one(`${BATCH_SELECT} WHERE upper(b.code) = upper($1)`, [code], db),
  list: (where = '', params = [], db = pool) => many(`${BATCH_SELECT} ${where} ORDER BY b.created_at DESC, b.id DESC`, params, db),
  inputs: (id, db = pool) => many(
    `SELECT bi.*, ib.code AS input_code, ib.product_name, ib.unit, s.code AS supplier_code, s.name AS supplier_name
     FROM batch_inputs bi JOIN batches ib ON ib.id = bi.input_batch_id JOIN enterprises s ON s.id = bi.supplier_id
     WHERE bi.output_batch_id = $1 ORDER BY bi.id`, [id], db),
  outputs: (id, db = pool) => many(
    `SELECT bi.*, ob.code AS output_code, ob.product_name, ob.enterprise_id, e.name AS enterprise_name, e.code AS enterprise_code
     FROM batch_inputs bi JOIN batches ob ON ob.id = bi.output_batch_id JOIN enterprises e ON e.id = ob.enterprise_id
     WHERE bi.input_batch_id = $1 ORDER BY bi.id`, [id], db),
};

const Shipment = {
  byId: (id, db = pool) => one(`${SHIPMENT_SELECT} WHERE s.id = $1`, [id], db),
  items: (id, db = pool) => many(
    `SELECT si.*, b.code AS batch_code, b.product_name, b.unit, b.is_recalled, b.expiry_date,
            COALESCE(NULLIF(b.image_url, ''), p.image_url) AS display_image
     FROM shipment_items si JOIN batches b ON b.id = si.batch_id JOIN products p ON p.id = b.product_id
     WHERE si.shipment_id = $1 ORDER BY si.id`, [id], db),
  async list(where = '', params = [], db = pool) {
    const rows = await many(`${SHIPMENT_SELECT} ${where} ORDER BY s.shipped_at DESC, s.id DESC`, params, db);
    if (!rows.length) return rows;
    const items = await many(
      `SELECT si.*, b.code AS batch_code, b.product_name, b.unit, b.is_recalled, b.expiry_date,
              COALESCE(NULLIF(b.image_url, ''), p.image_url) AS display_image
       FROM shipment_items si JOIN batches b ON b.id = si.batch_id JOIN products p ON p.id = b.product_id
       WHERE si.shipment_id = ANY($1) ORDER BY si.id`, [rows.map((r) => r.id)], db);
    for (const r of rows) r.items = items.filter((i) => i.shipment_id === r.id);
    return rows;
  },
  forBatch: (batchId, db = pool) => many(
    `SELECT s.id, s.code, s.status, s.from_enterprise_id, s.to_enterprise_id, s.shipped_at, s.closed_at, s.vehicle,
            si.quantity, si.received_quantity
     FROM shipment_items si JOIN shipments s ON s.id = si.shipment_id
     WHERE si.batch_id = $1 ORDER BY s.shipped_at, s.id`, [batchId], db),
};

const Inventory = {
  get: async (enterpriseId, batchId, db = pool) =>
    (await one('SELECT quantity FROM inventory WHERE enterprise_id=$1 AND batch_id=$2', [enterpriseId, batchId], db))?.quantity || 0,
  add: (enterpriseId, batchId, qty, db) => db.query(
    `INSERT INTO inventory (enterprise_id, batch_id, quantity) VALUES ($1,$2,$3)
     ON CONFLICT (enterprise_id, batch_id) DO UPDATE SET quantity = inventory.quantity + EXCLUDED.quantity, updated_at = NOW()`,
    [enterpriseId, batchId, qty]),
  sub: (enterpriseId, batchId, qty, db) => db.query(
    'UPDATE inventory SET quantity = quantity - $3, updated_at = NOW() WHERE enterprise_id=$1 AND batch_id=$2',
    [enterpriseId, batchId, qty]),
  ofEnterprise: (enterpriseId, db = pool) => many(
    `SELECT i.quantity AS stock, i.updated_at, b.*, e.code AS enterprise_code, e.name AS enterprise_name, p.category,
            COALESCE(NULLIF(b.image_url, ''), p.image_url) AS display_image
     FROM inventory i JOIN batches b ON b.id = i.batch_id
     JOIN enterprises e ON e.id = b.enterprise_id JOIN products p ON p.id = b.product_id
     WHERE i.enterprise_id = $1 ORDER BY (i.quantity > 0) DESC, i.updated_at DESC`, [enterpriseId], db),
};

const Event = {
  forBatches: (ids, db = pool) => many(
    `SELECT ev.*, b.code AS batch_code, b.product_name, e.code AS enterprise_code, e.name AS enterprise_name
     FROM batch_events ev JOIN batches b ON b.id = ev.batch_id LEFT JOIN enterprises e ON e.id = ev.enterprise_id
     WHERE ev.batch_id = ANY($1) ORDER BY ev.occurred_at, ev.id`, [ids], db),
};

module.exports = { Enterprise, User, Product, Batch, Shipment, Inventory, Event };
