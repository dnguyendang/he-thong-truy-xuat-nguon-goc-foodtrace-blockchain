import { useState } from 'react';
import { Factory } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../hooks/useAuth';
import { post } from '../../services/api';
import BatchFields, { BatchCreated, emptyBatch } from './BatchFields';
import { Alert, Button, Card, CardHeader, Loading, PageHeader, useToast } from '../../components/ui';

export default function Production() {
  const { user } = useAuth();
  const toast = useToast();
  const { data: products } = useApi('/enterprise/products');
  const [f, setF] = useState(() => emptyBatch(user.enterprise));
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  if (!user.enterprise.can_produce) return <Alert tone="warning">Đơn vị của bạn không có quyền khai báo sản xuất ban đầu.</Alert>;
  if (!products) return <Loading />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { setDone(await post('/enterprise/batches/production', f)); } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Khai báo sản xuất" desc="Tạo lô nguyên liệu ban đầu. Lô này là điểm gốc trong cây truy xuất." />
      {done ? <BatchCreated batch={done} onNew={() => { setDone(null); setF(emptyBatch(user.enterprise)); }} /> : (
        <Card className="max-w-3xl">
          <CardHeader icon={Factory} title="Thông tin lô sản xuất" desc="Sau khi lưu, hàng được cộng vào kho và sự kiện được ghi lên Blockchain." />
          <form onSubmit={submit} className="space-y-5 p-5">
            <BatchFields f={f} setF={setF} products={products} />
            <div className="flex justify-end"><Button type="submit" loading={busy} disabled={!f.productId || !f.quantity}>Khai báo và ghi Blockchain</Button></div>
          </form>
        </Card>
      )}
    </>
  );
}
