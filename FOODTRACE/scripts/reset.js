// Xóa toàn bộ dữ liệu cục bộ để lần khởi động sau tạo lại dữ liệu mẫu.
const fs = require('fs');
const path = require('path');

const data = path.resolve(__dirname, '..', '.data');
if (fs.existsSync(path.join(data, 'postgres', 'postmaster.pid'))) {
  console.error('Hãy dừng FOODTRACE (Ctrl+C) trước khi đặt lại dữ liệu.');
  process.exit(1);
}
fs.rmSync(data, { recursive: true, force: true });
console.log('Đã xóa dữ liệu. Chạy "npm start" để tạo lại dữ liệu mẫu.');
