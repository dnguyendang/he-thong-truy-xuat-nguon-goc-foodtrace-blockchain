import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, SearchX } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import PublicHeader, { PublicFooter } from './PublicHeader';
import TraceView from '../../components/TraceView';
import { Card, Empty, Loading } from '../../components/ui';

export default function TracePage() {
  const { code } = useParams();
  const { data, error, loading } = useApi(`/public/trace/${encodeURIComponent(code)}`);
  useEffect(() => { window.scrollTo(0, 0); }, [code]);
  return (
    <div className="min-h-screen bg-paper">
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Link to="/" className="no-print mb-4 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-brand-800"><ArrowLeft className="h-4 w-4" />Tra cứu lô khác</Link>
        {loading && <Loading text="Đang truy xuất nguồn gốc..." />}
        {!loading && error && <Card><Empty icon={SearchX} title="Không tìm thấy lô hàng" desc={error} /></Card>}
        {!loading && data && !error && <TraceView key={data.batch.code} data={data} />}
      </main>
      <PublicFooter />
    </div>
  );
}
