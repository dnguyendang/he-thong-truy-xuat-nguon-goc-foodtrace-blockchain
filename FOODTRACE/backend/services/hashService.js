const { ethers } = require('ethers');

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

const hashOf = (obj) => ethers.keccak256(ethers.toUtf8Bytes(canonical(obj)));
const toUnits = (q) => Math.round(Number(q) * 1000);
const fromUnits = (u) => Number(u) / 1000;
const iso = (d) => new Date(d).toISOString();
const unix = (d) => Math.floor(new Date(d).getTime() / 1000);

function batchPayload(b, inputs = []) {
  return {
    code: b.code,
    productName: b.product_name,
    enterprise: b.enterprise_code,
    kind: b.kind,
    quantity: toUnits(b.quantity),
    unit: b.unit,
    productionDate: b.production_date,
    expiryDate: b.expiry_date,
    location: b.location,
    note: b.note || '',
    createdAt: iso(b.created_at),
    inputs: inputs
      .map((i) => ({ batch: i.input_code, quantity: toUnits(i.quantity_used), supplier: i.supplier_code }))
      .sort((x, y) => x.batch.localeCompare(y.batch)),
  };
}

function shipmentPayload(s, items) {
  return {
    code: s.code,
    from: s.from_code,
    to: s.to_code,
    shippedAt: iso(s.shipped_at),
    vehicle: s.vehicle || '',
    note: s.note || '',
    items: items.map((i) => ({ batch: i.batch_code, quantity: toUnits(i.quantity) })).sort((x, y) => x.batch.localeCompare(y.batch)),
  };
}

function receiptPayload(s, items) {
  return {
    code: s.code,
    status: s.status,
    closedAt: iso(s.closed_at),
    receiptNote: s.receipt_note || '',
    items: items.map((i) => ({ batch: i.batch_code, received: toUnits(i.received_quantity || 0) })).sort((x, y) => x.batch.localeCompare(y.batch)),
  };
}

function eventPayload(e) {
  return {
    eventCode: e.event_code,
    batch: e.batch_code,
    type: e.type,
    description: e.description || '',
    payload: e.payload || {},
    occurredAt: iso(e.occurred_at),
  };
}

module.exports = { canonical, hashOf, toUnits, fromUnits, iso, unix, batchPayload, shipmentPayload, receiptPayload, eventPayload };
