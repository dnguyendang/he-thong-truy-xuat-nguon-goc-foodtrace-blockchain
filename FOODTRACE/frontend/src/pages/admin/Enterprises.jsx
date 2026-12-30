import { useState } from 'react';
import { Lock, Pencil, Plus, Search, Unlock } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { post, put } from '../../services/api';
import { ENT_TYPES } from '../../services/format';
import VietnamMap from '../../components/VietnamMap';
import { Alert, Badge, Button, Card, Field, Input, Loading, Modal, PageHeader, Select, Table, Td, Textarea, TypeBadge, useToast } from '../../components/ui';

const blank = { code: '', name: '', tax_code: '', type: 'FARM', address: '', province: '', latitude: 21.0285, longitude: 105.8542, phone: '', description: '', can_produce: true, username: '', password: '123456' };

function EnterpriseForm({ initial, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(initial || blank);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true);
    try {
      if (f.id) await put(`/admin/enterprises/${f.id}`, f); else await post('/admin/enterprises', f);
      toast(f.id ? 'Đã cập nhật doanh nghiệp' : 'Đã tạo doanh nghiệp và đăng ký lên Blockchain');
      onSaved(); onClose();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} wide title={f.id ? `Cập nhật ${f.code}` : 'Thêm doanh nghiệp'}
      footer={<><Button variant="outline" onClick={onClose}>Hủy</Button><Button loading={busy} onClick={save}>Lưu</Button></>}>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mã doanh nghiệp" required><Input value={f.code} onChange={set('code')} disabled={Boolean(f.id)} placeholder="DN01" /></Field>
          <Field label="Mã số thuế" required><Input value={f.tax_code} onChange={set('tax_code')} placeholder="0101234567" /></Field>
          <Field label="Tên doanh nghiệp" required className="col-span-2"><Input value={f.name} onChange={set('name')} /></Field>
          <Field label="Loại hình" required>
            <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, can_produce: e.target.value === 'FARM' })}>
              {Object.entries(ENT_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
            </Select>
          </Field>
          <Field label="Điện thoại"><Input value={f.phone} onChange={set('phone')} /></Field>
          <Field label="Địa chỉ" required className="col-span-2"><Input value={f.address} onChange={set('address')} /></Field>
          <Field label="Tỉnh / Thành phố" className="col-span-2"><Input value={f.province} onChange={set('province')} /></Field>
          <Field label="Mô tả" className="col-span-2"><Textarea rows={2} value={f.description} onChange={set('description')} /></Field>
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.can_produce} disabled={f.type === 'SCHOOL'} onChange={(e) => setF({ ...f, can_produce: e.target.checked })} />
            Được khai báo sản xuất nguyên liệu ban đầu
          </label>
          {!f.id && (
            <>
              <Field label="Tài khoản đăng nhập" required><Input value={f.username} onChange={set('username')} /></Field>
              <Field label="Mật khẩu" required><Input value={f.password} onChange={set('password')} /></Field>
            </>
          )}
        </div>
        <div className="space-y-3">
          <p className="text-sm font-medium text-slate-700">Vị trí trên bản đồ <span className="font-normal text-slate-500">(bấm vào bản đồ để chọn)</span></p>
          <VietnamMap height={320} picked={[Number(f.latitude) || 21, Number(f.longitude) || 105.8]} onPick={(latitude, longitude) => setF((p) => ({ ...p, latitude, longitude }))} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Vĩ độ"><Input type="number" step="0.0001" value={f.latitude} onChange={set('latitude')} /></Field>
            <Field label="Kinh độ"><Input type="number" step="0.0001" value={f.longitude} onChange={set('longitude')} /></Field>
          </div>
          {f.wallet_address && <p className="break-all text-xs text-slate-500">Ví Blockchain: <span className="font-mono">{f.wallet_address}</span></p>}
        </div>
      </div>
    </Modal>
  );
}

export default function Enterprises() {
  const toast = useToast();
  const { data, error, reload } = useApi('/admin/enterprises');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [edit, setEdit] = useState(null);
  const toggle = async (e) => {
    try { await post(`/admin/enterprises/${e.id}/toggle`); toast(e.is_active ? `Đã khóa ${e.code}` : `Đã mở khóa ${e.code}`); reload(); } catch (err) { toast(err.message, 'error'); }
  };
  const rows = (data || []).filter((e) => (!type || e.type === type) && `${e.code} ${e.name} ${e.tax_code} ${e.address}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader title="Quản lý doanh nghiệp" desc="Các đơn vị tham gia chuỗi cung ứng." action={<Button onClick={() => setEdit({})}><Plus className="h-4 w-4" />Thêm doanh nghiệp</Button>} />
      {error && <Alert tone="danger">{error}</Alert>}
      <Card>
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-60 flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><Input className="pl-9" placeholder="Tìm theo mã, tên, MST, địa chỉ..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Select className="w-44" value={type} onChange={(e) => setType(e.target.value)}><option value="">Tất cả loại hình</option>{Object.entries(ENT_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</Select>
        </div>
        {!data ? <Loading /> : (
          <Table head={['Mã', 'Doanh nghiệp', 'Loại hình', 'Địa chỉ', 'Tài khoản', 'Số lô', 'Trạng thái', '']}>
            {rows.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50">
                <Td className="font-mono font-semibold">{e.code}</Td>
                <Td><div className="font-medium text-slate-900">{e.name}</div><div className="text-xs text-slate-500">MST {e.tax_code}</div></Td>
                <Td><TypeBadge type={e.type} /></Td>
                <Td className="max-w-xs text-slate-600">{e.address}</Td>
                <Td className="font-mono text-xs">{e.usernames}</Td>
                <Td>{e.batch_count}</Td>
                <Td>{e.is_active ? <Badge className="bg-emerald-100 text-emerald-800">Hoạt động</Badge> : <Badge className="bg-red-100 text-red-700">Đã khóa</Badge>}</Td>
                <Td className="whitespace-nowrap text-right">
                  <Button size="icon" variant="ghost" title="Sửa" onClick={() => setEdit(e)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" title={e.is_active ? 'Khóa' : 'Mở khóa'} onClick={() => toggle(e)}>{e.is_active ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}</Button>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {edit && <EnterpriseForm initial={edit.id ? edit : null} onClose={() => setEdit(null)} onSaved={reload} />}
    </>
  );
}
