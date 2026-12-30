const test = require('node:test');
const assert = require('node:assert');
const H = require('../services/hashService');
const { routeTo } = require('../services/traceService');
const { pool } = require('../config/db');

test.after(() => pool.end());

test('hash chuẩn hóa không phụ thuộc thứ tự khóa', () => {
  assert.equal(H.hashOf({ a: 1, b: [2, { c: 3, d: 4 }] }), H.hashOf({ b: [2, { d: 4, c: 3 }], a: 1 }));
  assert.notEqual(H.hashOf({ a: 1 }), H.hashOf({ a: 2 }));
});

test('số lượng quy đổi chính xác', () => {
  assert.equal(H.toUnits(0.1 + 0.2), 300);
  assert.equal(H.fromUnits(H.toUnits(12.345)), 12.345);
});

test('tìm đúng hành trình của lô qua trung gian', () => {
  const ships = [
    { id: 1, status: 'ACCEPTED', from_enterprise_id: 1, to_enterprise_id: 2, shipped_at: '2026-01-01T01:00Z', closed_at: '2026-01-01T02:00Z' },
    { id: 2, status: 'ACCEPTED', from_enterprise_id: 2, to_enterprise_id: 3, shipped_at: '2026-01-02T01:00Z', closed_at: '2026-01-02T02:00Z' },
    { id: 3, status: 'ACCEPTED', from_enterprise_id: 1, to_enterprise_id: 4, shipped_at: '2026-01-01T01:00Z', closed_at: '2026-01-01T02:00Z' },
    { id: 4, status: 'REJECTED', from_enterprise_id: 4, to_enterprise_id: 3, shipped_at: '2026-01-02T01:00Z', closed_at: '2026-01-02T03:00Z' },
  ];
  const legs = routeTo({ enterprise_id: 1 }, 3, '2026-01-03T00:00Z', ships);
  assert.deepEqual(legs.map((l) => l.id), [1, 2]);
});
