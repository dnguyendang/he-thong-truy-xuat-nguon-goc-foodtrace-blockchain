import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Blocks, Boxes, Building2, ClipboardList, Factory, History, LayoutDashboard, LogOut, Map, Menu, PackagePlus,
  PackageSearch, QrCode, Settings, ShieldAlert, Tags, Truck, Users, Warehouse, PackageCheck, KeyRound, X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { post } from '../services/api';
import { Logo } from './Common';
import { Button, Field, Input, Modal, TypeBadge, cn, useToast } from './ui';

const ADMIN_MENU = [
  ['/admin', 'Tổng quan', LayoutDashboard],
  ['/admin/enterprises', 'Quản lý doanh nghiệp', Building2],
  ['/admin/users', 'Quản lý tài khoản', Users],
  ['/admin/products', 'Danh mục sản phẩm', Tags],
  ['/admin/map', 'Bản đồ doanh nghiệp', Map],
  ['/admin/batches', 'Lô hàng & thu hồi', ShieldAlert],
  ['/admin/qr', 'Mã QR lô hàng', QrCode],
  ['/admin/blockchain', 'Lịch sử Blockchain', Blocks],
  ['/admin/settings', 'Cấu hình hệ thống', Settings],
];

function enterpriseMenu(e) {
  const school = e.type === 'SCHOOL';
  return [
    ['/app', 'Tổng quan', LayoutDashboard],
    e.can_produce && ['/app/production', 'Khai báo sản xuất', Factory],
    ['/app/inventory', 'Kho hàng', Warehouse],
    !school && ['/app/process', 'Tạo lô hàng mới', PackagePlus],
    !school && ['/app/ship', 'Xuất hàng', Truck],
    ['/app/receive', 'Nhận hàng', PackageCheck],
    ['/app/history', 'Lịch sử giao dịch', History],
    ['/app/trace', 'Truy xuất nguồn gốc', PackageSearch],
    ['/app/qr', 'QR Code', QrCode],
  ].filter(Boolean);
}

function PasswordModal({ onClose }) {
  const toast = useToast();
  const [f, setF] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await post('/auth/password', f); toast('Đã đổi mật khẩu'); onClose(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="Đổi mật khẩu" footer={<Button loading={busy} onClick={save}>Lưu</Button>}>
      <div className="space-y-3">
        <Field label="Mật khẩu hiện tại"><Input type="password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} /></Field>
        <Field label="Mật khẩu mới"><Input type="password" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState(false);
  const isAdmin = user.role === 'ADMIN';
  const menu = isAdmin ? ADMIN_MENU : enterpriseMenu(user.enterprise);
  const root = isAdmin ? '/admin' : '/app';

  return (
    <div className="min-h-screen bg-paper lg:pl-64">
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn('no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-brand-950 transition-transform lg:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <Logo light />
          <button className="text-white lg:hidden" onClick={() => setOpen(false)} aria-label="Đóng menu"><X className="h-5 w-5" /></button>
        </div>
        <div className="mx-4 my-4 border-l-2 border-gold-400 bg-white/5 px-3 py-2.5">
          <div className="text-[10px] uppercase tracking-[0.14em] text-gold-400">{isAdmin ? 'Quản trị hệ thống' : `Doanh nghiệp ${user.enterprise.code}`}</div>
          <div className="truncate text-sm font-medium text-white">{isAdmin ? user.full_name : user.enterprise.name}</div>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {menu.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === root} onClick={() => setOpen(false)}
              className={({ isActive }) => cn('flex items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-sm font-medium transition', isActive ? 'border-gold-400 bg-white/10 text-white' : 'border-transparent text-brand-100/75 hover:bg-white/5 hover:text-white')}>
              <Icon className="h-[18px] w-[18px]" />{label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 p-3">
          <NavLink to="/" className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-brand-100/75 hover:bg-white/5 hover:text-white"><ClipboardList className="h-4 w-4" />Cổng tra cứu công khai</NavLink>
        </div>
      </aside>
      <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-stone-200 bg-white px-4 sm:px-6">
        <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Mở menu"><Menu className="h-6 w-6" /></button>
        <div className="flex min-w-0 flex-1 items-center gap-2 text-sm text-slate-500">
          <Boxes className="hidden h-4 w-4 sm:block" />
          <span className="truncate">{isAdmin ? 'Bảng điều khiển quản trị viên' : user.enterprise.address}</span>
          {!isAdmin && <span className="hidden sm:inline"><TypeBadge type={user.enterprise.type} /></span>}
        </div>
        <span className="hidden text-sm font-medium text-slate-700 sm:inline">{user.username}</span>
        <Button variant="ghost" size="icon" title="Đổi mật khẩu" onClick={() => setPw(true)}><KeyRound className="h-4 w-4" /></Button>
        <Button variant="outline" size="sm" onClick={() => { logout(); nav('/login'); }}><LogOut className="h-4 w-4" />Đăng xuất</Button>
      </header>
      <main key={loc.pathname} className="mx-auto max-w-7xl p-4 sm:p-6"><Outlet /></main>
      {pw && <PasswordModal onClose={() => setPw(false)} />}
    </div>
  );
}
