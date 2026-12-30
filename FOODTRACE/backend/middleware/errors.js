class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function errorHandler(err, req, res, next) {
  if (err.code === '23505') return res.status(409).json({ message: 'Dữ liệu bị trùng (mã, mã số thuế hoặc tên đăng nhập đã tồn tại).' });
  if (err.code === '23503') return res.status(400).json({ message: 'Dữ liệu đang được tham chiếu hoặc tham chiếu không hợp lệ.' });
  if (err.code === '23514') return res.status(400).json({ message: 'Dữ liệu không thỏa mãn ràng buộc.' });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'Ảnh vượt quá 5MB.' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? 'Lỗi máy chủ. Vui lòng thử lại.' : err.message });
}

module.exports = { AppError, wrap, errorHandler };
