const db = require('../config/db');
const { Batch, Shipment, Enterprise, Event } = require('../models');
const supply = require('./supplyService');
const chain = require('./chainService');
const H = require('./hashService');
const { AppError } = require('../middleware/errors');

const publicEnt = (e) => ({
  id: e.id, code: e.code, name: e.name, type: e.type, tax_code: e.tax_code, address: e.address, province: e.province,
  latitude: e.latitude, longitude: e.longitude, description: e.description, wallet_address: e.wallet_address,
});

// Tìm các chặng vận chuyển đưa lô từ nhà sản xuất tới đơn vị đang giữ lô trước thời điểm `before`.
function routeTo(batch, holderId, before, ships) {
  const legs = [];
  const visited = new Set();
  let current = holderId;
  let limit = new Date(before).getTime();
  while (current !== batch.enterprise_id && !visited.has(current)) {
    visited.add(current);
    const incoming = ships
      .filter((s) => s.status === 'ACCEPTED' && s.to_enterprise_id === current && new Date(s.closed_at).getTime() <= limit)
      .sort((a, b) => new Date(b.closed_at) - new Date(a.closed_at) || b.id - a.id);
    if (!incoming.length) break;
    for (const s of incoming) legs.push(s);
    current = incoming[0].from_enterprise_id;
    limit = new Date(incoming[0].shipped_at).getTime();
  }
  return legs.sort((a, b) => new Date(a.shipped_at) - new Date(b.shipped_at) || a.id - b.id);
}

async function trace(code) {
  const root = await Batch.byCode(String(code || '').trim());
  if (!root) throw new AppError(`Không tìm thấy lô hàng "${code}".`, 404);

  const ents = new Map((await Enterprise.all()).map((e) => [e.id, e]));
  const usedEnts = new Set();
  const batchIds = new Set();
  const routes = new Map();
  const shipmentIds = new Set();
  let maxDepth = 0;

  const addRoute = (batch, s, branch) => {
    shipmentIds.add(s.id);
    usedEnts.add(s.from_enterprise_id);
    usedEnts.add(s.to_enterprise_id);
    const key = `${s.id}-${batch.id}`;
    if (!routes.has(key)) {
      routes.set(key, {
        id: key, shipment: s.code, status: s.status, from: s.from_enterprise_id, to: s.to_enterprise_id,
        batch: batch.code, product: batch.product_name, quantity: s.received_quantity ?? s.quantity, unit: batch.unit,
        shippedAt: s.shipped_at, receivedAt: s.closed_at, vehicle: s.vehicle, branch,
      });
    }
  };

  async function build(batch, ctx, depth, path) {
    maxDepth = Math.max(maxDepth, depth);
    batchIds.add(batch.id);
    usedEnts.add(batch.enterprise_id);
    const ships = await Shipment.forBatch(batch.id);
    const legs = ctx.holderId
      ? routeTo(batch, ctx.holderId, ctx.before, ships)
      : ships.filter((s) => s.status !== 'REJECTED');
    legs.forEach((s) => addRoute(batch, s, ctx.branch));

    const inputs = await Batch.inputs(batch.id);
    const children = [];
    for (const i of inputs) {
      if (path.has(i.input_batch_id)) continue;
      const src = await Batch.byId(i.input_batch_id);
      usedEnts.add(i.supplier_id);
      const nextPath = new Set(path).add(src.id);
      children.push(await build(src, {
        holderId: batch.enterprise_id,
        before: batch.created_at,
        used: i.quantity_used,
        supplierId: i.supplier_id,
        branch: depth === 0 ? src.code : ctx.branch,
      }, depth + 1, nextPath));
    }
    const st = await supply.batchStatus(batch);
    return {
      id: batch.id,
      code: batch.code,
      product_name: batch.product_name,
      category: batch.category,
      kind: batch.kind,
      quantity: batch.quantity,
      unit: batch.unit,
      used: ctx.used ?? null,
      production_date: batch.production_date,
      expiry_date: batch.expiry_date,
      location: batch.location,
      note: batch.note,
      image: batch.display_image,
      created_at: batch.created_at,
      tx_hash: batch.tx_hash,
      data_hash: batch.data_hash,
      status: st.status,
      is_recalled: batch.is_recalled,
      recall_reason: batch.recall_reason,
      producer: publicEnt(ents.get(batch.enterprise_id)),
      supplier: ctx.supplierId ? publicEnt(ents.get(ctx.supplierId)) : null,
      journey: legs.map((s) => ({
        shipment: s.code, status: s.status, from: s.from_enterprise_id, to: s.to_enterprise_id,
        fromName: ents.get(s.from_enterprise_id).name, toName: ents.get(s.to_enterprise_id).name,
        quantity: s.received_quantity ?? s.quantity, shippedAt: s.shipped_at, receivedAt: s.closed_at, vehicle: s.vehicle,
      })),
      children,
    };
  }

  const tree = await build(root, { branch: root.code }, 0, new Set([root.id]));
  const st = await supply.batchStatus(root);
  const allEvents = await Event.forBatches([...batchIds]);
  // Chỉ giữ sự kiện vận chuyển thuộc hành trình liên quan
  const events = allEvents.filter((e) => !e.shipment_id || e.batch_id === root.id || shipmentIds.has(e.shipment_id));
  const adjustments = events.filter((e) => e.type === 'ADJUSTED' && e.batch_id === root.id);

  return {
    batch: { ...root, ...st },
    tree,
    events,
    adjustments,
    enterprises: [...usedEnts].map((id) => publicEnt(ents.get(id))),
    routes: [...routes.values()].sort((a, b) => new Date(a.shippedAt) - new Date(b.shippedAt)),
    stats: { batches: batchIds.size, enterprises: usedEnts.size, depth: maxDepth, routes: routes.size },
  };
}

