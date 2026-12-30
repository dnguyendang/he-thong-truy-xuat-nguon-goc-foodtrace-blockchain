const jwt = require('jsonwebtoken');
const config = require('../config');
const { User, Enterprise } = require('../models');
const { AppError, wrap } = require('./errors');

const authenticate = wrap(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError('Vui lòng đăng nhập.', 401);
  let payload;
  try { payload = jwt.verify(token, config.jwtSecret); } catch { throw new AppError('Phiên đăng nhập đã hết hạn.', 401); }
  const user = await User.byId(payload.sub);
  if (!user || !user.is_active) throw new AppError('Tài khoản không tồn tại hoặc đã bị khóa.', 401);
  if (user.enterprise_id) {
    req.enterprise = await Enterprise.byId(user.enterprise_id);
    if (!req.enterprise?.is_active) throw new AppError('Doanh nghiệp đã bị khóa.', 401);
  }
  delete user.password_hash;
  req.user = user;
  next();
});

const requireRole = (role) => (req, res, next) =>
  req.user?.role === role ? next() : next(new AppError('Bạn không có quyền thực hiện thao tác này.', 403));

module.exports = { authenticate, requireRole };
