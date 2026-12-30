import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PackageSearch, ScanLine } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import TraceView from '../../components/TraceView';
import QrScanner, { parseCode } from '../../components/QrScanner';
import { Alert, Button, Card, Empty, Input, Loading, PageHeader, Select } from '../../components/ui';

export default function Trace() {
  const [params, setParams] = useSearchParams();
  const code = params.get('code') || '';
  const [input, setInput] = useState(code);
  const [scan, setScan] = useState(false);
  const { data: batches } = useApi('/enterprise/batches');
  const { data, error, loading } = useApi(code ? `/public/trace/${encodeURIComponent(code)}` : null);
  const go = (c) => { const v = parseCode(c); setInput(v); setParams(v ? { code: v } : {}); };
  return (
    <>
      <PageHeader title="Truy xuất nguồn gốc" desc="Tra cứu nguồn gốc của lô hàng bạn đang quản lý hoặc bất kỳ mã lô nào." />
      <Card className="mb-6 flex flex-wrap gap-2 p-4">
        <Select className="w-full sm:w-72" value={(batches || []).some((b) => b.code === code) ? code : ''} onChange={(e) => go(e.target.value)}>
          <option value="">-- Chọn lô của tôi --</option>
          {(batches || []).map((b) => <option key={b.id} value={b.code}>{b.code} · {b.product_name}</option>)}
        </Select>
        <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); go(input); }}>
          <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Nhập mã lô" className="font-mono uppercase" />
          <Button type="submit">Tra cứu</Button>
        </form>
        <Button variant="outline" onClick={() => setScan(true)}><ScanLine className="h-4 w-4" />Quét QR</Button>
      </Card>
      {!code && <Card><Empty icon={PackageSearch} title="Chọn một lô hàng để truy xuất" /></Card>}
      {code && loading && <Loading />}
      {code && !loading && error && <Alert tone="danger">{error}</Alert>}
      {code && !loading && !error && data && <div className="[&_nav]:top-16"><TraceView key={data.batch.code} data={data} /></div>}
      {scan && <QrScanner open onClose={() => setScan(false)} onResult={go} />}
    </>
  );
}
