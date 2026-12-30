import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Blocks, GitBranch, MapPinned, QrCode, ScanLine, Search } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { qty } from '../../services/format';
import PublicHeader from './PublicHeader';
import QrScanner, { parseCode } from '../../components/QrScanner';
import { Button, Card, Thumb } from '../../components/ui';

export default function Home() {
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const [scan, setScan] = useState(false);
  const { data: samples } = useApi('/public/samples');
  const { data: chain } = useApi('/public/chain');
  const go = (c) => c && nav(`/trace/${encodeURIComponent(parseCode(c))}`);

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-white">
      <PublicHeader />
      <section className="mx-auto max-w-4xl px-4 pb-10 pt-14 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800"><Blocks className="h-3.5 w-3.5" />Minh bạch bằng công nghệ Blockchain</span>
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">Biết rõ bữa ăn của bạn<br /><span className="text-brand-600">đến từ đâu</span></h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-600">Quét mã QR hoặc nhập mã lô để xem toàn bộ nguyên liệu, các doanh nghiệp tham gia và hành trình của thực phẩm trên bản đồ Việt Nam.</p>
        <form onSubmit={(e) => { e.preventDefault(); go(code); }} className="mx-auto mt-8 flex max-w-xl flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg sm:flex-row">
          <div className="flex flex-1 items-center gap-2 px-3">
            <Search className="h-5 w-5 text-slate-400" />
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Nhập mã lô, ví dụ B111" aria-label="Mã lô hàng" className="h-11 w-full bg-transparent text-base outline-none" />
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="lg" className="flex-1" onClick={() => setScan(true)}><ScanLine className="h-5 w-5" />Quét QR</Button>
            <Button type="submit" size="lg" className="flex-1" disabled={!code.trim()}>Tra cứu</Button>
          </div>
        </form>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-12">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Lô hàng mẫu để trải nghiệm</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(samples || []).map((s) => (
            <Link key={s.code} to={`/trace/${s.code}`}>
              <Card className="flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md">
                <Thumb src={s.image} className="h-14 w-14" />
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">{s.product_name}</div>
                  <div className="text-sm text-slate-500"><span className="font-mono font-semibold text-brand-700">{s.code}</span> · {qty(s.quantity, s.unit)}</div>
                  <div className="truncate text-xs text-slate-400">{s.enterprise_name}</div>
                </div>
              </Card>
            </Link>
          ))}
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [QrCode, 'Một lô, một mã QR', 'Mỗi lô hàng có mã định danh duy nhất xuyên suốt chuỗi cung ứng.'],
            [GitBranch, 'Truy xuất nhiều cấp', 'Lần ngược từ sản phẩm cuối tới từng nguyên liệu ban đầu.'],
            [MapPinned, 'Bản đồ hành trình', 'Theo dõi đường đi của hàng hóa giữa các doanh nghiệp.'],
            [Blocks, 'Kiểm chứng Blockchain', 'Mọi sự kiện đều có mã giao dịch và có thể đối chiếu tính toàn vẹn.'],
          ].map(([Icon, t, d]) => (
            <div key={t} className="rounded-2xl bg-emerald-50/70 p-5">
              <Icon className="h-6 w-6 text-brand-600" />
              <div className="mt-3 font-semibold text-slate-900">{t}</div>
              <p className="mt-1 text-sm text-slate-600">{d}</p>
            </div>
          ))}
        </div>
        {chain && <p className="mt-10 text-center text-xs text-slate-400">Mạng {chain.network} · Khối #{chain.blockNumber} · {chain.batchCount} lô hàng · Hợp đồng {chain.contractAddress}</p>}
      </section>
      {scan && <QrScanner open onClose={() => setScan(false)} onResult={go} />}
    </div>
  );
}
