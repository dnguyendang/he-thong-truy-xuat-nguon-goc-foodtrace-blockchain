import { Link, NavLink } from 'react-router-dom';
import { LogIn, QrCode, Search } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Logo } from '../../components/Common';

export function PublicFooter() {
  return (
    <footer className="no-print mt-12 border-t border-brand-900 bg-brand-950 text-brand-100">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-6 text-brand-100/75">Cổng tra cứu công khai. Mỗi lô hàng có hồ sơ riêng, cây nguyên liệu và lịch sử giao nhận.</p>
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-400">Tra cứu</div>
          <div className="mt-3 space-y-2 text-sm">
            <Link to="/" className="block hover:text-white">Nhập mã lô</Link>
            <Link to="/qr" className="block hover:text-white">Danh mục mã QR</Link>
            <Link to="/trace/B116" className="block hover:text-white">Chuỗi mẫu B116</Link>
            <Link to="/trace/B403" className="block hover:text-white">Chuỗi mẫu B403</Link>
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-400">Nguyên tắc ghi nhận</div>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-brand-100/75">
            <li>Mỗi sự kiện sản xuất, giao nhận và thu hồi được lưu kèm mã giao dịch.</li>
            <li>Người tiêu dùng đối chiếu được dữ liệu hiển thị với bản ghi trên Blockchain.</li>
            <li>Doanh nghiệp chịu trách nhiệm về nội dung đã khai báo.</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-brand-200/70">
          <span>FOODTRACE · Hệ thống truy xuất nguồn gốc thực phẩm</span>
          <span>Dữ liệu trình diễn phục vụ bài tập Blockchain</span>
        </div>
      </div>
    </footer>
  );
}

export default function PublicHeader() {
  const { user } = useAuth();
  const link = ({ isActive }) => `px-1 py-1 text-sm font-medium ${isActive ? 'text-brand-800' : 'text-slate-600 hover:text-brand-800'}`;
  return (
    <div className="no-print">
      <div className="bg-brand-950 text-[11px] tracking-wide text-brand-100/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-1.5">
          <span>Cổng thông tin công khai · Không cần đăng nhập để tra cứu</span>
          <span className="hidden sm:inline">Hồ sơ lô hàng được đối chiếu trên Blockchain</span>
        </div>
      </div>
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-3 px-4">
          <Link to="/"><Logo /></Link>
          <nav className="hidden items-center gap-6 md:flex">
            <NavLink to="/" end className={link}>Tra cứu</NavLink>
            <NavLink to="/qr" className={link}>Mã QR lô hàng</NavLink>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/qr" className="inline-flex items-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-stone-50 md:hidden">
              <QrCode className="h-4 w-4" /><span className="sr-only">Mã QR</span>
            </Link>
            <Link to="/" className="inline-flex items-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-stone-50 md:hidden">
              <Search className="h-4 w-4" /><span className="sr-only">Tra cứu</span>
            </Link>
            <Link to={user ? (user.role === 'ADMIN' ? '/admin' : '/app') : '/login'}
              className="inline-flex items-center gap-2 rounded-md bg-brand-800 px-3 py-2 text-sm font-medium text-white hover:bg-brand-900">
              <LogIn className="h-4 w-4" /><span className="hidden sm:inline">{user ? 'Vào hệ thống' : 'Đăng nhập'}</span>
            </Link>
          </div>
        </div>
      </header>
    </div>
  );
}
