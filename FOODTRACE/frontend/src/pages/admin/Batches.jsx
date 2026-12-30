import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GitFork, QrCode, Search, ShieldAlert } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { date, qty } from '../../services/format';
import { ImpactView, QrCard, RecallModal } from '../../components/Common';
import { Alert, Button, Card, Input, Loading, Modal, PageHeader, StatusBadge, Table, Td, Thumb } from '../../components/ui';

export default function Batches() {
  const { data, error, reload } = useApi('/admin/batches');
  const [q, setQ] = useState('');
  const [impact, setImpact] = useState(null);
  const [recall, setRecall] = useState(null);
  const [qr, setQr] = useState(null);
  const rows = (data || []).filter((b) => `${b.code} ${b.product_name} ${b.enterprise_name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader title="Lô hàng & thu hồi" desc="Theo dõi toàn bộ lô hàng, truy vết xuôi các sản phẩm bị ảnh hưởng và thực hiện thu hồi." />
      {error && <Alert tone="danger">{error}</Alert>}
      <Card>
        <div className="relative border-b border-slate-100 p-4"><Search className="absolute left-7 top-7 h-4 w-4 text-slate-400" /><Input className="pl-9" placeholder="Tìm lô hàng..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {!data ? <Loading /> : (
          <Table head={['Lô hàng', 'Đơn vị tạo', 'Số lượng', 'Ngày SX', 'Trạng thái', '']}>
            {rows.map((b) => (
              <tr key={b.id} className="hover:bg-slate-50">
                <Td><Link to={`/trace/${b.code}`} className="flex items-center gap-3 hover:text-brand-700"><Thumb src={b.display_image} /><div><div className="font-medium">{b.product_name}</div><div className="font-mono text-xs text-slate-500">{b.code}</div></div></Link></Td>
                <Td>{b.enterprise_code} · {b.enterprise_name}</Td>
                <Td>{qty(b.quantity, b.unit)}</Td>
                <Td>{date(b.production_date)}</Td>
                <Td><StatusBadge status={b.status} /></Td>
                <Td className="whitespace-nowrap text-right">
                  <Button size="sm" variant="outline" onClick={() => setQr(b)}><QrCode className="h-3.5 w-3.5" />QR</Button>{' '}
                  <Button size="sm" variant="outline" onClick={() => setImpact(b)}><GitFork className="h-3.5 w-3.5" />Truy vết xuôi</Button>{' '}
                  {!b.is_recalled && <Button size="sm" variant="danger" onClick={() => setRecall(b)}><ShieldAlert className="h-3.5 w-3.5" />Thu hồi</Button>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {impact && <Modal open wide onClose={() => setImpact(null)} title={`Phạm vi ảnh hưởng của lô ${impact.code}`}><ImpactView code={impact.code} /></Modal>}
      {qr && <Modal open onClose={() => setQr(null)} title={`Mã QR lô ${qr.code}`}><QrCard code={qr.code} batch={qr} /></Modal>}
      {recall && <RecallModal batch={recall} onClose={() => setRecall(null)} onDone={reload} />}
    </>
  );
}
