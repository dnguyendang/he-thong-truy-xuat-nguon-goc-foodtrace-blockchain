const db = require('../config/db');
const { Enterprise, Product, Batch, Shipment, Inventory } = require('../models');
const supply = require('../services/supplyService');
const system = require('../services/systemService');
const { AppError, wrap } = require('../middleware/errors');

const eid = (req) => req.user.enterprise_id;

exports.dashboard = wrap(async (req, res) => res.json(await system.enterpriseDashboard(eid(req))));
exports.products = wrap(async (req, res) => res.json((await Product.all()).filter((p) => p.is_active)));
exports.partners = wrap(async (req, res) =>
  res.json((await Enterprise.all()).filter((e) => e.is_active && e.id !== eid(req)).map(({ id, code, name, type, address }) => ({ id, code, name, type, address }))));

exports.inventory = wrap(async (req, res) => res.json(await supply.withStatus(await Inventory.ofEnterprise(eid(req)))));

// Các lô doanh nghiệp đã tạo hoặc từng nắm giữ
exports.batches = wrap(async (req, res) => {
  const rows = await Batch.list('WHERE b.enterprise_id=$1 OR EXISTS (SELECT 1 FROM inventory i WHERE i.batch_id=b.id AND i.enterprise_id=$1)', [eid(req)]);
  res.json(await supply.withStatus(rows));
});

exports.batchDetail = wrap(async (req, res) => {
  const b = await Batch.byId(Number(req.params.id));
  if (!b) throw new AppError('Không tìm thấy lô hàng.', 404);
  res.json({ ...b, ...(await supply.batchStatus(b)), inputs: await Batch.inputs(b.id), outputs: await Batch.outputs(b.id), stock: await Inventory.get(eid(req), b.id) });
});

exports.produce = wrap(async (req, res) => res.status(201).json(await supply.createProduction(eid(req), req.body)));
exports.process = wrap(async (req, res) => res.status(201).json(await supply.createProcessed(eid(req), req.body)));
exports.adjust = wrap(async (req, res) => res.json(await supply.recordBatchNote(req.user, req.params.id, 'ADJUSTED', req.body)));

exports.shipments = wrap(async (req, res) => {
  const dir = req.query.direction;
  const where = dir === 'in' ? 'WHERE s.to_enterprise_id=$1' : dir === 'out' ? 'WHERE s.from_enterprise_id=$1' : 'WHERE s.from_enterprise_id=$1 OR s.to_enterprise_id=$1';
  res.json(await Shipment.list(where, [eid(req)]));
});
exports.ship = wrap(async (req, res) => res.status(201).json(await supply.createShipment(eid(req), req.body)));
exports.accept = wrap(async (req, res) => res.json(await supply.closeShipment(eid(req), req.params.id, true, req.body)));
exports.reject = wrap(async (req, res) => res.json(await supply.closeShipment(eid(req), req.params.id, false, req.body)));

exports.history = wrap(async (req, res) => {
  res.json(await db.many(`SELECT ev.*, b.code AS batch_code, b.product_name, e.code AS enterprise_code, e.name AS enterprise_name, t.block_number
    FROM batch_events ev JOIN batches b ON b.id=ev.batch_id LEFT JOIN enterprises e ON e.id=ev.enterprise_id
    LEFT JOIN shipments s ON s.id=ev.shipment_id LEFT JOIN blockchain_transactions t ON t.tx_hash=ev.tx_hash
    WHERE ev.enterprise_id=$1 OR s.from_enterprise_id=$1 OR s.to_enterprise_id=$1
    ORDER BY ev.occurred_at DESC, ev.id DESC`, [eid(req)]));
});
