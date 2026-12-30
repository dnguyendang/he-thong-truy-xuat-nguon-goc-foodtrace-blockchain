const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { Enterprise, User, Product } = require('../models');
const chain = require('./chainService');
const H = require('./hashService');
const { AppError } = require('../middleware/errors');

const TYPES = ['FARM', 'SUPPLIER', 'PROCESSOR', 'SCHOOL'];

function str(v, label, max = 200) {
  const s = String(v ?? '').trim();
  if (!s) throw new AppError(`Vui lòng nhập ${label}.`);
  return s.slice(0, max);
}

function enterpriseFields(input) {
  const type = String(input.type || '');
  if (!TYPES.includes(type)) throw new AppError('Loại hình doanh nghiệp không hợp lệ.');
  const latitude = Number(input.latitude);
  const longitude = Number(input.longitude);
  if (!(latitude >= 6 && latitude <= 24 && longitude >= 102 && longitude <= 118)) {
    throw new AppError('Tọa độ phải nằm trong lãnh thổ Việt Nam.');
  }
  const tax = str(input.tax_code, 'mã số thuế', 20);
  if (!/^\d{10}(-\d{3})?$/.test(tax)) throw new AppError('Mã số thuế gồm 10 số (hoặc 10 số-3 số).');
  return {
    name: str(input.name, 'tên doanh nghiệp'),
    tax_code: tax,
    type,
    address: str(input.address, 'địa chỉ', 300),
    province: String(input.province || '').trim().slice(0, 100),
    latitude, longitude,
    phone: String(input.phone || '').trim().slice(0, 30),
    description: String(input.description || '').trim().slice(0, 1000),
    can_produce: type === 'SCHOOL' ? false : Boolean(input.can_produce ?? type === 'FARM'),
  };
}

async function hashPassword(pw) {
  if (String(pw || '').length < 6) throw new AppError('Mật khẩu tối thiểu 6 ký tự.');
  return bcrypt.hash(String(pw), 10);
}

function username(u) {
  const s = str(u, 'tên đăng nhập', 50).toLowerCase();
  if (!/^[a-z0-9_.-]{2,50}$/.test(s)) throw new AppError('Tên đăng nhập chỉ gồm chữ không dấu, số, . _ -');
  return s;
}

async function registerOnChain(client, ent, at = new Date()) {
  const addr = chain.addressOf(ent.wallet_index);
  await client.query('UPDATE enterprises SET wallet_address=$1 WHERE id=$2', [addr, ent.id]);
  await chain.record(client, {
    walletIndex: 0, enterpriseId: ent.id, method: 'registerEnterprise',
    args: [addr, ent.code, ent.can_produce, H.unix(at)], refCode: ent.code, at,
  });
}

