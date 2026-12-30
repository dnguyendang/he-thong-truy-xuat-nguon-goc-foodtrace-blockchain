import { useState } from 'react';
import { ArrowRight, Layers, PackagePlus } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../hooks/useAuth';
import { post } from '../../services/api';
import { qty } from '../../services/format';
import BatchFields, { BatchCreated, emptyBatch } from './BatchFields';
import StockPicker, { pickerState, usableStock } from './StockPicker';
import { Button, Card, CardHeader, Loading, PageHeader, useToast } from '../../components/ui';

export default function Process() {
  const { user } = useAuth();
  const toast = useToast();
  const { data: products } = useApi('/enterprise/products');
  const { data: inv, reload } = useApi('/enterprise/inventory');
  const [f, setF] = useState(() => emptyBatch(user.enterprise));
  const [sel, setSel] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  if (!products || !inv) return <Loading />;
  const stock = usableStock(inv);
  const { items, invalid } = pickerState(stock, sel);
  const product = products.find((p) => p.id === Number(f.productId));

  const submit = async () => {
    setBusy(true);
    try {
      setDone(await post('/enterprise/batches/processed', { ...f, inputs: items.map(({ s, quantity }) => ({ batchId: s.id, quantity })) }));
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  if (done) return <BatchCreated batch={done} onNew={() => { setDone(null); setSel({}); setF(emptyBatch(user.enterprise)); reload(); }} />;

  return (
    <>
      <PageHeader title="Tạo lô hàng mới" desc="Chế biến một lô sản phẩm từ một hoặc nhiều lô nguyên liệu đang có trong kho." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="h-fit">
          <CardHeader icon={Layers} title="1. Chọn nguyên liệu đầu vào" desc="Mỗi nguyên liệu được liên kết theo đúng mã lô và số lượng sử dụng." />
          <StockPicker stock={stock} value={sel} onChange={setSel} />
        </Card>
        <Card className="h-fit">
          <CardHeader icon={PackagePlus} title="2. Thông tin lô đầu ra" />
          <div className="p-5"><BatchFields f={f} setF={setF} products={products} dateLabel="Ngày chế biến" /></div>
        </Card>
      </div>
      <Card className="mt-6 p-5">
        <h3 className="mb-3 font-semibold text-slate-900">3. Xác nhận</h3>
        <div className="flex flex-col gap-4 md:flex-row md:items-center">
          <div className="flex flex-1 flex-wrap gap-2">
            {items.length ? items.map(({ s, quantity }) => (
              <span key={s.id} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs">
                <b>{s.product_name}</b> <span className="font-mono">{s.code}</span> · −{qty(quantity || 0, s.unit)} <span className="text-slate-500">(còn {qty(Math.max(0, s.stock - (quantity || 0)), s.unit)})</span>
              </span>
            )) : <span className="text-sm text-slate-400">Chưa chọn nguyên liệu</span>}
          </div>
          <ArrowRight className="hidden h-5 w-5 text-slate-400 md:block" />
          <div className="rounded-lg bg-brand-50 px-3 py-2 text-sm font-medium text-brand-800">{product ? `${product.name} · ${qty(f.quantity || 0, product.unit)}` : 'Chưa chọn sản phẩm'}</div>
          <Button size="lg" loading={busy} disabled={!items.length || invalid || !f.productId || !f.quantity} onClick={submit}>Tạo lô và ghi Blockchain</Button>
        </div>
      </Card>
    </>
  );
}
