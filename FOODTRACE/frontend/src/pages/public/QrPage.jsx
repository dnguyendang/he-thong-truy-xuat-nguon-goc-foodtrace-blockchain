import PublicHeader from './PublicHeader';
import QrGallery from '../../components/QrGallery';

export default function QrPage() {
  return (
    <div className="min-h-screen bg-emerald-50/40">
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="no-print text-2xl font-bold text-slate-900">Mã QR các lô hàng</h1>
        <p className="no-print mb-5 mt-1 text-sm text-slate-500">Quét một mã bất kỳ để xem nguồn gốc và hành trình của lô hàng.</p>
        <QrGallery />
      </main>
    </div>
  );
}
