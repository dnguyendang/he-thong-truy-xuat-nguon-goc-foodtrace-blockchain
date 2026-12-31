import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Blocks, GitBranch, MapPinned, ScanLine, Search, ShieldCheck } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import PublicHeader, { PublicFooter } from './PublicHeader';
import QrScanner, { parseCode } from '../../components/QrScanner';
import { QrLabel } from '../../components/QrGallery';
import { Button } from '../../components/ui';

const STEPS = [
  ['01', 'Khai báo lô hàng', 'Doanh nghiệp ghi nhận sản xuất, chế biến và giao nhận. Mỗi sự kiện có mã giao dịch.'],
  ['02', 'Gắn mã QR', 'Mã lô đi cùng hàng hóa. Người mua quét mã để mở hồ sơ truy xuất.'],
  ['03', 'Lần theo nguyên liệu', 'Hệ thống dựng cây nguồn gốc từ sản phẩm cuối về từng nguyên liệu ban đầu.'],
  ['04', 'Đối chiếu Blockchain', 'Mã băm của hồ sơ được so với dữ liệu đã lưu, để phát hiện nội dung bị sửa.'],
];

export default function Home() {
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const [scan, setScan] = useState(false);
  const { data: catalog } = useApi('/public/qr');
  const { data: chain } = useApi('/public/chain');
  const longCodes = ['B116', 'B403'];
  const byCode = new Map((catalog?.batches || []).map((b) => [b.code, b]));
  const featured = longCodes.map((c) => byCode.get(c)).filter(Boolean);
  const seen = new Set(featured.map((b) => b.product_name));
  for (const b of catalog?.batches || []) {
    if (featured.length < 8 && !seen.has(b.product_name) && !longCodes.includes(b.code)) {
      seen.add(b.product_name);
      featured.push(b);
    }
  }
  const go = (c) => c && nav(`/trace/${encodeURIComponent(parseCode(c))}`);

  return (
    <div className="min-h-screen bg-paper">
      <PublicHeader />

      <section className="border-b border-stone-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-16">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-700">Cổng tra cứu công khai</p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight text-ink sm:text-5xl">Hồ sơ nguồn gốc<br />của từng lô thực phẩm</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-600">Nhập mã lô hoặc quét mã QR để xem đơn vị sản xuất, nguyên liệu cấu thành, hành trình trên bản đồ Việt Nam và kết quả đối chiếu Blockchain.</p>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand-700" />Đối chiếu được với sổ cái</span>
              <span className="inline-flex items-center gap-2"><GitBranch className="h-4 w-4 text-brand-700" />Truy xuất nhiều cấp</span>
              <span className="inline-flex items-center gap-2"><MapPinned className="h-4 w-4 text-brand-700" />Hành trình theo địa chỉ</span>
            </div>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); go(code); }} className="rounded-lg border border-stone-200 bg-paper p-5 shadow-card">
            <div className="border-b border-stone-200 pb-3">
              <div className="text-sm font-semibold text-ink">Tra cứu lô hàng</div>
              <p className="mt-1 text-xs text-slate-500">Mã lô in trên nhãn hoặc trong mã QR, ví dụ B111, B116, B403.</p>
            </div>
            <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="lot-code">Mã lô</label>
            <div className="mt-1.5 flex items-center gap-2 rounded-md border border-stone-300 bg-white px-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input id="lot-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Nhập mã lô" aria-label="Mã lô hàng" className="h-11 w-full bg-transparent text-base outline-none" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button variant="outline" size="lg" onClick={() => setScan(true)}><ScanLine className="h-5 w-5" />Quét QR</Button>
              <Button type="submit" size="lg" disabled={!code.trim()}>Tra cứu</Button>
            </div>
            {chain && (
              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-200 pt-4 text-center">
                <div><dt className="text-[11px] uppercase tracking-wide text-slate-500">Mạng</dt><dd className="mt-1 text-xs font-semibold leading-4 text-ink">{chain.network}</dd></div>
                <div><dt className="text-[11px] uppercase tracking-wide text-slate-500">Khối</dt><dd className="mt-1 text-sm font-semibold text-ink">#{chain.blockNumber}</dd></div>
                <div><dt className="text-[11px] uppercase tracking-wide text-slate-500">Lô hàng</dt><dd className="mt-1 text-sm font-semibold text-ink">{chain.batchCount}</dd></div>
              </dl>
            )}
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Hồ sơ mẫu</p>
            <h2 className="mt-1 text-2xl font-semibold text-ink">Mã QR để quét thử</h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">B116 và B403 là hai chuỗi dài, nhiều mắt xích. Điện thoại cùng mạng Wi-Fi có thể quét trực tiếp, hoặc bấm Mở để xem hồ sơ.</p>
          </div>
          {catalog && <Link to="/qr" className="text-sm font-medium text-brand-800 hover:underline">Xem tất cả {catalog.batches.length} mã QR</Link>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((b) => <QrLabel key={b.id} batch={b} baseUrl={catalog.baseUrl} />)}
        </div>
      </section>

      <section className="border-y border-stone-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-700">Quy trình</p>
          <h2 className="mt-1 text-2xl font-semibold text-ink">Từ khai báo đến lúc người mua kiểm tra</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([n, t, d]) => (
              <div key={n} className="border-t-2 border-brand-800 pt-4">
                <div className="text-sm text-gold-600">{n}</div>
                <div className="mt-2 font-semibold text-ink">{t}</div>
                <p className="mt-2 text-sm leading-6 text-slate-600">{d}</p>
              </div>
            ))}
          </div>
          {chain && (
            <p className="mt-8 flex items-center gap-2 text-xs text-slate-500">
              <Blocks className="h-3.5 w-3.5" />
              Hợp đồng {chain.contractAddress}
            </p>
          )}
        </div>
      </section>

      <PublicFooter />
      {scan && <QrScanner open onClose={() => setScan(false)} onResult={go} />}
    </div>
  );
}
