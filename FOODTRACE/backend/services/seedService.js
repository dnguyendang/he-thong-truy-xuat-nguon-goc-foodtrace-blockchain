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
  const trung = await produce('A2', 'A223', 'SP10', 1000, at(1, 7), 20, 'Trứng gà ta.');

  await seedMore({ E, P, produce, process_, ship, trung, gao, rau, thit, ca, gio, mam, cachua });
  await seedLong({ E, produce, process_, ship });

  console.log('Đã tạo dữ liệu mẫu.');
  return true;
}

// Hai chuỗi cung ứng dài, nhiều mắt xích từ miền Nam, miền Trung ra tới Hà Nội
async function seedLong({ E, produce, process_, ship }) {
  // ===== Chuỗi 1: bún chả cá tra sốt tiêu, 12 mắt xích từ Cần Thơ ra Hà Nội =====
  const tieu = await produce('A21', 'A2101', 'SP35', 300, at(12, 6), 10, 'Hồ tiêu hái chín trên giàn.');
  await ship('A21', 'P7', [[tieu, 300]], at(12, 9), at(12, 10), 'Xe ba gác 81C-101.01');
  const tieuKho = await process_('P7', 'P701', 'SP36', 100, [[tieu, 290]], at(11, 7), 300, 'Phơi nắng 4 ngày, phân loại hạt.');
  await ship('P7', 'P8', [[tieuKho, 100]], at(10, 8), at(10, 11), 'Xe tải 81C-102.02');
  const tieuXay = await process_('P8', 'P801', 'SP37', 90, [[tieuKho, 95]], at(9, 8), 300, 'Xay tiêu, sàng lọc tạp chất.');
  await ship('P8', 'P5', [[tieuXay, 20]], at(8, 6), at(7, 9), 'Xe container 81C-103.03');
  const sotTieu = await process_('P5', 'P503', 'SP38', 150, [[tieuXay, 15]], at(6, 8), 170, 'Nấu sốt tiêu đen đóng hộp.');
  await ship('P5', 'D2', [[sotTieu, 60]], at(6, 13), at(6, 15), 'Xe tải 51C-104.04');

  const caTra = await produce('A12', 'A1203', 'SP39', 800, at(9, 4), 4, 'Cá tra thu hoạch từ ao nuôi.');
  await ship('A12', 'P4', [[caTra, 600]], at(9, 6), at(9, 9), 'Xe lạnh 69C-105.05');
  const phiLe = await process_('P4', 'P404', 'SP40', 250, [[caTra, 600]], at(8, 6), 170, 'Phi lê, cấp đông IQF.');
  await ship('P4', 'D2', [[phiLe, 120]], at(7, 7), at(7, 11), 'Xe lạnh 65C-106.06');
  const chaCa = await process_('D2', 'D201', 'SP41', 80, [[phiLe, 100]], at(6, 6), 9, 'Xay, quết và chiên chả cá tra.');

  const gaoMn = await produce('A13', 'A1302', 'SP22', 1000, at(12, 7, 30), 170, 'Gạo ST25 dùng xay bột.');
  await ship('A13', 'P9', [[gaoMn, 300]], at(11, 8), at(11, 12), 'Xe tải 83C-107.07');
  const bun = await process_('P9', 'P901', 'SP43', 200, [[gaoMn, 260]], at(10, 7), 170, 'Xay bột, làm bún, sấy khô.');
  await ship('P9', 'D2', [[bun, 100]], at(9, 8), at(9, 11), 'Xe tải 65C-108.08');

  const cachuaMn = await produce('A16', 'A1602', 'SP09', 200, at(6, 6), 10, 'Cà chua trồng xen vườn thanh long.');
  await ship('A16', 'D2', [[cachuaMn, 80]], at(6, 10), at(6, 14), 'Xe tải 86C-109.09');

  await ship('D2', 'D5', [[chaCa, 60], [bun, 80], [sotTieu, 40], [cachuaMn, 50]], at(5, 8), at(4, 10), 'Xe container lạnh 61C-110.10');
  await ship('D5', 'D6', [[chaCa, 50], [bun, 70], [sotTieu, 30], [cachuaMn, 40]], at(4, 14), at(3, 10), 'Xe container lạnh 43C-111.11');
  await ship('D6', 'D7', [[chaCa, 50], [bun, 70], [sotTieu, 30], [cachuaMn, 40]], at(3, 14), at(2, 10), 'Xe container lạnh 37C-112.12');
  await ship('D7', 'B1', [[chaCa, 40], [bun, 60], [sotTieu, 20], [cachuaMn, 30]], at(2, 14), at(1, 10), 'Xe lạnh 35C-113.13');

  const b116 = await process_('B1', 'B116', 'SP08', 250,
    [[bun, 40], [chaCa, 30], [sotTieu, 8], [cachuaMn, 15]], at(0, 5, 15), 1,
    'Thực đơn: bún cá tra, chả cá sốt tiêu, canh cà chua.');
  await ship('B1', 'C8', [[b116, 250]], at(0, 7, 10), at(0, 8, 5), 'Xe chuyên chở suất ăn 29B-107.07');

  // ===== Chuỗi 2: mì xào thập cẩm, từ ba vùng hội tụ về Hà Nội =====
  const botMi = await produce('A7', 'A703', 'SP31', 600, at(11, 8), 170, 'Bột mì đa dụng đạt chuẩn.');
  await ship('A7', 'P9', [[botMi, 200]], at(10, 7), at(9, 10), 'Xe tải 34C-201.01');
  const trungMn = await produce('A14', 'A1402', 'SP10', 3000, at(9, 6), 20, 'Trứng gà công nghiệp.');
  await ship('A14', 'P9', [[trungMn, 1000]], at(9, 8), at(9, 12), 'Xe lạnh 60C-202.02');
  const mi = await process_('P9', 'P902', 'SP42', 180, [[botMi, 120], [trungMn, 600]], at(8, 6), 3, 'Cán, cắt mì tươi.');
  await ship('P9', 'D2', [[mi, 120]], at(8, 10), at(8, 13), 'Xe lạnh 65C-203.03');

  const lonDn = await produce('A14', 'A1403', 'SP02', 300, at(8, 5), 8, 'Lợn thịt xuất chuồng.');
  await ship('A14', 'P5', [[lonDn, 300]], at(8, 8), at(8, 11), 'Xe chuyên dụng 60C-204.04');
  const thitXay = await process_('P5', 'P504', 'SP03', 180, [[lonDn, 280]], at(7, 6), 6, 'Thịt xay nhuyễn đóng khay.');
  await ship('P5', 'D2', [[thitXay, 60]], at(7, 13), at(7, 15), 'Xe lạnh 51C-205.05');

  const tomMn = await produce('A12', 'A1204', 'SP20', 300, at(8, 4), 5, 'Tôm sú loại 1.');
  await ship('A12', 'P4', [[tomMn, 250]], at(8, 7), at(8, 10), 'Xe lạnh 69C-206.06');
  const tomNon = await process_('P4', 'P405', 'SP21', 130, [[tomMn, 250]], at(7, 6), 170, 'Tôm nõn cấp đông.');
  await ship('P4', 'D2', [[tomNon, 50]], at(6, 7), at(6, 11), 'Xe lạnh 65C-207.07');

  const caRot = await produce('A10', 'A1003', 'SP17', 300, at(7, 6), 14, 'Cà rốt Đà Lạt loại 1.');
  const bapCai = await produce('A10', 'A1004', 'SP16', 400, at(7, 6, 30), 14, 'Bắp cải Đà Lạt.');
  await ship('A10', 'D2', [[caRot, 100], [bapCai, 100]], at(6, 5), at(6, 12), 'Xe lạnh 49C-208.08');

  await ship('D2', 'D3', [[mi, 100], [thitXay, 40], [tomNon, 30], [caRot, 40], [bapCai, 50]], at(5, 8), at(4, 10), 'Xe container lạnh 61C-209.09');
  await ship('D3', 'D6', [[mi, 90], [thitXay, 35], [tomNon, 25], [caRot, 35], [bapCai, 45]], at(4, 14), at(3, 10), 'Xe container lạnh 43C-210.10');
  await ship('D6', 'D7', [[mi, 90], [thitXay, 35], [tomNon, 25], [caRot, 35], [bapCai, 45]], at(3, 14), at(2, 10), 'Xe container lạnh 37C-211.11');
  await ship('D7', 'B4', [[mi, 50], [thitXay, 20], [tomNon, 15], [caRot, 20], [bapCai, 25]], at(2, 14), at(1, 10), 'Xe lạnh 35C-212.12');
  await ship('D7', 'B1', [[mi, 40], [thitXay, 15], [tomNon, 10], [caRot, 15], [bapCai, 20]], at(2, 15), at(1, 11), 'Xe lạnh 35C-213.13');

  const b403 = await process_('B4', 'B403', 'SP08', 200,
    [[mi, 45], [thitXay, 18], [tomNon, 12], [caRot, 15], [bapCai, 20]], at(0, 5), 1,
    'Thực đơn: mì xào thịt tôm, rau củ thập cẩm.');
  await ship('B4', 'C7', [[b403, 200]], at(0, 7), at(0, 7, 40), 'Xe chuyên chở suất ăn 15B-403.03');
  await process_('B1', 'B117', 'SP08', 150,
    [[mi, 35], [thitXay, 12], [tomNon, 8], [caRot, 10], [bapCai, 15]], at(0, 5, 30), 1,
    'Thực đơn: mì xào thịt tôm cho suất ăn chiều.');
}