// Truy vết xuôi: các lô đầu ra và đơn vị đã nhận chịu ảnh hưởng bởi một lô.
async function impact(code) {
  const root = await Batch.byCode(code);
  if (!root) throw new AppError('Không tìm thấy lô hàng.', 404);
  const rows = await db.many(
    `WITH RECURSIVE down(id, depth) AS (
       SELECT $1::int, 0
       UNION
       SELECT bi.output_batch_id, down.depth + 1 FROM batch_inputs bi JOIN down ON bi.input_batch_id = down.id WHERE down.depth < 50
     )
     SELECT id, MIN(depth) AS depth FROM down GROUP BY id ORDER BY MIN(depth), id`, [root.id]);
  const result = [];
  const affected = new Map();
  for (const r of rows) {
    const b = await Batch.byId(r.id);
    const holders = await db.many(
      `SELECT e.id, e.code, e.name, e.type, e.address, e.phone, i.quantity
       FROM inventory i JOIN enterprises e ON e.id = i.enterprise_id WHERE i.batch_id = $1 ORDER BY e.code`, [b.id]);
    const pending = await db.many(
      `SELECT e.id, e.code, e.name, e.type, e.address, e.phone, si.quantity
       FROM shipment_items si JOIN shipments s ON s.id = si.shipment_id JOIN enterprises e ON e.id = s.to_enterprise_id
       WHERE si.batch_id = $1 AND s.status = 'PENDING'`, [b.id]);
    for (const h of [...holders, ...pending]) affected.set(h.id, { id: h.id, code: h.code, name: h.name, type: h.type, address: h.address, phone: h.phone });
    result.push({ id: b.id, code: b.code, product_name: b.product_name, quantity: b.quantity, unit: b.unit, depth: r.depth,
      enterprise_name: b.enterprise_name, enterprise_code: b.enterprise_code, is_recalled: b.is_recalled, holders, pending });
  }
  return { root: root.code, batches: result, enterprises: [...affected.values()] };
}

