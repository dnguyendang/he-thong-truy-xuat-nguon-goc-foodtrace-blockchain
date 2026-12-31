import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ImagePlus, Printer } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { post, uploadImage } from '../services/api';
import { useApi } from '../hooks/useApi';
import { qty } from '../services/format';
import { Alert, Button, Empty, Field, Input, Loading, Modal, Select, StatusBadge, Textarea, Thumb, useToast } from './ui';

export const Logo = ({ light }) => (
  <div className="flex items-center gap-3">
    <span className={`flex h-10 w-10 items-center justify-center rounded-sm border ${light ? 'border-gold-400/70 bg-brand-900' : 'border-brand-800 bg-brand-800'}`} aria-hidden="true">
      <svg viewBox="0 0 32 32" className="h-6 w-6">
        <path d="M16 3.5 26 8v8.2c0 6.1-4.1 10.6-10 12.3C10.1 26.8 6 22.3 6 16.2V8L16 3.5Z" fill="none" stroke="#c4a35a" strokeWidth="1.6" />
        <path d="M10.5 16.2 14.2 20l7.4-8" fill="none" stroke="#f4f1ea" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
    <div className="leading-tight">
      <div className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${light ? 'text-gold-400' : 'text-brand-700'}`}>Hệ thống truy xuất</div>
      <div className={`text-lg font-semibold tracking-wide ${light ? 'text-white' : 'text-ink'}`}>FOODTRACE</div>
    </div>
  </div>
);

export function ImageUpload({ value, onChange, fallback }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pick = async (f) => {
    if (!f) return;
    setBusy(true);
    try { onChange(await uploadImage(f)); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <div className="flex items-center gap-3">
      <Thumb src={value || fallback} className="h-16 w-16" />
      <label className="cursor-pointer">
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => pick(e.target.files[0])} />
        <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-medium hover:bg-slate-50"><ImagePlus className="h-4 w-4" />{busy ? 'Đang tải...' : 'Chọn ảnh'}</span>
      </label>
      {value && <Button size="sm" variant="ghost" onClick={() => onChange('')}>Bỏ ảnh</Button>}
    </div>
  );
}

export function ActivityChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="day" tick={{ fontSize: 11 }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area type="monotone" dataKey="transactions" name="Giao dịch Blockchain" stroke="#6366f1" fill="#6366f1" fillOpacity={0.1} />
        <Area type="monotone" dataKey="shipments" name="Phiếu xuất" stroke="#0284c7" fill="#0284c7" fillOpacity={0.15} />
        <Area type="monotone" dataKey="batches" name="Lô hàng mới" stroke="#1f5c40" fill="#1f5c40" fillOpacity={0.16} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function AlertList({ alerts, showHolder }) {
  if (!alerts.length) return <Empty title="Không có cảnh báo" desc="Mọi lô hàng đang ở trạng thái bình thường." />;
  return (
    <div className="max-h-80 space-y-2 overflow-y-auto">
      {alerts.map((a, i) => (
        <Alert key={i} tone={a.level}>
          <Link to={`/trace/${a.batch}`} className="hover:underline">{a.message}</Link>
          {showHolder && <div className="text-xs opacity-70">Tại: {a.holder}</div>}
        </Alert>
      ))}
    </div>
  );
}

export function QrCard({ code, batch }) {
  const { data, error } = useApi(`/public/trace/${encodeURIComponent(code)}/qr`);
  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loading />;
  return (
    <div className="flex flex-col items-center text-center">
      <div className="rounded-md border border-brand-800 bg-white p-4">
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-brand-800">FOODTRACE</div>
        <img src={data.image} alt={`Mã QR lô ${code}`} className="h-52 w-52" />
        <div className="font-mono text-lg font-bold text-slate-900">{data.code}</div>
        {batch && <div className="text-sm text-slate-600">{batch.product_name}</div>}
        <div className="mt-1 text-[11px] text-slate-400">Quét để xem nguồn gốc</div>
      </div>
      <div className="no-print mt-3 space-y-3">
        <StatusBadge status={data.status} />
        <div className="break-all text-xs text-slate-500">{data.url}</div>
        <div className="flex flex-wrap justify-center gap-2">
          <a href={data.image} download={`QR-${data.code}.png`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-medium hover:bg-slate-50"><Download className="h-3.5 w-3.5" />Tải ảnh</a>
          <Button size="sm" variant="outline" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" />In</Button>
          <Link to={`/trace/${data.code}`} className="inline-flex h-8 items-center rounded-md bg-brand-800 px-3 text-xs font-medium text-white hover:bg-brand-900">Mở trang truy xuất</Link>
        </div>
      </div>
    </div>
  );
}

export function ImpactView({ code }) {
  const { data, error } = useApi(`/trace/${encodeURIComponent(code)}/impact`);
  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-red-50 p-3"><div className="text-2xl font-bold text-red-700">{data.batches.length}</div><div className="text-xs text-red-800">Lô hàng liên quan</div></div>
        <div className="rounded-xl bg-amber-50 p-3"><div className="text-2xl font-bold text-amber-700">{data.enterprises.length}</div><div className="text-xs text-amber-800">Đơn vị bị ảnh hưởng</div></div>
      </div>
      <div className="space-y-2">
        {data.batches.map((b) => (
          <div key={b.id} className="rounded-xl border border-slate-200 p-3" style={{ marginLeft: Math.min(b.depth, 4) * 16 }}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Link to={`/trace/${b.code}`} className="font-mono font-semibold text-brand-700 hover:underline">{b.code}</Link>
              <span className="font-medium">{b.product_name}</span>
              <span className="text-slate-500">{qty(b.quantity, b.unit)} · {b.enterprise_name}</span>
              {b.depth === 0 && <span className="text-xs text-red-600">(lô gốc)</span>}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Đã có tại: {b.holders.map((h) => `${h.name} (còn ${qty(h.quantity, b.unit)})`).join('; ') || '—'}
              {b.pending.length > 0 && ` · Đang chuyển tới: ${b.pending.map((p) => p.name).join(', ')}`}
            </div>
          </div>
        ))}
      </div>
      <div>
        <h4 className="mb-2 text-sm font-semibold">Đơn vị cần thông báo</h4>
        <ul className="space-y-1 text-sm text-slate-600">
          {data.enterprises.map((e) => <li key={e.id}><b className="text-slate-800">{e.name}</b> · {e.address} {e.phone && `· ${e.phone}`}</li>)}
        </ul>
      </div>
    </div>
  );
}

export function RecallModal({ batch, onClose, onDone }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { await post(`/batches/${batch.id}/recall`, { reason }); toast(`Đã thu hồi lô ${batch.code}`); onDone?.(); onClose(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} wide title={`Thu hồi lô ${batch.code} · ${batch.product_name}`}
      footer={<><Button variant="outline" onClick={onClose}>Hủy</Button><Button variant="destructive" loading={busy} disabled={!reason.trim()} onClick={submit}>Xác nhận thu hồi</Button></>}>
      <div className="space-y-4">
        <Alert tone="warning">Thao tác này được ghi vĩnh viễn lên Blockchain. Mọi lô sản phẩm sử dụng lô này sẽ bị cảnh báo trên trang QR và không thể tiếp tục xuất hay chế biến.</Alert>
        <Field label="Lý do thu hồi" required><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ví dụ: Phát hiện dư lượng kháng sinh vượt ngưỡng" /></Field>
        <ImpactView code={batch.code} />
      </div>
    </Modal>
  );
}

export function AdjustModal({ batch, onClose, onDone }) {
  const toast = useToast();
  const [f, setF] = useState({ field: 'Ghi chú', newValue: '', description: '' });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { await post(`/enterprise/batches/${batch.id}/adjust`, f); toast('Đã ghi sự kiện điều chỉnh'); onDone?.(); onClose(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={`Điều chỉnh thông tin lô ${batch.code}`}
      footer={<><Button variant="outline" onClick={onClose}>Hủy</Button><Button loading={busy} onClick={submit}>Ghi điều chỉnh</Button></>}>
      <div className="space-y-3">
        <Alert>Thông tin gốc được giữ nguyên. Nội dung điều chỉnh được thêm như một sự kiện mới và hiển thị trên trang truy xuất.</Alert>
        <Field label="Thông tin cần điều chỉnh">
          <Select value={f.field} onChange={(e) => setF({ ...f, field: e.target.value })}>
            {['Ghi chú', 'Địa điểm sản xuất', 'Hạn sử dụng', 'Mô tả sản phẩm', 'Khác'].map((x) => <option key={x}>{x}</option>)}
          </Select>
        </Field>
        <Field label="Giá trị đúng" required><Input value={f.newValue} onChange={(e) => setF({ ...f, newValue: e.target.value })} /></Field>
        <Field label="Lý do điều chỉnh" required><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}
