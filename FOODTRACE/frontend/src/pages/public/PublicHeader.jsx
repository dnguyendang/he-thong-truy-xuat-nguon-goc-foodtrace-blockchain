import { Link } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Logo } from '../../components/Common';

export default function PublicHeader() {
  const { user } = useAuth();
  return (
    <header className="no-print border-b border-emerald-100 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/"><Logo /></Link>
        <Link to={user ? (user.role === 'ADMIN' ? '/admin' : '/app') : '/login'}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          <LogIn className="h-4 w-4" />{user ? 'Vào hệ thống' : 'Đăng nhập'}
        </Link>
      </div>
    </header>
  );
}
