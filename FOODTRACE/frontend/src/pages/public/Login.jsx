import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useApi } from '../../hooks/useApi';
import { ENT_TYPES } from '../../services/format';
import { Logo } from '../../components/Common';
import { Alert, Button, Card, Field, Input } from '../../components/ui';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const { data: demo } = useApi('/auth/demo-accounts');
  const [q, setQ] = useState('');

  if (user) return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/app'} replace />;

  const submit = async (u = f.username, p = f.password) => {
    setBusy(true); setErr('');
    try {
      const r = await login(u, p);
      nav(r.role === 'ADMIN' ? '/admin' : '/app');
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex items-center justify-center bg-white p-6">
        <div className="w-full max-w-sm">
          <Link to="/"><Logo /></Link>
          <h1 className="mt-10 text-2xl font-bold text-slate-900">Đăng nhập hệ thống</h1>
          <p className="mt-1 text-sm text-slate-500">Dành cho quản trị viên và các doanh nghiệp trong chuỗi cung ứng.</p>
          <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            {err && <Alert tone="danger">{err}</Alert>}
            <Field label="Tên đăng nhập"><Input autoFocus autoComplete="username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
            <Field label="Mật khẩu"><Input type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
            <Button type="submit" className="w-full" loading={busy}>Đăng nhập</Button>
          </form>
        </div>
      </div>
      <div className="flex items-center justify-center bg-brand-950 p-6">
        <Card className="w-full max-w-lg p-5">
          <div className="flex items-center gap-2 font-semibold text-slate-900"><ShieldCheck className="h-5 w-5 text-brand-600" />Tài khoản trình diễn</div>
          <p className="mt-1 text-sm text-slate-500">Bấm vào một tài khoản để đăng nhập nhanh. Mật khẩu mặc định: <b>123456</b></p>
          <Input className="mt-3" placeholder="Tìm tài khoản..." value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="mt-3 grid max-h-[55vh] gap-2 overflow-y-auto sm:grid-cols-2">
            {(demo || []).filter((d) => `${d.username} ${d.name || 'Quản trị viên'}`.toLowerCase().includes(q.toLowerCase())).map((d) => (
              <button key={d.username} disabled={busy} onClick={() => submit(d.username, '123456')}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-2.5 text-left transition hover:border-brand-400 hover:bg-brand-50">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: d.type ? ENT_TYPES[d.type].color : '#0f172a' }}>{d.code || 'AD'}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-800">{d.name || 'Quản trị viên'}</span>
                  <span className="block text-xs text-slate-500">{d.username}{d.type && ` · ${ENT_TYPES[d.type].label}`}</span>
                </span>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
