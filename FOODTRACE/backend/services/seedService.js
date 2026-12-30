const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const config = require('../config');
const db = require('../config/db');
const { Enterprise, Product } = require('../models');
const admin = require('./adminService');
const supply = require('./supplyService');

const DEMO_PASSWORD = '123456';

function at(daysAgo, hour = 8, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  if (daysAgo === 0 && new Date().getHours() < 9) {
    // Giữ đúng thứ tự các sự kiện trong ngày khi khởi động sớm
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const span = Math.max(Date.now() - start.getTime() - 1000, 1000);
    return new Date(start.getTime() + Math.floor((span * (hour * 60 + minute)) / 600));
  }
  return d;
}

async function initSchema() {
  await db.query(fs.readFileSync(path.join(config.ROOT, 'database', 'schema.sql'), 'utf8'));
}

async function seedIfEmpty() {
  const { n } = await db.one('SELECT COUNT(*)::int AS n FROM users');
  if (n > 0) return false;
  console.log('Tạo dữ liệu mẫu và ghi lên Blockchain...');
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await db.write(async (client) => {
    await client.query(fs.readFileSync(path.join(config.ROOT, 'database', 'seed.sql'), 'utf8'));
    await client.query("INSERT INTO users (username,password_hash,full_name,role) VALUES ('admin',$1,'Quản trị viên','ADMIN')", [hash]);
    for (const e of await Enterprise.all(client)) {
      await client.query("INSERT INTO users (username,password_hash,full_name,role,enterprise_id) VALUES ($1,$2,$3,'ENTERPRISE',$4)",
        [e.code.toLowerCase(), hash, e.name, e.id]);
      await admin.registerOnChain(client, e, at(13, 8));
    }
  });

  const E = Object.fromEntries((await Enterprise.all()).map((e) => [e.code, e]));
  const P = Object.fromEntries((await Product.all()).map((p) => [p.code, p]));
  const today = supply.localDate();
  const exp = (d) => supply.addDays(today, d);

  const produce = (ent, code, prod, quantity, when, expiry, note = '') => supply.createProduction(E[ent].id, {
    code, productId: P[prod].id, quantity, productionDate: supply.localDate(when), expiryDate: exp(expiry), note,
  }, { at: when });

  const process_ = (ent, code, prod, quantity, inputs, when, expiry, note = '') => supply.createProcessed(E[ent].id, {
    code, productId: P[prod].id, quantity, productionDate: supply.localDate(when), expiryDate: exp(expiry), note,
    inputs: inputs.map(([b, q]) => ({ batchId: b.id, quantity: q })),
  }, { at: when });

  const ship = async (from, to, items, when, received, vehicle = 'Xe tải lạnh', opts = {}) => {
    const s = await supply.createShipment(E[from].id, {
      toEnterpriseId: E[to].id, vehicle, note: opts.note || '',
      items: items.map(([b, q]) => ({ batchId: b.id, quantity: q })),
    }, { at: when });
    if (!received) return s;
    const body = opts.received
      ? { note: opts.receiptNote, items: s.items.map((it, i) => ({ id: it.id, receivedQuantity: opts.received[i] })) }
      : {};
    return supply.closeShipment(E[to].id, s.id, true, body, { at: received });
  };

  // Nguyên liệu ban đầu
  const mam = await produce('A6', 'A601', 'SP05', 500, at(12, 7), 300, 'Nước mắm cá cơm ủ chượp 12 tháng, độ đạm 40N.');
  const gao = await produce('A7', 'A701', 'SP07', 1000, at(10, 7), 150, 'Gạo Bắc thơm số 7.');
  const lon = await produce('A2', 'A222', 'SP02', 400, at(6, 6), 8, 'Lợn đã tiêm phòng đầy đủ, có giấy kiểm dịch.');
  await ship('A2', 'A3', [[lon, 300]], at(6, 9), at(6, 11), 'Xe chuyên dụng 89C-123.45');
  await ship('A6', 'A5', [[mam, 100]], at(6, 8), at(6, 14), 'Xe tải 15C-456.78');
  await ship('A7', 'B1', [[gao, 300]], at(5, 8), at(5, 11), 'Xe tải 99C-222.33');

  // Sơ chế thịt
  const thit = await process_('A3', 'A333', 'SP03', 200, [[lon, 280]], at(5, 7), 6, 'Sơ chế, kiểm tra vệ sinh thú y, bảo quản 0-4°C.');
  await ship('A3', 'A5', [[thit, 80]], at(5, 9), at(5, 11), 'Xe lạnh 29C-555.66');
  await ship('A3', 'B1', [[thit, 60]], at(4, 8), at(4, 10), 'Xe lạnh 29C-555.66');

  // Giò lụa từ thịt + nước mắm
  const gio = await process_('A5', 'A501', 'SP06', 70, [[thit, 70], [mam, 3]], at(3, 7), 5, 'Giò lụa gói lá chuối, luộc chín.');
  await ship('A5', 'B1', [[gio, 30]], at(3, 13), at(3, 15), 'Xe lạnh 29H-111.22');

  // Cá đi qua nhà phân phối
  const ca = await produce('A4', 'A555', 'SP04', 200, at(3, 5), 5, 'Cá rô phi nuôi ao, thu hoạch buổi sáng.');
  await ship('A4', 'D1', [[ca, 120]], at(3, 7), at(3, 11), 'Xe lạnh 15C-888.99');
  await ship('D1', 'B1', [[ca, 50]], at(2, 7), at(2, 9), 'Xe lạnh 29C-777.00', { received: [49], receiptNote: 'Thiếu 1 kg do hao hụt đá bảo quản.' });

  // Rau
  const rau = await produce('A1', 'A111', 'SP01', 150, at(2, 6), 4, 'Rau VietGAP, không dư lượng thuốc bảo vệ thực vật.');
  const cachua = await produce('A1', 'A112', 'SP09', 80, at(2, 6, 30), 8, 'Cà chua nhà lưới.');
  await ship('A1', 'B1', [[rau, 100], [cachua, 30]], at(2, 9), at(2, 11), 'Xe tải 29C-333.44');

  // Suất ăn
  const suat1 = await process_('B1', 'B111', 'SP08', 200,
    [[rau, 20], [thit, 15], [ca, 16], [gio, 10], [gao, 24], [cachua, 8]], at(0, 5), 1,
    'Thực đơn: cơm trắng, cá sốt cà chua, thịt kho, giò lụa, rau cải luộc.');
  await ship('B1', 'C1', [[suat1, 200]], at(0, 7), at(0, 8), 'Xe chuyên chở suất ăn 29B-101.01');

  const suat2 = await process_('B1', 'B112', 'SP08', 150,
    [[rau, 15], [thit, 12], [gio, 8], [gao, 18], [cachua, 6]], at(0, 5, 30), 1,
    'Thực đơn: cơm trắng, thịt xào cà chua, giò lụa, canh rau cải.');
  await ship('B1', 'C2', [[suat2, 150]], at(0, 7, 30), null, 'Xe chuyên chở suất ăn 29B-202.02');

  // Một lô trứng để minh họa thêm
  await produce('A2', 'A223', 'SP10', 1000, at(1, 7), 20, 'Trứng gà ta.');

  console.log('Đã tạo dữ liệu mẫu.');
  return true;
}

module.exports = { initSchema, seedIfEmpty, DEMO_PASSWORD };
