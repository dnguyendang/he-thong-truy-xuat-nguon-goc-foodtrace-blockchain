const db = require('../config/db');
const { Enterprise, Product, Batch } = require('../models');
const admin = require('../services/adminService');
const system = require('../services/systemService');
const supply = require('../services/supplyService');
const { AppError, wrap } = require('../middleware/errors');

exports.dashboard = wrap(async (req, res) => res.json(await system.adminDashboard()));

exports.enterprises = wrap(async (req, res) => {
  res.json(await db.many(`SELECT e.*,
    (SELECT string_agg(username, ', ') FROM users u WHERE u.enterprise_id=e.id) AS usernames,
    (SELECT COUNT(*) FROM batches b WHERE b.enterprise_id=e.id)::int AS batch_count
    FROM enterprises e ORDER BY e.code`));
});
exports.createEnterprise = wrap(async (req, res) => res.status(201).json(await admin.createEnterprise(req.body)));
exports.updateEnterprise = wrap(async (req, res) => res.json(await admin.updateEnterprise(Number(req.params.id), req.body)));
exports.toggleEnterprise = wrap(async (req, res) => {
  const e = await Enterprise.byId(Number(req.params.id));
  res.json(await admin.updateEnterprise(Number(req.params.id), { ...e, is_active: !e?.is_active }));
});

exports.users = wrap(async (req, res) => res.json(await admin.listUsers()));
exports.createUser = wrap(async (req, res) => res.status(201).json(await admin.createUser(req.body)));
exports.updateUser = wrap(async (req, res) => res.json(await admin.updateUser(Number(req.params.id), req.body, req.user)));

exports.products = wrap(async (req, res) => res.json(await Product.all()));
exports.createProduct = wrap(async (req, res) => res.status(201).json(await admin.createProduct(req.body)));
exports.updateProduct = wrap(async (req, res) => res.json(await admin.updateProduct(Number(req.params.id), req.body)));

exports.batches = wrap(async (req, res) => res.json(await supply.withStatus(await Batch.list())));

// Minh họa: sửa trực tiếp CSDL để kiểm tra cơ chế phát hiện sai lệch
const TAMPER = ' [ĐÃ BỊ SỬA LÉN]';
exports.tamper = wrap(async (req, res) => {
  const b = await Batch.byCode(req.params.code);
  if (!b) throw new AppError('Không tìm thấy lô hàng.', 404);
  const tampered = b.note.endsWith(TAMPER);
  const note = tampered ? b.note.slice(0, -TAMPER.length) : b.note + TAMPER;
  await db.query('UPDATE batches SET note=$1 WHERE id=$2', [note, b.id]);
  res.json({ code: b.code, tampered: !tampered });
});

exports.settings = wrap(async (req, res) => res.json(await system.getSettings()));
exports.saveSettings = wrap(async (req, res) => res.json(await system.saveSettings(req.body)));
