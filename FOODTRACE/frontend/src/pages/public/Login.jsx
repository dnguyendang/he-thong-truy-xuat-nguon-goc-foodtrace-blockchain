import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useApi } from '../../hooks/useApi';
import { ENT_TYPES } from '../../services/format';
import { Logo } from '../../components/Common';
import { Alert, Button, Field, Input } from '../../components/ui';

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
    <div className="grid min-h-screen lg:grid-cols-[0.9fr_1.1fr]">
      <div className="flex items-center justify-center bg-paper p-6">
        <div className="w-full max-w-sm">
          <Link to="/"><Logo /></Link>
          <p className="mt-10 text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">Khu vực nội bộ</p>
          <h1 className="mt-2 text-3xl font-semibold text-ink">Đăng nhập hệ thống</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Dành cho quản trị viên và các doanh nghiệp đã được cấp tài khoản trong chuỗi cung ứng.</p>
          <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            {err && <Alert tone="danger">{err}</Alert>}
            <Field label="Tên đăng nhập"><Input autoFocus autoComplete="username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
            <Field label="Mật khẩu"><Input type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
            <Button type="submit" className="w-full" loading={busy}>Đăng nhập</Button>
          </form>
          <Link to="/" className="mt-6 inline-block text-sm text-brand-800 hover:underline">Về cổng tra cứu công khai</Link>
        </div>
      </div>
      <div className="bg-brand-950 p-6 text-white lg:p-10">
        <div className="mx-auto flex h-full max-w-xl flex-col justify-center">
          <div className="flex items-center gap-2 text-gold-400"><ShieldCheck className="h-5 w-5" /><span className="text-xs font-semibold uppercase tracking-[0.16em]">Tài khoản trình diễn</span></div>
          <h2 className="mt-3 text-2xl font-semibold">Chọn đơn vị để vào hệ thống</h2>
          <p className="mt-2 text-sm leading-6 text-brand-100/75">Bấm vào một tài khoản để đăng nhập nhanh. Mật khẩu mặc định là 123456.</p>
          <Input className="mt-5 border-white/10 bg-white text-ink" placeholder="Tìm tài khoản..." value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="mt-4 grid max-h-[58vh] gap-2 overflow-y-auto sm:grid-cols-2">
            {(demo || []).filter((d) => `${d.username} ${d.name || 'Quản trị viên'}`.toLowerCase().includes(q.toLowerCase())).map((d) => (
              <button key={d.username} disabled={busy} onClick={() => submit(d.username, '123456')}
                className="flex items-center gap-2.5 rounded-md border border-white/10 bg-white/5 p-2.5 text-left transition hover:border-gold-400/60 hover:bg-white/10">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-[11px] font-bold text-white" style={{ background: d.type ? ENT_TYPES[d.type].color : '#9a7b3c' }}>{d.code || 'AD'}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-white">{d.name || 'Quản trị viên'}</span>
                  <span className="block text-xs text-brand-100/70">{d.username}{d.type && ` · ${ENT_TYPES[d.type].label}`}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
