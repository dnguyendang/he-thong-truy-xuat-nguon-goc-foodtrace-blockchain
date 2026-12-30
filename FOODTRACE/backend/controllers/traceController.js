const db = require('../config/db');
const trace = require('../services/traceService');
const system = require('../services/systemService');
const chain = require('../services/chainService');
const supply = require('../services/supplyService');
const { Enterprise } = require('../models');
const { AppError, wrap } = require('../middleware/errors');

exports.trace = wrap(async (req, res) => res.json(await trace.trace(req.params.code)));
exports.verify = wrap(async (req, res) => res.json(await trace.verify(req.params.code)));
exports.impact = wrap(async (req, res) => res.json(await trace.impact(req.params.code)));
exports.qr = wrap(async (req, res) => res.json(await system.qrFor(req.params.code)));

exports.samples = wrap(async (req, res) => {
  res.json(await db.many(`SELECT b.code, b.product_name, b.quantity, b.unit, e.name AS enterprise_name,
    COALESCE(NULLIF(b.image_url,''), p.image_url) AS image
    FROM batches b JOIN enterprises e ON e.id=b.enterprise_id JOIN products p ON p.id=b.product_id
    ORDER BY (b.kind='PROCESSED') DESC, (SELECT COUNT(*) FROM batch_inputs bi WHERE bi.output_batch_id=b.id) DESC, b.created_at DESC LIMIT 8`));
});

exports.qrCatalog = wrap(async (req, res) => {
  const { effective_base_url } = await system.getSettings();
  const rows = await db.many(`SELECT b.id, b.code, b.product_name, b.quantity, b.unit, b.kind, b.production_date, b.expiry_date, b.is_recalled,
    p.category, e.name AS enterprise_name, e.code AS enterprise_code, e.province,
    COALESCE(NULLIF(b.image_url,''), p.image_url) AS image,
    (SELECT COUNT(*) FROM batch_inputs bi WHERE bi.output_batch_id=b.id)::int AS input_count
    FROM batches b JOIN enterprises e ON e.id=b.enterprise_id JOIN products p ON p.id=b.product_id
    ORDER BY (b.kind='PROCESSED') DESC, input_count DESC, b.created_at DESC`);
  res.json({ baseUrl: effective_base_url, batches: await supply.withStatus(rows) });
});

exports.recall = wrap(async (req, res) => res.json(await supply.recordBatchNote(req.user, req.params.id, 'RECALLED', req.body)));

exports.enterprisesMap = wrap(async (req, res) => res.json((await Enterprise.all()).map((e) => ({ ...trace.publicEnt(e), is_active: e.is_active }))));

exports.chainInfo = wrap(async (req, res) => res.json(await chain.info()));
exports.transactions = wrap(async (req, res) => {
  res.json(await db.many(`SELECT t.*, e.code AS enterprise_code, e.name AS enterprise_name FROM blockchain_transactions t
    LEFT JOIN enterprises e ON e.id=t.enterprise_id ORDER BY t.id DESC LIMIT 500`));
});
exports.transaction = wrap(async (req, res) => {
  const d = await chain.transactionDetail(req.params.hash);
  if (!d) throw new AppError('Không tìm thấy giao dịch.', 404);
  res.json(d);
});

exports.upload = (req, res) => {
  if (!req.file) throw new AppError('Chưa chọn ảnh.');
  res.json({ url: `/uploads/images/${req.file.filename}` });
};
