const db = require('../config/db');
const { Enterprise, Product, Batch, Shipment, Inventory } = require('../models');
const chain = require('./chainService');
const H = require('./hashService');
const { AppError } = require('../middleware/errors');

const fmt = (q) => Number(q).toLocaleString('vi-VN', { maximumFractionDigits: 3 });

function qty(value, label = 'Số lượng') {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw new AppError(`${label} phải lớn hơn 0.`);
  if (n > 1e9) throw new AppError(`${label} quá lớn.`);
  return H.fromUnits(H.toUnits(n));
}

function dateOnly(value, label) {
  const s = String(value || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw new AppError(`${label} không hợp lệ.`);
  return s;
}

function localDate(d = new Date()) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function now(at) {
  // Làm tròn tới mili giây để hash ổn định
  return new Date(at ? new Date(at).getTime() : Date.now());
}

async function nextBatchCode(client, ent) {
  const rows = await db.many('SELECT code FROM batches WHERE enterprise_id = $1', [ent.id], client);
  const prefix = `${ent.code}-`;
  let n = rows.length + 1;
  const used = new Set(rows.map((r) => r.code));
  while (used.has(`${prefix}${String(n).padStart(3, '0')}`)) n++;
  return `${prefix}${String(n).padStart(3, '0')}`;
}

async function nextShipmentCode(client) {
  const r = await db.one('SELECT COALESCE(MAX(id),0)+1 AS n FROM shipments', [], client);
  return `PX${String(r.n).padStart(5, '0')}`;
}

async function addEvent(client, ev) {
  const seq = await db.one("SELECT nextval(pg_get_serial_sequence('batch_events','id')) AS id", [], client);
  const eventCode = ev.eventCode || `EV${String(seq.id).padStart(6, '0')}`;
  await client.query(
    `INSERT INTO batch_events (id, event_code, batch_id, enterprise_id, shipment_id, type, title, description, payload, occurred_at, data_hash, tx_hash)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [seq.id, eventCode, ev.batchId, ev.enterpriseId ?? null, ev.shipmentId ?? null, ev.type, ev.title, ev.description || '',
      JSON.stringify(ev.payload || {}), ev.at, ev.dataHash, ev.txHash || ''],
  );
  return seq.id;
}

// Lô bị ảnh hưởng nếu chính nó hoặc bất kỳ lô nguyên liệu tổ tiên nào bị thu hồi.
async function recallSources(batchId, client = db.pool) {
  return db.many(
    `WITH RECURSIVE anc(id) AS (
       SELECT $1::int
       UNION
       SELECT bi.input_batch_id FROM batch_inputs bi JOIN anc ON bi.output_batch_id = anc.id
     )
     SELECT b.id, b.code, b.product_name, b.recall_reason, b.recalled_at
     FROM anc JOIN batches b ON b.id = anc.id WHERE b.is_recalled`, [batchId], client);
}

async function assertUsable(batch, client, at) {
  const sources = await recallSources(batch.id, client);
  if (sources.length) throw new AppError(`Lô ${batch.code} đang bị thu hồi (nguồn: ${sources.map((s) => s.code).join(', ')}).`);
  if (batch.expiry_date < localDate(at)) throw new AppError(`Lô ${batch.code} đã hết hạn sử dụng.`);
}

async function loadEnterprise(id, client) {
  const ent = await Enterprise.byId(id, client);
  if (!ent) throw new AppError('Không tìm thấy doanh nghiệp.', 404);
  if (!ent.is_active) throw new AppError('Doanh nghiệp đang bị khóa.', 403);
  return ent;
}

async function prepareBatch(client, ent, input, kind, at) {
  const product = await Product.byId(Number(input.productId), client);
  if (!product || !product.is_active) throw new AppError('Vui lòng chọn sản phẩm hợp lệ.');
  const quantity = qty(input.quantity);
  const productionDate = dateOnly(input.productionDate || localDate(at), 'Ngày sản xuất');
  if (productionDate > localDate(at)) throw new AppError('Ngày sản xuất không được ở tương lai.');
  const expiryDate = dateOnly(input.expiryDate || addDays(productionDate, product.shelf_life_days), 'Hạn sử dụng');
  if (expiryDate < productionDate) throw new AppError('Hạn sử dụng phải sau ngày sản xuất.');
  let code = String(input.code || '').trim().toUpperCase();
  if (code) {
    if (!/^[A-Z0-9_-]{2,30}$/.test(code)) throw new AppError('Mã lô chỉ gồm chữ không dấu, số, dấu - hoặc _.');
    if (await Batch.byCode(code, client)) throw new AppError(`Mã lô ${code} đã tồn tại.`, 409);
  } else {
    code = await nextBatchCode(client, ent);
  }
  return {
    code,
    product_id: product.id,
    product_name: product.name,
    enterprise_id: ent.id,
    enterprise_code: ent.code,
    kind,
    quantity,
    unit: product.unit,
    production_date: productionDate,
    expiry_date: expiryDate,
    location: String(input.location || ent.address).trim().slice(0, 300),
    note: String(input.note || '').trim().slice(0, 1000),
    image_url: String(input.imageUrl || ''),
    created_at: at,
  };
}

async function insertBatch(client, b, dataHash) {
  const row = await db.one(
    `INSERT INTO batches (code, product_id, product_name, enterprise_id, kind, quantity, unit, production_date, expiry_date, location, note, image_url, created_at, data_hash)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
    [b.code, b.product_id, b.product_name, b.enterprise_id, b.kind, b.quantity, b.unit, b.production_date, b.expiry_date,
      b.location, b.note, b.image_url, b.created_at, dataHash], client);
  await Inventory.add(b.enterprise_id, row.id, b.quantity, client);
  return row.id;
}

async function createProduction(enterpriseId, input, opts = {}) {
  return db.write(async (client) => {
    const ent = await loadEnterprise(enterpriseId, client);
    if (!ent.can_produce) throw new AppError('Chỉ đơn vị sản xuất nguyên liệu ban đầu mới được khai báo sản xuất.', 403);
    const at = now(opts.at);
    const b = await prepareBatch(client, ent, input, 'PRODUCTION', at);
    const dataHash = H.hashOf(H.batchPayload(b, []));
    const id = await insertBatch(client, b, dataHash);
    const evId = await addEvent(client, {
      batchId: id, enterpriseId: ent.id, type: 'PRODUCED', at, dataHash,
      title: `${ent.name} sản xuất ${b.product_name}`,
      description: `Khai báo lô ${b.code}: ${fmt(b.quantity)} ${b.unit} tại ${b.location}.`,
      payload: { quantity: b.quantity, unit: b.unit },
    });
    const tx = await chain.record(client, {
      walletIndex: ent.wallet_index, enterpriseId: ent.id, method: 'createProductionBatch',
      args: [b.code, H.toUnits(b.quantity), dataHash, H.unix(at)], refCode: b.code, dataHash, at,
    });
    await client.query('UPDATE batches SET tx_hash=$1 WHERE id=$2', [tx.txHash, id]);
    await client.query('UPDATE batch_events SET tx_hash=$1 WHERE id=$2', [tx.txHash, evId]);
    return Batch.byId(id, client);
  });
}

// Đơn vị đã cung cấp lô cho doanh nghiệp: bên gửi của lần nhận gần nhất, hoặc chính nhà sản xuất.
async function supplierOf(client, batch, enterpriseId) {
  const s = await db.one(
    `SELECT s.from_enterprise_id FROM shipments s JOIN shipment_items si ON si.shipment_id = s.id
     WHERE si.batch_id=$1 AND s.to_enterprise_id=$2 AND s.status='ACCEPTED' ORDER BY s.closed_at DESC, s.id DESC LIMIT 1`,
    [batch.id, enterpriseId], client);
  return s ? s.from_enterprise_id : batch.enterprise_id;
}

function mergeItems(list, key = 'batchId') {
  if (!Array.isArray(list) || !list.length) throw new AppError('Vui lòng chọn ít nhất một lô hàng.');
  const map = new Map();
  for (const it of list) {
    const id = Number(it[key]);
    if (!id) throw new AppError('Lô hàng không hợp lệ.');
    map.set(id, H.fromUnits(H.toUnits((map.get(id) || 0) + qty(it.quantity))));
  }
  return [...map].map(([batchId, quantity]) => ({ batchId, quantity }));
}

async function createProcessed(enterpriseId, input, opts = {}) {
  return db.write(async (client) => {
    const ent = await loadEnterprise(enterpriseId, client);
    if (ent.type === 'SCHOOL') throw new AppError('Trường học là đơn vị tiếp nhận cuối, không tạo lô chế biến.', 403);
    const at = now(opts.at);
    const b = await prepareBatch(client, ent, input, 'PROCESSED', at);
    const items = mergeItems(input.inputs);
    const inputs = [];
    for (const it of items) {
      const src = await Batch.byId(it.batchId, client);
      if (!src) throw new AppError('Lô nguyên liệu không tồn tại.', 404);
      const stock = await Inventory.get(ent.id, src.id, client);
      if (stock <= 0) throw new AppError(`Lô ${src.code} không có trong kho (chưa nhận hoặc đã dùng hết).`);
      if (H.toUnits(it.quantity) > H.toUnits(stock)) {
        throw new AppError(`Lô ${src.code} chỉ còn ${fmt(stock)} ${src.unit} trong kho.`);
      }
      await assertUsable(src, client, at);
      if (src.production_date > b.production_date) throw new AppError(`Ngày chế biến không thể trước ngày sản xuất của lô ${src.code}.`);
      const supplier = await Enterprise.byId(await supplierOf(client, src, ent.id), client);
      inputs.push({ input_batch_id: src.id, input_code: src.code, quantity_used: it.quantity, supplier_id: supplier.id, supplier_code: supplier.code, src });
    }
    const dataHash = H.hashOf(H.batchPayload(b, inputs));
    const id = await insertBatch(client, b, dataHash);
    for (const i of inputs) {
      await client.query('INSERT INTO batch_inputs (output_batch_id, input_batch_id, quantity_used, supplier_id) VALUES ($1,$2,$3,$4)',
        [id, i.input_batch_id, i.quantity_used, i.supplier_id]);
      await Inventory.sub(ent.id, i.input_batch_id, i.quantity_used, client);
    }
    const evId = await addEvent(client, {
      batchId: id, enterpriseId: ent.id, type: 'CREATED', at, dataHash,
      title: `${ent.name} chế biến ${b.product_name}`,
      description: `Tạo lô ${b.code} (${fmt(b.quantity)} ${b.unit}) từ ${inputs.map((i) => `${i.input_code} (${fmt(i.quantity_used)} ${i.src.unit})`).join(', ')}.`,
      payload: { inputs: inputs.map((i) => ({ code: i.input_code, quantity: i.quantity_used })) },
    });
    const tx = await chain.record(client, {
      walletIndex: ent.wallet_index, enterpriseId: ent.id, method: 'createProcessedBatch',
      args: [b.code, H.toUnits(b.quantity), inputs.map((i) => i.input_code), inputs.map((i) => H.toUnits(i.quantity_used)), dataHash, H.unix(at)],
      refCode: b.code, dataHash, at,
    });
    await client.query('UPDATE batches SET tx_hash=$1 WHERE id=$2', [tx.txHash, id]);
    await client.query('UPDATE batch_events SET tx_hash=$1 WHERE id=$2', [tx.txHash, evId]);
    return Batch.byId(id, client);
  });
}

async function createShipment(enterpriseId, input, opts = {}) {
  return db.write(async (client) => {
    const from = await loadEnterprise(enterpriseId, client);
    if (from.type === 'SCHOOL') throw new AppError('Trường học không thực hiện xuất hàng.', 403);
    const to = await Enterprise.byId(Number(input.toEnterpriseId), client);
    if (!to || !to.is_active) throw new AppError('Vui lòng chọn doanh nghiệp nhận hợp lệ.');
    if (to.id === from.id) throw new AppError('Không thể xuất hàng cho chính mình.');
    let at = now(opts.at);
    if (!opts.at && input.shippedDate) {
      const d = dateOnly(input.shippedDate, 'Ngày xuất');
      const today = localDate(at);
      if (d > today) throw new AppError('Ngày xuất không được ở tương lai.');
      if (d < today) at = new Date(`${d}T12:00:00`);
    }
    const items = [];
    for (const it of mergeItems(input.items)) {
      const batch = await Batch.byId(it.batchId, client);
      if (!batch) throw new AppError('Lô hàng không tồn tại.', 404);
      const stock = await Inventory.get(from.id, batch.id, client);
      if (H.toUnits(it.quantity) > H.toUnits(stock)) throw new AppError(`Lô ${batch.code} chỉ còn ${fmt(stock)} ${batch.unit} trong kho.`);
      await assertUsable(batch, client, at);
      if (at < new Date(batch.created_at)) throw new AppError(`Ngày xuất không thể trước thời điểm tạo lô ${batch.code}.`);
      items.push({ batch, batch_code: batch.code, quantity: it.quantity });
    }
    const s = {
      code: await nextShipmentCode(client),
      from_code: from.code,
      to_code: to.code,
      shipped_at: at,
      vehicle: String(input.vehicle || '').trim().slice(0, 150),
      note: String(input.note || '').trim().slice(0, 1000),
    };
    const dataHash = H.hashOf(H.shipmentPayload(s, items));
    const row = await db.one(
      `INSERT INTO shipments (code, from_enterprise_id, to_enterprise_id, shipped_at, vehicle, note, data_hash)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [s.code, from.id, to.id, at, s.vehicle, s.note, dataHash], client);
    const evIds = [];
    for (const it of items) {
      await client.query('INSERT INTO shipment_items (shipment_id, batch_id, quantity) VALUES ($1,$2,$3)', [row.id, it.batch.id, it.quantity]);
      await Inventory.sub(from.id, it.batch.id, it.quantity, client);
      evIds.push(await addEvent(client, {
        batchId: it.batch.id, enterpriseId: from.id, shipmentId: row.id, type: 'SHIPPED', at, dataHash,
        title: `${from.name} xuất hàng cho ${to.name}`,
        description: `Phiếu ${s.code}: ${fmt(it.quantity)} ${it.batch.unit} ${it.batch.product_name}${s.vehicle ? ` · ${s.vehicle}` : ''}.`,
        payload: { shipment: s.code, quantity: it.quantity, to: to.code },
      }));
    }
    const tx = await chain.record(client, {
      walletIndex: from.wallet_index, enterpriseId: from.id, method: 'recordShipment',
      args: [s.code, to.wallet_address, items.map((i) => i.batch_code), items.map((i) => H.toUnits(i.quantity)), dataHash, H.unix(at)],
      refCode: s.code, dataHash, at,
    });
    await client.query('UPDATE shipments SET tx_hash=$1 WHERE id=$2', [tx.txHash, row.id]);
    await client.query('UPDATE batch_events SET tx_hash=$1 WHERE id = ANY($2)', [tx.txHash, evIds]);
    return (await Shipment.list('WHERE s.id=$1', [row.id], client))[0];
  });
}

async function closeShipment(enterpriseId, shipmentId, accept, input = {}, opts = {}) {
  return db.write(async (client) => {
    const ent = await loadEnterprise(enterpriseId, client);
    const s = await Shipment.byId(Number(shipmentId), client);
    if (!s) throw new AppError('Không tìm thấy phiếu xuất.', 404);
    if (s.to_enterprise_id !== ent.id) throw new AppError('Bạn không phải bên nhận của phiếu này.', 403);
    if (s.status !== 'PENDING') throw new AppError('Phiếu này đã được xử lý trước đó.', 409);
    const at = now(opts.at);
    const items = await Shipment.items(s.id, client);
    const note = String(input.note || '').trim().slice(0, 1000);
    let discrepancy = false;

    if (accept) {
      const given = new Map((input.items || []).map((i) => [Number(i.id), i.receivedQuantity]));
      for (const it of items) {
        const batch = await Batch.byId(it.batch_id, client);
        const sources = await recallSources(batch.id, client);
        if (sources.length) throw new AppError(`Lô ${batch.code} đang bị thu hồi, vui lòng từ chối nhận hàng.`);
        const r = given.has(it.id) ? qty(given.get(it.id), 'Số lượng thực nhận') : it.quantity;
        if (H.toUnits(r) > H.toUnits(it.quantity)) throw new AppError(`Số lượng thực nhận lô ${it.batch_code} vượt số lượng xuất.`);
        if (H.toUnits(r) < H.toUnits(it.quantity)) discrepancy = true;
        it.received_quantity = r;
      }
      if (discrepancy && !note) throw new AppError('Vui lòng nhập biên bản chênh lệch khi nhận thiếu hàng.');
    } else {
      if (!note) throw new AppError('Vui lòng nhập lý do từ chối.');
      items.forEach((it) => { it.received_quantity = 0; });
    }

    const closed = { ...s, status: accept ? 'ACCEPTED' : 'REJECTED', closed_at: at, receipt_note: note };
    const receiptHash = H.hashOf(H.receiptPayload(closed, items));
    await client.query('UPDATE shipments SET status=$1, closed_at=$2, receipt_note=$3, has_discrepancy=$4, receipt_hash=$5 WHERE id=$6',
      [closed.status, at, note, discrepancy, receiptHash, s.id]);

    const evIds = [];
    for (const it of items) {
      await client.query('UPDATE shipment_items SET received_quantity=$1 WHERE id=$2', [it.received_quantity, it.id]);
      if (accept) await Inventory.add(ent.id, it.batch_id, it.received_quantity, client);
      else await Inventory.add(s.from_enterprise_id, it.batch_id, it.quantity, client);
      const short = accept && H.toUnits(it.received_quantity) < H.toUnits(it.quantity);
      evIds.push(await addEvent(client, {
        batchId: it.batch_id, enterpriseId: ent.id, shipmentId: s.id, type: accept ? 'RECEIVED' : 'REJECTED', at, dataHash: receiptHash,
        title: accept ? `${ent.name} nhận hàng từ ${s.from_name}` : `${ent.name} từ chối nhận hàng từ ${s.from_name}`,
        description: accept
          ? `Phiếu ${s.code}: thực nhận ${fmt(it.received_quantity)}/${fmt(it.quantity)} ${it.unit}.${short ? ` Chênh lệch: ${note}` : ''}`
          : `Phiếu ${s.code}: ${note}`,
        payload: { shipment: s.code, received: it.received_quantity, shipped: it.quantity, discrepancy: short },
      }));
    }

    const tx = await chain.record(client, {
      walletIndex: ent.wallet_index, enterpriseId: ent.id,
      method: accept ? 'confirmReceipt' : 'rejectShipment',
      args: accept
        ? [s.code, items.map((i) => H.toUnits(i.received_quantity)), receiptHash, H.unix(at)]
        : [s.code, receiptHash, H.unix(at)],
      refCode: s.code, dataHash: receiptHash, at,
    });
    await client.query('UPDATE shipments SET receipt_tx_hash=$1 WHERE id=$2', [tx.txHash, s.id]);
    await client.query('UPDATE batch_events SET tx_hash=$1 WHERE id = ANY($2)', [tx.txHash, evIds]);
    return (await Shipment.list('WHERE s.id=$1', [s.id], client))[0];
  });
}

async function recordBatchNote(user, batchId, type, input, opts = {}) {
  return db.write(async (client) => {
    const batch = await Batch.byId(Number(batchId), client);
    if (!batch) throw new AppError('Không tìm thấy lô hàng.', 404);
    const isAdmin = user.role === 'ADMIN';
    const isOwner = user.enterprise_id === batch.enterprise_id;
    if (type === 'RECALLED' && !isAdmin && !isOwner) throw new AppError('Chỉ đơn vị tạo lô hoặc quản trị viên được thu hồi.', 403);
    if (type === 'ADJUSTED' && !isOwner) throw new AppError('Chỉ đơn vị tạo lô được điều chỉnh.', 403);
    if (type === 'RECALLED' && batch.is_recalled) throw new AppError('Lô hàng đã bị thu hồi.', 409);
    const description = String(input.reason || input.description || '').trim().slice(0, 1000);
    if (!description) throw new AppError('Vui lòng nhập nội dung.');

    const ent = isOwner ? await loadEnterprise(batch.enterprise_id, client) : null;
    const at = now(opts.at);
    const seq = await db.one("SELECT nextval(pg_get_serial_sequence('batch_events','id')) AS id", [], client);
    const eventCode = `EV${String(seq.id).padStart(6, '0')}`;
    const payload = type === 'ADJUSTED'
      ? { field: String(input.field || 'Khác').slice(0, 100), newValue: String(input.newValue || '').trim().slice(0, 300) }
      : { by: isOwner ? ent.code : 'ADMIN' };
    if (type === 'ADJUSTED' && !payload.newValue) throw new AppError('Vui lòng nhập giá trị điều chỉnh.');
    const dataHash = H.hashOf(H.eventPayload({ event_code: eventCode, batch_code: batch.code, type, description, payload, occurred_at: at }));
    const actor = isOwner ? ent.name : 'Quản trị viên';
    const title = type === 'RECALLED' ? `${actor} thu hồi lô ${batch.code}` : `${actor} điều chỉnh thông tin lô ${batch.code}`;
    await client.query(
      `INSERT INTO batch_events (id, event_code, batch_id, enterprise_id, type, title, description, payload, occurred_at, data_hash)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [seq.id, eventCode, batch.id, ent?.id ?? null, type, title, description, JSON.stringify(payload), at, dataHash]);
    if (type === 'RECALLED') {
      await client.query('UPDATE batches SET is_recalled=TRUE, recall_reason=$1, recalled_at=$2 WHERE id=$3', [description, at, batch.id]);
    }
    const tx = await chain.record(client, {
      walletIndex: ent ? ent.wallet_index : 0, enterpriseId: ent?.id ?? null,
      method: type === 'RECALLED' ? 'recallBatch' : 'recordAdjustment',
      args: [eventCode, batch.code, dataHash, H.unix(at)], refCode: batch.code, dataHash, at,
    });
    await client.query('UPDATE batch_events SET tx_hash=$1 WHERE id=$2', [tx.txHash, seq.id]);
    return Batch.byId(batch.id, client);
  });
}

// Trạng thái hiển thị của lô (và QR)
async function batchStatus(batch, client = db.pool) {
  const sources = await recallSources(batch.id, client);
  const ships = await Shipment.forBatch(batch.id, client);
  let status = 'IN_STOCK';
  if (sources.length) status = 'RECALLED';
  else if (ships.some((s) => s.status === 'PENDING')) status = 'IN_TRANSIT';
  else if (ships.some((s) => s.status === 'ACCEPTED')) status = 'RECEIVED';
  return { status, recallSources: sources, expired: batch.expiry_date < localDate() };
}

async function withStatus(list) {
  const out = [];
  for (const b of list) out.push({ ...b, ...(await batchStatus(b)) });
  return out;
}

module.exports = {
  createProduction, createProcessed, createShipment, closeShipment, recordBatchNote,
  recallSources, batchStatus, withStatus, localDate, addDays, supplierOf,
};
