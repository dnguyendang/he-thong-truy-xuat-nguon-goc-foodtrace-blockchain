import PublicHeader, { PublicFooter } from './PublicHeader';
import QrGallery from '../../components/QrGallery';

export default function QrPage() {
  return (
    <div className="min-h-screen bg-paper">
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <p className="no-print text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Danh mục công khai</p>
        <h1 className="no-print mt-1 text-3xl font-semibold text-ink">Mã QR các lô hàng</h1>
        <p className="no-print mb-5 mt-2 text-sm text-slate-600">Quét một mã để mở hồ sơ nguồn gốc và hành trình của lô hàng.</p>
        <QrGallery />
      </main>
      <PublicFooter />
    </div>
  );
}
