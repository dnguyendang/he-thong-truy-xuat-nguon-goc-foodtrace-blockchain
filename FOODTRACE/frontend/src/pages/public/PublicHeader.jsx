import { Link } from 'react-router-dom';
import { LogIn, QrCode } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Logo } from '../../components/Common';

export default function PublicHeader() {
  const { user } = useAuth();
  return (
    <header className="no-print border-b border-emerald-100 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Link to="/"><Logo /></Link>
        <div className="flex items-center gap-2">
          <Link to="/qr" className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700">
            <QrCode className="h-4 w-4" /><span className="hidden sm:inline">Mã QR lô hàng</span><span className="sm:hidden">QR</span>
          </Link>
          <Link to={user ? (user.role === 'ADMIN' ? '/admin' : '/app') : '/login'}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <LogIn className="h-4 w-4" /><span className="hidden sm:inline">{user ? 'Vào hệ thống' : 'Đăng nhập'}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