async function seedMore({ E, produce, process_, ship, trung, gao, rau, thit, ca, gio, mam }) {
  const reject = async (from, to, items, when, closed, reason) => {
    const s = await ship(from, to, items, when, null, 'Xe tải');
    return supply.closeShipment(E[to].id, s.id, false, { note: reason }, { at: closed });
  };

  // ===== Miền Bắc: sữa, đậu phụ, gà =====
  const duong = await produce('A20', 'A2001', 'SP28', 800, at(12, 8), 300, 'Đường mía tinh luyện loại 1.');
  await ship('A20', 'P1', [[duong, 100]], at(11, 8), at(11, 13), 'Xe tải 36C-111.22');
  const sua = await produce('A8', 'A801', 'SP11', 1500, at(8, 5), 4, 'Sữa bò tươi vắt buổi sáng.');
  await ship('A8', 'P1', [[sua, 1200]], at(8, 7), at(8, 13), 'Xe bồn lạnh 26C-333.44');
  const suahop = await process_('P1', 'P101', 'SP12', 4000, [[sua, 720]], at(7, 7), 170, 'Sữa tươi tiệt trùng không đường.');
  const suachua = await process_('P1', 'P102', 'SP13', 3000, [[sua, 300], [duong, 25]], at(7, 9), 25, 'Sữa chua có đường.');
  await ship('P1', 'B1', [[suahop, 800], [suachua, 500]], at(6, 8), at(6, 10), 'Xe lạnh 29C-600.01');
  await ship('P1', 'D4', [[suahop, 1000], [suachua, 800]], at(6, 9), at(6, 11), 'Xe lạnh 29C-600.02');
  await ship('P1', 'B4', [[suahop, 600]], at(5, 8), at(5, 12), 'Xe lạnh 29C-600.03');

  const dau = await produce('A19', 'A1901', 'SP26', 600, at(11, 7), 150, 'Đậu nành hạt vàng.');
  await ship('A19', 'P2', [[dau, 200]], at(9, 7), at(9, 16), 'Xe tải 23C-222.11');
  const dauphu = await process_('P2', 'P201', 'SP27', 120, [[dau, 50]], at(1, 5), 3, 'Đậu phụ ép khuôn gỗ.');
  await ship('P2', 'B1', [[dauphu, 40]], at(1, 8), at(1, 9), 'Xe máy chở hàng');
  await ship('P2', 'D4', [[dauphu, 30]], at(1, 8, 30), at(1, 9, 30), 'Xe máy chở hàng');

  const ga = await produce('A9', 'A901', 'SP14', 300, at(4, 6), 6, 'Gà đồi Yên Thế.');
  await ship('A9', 'A3', [[ga, 200]], at(4, 8), at(4, 11), 'Xe chuyên dụng 98C-444.55');
  const thitga = await process_('A3', 'A334', 'SP15', 140, [[ga, 180]], at(3, 6), 5, 'Thịt gà làm sạch, ướp lạnh.');
  await ship('A3', 'B1', [[thitga, 50]], at(3, 9), at(3, 10), 'Xe lạnh 29C-555.66');
  await ship('A3', 'B4', [[thitga, 50]], at(3, 9, 30), at(3, 13), 'Xe lạnh 29C-555.67');

  // ===== Miền Nam: tôm, gạo, thịt, rau =====
  const tom = await produce('A12', 'A1201', 'SP20', 500, at(9, 5), 5, 'Tôm sú nuôi sinh thái.');
  await ship('A12', 'P4', [[tom, 400]], at(9, 7), at(9, 12), 'Xe lạnh 69C-100.20');
  const tomnon = await process_('P4', 'P401', 'SP21', 220, [[tom, 380]], at(8, 7), 170, 'Tôm bóc nõn, cấp đông nhanh.');
  const canuc = await produce('A15', 'A1501', 'SP23', 400, at(6, 4), 5, 'Cá nục đánh bắt trong đêm.');
  const mampt = await produce('A15', 'A1502', 'SP05', 400, at(12, 9), 300, 'Nước mắm Phan Thiết.');
  await ship('A15', 'P4', [[canuc, 250]], at(6, 6), at(6, 14), 'Xe lạnh 86C-200.30');
  await ship('A15', 'P5', [[mampt, 80]], at(8, 8), at(8, 13), 'Xe tải 86C-200.31');
  const chaca = await process_('P4', 'P402', 'SP24', 150, [[canuc, 200]], at(5, 7), 9, 'Chả cá nục chiên vàng.');

  const st25 = await produce('A13', 'A1301', 'SP22', 2000, at(12, 7), 170, 'Gạo ST25 vụ Đông Xuân.');
  const bapcai = await produce('A10', 'A1001', 'SP16', 600, at(5, 6), 12, 'Bắp cải nhà kính.');
  const carot = await produce('A10', 'A1002', 'SP17', 500, at(5, 6, 30), 12, 'Cà rốt Đà Lạt.');
  const thanhlong = await produce('A16', 'A1601', 'SP25', 700, at(5, 7), 12, 'Thanh long ruột đỏ đạt chuẩn xuất khẩu.');
  await ship('A13', 'D2', [[st25, 1000]], at(10, 7), at(10, 14), 'Xe tải 83C-300.40');
  await ship('A10', 'D2', [[bapcai, 300], [carot, 250]], at(4, 5), at(4, 12), 'Xe lạnh 49C-400.50');
  await ship('A16', 'D2', [[thanhlong, 300]], at(4, 7), at(4, 11), 'Xe tải 86C-500.60');
  await ship('P4', 'D2', [[tomnon, 100], [chaca, 60]], at(4, 6), at(4, 11), 'Xe lạnh 65C-600.70');

  const londn = await produce('A14', 'A1401', 'SP02', 500, at(5, 6), 8, 'Lợn thịt Đồng Nai.');
  await ship('A14', 'P5', [[londn, 400]], at(5, 8), at(5, 11), 'Xe chuyên dụng 60C-700.80');
  const thitdn = await process_('P5', 'P501', 'SP03', 250, [[londn, 350]], at(4, 6), 6, 'Thịt lợn sơ chế tại Thủ Đức.');
  const chalu = await process_('P5', 'P502', 'SP29', 80, [[thitdn, 80], [mampt, 4]], at(3, 6), 6, 'Chả lụa hấp chín.');

  await ship('D2', 'B3', [[st25, 300], [bapcai, 80], [carot, 60], [thanhlong, 80], [tomnon, 40], [chaca, 30]], at(2, 7), at(2, 9), 'Xe lạnh 61C-800.90');
  await ship('P5', 'B3', [[thitdn, 60], [chalu, 30]], at(2, 8), at(2, 9, 30), 'Xe lạnh 51C-900.10');

  const b301 = await process_('B3', 'B301', 'SP08', 300,
    [[st25, 36], [bapcai, 25], [carot, 15], [tomnon, 18], [thitdn, 20], [chalu, 12]], at(0, 5), 1,
    'Thực đơn: cơm ST25, tôm rim, thịt kho cà rốt, chả lụa, canh bắp cải.');
  await ship('B3', 'C5', [[b301, 300]], at(0, 7), at(0, 8), 'Xe chuyên chở suất ăn 51B-303.03');
  const b302 = await process_('B3', 'B302', 'SP08', 250,
    [[st25, 30], [bapcai, 20], [carot, 12], [chaca, 15], [thitdn, 18]], at(0, 5, 20), 1,
    'Thực đơn: cơm ST25, chả cá sốt, thịt xào cà rốt, bắp cải luộc.');
  await ship('B3', 'C6', [[b302, 250]], at(0, 7, 10), at(0, 8, 10), 'Xe chuyên chở suất ăn 51B-304.04');
  const b303 = await process_('B3', 'B303', 'SP32', 300, [[thanhlong, 45]], at(0, 6), 2, 'Bữa phụ thanh long cắt miếng.');
  await ship('B3', 'C5', [[b303, 300]], at(0, 7, 20), null, 'Xe chuyên chở suất ăn 51B-305.05');

  // ===== Miền Trung =====
  const caphe = await produce('A11', 'A1101', 'SP18', 1000, at(12, 6), 300, 'Cà phê Robusta hái chín.');
  await ship('A11', 'P3', [[caphe, 600]], at(10, 6), at(10, 12), 'Xe tải 47C-120.30');
  const caphexay = await process_('P3', 'P301', 'SP19', 800, [[caphe, 500]], at(9, 8), 170, 'Rang vừa, xay phin.');
  await ship('P3', 'D4', [[caphexay, 200]], at(8, 6), at(7, 10), 'Xe container 79C-130.40');
  await ship('P3', 'D3', [[caphexay, 150]], at(8, 7), at(8, 17), 'Xe tải 79C-130.41');

  const rauqn = await produce('A17', 'A1701', 'SP34', 300, at(2, 5), 4, 'Rau muống sạch.');
  const cachuaqn = await produce('A17', 'A1702', 'SP09', 200, at(3, 6), 9, 'Cà chua Quảng Nam.');
  const gaqn = await produce('A18', 'A1801', 'SP14', 250, at(3, 5), 6, 'Gà ta Quảng Ngãi.');
  const trungqn = await produce('A18', 'A1802', 'SP10', 2000, at(3, 6), 18, 'Trứng gà ta.');
  await ship('A17', 'D3', [[rauqn, 150], [cachuaqn, 100]], at(2, 7), at(2, 8), 'Xe tải 92C-140.50');
  await ship('A18', 'D3', [[gaqn, 150], [trungqn, 1200]], at(2, 6), at(2, 10), 'Xe lạnh 76C-150.60');
  await ship('D2', 'D3', [[st25, 400], [tomnon, 30], [chaca, 20]], at(3, 6), at(2, 6), 'Xe lạnh 61C-800.91');
  await ship('P5', 'D3', [[chalu, 30]], at(3, 8), at(2, 7), 'Xe lạnh 51C-900.11');

  const thitgamt = await process_('D3', 'D301', 'SP15', 90, [[gaqn, 120]], at(1, 6), 5, 'Gà sơ chế tại kho miền Trung.');
  await ship('D3', 'B2', [[st25, 200], [rauqn, 80], [cachuaqn, 50], [thitgamt, 60], [trungqn, 600], [tomnon, 20]], at(1, 8), at(1, 9), 'Xe lạnh 43C-160.70');

  const botmi = await produce('A7', 'A702', 'SP31', 500, at(11, 9), 170, 'Bột mì đa dụng đã kiểm định chất lượng.');
  await ship('A7', 'P6', [[botmi, 150]], at(9, 6), at(8, 9), 'Xe tải 34C-170.80');
  await ship('D3', 'P6', [[chalu, 20], [cachuaqn, 20], [trungqn, 300]], at(1, 7), at(1, 8), 'Xe lạnh 43C-160.71');
  const banhmi = await process_('P6', 'P601', 'SP30', 400, [[botmi, 30], [chalu, 12], [cachuaqn, 10], [trungqn, 200]], at(0, 4, 30), 1, 'Bánh mì chả lụa, trứng ốp la.');
  await ship('P6', 'B2', [[banhmi, 200]], at(0, 5, 30), at(0, 6, 15), 'Xe bán tải 92C-180.90');
  await ship('P6', 'C4', [[banhmi, 150]], at(0, 5, 40), at(0, 8, 20), 'Xe bán tải 92C-180.91');

  const b201 = await process_('B2', 'B201', 'SP08', 220,
    [[st25, 26], [rauqn, 22], [cachuaqn, 10], [thitgamt, 25], [tomnon, 10]], at(0, 5, 10), 1,
    'Thực đơn: cơm, gà kho gừng, tôm xào cà chua, rau muống luộc.');
  await ship('B2', 'C3', [[b201, 220]], at(0, 7), at(0, 7, 40), 'Xe chuyên chở suất ăn 43B-201.01');
  const b202 = await process_('B2', 'B202', 'SP32', 200, [[banhmi, 200]], at(0, 6, 30), 1, 'Bữa sáng bánh mì cho học sinh.');
  await ship('B2', 'C3', [[b202, 200]], at(0, 7, 5), at(0, 7, 45), 'Xe chuyên chở suất ăn 43B-201.02');
  const b203 = await process_('B2', 'B203', 'SP08', 150,
    [[st25, 18], [rauqn, 15], [trungqn, 300], [cachuaqn, 8]], at(0, 5, 40), 1,
    'Thực đơn: cơm, trứng chiên cà chua, rau muống xào.');
  await ship('B2', 'C4', [[b203, 150]], at(0, 6, 30), at(0, 8, 40), 'Xe chuyên chở suất ăn 43B-201.03');

  // ===== Hà Nội và Hải Phòng mở rộng =====
  await ship('D2', 'D1', [[bapcai, 100], [carot, 80], [thanhlong, 100], [tomnon, 25]], at(3, 7), at(1, 10), 'Xe container lạnh 61C-800.92');
  await ship('D1', 'B1', [[bapcai, 40], [carot, 30], [thanhlong, 50], [tomnon, 15]], at(1, 13), at(1, 14), 'Xe lạnh 99C-777.01');
  await ship('A2', 'B1', [[trung, 500]], at(1, 9), at(1, 11), 'Xe tải 89C-123.46');

  const b113 = await process_('B1', 'B113', 'SP08', 180,
    [[gao, 22], [thitga, 20], [dauphu, 15], [bapcai, 15], [carot, 10], [trung, 180]], at(0, 5, 45), 1,
    'Thực đơn: cơm, gà rang, đậu phụ sốt, trứng luộc, canh bắp cải cà rốt.');
  await ship('B1', 'C8', [[b113, 180]], at(0, 7, 15), at(0, 8), 'Xe chuyên chở suất ăn 29B-103.03');
  const b114 = await process_('B1', 'B114', 'SP32', 380, [[suahop, 380], [thanhlong, 40]], at(0, 6), 2, 'Bữa phụ: sữa tươi và thanh long.');
  await ship('B1', 'C1', [[b114, 200]], at(0, 7, 20), at(0, 8, 10), 'Xe chuyên chở suất ăn 29B-104.04');
  await ship('B1', 'C8', [[b114, 180]], at(0, 7, 25), at(0, 8, 15), 'Xe chuyên chở suất ăn 29B-105.05');
  const b115 = await process_('B1', 'B115', 'SP08', 120,
    [[gao, 15], [tomnon, 10], [gio, 6], [rau, 12], [thit, 8]], at(0, 6, 10), 1,
    'Thực đơn: cơm, tôm hấp, giò lụa, thịt băm, rau cải.');
  await ship('B1', 'C2', [[b115, 120]], at(0, 7, 40), null, 'Xe chuyên chở suất ăn 29B-106.06');

  await ship('A7', 'B4', [[gao, 300]], at(4, 8), at(4, 11), 'Xe tải 34C-222.34');
  await ship('A4', 'B4', [[ca, 50]], at(2, 8), at(2, 10), 'Xe lạnh 17C-888.98');
  await ship('A1', 'B4', [[rau, 30]], at(2, 10), at(2, 14), 'Xe tải 88C-333.45');
  await ship('A6', 'B4', [[mam, 20]], at(3, 9), at(3, 10), 'Xe tải 15C-456.79');
  await ship('D1', 'B4', [[carot, 30], [bapcai, 40]], at(1, 12), at(1, 15), 'Xe lạnh 99C-777.02');
  const b401 = await process_('B4', 'B401', 'SP33', 400,
    [[gao, 50], [thitga, 30], [ca, 30], [rau, 25], [carot, 15], [mam, 2]], at(0, 5), 1,
    'Suất ăn ca sáng: cơm, gà kho, cá rán, rau cải xào.');
  await ship('B4', 'C7', [[b401, 250]], at(0, 7), at(0, 7, 30), 'Xe chuyên chở suất ăn 15B-401.01');
  const b402 = await process_('B4', 'B402', 'SP32', 250, [[suahop, 250]], at(0, 6), 2, 'Sữa học đường.');
  await ship('B4', 'C7', [[b402, 250]], at(0, 7, 5), at(0, 7, 35), 'Xe chuyên chở suất ăn 15B-401.02');

  // Siêu thị và các tình huống khác
  await ship('A5', 'D4', [[gio, 15]], at(2, 9), at(2, 10), 'Xe lạnh 29H-111.23');
  await ship('A13', 'D4', [[st25, 200]], at(6, 6), at(4, 10), 'Xe container 83C-300.41');
  await ship('A16', 'D4', [[thanhlong, 100]], at(4, 6), at(2, 12), 'Xe lạnh 86C-500.61', { received: [97], receiptNote: '3 kg thanh long bị dập khi vận chuyển.' });
  await reject('A4', 'D4', [[ca, 10]], at(2, 11), at(2, 15), 'Nhiệt độ bảo quản khi giao vượt ngưỡng cho phép.');
  await ship('A10', 'D4', [[carot, 50]], at(0, 6), null, 'Xe lạnh 49C-400.51');
  await ship('A12', 'P4', [[tom, 80]], at(0, 6, 30), null, 'Xe lạnh 69C-100.21');

  // Lô bị thu hồi để minh họa cảnh báo
  const tom2 = await produce('A12', 'A1202', 'SP20', 150, at(3, 5), 5, 'Tôm sú lô bổ sung.');
  await ship('A12', 'P4', [[tom2, 150]], at(3, 7), at(3, 12), 'Xe lạnh 69C-100.22');
  const tomnon2 = await process_('P4', 'P403', 'SP21', 80, [[tom2, 140]], at(2, 7), 170, 'Tôm nõn cấp đông lô 2.');
  await ship('P4', 'D4', [[tomnon2, 30]], at(2, 9), at(0, 6), 'Xe container lạnh 65C-600.71');
  await supply.recordBatchNote({ role: 'ENTERPRISE', enterprise_id: E.A12.id }, tom2.id, 'RECALLED',
    { reason: 'Kết quả kiểm nghiệm phát hiện dư lượng kháng sinh vượt mức cho phép.' }, { at: at(0, 8, 30) });

  await supply.recordBatchNote({ role: 'ENTERPRISE', enterprise_id: E.P3.id }, caphexay.id, 'ADJUSTED',
    { field: 'Mô tả sản phẩm', newValue: 'Rang đậm, xay phin', description: 'Cập nhật đúng mức độ rang của mẻ sản xuất.' }, { at: at(8, 9) });
}

module.exports = { initSchema, seedIfEmpty, DEMO_PASSWORD };
