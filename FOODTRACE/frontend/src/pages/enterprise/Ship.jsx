import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Package, Truck } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { post } from '../../services/api';
import { ENT_TYPES, today } from '../../services/format';
import StockPicker, { pickerState, usableStock } from './StockPicker';
import ShipmentCard from './ShipmentCard';
import { Button, Card, CardHeader, Empty, Field, Input, Loading, PageHeader, Select, Tabs, Textarea, useToast } from '../../components/ui';

export default function Ship() {
  const toast = useToast();
  const [params] = useSearchParams();
  const { data: inv, reload } = useApi('/enterprise/inventory');
  const { data: partners } = useApi('/enterprise/partners');
  const { data: out, reload: reloadOut } = useApi('/enterprise/shipments?direction=out');
  const [tab, setTab] = useState('new');
  const [sel, setSel] = useState(() => (params.get('batch') ? { [params.get('batch')]: '' } : {}));
  const [f, setF] = useState({ toEnterpriseId: '', shippedDate: today(), vehicle: '', note: '' });
  const [busy, setBusy] = useState(false);
  if (!inv || !partners) return <Loading />;
  const stock = usableStock(inv);
  const { items, invalid } = pickerState(stock, sel);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async () => {
    setBusy(true);
    try {
      const s = await post('/enterprise/shipments', { ...f, items: items.map(({ s: b, quantity }) => ({ batchId: b.id, quantity })) });
      toast(`Đã tạo phiếu ${s.code}, đang chờ bên nhận xác nhận`);
      setSel({}); setF({ toEnterpriseId: '', shippedDate: today(), vehicle: '', note: '' });
      reload(); reloadOut(); setTab('list');
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Xuất hàng" desc="Hàng xuất được trừ khỏi kho ngay và chỉ vào kho bên nhận sau khi họ xác nhận." />
      <div className="mb-4"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'new', label: 'Tạo phiếu xuất' }, { value: 'list', label: `Phiếu đã xuất (${out?.length || 0})` }]} /></div>
      {tab === 'new' ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
          <Card className="h-fit"><CardHeader icon={Package} title="Chọn lô hàng cần xuất" /><StockPicker stock={stock} value={sel} onChange={setSel} /></Card>
          <Card className="h-fit">
            <CardHeader icon={Truck} title="Thông tin giao hàng" />
            <div className="space-y-4 p-5">
              <Field label="Doanh nghiệp nhận" required>
                <Select value={f.toEnterpriseId} onChange={set('toEnterpriseId')}>
                  <option value="">-- Chọn bên nhận --</option>
                  {Object.entries(ENT_TYPES).map(([k, t]) => (
                    <optgroup key={k} label={t.label}>{partners.filter((p) => p.type === k).map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</optgroup>
                  ))}
                </Select>
              </Field>
              <Field label="Ngày xuất"><Input type="date" max={today()} value={f.shippedDate} onChange={set('shippedDate')} /></Field>
              <Field label="Phương tiện vận chuyển"><Input value={f.vehicle} onChange={set('vehicle')} placeholder="Xe tải lạnh 29C-123.45" /></Field>
              <Field label="Ghi chú"><Textarea rows={2} value={f.note} onChange={set('note')} /></Field>
              <Button className="w-full" size="lg" loading={busy} disabled={!items.length || invalid || !f.toEnterpriseId} onClick={submit}>Xuất {items.length || ''} lô hàng</Button>
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-3">
          {!out ? <Loading /> : out.length ? out.map((s) => <ShipmentCard key={s.id} s={s} />) : <Card><Empty icon={Truck} title="Chưa có phiếu xuất nào" /></Card>}
        </div>
      )}
    </>
  );
}
