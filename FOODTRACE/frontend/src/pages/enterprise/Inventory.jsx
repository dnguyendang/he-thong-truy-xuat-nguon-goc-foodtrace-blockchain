import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePen, GitFork, PackageSearch, QrCode, ShieldAlert, Truck, Warehouse } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../hooks/useAuth';
import { date, qty } from '../../services/format';
import { AdjustModal, ImpactView, RecallModal } from '../../components/Common';
import { Alert, Badge, Button, Card, Empty, Loading, Modal, PageHeader, StatusBadge, Table, Tabs, Td, Thumb } from '../../components/ui';

export default function Inventory() {
  const { user } = useAuth();
  const ent = user.enterprise;
  const { data, error, reload } = useApi('/enterprise/inventory');
  const [tab, setTab] = useState('stock');
  const [modal, setModal] = useState(null);
  const rows = (data || []).filter((i) => tab === 'all' || i.stock > 0);
  const close = () => setModal(null);
  return (
    <>
      <PageHeader title="Kho hàng" desc="Tồn kho được quản lý riêng theo từng lô để bảo đảm truy xuất chính xác." />
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="mb-4"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'stock', label: 'Đang còn hàng' }, { value: 'all', label: 'Tất cả lô từng có' }]} /></div>
      <Card>
        {!data ? <Loading /> : !rows.length ? <Empty icon={Warehouse} title="Kho chưa có hàng" desc="Hãy khai báo sản xuất hoặc nhận hàng từ đối tác." /> : (
          <Table head={['Lô hàng', 'Nguồn', 'Tồn kho', 'Hạn sử dụng', 'Trạng thái', 'Thao tác']}>
            {rows.map((i) => {
              const own = i.enterprise_id === ent.id;
              const usable = i.stock > 0 && i.status !== 'RECALLED' && !i.expired;
              const pct = Math.min(100, (i.stock / i.quantity) * 100);
              return (
                <tr key={i.id} className="hover:bg-slate-50">
                  <Td><div className="flex items-center gap-3"><Thumb src={i.display_image} /><div><div className="font-medium text-slate-900">{i.product_name}</div><div className="font-mono text-xs text-slate-500">{i.code}</div></div></div></Td>
                  <Td className="text-slate-600">{own ? <Badge className="bg-brand-50 text-brand-700">Tự sản xuất</Badge> : i.enterprise_name}</Td>
                  <Td className="min-w-36">
                    <div className="font-semibold">{qty(i.stock, i.unit)}</div>
                    <div className="mt-1 h-1.5 w-28 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${pct}%` }} /></div>
                    <div className="mt-0.5 text-[11px] text-slate-400">Tổng lô {qty(i.quantity, i.unit)}</div>
                  </Td>
                  <Td className={i.expired ? 'font-medium text-red-600' : ''}>{date(i.expiry_date)}{i.expired && <div className="text-xs">Đã hết hạn</div>}</Td>
                  <Td><StatusBadge status={i.status} /></Td>
                  <Td className="whitespace-nowrap">
                    <div className="flex gap-0.5">
                      {usable && ent.type !== 'SCHOOL' && <Link to={`/app/ship?batch=${i.id}`} title="Xuất hàng" className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"><Truck className="h-4 w-4" /></Link>}
                      <Link to={`/app/trace?code=${i.code}`} title="Truy xuất" className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"><PackageSearch className="h-4 w-4" /></Link>
                      <Link to={`/app/qr?code=${i.code}`} title="QR Code" className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"><QrCode className="h-4 w-4" /></Link>
                      <Button size="icon" variant="ghost" title="Truy vết xuôi" onClick={() => setModal({ t: 'impact', b: i })}><GitFork className="h-4 w-4" /></Button>
                      {own && <Button size="icon" variant="ghost" title="Điều chỉnh thông tin" onClick={() => setModal({ t: 'adjust', b: i })}><FilePen className="h-4 w-4" /></Button>}
                      {own && !i.is_recalled && <Button size="icon" variant="ghost" className="text-red-600" title="Thu hồi" onClick={() => setModal({ t: 'recall', b: i })}><ShieldAlert className="h-4 w-4" /></Button>}
                    </div>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
      {modal?.t === 'impact' && <Modal open wide onClose={close} title={`Phạm vi ảnh hưởng của lô ${modal.b.code}`}><ImpactView code={modal.b.code} /></Modal>}
      {modal?.t === 'adjust' && <AdjustModal batch={modal.b} onClose={close} onDone={reload} />}
      {modal?.t === 'recall' && <RecallModal batch={modal.b} onClose={close} onDone={reload} />}
    </>
  );
}
