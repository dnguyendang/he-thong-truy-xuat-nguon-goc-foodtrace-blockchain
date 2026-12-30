const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../config/db');
const { User, Enterprise } = require('../models');
const { AppError, wrap } = require('../middleware/errors');

const profile = (u, e) => ({ id: u.id, username: u.username, full_name: u.full_name, role: u.role, enterprise: e || null });

exports.login = wrap(async (req, res) => {
  const { username, password } = req.body || {};
  const user = await User.byUsername(String(username || '').trim());
  if (!user || !(await bcrypt.compare(String(password || ''), user.password_hash))) throw new AppError('Sai tên đăng nhập hoặc mật khẩu.', 401);
  if (!user.is_active) throw new AppError('Tài khoản đã bị khóa.', 403);
  const ent = user.enterprise_id ? await Enterprise.byId(user.enterprise_id) : null;
  if (ent && !ent.is_active) throw new AppError('Doanh nghiệp đã bị khóa.', 403);
  await db.query('UPDATE users SET last_login_at=NOW() WHERE id=$1', [user.id]);
  const token = jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  res.json({ token, user: profile(user, ent) });
});

exports.me = (req, res) => res.json(profile(req.user, req.enterprise));

exports.changePassword = wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const user = await User.byId(req.user.id);
  if (!(await bcrypt.compare(String(currentPassword || ''), user.password_hash))) throw new AppError('Mật khẩu hiện tại không đúng.');
  if (String(newPassword || '').length < 6) throw new AppError('Mật khẩu mới tối thiểu 6 ký tự.');
  await db.query('UPDATE users SET password_hash=$1 WHERE id=$2', [await bcrypt.hash(newPassword, 10), user.id]);
  res.json({ ok: true });
});

// Danh sách tài khoản demo để chuyển nhanh khi trình diễn
exports.demoAccounts = wrap(async (req, res) => {
  res.json(await db.many(`SELECT u.username, u.role, e.code, e.name, e.type FROM users u LEFT JOIN enterprises e ON e.id=u.enterprise_id
    WHERE u.is_active AND (e.id IS NULL OR e.is_active) ORDER BY u.role, e.code`));
});
