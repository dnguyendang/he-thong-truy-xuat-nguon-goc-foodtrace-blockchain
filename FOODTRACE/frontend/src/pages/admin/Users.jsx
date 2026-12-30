import { useState } from 'react';
import { KeyRound, Lock, Plus, Unlock } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../hooks/useAuth';
import { post, put } from '../../services/api';
import { dateTime } from '../../services/format';
import { Alert, Badge, Button, Card, Field, Input, Loading, Modal, PageHeader, Select, Table, Td, useToast } from '../../components/ui';

export default function Users() {
  const toast = useToast();
  const { user: me } = useAuth();
  const { data, error, reload } = useApi('/admin/users');
  const { data: ents } = useApi('/admin/enterprises');
  const [form, setForm] = useState(null);
  const [reset, setReset] = useState(null);
  const [busy, setBusy] = useState(false);

  const act = async (fn, msg, close) => {
    setBusy(true);
    try { await fn(); toast(msg); close?.(); reload(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Quản lý tài khoản" desc="Tài khoản đăng nhập của quản trị viên và doanh nghiệp."
        action={<Button onClick={() => setForm({ username: '', full_name: '', password: '123456', role: 'ENTERPRISE', enterprise_id: '' })}><Plus className="h-4 w-4" />Thêm tài khoản</Button>} />
      {error && <Alert tone="danger">{error}</Alert>}
      <Card>
        {!data ? <Loading /> : (
          <Table head={['Tên đăng nhập', 'Họ tên', 'Vai trò', 'Doanh nghiệp', 'Đăng nhập gần nhất', 'Trạng thái', '']}>
            {data.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <Td className="font-mono font-medium">{u.username}</Td>
                <Td>{u.full_name}</Td>
                <Td>{u.role === 'ADMIN' ? <Badge className="bg-slate-900 text-white">Quản trị viên</Badge> : <Badge className="bg-slate-100 text-slate-700">Doanh nghiệp</Badge>}</Td>
                <Td>{u.enterprise_code ? `${u.enterprise_code} · ${u.enterprise_name}` : '—'}</Td>
                <Td className="text-slate-500">{u.last_login_at ? dateTime(u.last_login_at) : 'Chưa đăng nhập'}</Td>
                <Td>{u.is_active ? <Badge className="bg-emerald-100 text-emerald-800">Hoạt động</Badge> : <Badge className="bg-red-100 text-red-700">Đã khóa</Badge>}</Td>
                <Td className="whitespace-nowrap text-right">
                  <Button size="icon" variant="ghost" title="Đặt lại mật khẩu" onClick={() => setReset({ ...u, password: '' })}><KeyRound className="h-4 w-4" /></Button>
                  {u.id !== me.id && (
                    <Button size="icon" variant="ghost" title={u.is_active ? 'Khóa' : 'Mở khóa'} onClick={() => act(() => put(`/admin/users/${u.id}`, { is_active: !u.is_active }), 'Đã cập nhật trạng thái')}>
                      {u.is_active ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                    </Button>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {form && (
        <Modal open onClose={() => setForm(null)} title="Thêm tài khoản" footer={<Button loading={busy} onClick={() => act(() => post('/admin/users', form), 'Đã tạo tài khoản', () => setForm(null))}>Tạo tài khoản</Button>}>
          <div className="space-y-3">
            <Field label="Tên đăng nhập" required><Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Field>
            <Field label="Họ tên"><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
            <Field label="Mật khẩu" required><Input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
            <Field label="Vai trò"><Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="ENTERPRISE">Doanh nghiệp</option><option value="ADMIN">Quản trị viên</option></Select></Field>
            {form.role === 'ENTERPRISE' && (
              <Field label="Doanh nghiệp" required>
                <Select value={form.enterprise_id} onChange={(e) => setForm({ ...form, enterprise_id: e.target.value })}>
                  <option value="">-- Chọn doanh nghiệp --</option>
                  {(ents || []).map((e) => <option key={e.id} value={e.id}>{e.code} · {e.name}</option>)}
                </Select>
              </Field>
            )}
          </div>
        </Modal>
      )}
      {reset && (
        <Modal open onClose={() => setReset(null)} title={`Đặt lại mật khẩu cho ${reset.username}`}
          footer={<Button loading={busy} onClick={() => act(() => put(`/admin/users/${reset.id}`, { password: reset.password }), 'Đã đặt lại mật khẩu', () => setReset(null))} disabled={reset.password.length < 6}>Lưu</Button>}>
          <Field label="Mật khẩu mới" hint="Tối thiểu 6 ký tự"><Input value={reset.password} onChange={(e) => setReset({ ...reset, password: e.target.value })} /></Field>
        </Modal>
      )}
    </>
  );
}