async function verify(code) {
  const root = await Batch.byCode(code);
  if (!root) throw new AppError('Không tìm thấy lô hàng.', 404);
  const c = chain.contract();
  const ids = (await db.many(
    `WITH RECURSIVE anc(id) AS (
       SELECT $1::int UNION SELECT bi.input_batch_id FROM batch_inputs bi JOIN anc ON bi.output_batch_id = anc.id)
     SELECT id FROM anc`, [root.id])).map((r) => r.id);

  const checks = [];
  const push = (kind, ref, label, ok, computed, onChain, txHash, detail = '') =>
    checks.push({ kind, ref, label, ok: Boolean(ok), computed, onChain, txHash, detail });

  const shipmentSeen = new Set();
  for (const id of ids) {
    const b = await Batch.byId(id);
    const inputs = await Batch.inputs(id);
    const computed = H.hashOf(H.batchPayload(b, inputs));
    const info = await c.getBatchInfo(b.code);
    const okHash = await c.verifyBatchHash(b.code, computed);
    const chainInputs = (await c.getBatchInputs(b.code)).map((i) => `${i.batchId}:${i.quantity}`).sort().join(',');
    const dbInputs = inputs.map((i) => `${i.input_code}:${H.toUnits(i.quantity_used)}`).sort().join(',');
    const sameState = info.exists && info.creator.toLowerCase() === b.enterprise_wallet.toLowerCase()
      && Number(info.quantity) === H.toUnits(b.quantity) && info.recalled === b.is_recalled && chainInputs === dbInputs;
    push('BATCH', b.code, `Lô ${b.code} · ${b.product_name}`, okHash && sameState, computed, info.dataHash, b.tx_hash,
      !okHash ? 'Nội dung lô trong CSDL khác với hash trên Blockchain.' : !sameState ? 'Trạng thái hoặc quan hệ nguyên liệu không khớp.' : '');

    for (const s of await Shipment.forBatch(id)) {
      if (shipmentSeen.has(s.id)) continue;
      shipmentSeen.add(s.id);
      const sh = await Shipment.byId(s.id);
      const items = await Shipment.items(s.id);
      const onChain = await c.getShipment(sh.code);
      const sc = H.hashOf(H.shipmentPayload(sh, items));
      const statusMap = ['NONE', 'PENDING', 'ACCEPTED', 'REJECTED'];
      const okS = (await c.verifyShipmentHash(sh.code, sc)) && statusMap[Number(onChain.status)] === sh.status;
      push('SHIPMENT', sh.code, `Xuất hàng ${sh.code} · ${sh.from_code} → ${sh.to_code}`, okS, sc, onChain.dataHash, sh.tx_hash,
        okS ? '' : 'Phiếu xuất không khớp với Blockchain.');
      if (sh.status !== 'PENDING') {
        const rc = H.hashOf(H.receiptPayload(sh, items));
        const okR = onChain.receiptHash === rc;
        push('RECEIPT', sh.code, `${sh.status === 'ACCEPTED' ? 'Nhận hàng' : 'Từ chối'} ${sh.code} · ${sh.to_code}`, okR, rc, onChain.receiptHash, sh.receipt_tx_hash,
          okR ? '' : 'Thông tin nhận hàng không khớp với Blockchain.');
      }
    }
  }

  for (const e of await Event.forBatches(ids)) {
    if (e.type !== 'RECALLED' && e.type !== 'ADJUSTED') continue;
    const computed = H.hashOf(H.eventPayload(e));
    const stored = await c.getEventHash(e.event_code);
    const ok = await c.verifyEventHash(e.event_code, computed);
    push('EVENT', e.event_code, e.title, ok, computed, stored, e.tx_hash, ok ? '' : 'Sự kiện không khớp với Blockchain.');
  }

  const failed = checks.filter((x) => !x.ok).length;
  return { code: root.code, valid: failed === 0, total: checks.length, failed, checkedAt: new Date().toISOString(), checks };
}

module.exports = { trace, impact, verify, routeTo, publicEnt };
