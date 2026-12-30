export const ENT_TYPES = {
  FARM: { label: 'Trang trại', color: '#16a34a', bg: 'bg-green-100 text-green-800' },
  SUPPLIER: { label: 'Nhà cung cấp', color: '#0284c7', bg: 'bg-sky-100 text-sky-800' },
  PROCESSOR: { label: 'Chế biến', color: '#ea580c', bg: 'bg-orange-100 text-orange-800' },
  SCHOOL: { label: 'Trường học', color: '#7c3aed', bg: 'bg-violet-100 text-violet-800' },
};

export const BATCH_STATUS = {
  IN_STOCK: { label: 'Đã sản xuất', cls: 'bg-slate-100 text-slate-700' },
  IN_TRANSIT: { label: 'Đang vận chuyển', cls: 'bg-amber-100 text-amber-800' },
  RECEIVED: { label: 'Đã nhận hàng', cls: 'bg-emerald-100 text-emerald-800' },
  RECALLED: { label: 'Bị thu hồi', cls: 'bg-red-100 text-red-700' },
};

export const SHIP_STATUS = {
  PENDING: { label: 'Chờ nhận', cls: 'bg-amber-100 text-amber-800' },
  ACCEPTED: { label: 'Đã nhận', cls: 'bg-emerald-100 text-emerald-800' },
  REJECTED: { label: 'Từ chối', cls: 'bg-red-100 text-red-700' },
};

export const EVENT_TYPES = {
  PRODUCED: { label: 'Sản xuất', color: 'bg-green-500' },
  CREATED: { label: 'Chế biến', color: 'bg-orange-500' },
  SHIPPED: { label: 'Xuất hàng', color: 'bg-sky-500' },
  RECEIVED: { label: 'Nhận hàng', color: 'bg-emerald-500' },
  REJECTED: { label: 'Từ chối', color: 'bg-rose-500' },
  RECALLED: { label: 'Thu hồi', color: 'bg-red-600' },
  ADJUSTED: { label: 'Điều chỉnh', color: 'bg-violet-500' },
};

export const METHOD_LABELS = {
  registerEnterprise: 'Đăng ký doanh nghiệp',
  setEnterpriseStatus: 'Đổi trạng thái DN',
  createProductionBatch: 'Khai báo sản xuất',
  createProcessedBatch: 'Tạo lô chế biến',
  recordShipment: 'Xuất hàng',
  confirmReceipt: 'Xác nhận nhận hàng',
  rejectShipment: 'Từ chối nhận hàng',
  recallBatch: 'Thu hồi lô',
  recordAdjustment: 'Điều chỉnh thông tin',
};

export const num = (n) => Number(n ?? 0).toLocaleString('vi-VN', { maximumFractionDigits: 3 });
export const qty = (n, unit) => `${num(n)} ${unit || ''}`.trim();
export const date = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
export const dateTime = (d) => (d ? new Date(d).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
export const shortHash = (h) => (h ? `${h.slice(0, 8)}…${h.slice(-6)}` : '');
export const img = (u) => u || '/uploads/products/default.svg';

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function addDays(s, n) {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const BRANCH_COLORS = ['#16a34a', '#e11d48', '#0284c7', '#d97706', '#7c3aed', '#0d9488', '#db2777', '#65a30d', '#4f46e5', '#ea580c'];
