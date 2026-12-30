import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { addDays, qty, today } from '../../services/format';
import { ImageUpload, QrCard } from '../../components/Common';
import { TxLink } from '../../components/Chain';
import { Button, Card, Field, Input, Select, Textarea, Thumb } from '../../components/ui';

export const emptyBatch = (ent) => ({ code: '', productId: '', quantity: '', productionDate: today(), expiryDate: '', location: ent.address, note: '', imageUrl: '' });

export default function BatchFields({ f, setF, products, dateLabel = 'Ngày sản xuất' }) {
  const product = products.find((p) => p.id === Number(f.productId));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pickProduct = (id) => {
    const p = products.find((x) => x.id === Number(id));
    setF({ ...f, productId: id, expiryDate: p ? addDays(f.productionDate, p.shelf_life_days) : '' });
  };
  const pickDate = (d) => setF({ ...f, productionDate: d, expiryDate: product && d ? addDays(d, product.shelf_life_days) : f.expiryDate });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Sản phẩm" required>
        <Select value={f.productId} onChange={(e) => pickProduct(e.target.value)}>
          <option value="">-- Chọn sản phẩm --</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.category})</option>)}
        </Select>
      </Field>
      <Field label={`Số lượng${product ? ` (${product.unit})` : ''}`} required>
        <Input type="number" min="0" step="any" value={f.quantity} onChange={set('quantity')} placeholder="0" />
      </Field>
      <Field label={dateLabel} required><Input type="date" max={today()} value={f.productionDate} onChange={(e) => pickDate(e.target.value)} /></Field>
      <Field label="Hạn sử dụng" required><Input type="date" min={f.productionDate} value={f.expiryDate} onChange={set('expiryDate')} /></Field>
      <Field label="Mã lô" hint="Để trống để hệ thống tự sinh"><Input className="font-mono uppercase" value={f.code} onChange={set('code')} placeholder="Tự động" /></Field>
      <Field label="Địa điểm sản xuất"><Input value={f.location} onChange={set('location')} /></Field>
      <Field label="Ghi chú / mô tả" className="sm:col-span-2"><Textarea rows={2} value={f.note} onChange={set('note')} placeholder="Quy trình, chứng nhận, thực đơn..." /></Field>
      <div className="sm:col-span-2">
        <div className="mb-1.5 text-sm font-medium text-slate-700">Hình ảnh lô hàng</div>
        <ImageUpload value={f.imageUrl} fallback={product?.image_url} onChange={(imageUrl) => setF((p) => ({ ...p, imageUrl }))} />
      </div>
    </div>
  );
}

export function BatchCreated({ batch, onNew }) {
  return (
    <Card className="mx-auto max-w-xl p-8 text-center">
      <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
      <h2 className="mt-3 text-xl font-bold text-slate-900">Đã tạo lô {batch.code}</h2>
      <div className="mt-4 flex items-center justify-center gap-3">
        <Thumb src={batch.display_image} />
        <div className="text-left"><div className="font-medium">{batch.product_name}</div><div className="text-sm text-slate-500">{qty(batch.quantity, batch.unit)} đã được cộng vào kho</div></div>
      </div>
      <div className="mt-4 text-sm text-slate-500">Giao dịch Blockchain: <TxLink hash={batch.tx_hash} /></div>
      <div className="mt-5"><QrCard code={batch.code} batch={batch} /></div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link to={`/app/ship?batch=${batch.id}`} className="inline-flex h-10 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700">Xuất lô này</Link>
        <Link to={`/app/qr?code=${batch.code}`} className="inline-flex h-10 items-center rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">Xem QR</Link>
        <Link to={`/trace/${batch.code}`} className="inline-flex h-10 items-center rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">Truy xuất</Link>
        <Button variant="ghost" onClick={onNew}>Tạo lô khác</Button>
      </div>
    </Card>
  );
}
