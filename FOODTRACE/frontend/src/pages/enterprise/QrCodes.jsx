import { useSearchParams } from 'react-router-dom';
import { QrCode } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { qty } from '../../services/format';
import { QrCard } from '../../components/Common';
import { Alert, Card, Empty, Loading, PageHeader, StatusBadge, Thumb, cn } from '../../components/ui';

export default function QrCodes() {
  const [params, setParams] = useSearchParams();
  const { data, error } = useApi('/enterprise/batches');
  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loading />;
  const current = data.find((b) => b.code === params.get('code')) || data[0];
  return (
    <>
      <div className="no-print"><PageHeader title="QR Code" desc="Mỗi lô hàng có một mã QR duy nhất dẫn tới trang truy xuất công khai." /></div>
      {!current ? <Card><Empty icon={QrCode} title="Chưa có lô hàng nào" /></Card> : (
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <Card className="no-print max-h-[640px] divide-y divide-slate-100 overflow-y-auto">
            {data.map((b) => (
              <button key={b.id} onClick={() => setParams({ code: b.code })} className={cn('flex w-full items-center gap-3 p-3 text-left hover:bg-slate-50', current.id === b.id && 'bg-brand-50 hover:bg-brand-50')}>
                <Thumb src={b.display_image} />
                <div className="min-w-0 flex-1"><div className="font-medium text-slate-900">{b.product_name}</div><div className="text-xs text-slate-500"><span className="font-mono">{b.code}</span> · {qty(b.quantity, b.unit)}</div></div>
                <StatusBadge status={b.status} />
              </button>
            ))}
          </Card>
          <Card className="h-fit p-6"><QrCard key={current.code} code={current.code} batch={current} /></Card>
        </div>
      )}
    </>
  );
}