async function createEnterprise(input) {
  const f = enterpriseFields(input);
  const code = str(input.code, 'mã doanh nghiệp', 20).toUpperCase();
  if (!/^[A-Z0-9]{2,20}$/.test(code)) throw new AppError('Mã doanh nghiệp chỉ gồm chữ không dấu và số.');
  const uname = username(input.username);
  const hash = await hashPassword(input.password);
  return db.write(async (client) => {
    const { n } = await db.one('SELECT COALESCE(MAX(wallet_index),0)+1 AS n FROM enterprises', [], client);
    const ent = await db.one(
      `INSERT INTO enterprises (code,name,tax_code,type,address,province,latitude,longitude,phone,description,can_produce,wallet_index)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [code, f.name, f.tax_code, f.type, f.address, f.province, f.latitude, f.longitude, f.phone, f.description, f.can_produce, n], client);
    await client.query("INSERT INTO users (username,password_hash,full_name,role,enterprise_id) VALUES ($1,$2,$3,'ENTERPRISE',$4)",
      [uname, hash, f.name, ent.id]);
    await registerOnChain(client, ent);
    return Enterprise.byId(ent.id, client);
  });
}

async function updateEnterprise(id, input) {
  const f = enterpriseFields(input);
  return db.write(async (client) => {
    const old = await Enterprise.byId(id, client);
    if (!old) throw new AppError('Không tìm thấy doanh nghiệp.', 404);
    const active = input.is_active === undefined ? old.is_active : Boolean(input.is_active);
    const ent = await db.one(
      `UPDATE enterprises SET name=$1,tax_code=$2,type=$3,address=$4,province=$5,latitude=$6,longitude=$7,phone=$8,description=$9,can_produce=$10,is_active=$11
       WHERE id=$12 RETURNING *`,
      [f.name, f.tax_code, f.type, f.address, f.province, f.latitude, f.longitude, f.phone, f.description, f.can_produce, active, id], client);
    if (old.is_active !== active || old.can_produce !== ent.can_produce) {
      await chain.record(client, {
        walletIndex: 0, enterpriseId: ent.id, method: 'setEnterpriseStatus',
        args: [ent.wallet_address, active, ent.can_produce, H.unix(new Date())], refCode: ent.code,
      });
    }
    return ent;
  });
}

async function listUsers() {
  return db.many(`SELECT u.id,u.username,u.full_name,u.role,u.enterprise_id,u.is_active,u.last_login_at,u.created_at,
    e.code AS enterprise_code, e.name AS enterprise_name, e.is_active AS enterprise_active
    FROM users u LEFT JOIN enterprises e ON e.id=u.enterprise_id ORDER BY u.role, u.username`);
}

async function createUser(input) {
  const role = input.role === 'ADMIN' ? 'ADMIN' : 'ENTERPRISE';
  const uname = username(input.username);
  const hash = await hashPassword(input.password);
  const entId = role === 'ENTERPRISE' ? Number(input.enterprise_id) : null;
  if (role === 'ENTERPRISE' && !(await Enterprise.byId(entId))) throw new AppError('Vui lòng chọn doanh nghiệp.');
  return db.one('INSERT INTO users (username,password_hash,full_name,role,enterprise_id) VALUES ($1,$2,$3,$4,$5) RETURNING id, username',
    [uname, hash, String(input.full_name || uname).slice(0, 150), role, entId]);
}

async function updateUser(id, input, actor) {
  const u = await User.byId(id);
  if (!u) throw new AppError('Không tìm thấy tài khoản.', 404);
  if (u.id === actor.id && input.is_active === false) throw new AppError('Không thể tự khóa tài khoản của mình.');
  const hash = input.password ? await hashPassword(input.password) : u.password_hash;
  await db.query('UPDATE users SET full_name=$1, is_active=$2, password_hash=$3 WHERE id=$4', [
    input.full_name !== undefined ? String(input.full_name).slice(0, 150) : u.full_name,
    input.is_active !== undefined ? Boolean(input.is_active) : u.is_active, hash, id]);
  return { ok: true };
}

function productFields(input) {
  const days = Number(input.shelf_life_days || 7);
  if (!Number.isInteger(days) || days <= 0) throw new AppError('Hạn dùng mặc định phải là số ngày dương.');
  return [str(input.name, 'tên sản phẩm', 150), str(input.category, 'nhóm sản phẩm', 50), str(input.unit, 'đơn vị tính', 20),
    String(input.description || '').slice(0, 1000), String(input.image_url || ''), days, input.is_active === undefined ? true : Boolean(input.is_active)];
}

async function createProduct(input) {
  const f = productFields(input);
  let code = String(input.code || '').trim().toUpperCase();
  if (!code) {
    const { n } = await db.one('SELECT COALESCE(MAX(id),0)+1 AS n FROM products');
    code = `SP${String(n).padStart(2, '0')}`;
  }
  return db.one(`INSERT INTO products (name,category,unit,description,image_url,shelf_life_days,is_active,code)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`, [...f, code]);
}

async function updateProduct(id, input) {
  if (!(await Product.byId(id))) throw new AppError('Không tìm thấy sản phẩm.', 404);
  return db.one(`UPDATE products SET name=$1,category=$2,unit=$3,description=$4,image_url=$5,shelf_life_days=$6,is_active=$7 WHERE id=$8 RETURNING *`,
    [...productFields(input), id]);
}

module.exports = { createEnterprise, updateEnterprise, registerOnChain, listUsers, createUser, updateUser, createProduct, updateProduct, hashPassword };
