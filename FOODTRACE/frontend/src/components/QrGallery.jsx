import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { Download, ExternalLink, Printer, QrCode, Search } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { date, qty } from '../services/format';
import { Alert, Button, Card, Empty, Input, Loading, Select, StatusBadge, Tabs, Thumb } from './ui';

export function QrImage({ url, size = 160, className }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(url, { width: 360, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0f3d2e', light: '#ffffff' } })
      .then((s) => live && setSrc(s));
    return () => { live = false; };
  }, [url]);
  return src ? <img src={src} alt="Mã QR" width={size} height={size} className={className} style={{ width: size, height: size }} />
    : <div style={{ width: size, height: size }} className="animate-pulse rounded bg-slate-100" />;
}

export function QrLabel({ batch, baseUrl }) {
  const url = `${baseUrl}/trace/${encodeURIComponent(batch.code)}`;
  const download = async () => {
    const href = await QRCode.toDataURL(url, { width: 600, margin: 2, color: { dark: '#0f3d2e', light: '#ffffff' } });
    const a = document.createElement('a');
    a.href = href;
    a.download = `QR-${batch.code}.png`;
    a.click();
  };
  return (
    <Card className="flex break-inside-avoid flex-col items-center p-4 text-center">
      <div className="mb-3 flex w-full items-center justify-between border-b border-stone-100 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-700">
        <span>Nhãn lô hàng</span>
        <span>FOODTRACE</span>
      </div>
      <div className="flex w-full items-center gap-2.5 text-left">
        <Thumb src={batch.image || batch.display_image} className="h-10 w-10" />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-slate-900" title={batch.product_name}>{batch.product_name}</div>
          <div className="truncate text-xs text-slate-500">{batch.enterprise_name}</div>
        </div>
      </div>
      <div className="mt-3 border border-brand-800 p-1.5">
        <QrImage url={url} size={150} />
      </div>
      <div className="mt-2 font-mono text-base font-bold tracking-wide text-ink">{batch.code}</div>
      <div className="text-xs text-slate-500">{qty(batch.quantity, batch.unit)} · {date(batch.production_date)}</div>
      <div className="mt-2"><StatusBadge status={batch.status} /></div>
      <div className="no-print mt-3 flex w-full gap-1.5">
        <Link to={`/trace/${batch.code}`} className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-md bg-brand-800 text-xs font-medium text-white hover:bg-brand-900"><ExternalLink className="h-3.5 w-3.5" />Mở hồ sơ</Link>
        <Button size="sm" variant="outline" title="Tải mã QR" onClick={download}><Download className="h-3.5 w-3.5" /></Button>
      </div>
    </Card>
  );
}

export default function QrGallery() {
  const { data, error } = useApi('/public/qr');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [cat, setCat] = useState('');
  const [limit, setLimit] = useState(24);
  const cats = useMemo(() => [...new Set((data?.batches || []).map((b) => b.category))].sort(), [data]);
  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loading />;
  const rows = data.batches.filter((b) => (kind === 'all' || b.kind === kind) && (!cat || b.category === cat)
    && `${b.code} ${b.product_name} ${b.enterprise_name} ${b.province}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-4">
      <Alert className="no-print" title="Cách quét mã QR bằng điện thoại">
        Kết nối điện thoại cùng mạng Wi-Fi với máy tính này, mở camera và hướng vào một mã QR bên dưới. Mã QR dẫn tới <span className="font-mono">{data.baseUrl}</span>.
      </Alert>
      <Card className="no-print flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-56 flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><Input className="pl-9" placeholder="Tìm mã lô, sản phẩm, doanh nghiệp..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Tabs value={kind} onChange={setKind} tabs={[{ value: 'all', label: 'Tất cả' }, { value: 'PROCESSED', label: 'Lô chế biến' }, { value: 'PRODUCTION', label: 'Nguyên liệu gốc' }]} />
        <Select className="w-48" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Mọi nhóm sản phẩm</option>{cats.map((c) => <option key={c}>{c}</option>)}</Select>
        <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" />In</Button>
      </Card>
      <p className="no-print text-sm text-slate-500">{rows.length} mã QR</p>
      {!rows.length ? <Card><Empty icon={QrCode} title="Không có lô hàng phù hợp" /></Card> : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {rows.slice(0, limit).map((b) => <QrLabel key={b.id} batch={b} baseUrl={data.baseUrl} />)}
        </div>
      )}
      {rows.length > limit && <div className="no-print text-center"><Button variant="outline" onClick={() => setLimit(limit + 24)}>Xem thêm</Button></div>}
    </div>
  );
}
