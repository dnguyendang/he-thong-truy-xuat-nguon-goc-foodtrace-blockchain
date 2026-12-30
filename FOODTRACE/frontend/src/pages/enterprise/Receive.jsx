import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, PackageCheck, QrCode, X } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { post } from '../../services/api';
import { qty } from '../../services/format';
import ShipmentCard from './ShipmentCard';
import { Alert, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Tabs, Textarea, useToast } from '../../components/ui';

function AcceptModal({ s, onClose, onDone }) {
  const toast = useToast();
  const [vals, setVals] = useState(() => Object.fromEntries(s.items.map((i) => [i.id, String(i.quantity)])));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const short = s.items.some((i) => Number(vals[i.id]) < i.quantity);
  const invalid = s.items.some((i) => !(Number(vals[i.id]) > 0) || Number(vals[i.id]) > i.quantity);
  const submit = async () => {
    setBusy(true);
    try {
      await post(`/enterprise/shipments/${s.id}/accept`, { note, items: s.items.map((i) => ({ id: i.id, receivedQuantity: Number(vals[i.id]) })) });
      toast(`Đã nhận hàng phiếu ${s.code}`); onDone(); onClose();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={`Xác nhận nhận hàng ${s.code}`} footer={<Button loading={busy} disabled={invalid || (short && !note.trim())} onClick={submit}>Xác nhận nhận hàng</Button>}>
      <div className="space-y-3">
        {s.items.map((i) => (
          <div key={i.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
            <div className="flex-1 text-sm"><div className="font-medium">{i.product_name}</div><div className="text-xs text-slate-500">Lô {i.batch_code} · Xuất {qty(i.quantity, i.unit)}</div></div>
            <div className="w-28"><div className="mb-1 text-[11px] text-slate-500">Thực nhận ({i.unit})</div>
              <Input type="number" min="0" max={i.quantity} step="any" value={vals[i.id]} onChange={(e) => setVals({ ...vals, [i.id]: e.target.value })} /></div>
          </div>
        ))}
        {invalid && <Alert tone="danger">Số lượng thực nhận phải lớn hơn 0 và không vượt số lượng xuất.</Alert>}
        {short && !invalid && <Alert tone="warning">Số lượng thực nhận ít hơn số lượng xuất. Hệ thống sẽ lập biên bản chênh lệch.</Alert>}
        <Field label={short ? 'Biên bản chênh lệch' : 'Ghi chú khi nhận'} required={short}><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function RejectModal({ s, onClose, onDone }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { await post(`/enterprise/shipments/${s.id}/reject`, { note }); toast(`Đã từ chối phiếu ${s.code}`); onDone(); onClose(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={`Từ chối nhận hàng ${s.code}`} footer={<Button variant="destructive" loading={busy} disabled={!note.trim()} onClick={submit}>Từ chối</Button>}>
      <p className="mb-3 text-sm text-slate-600">Hàng sẽ được hoàn lại kho của {s.from_name}.</p>
      <Field label="Lý do từ chối" required><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    </Modal>
  );
}

export default function Receive() {
  const { data, error, reload } = useApi('/enterprise/shipments?direction=in');
  const [tab, setTab] = useState('pending');
  const [modal, setModal] = useState(null);
  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loading />;
  const pending = data.filter((s) => s.status === 'PENDING');
  const list = tab === 'pending' ? pending : data.filter((s) => s.status !== 'PENDING');
  return (
    <>
      <PageHeader title="Nhận hàng" desc="Kiểm tra và xác nhận các lô hàng được gửi tới đơn vị của bạn." />
      <div className="mb-4"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'pending', label: `Chờ nhận (${pending.length})` }, { value: 'done', label: 'Đã xử lý' }]} /></div>
      <div className="space-y-3">
        {!list.length && <Card><Empty icon={PackageCheck} title={tab === 'pending' ? 'Không có hàng đang chờ nhận' : 'Chưa có phiếu nào'} /></Card>}
        {list.map((s) => (
          <ShipmentCard key={s.id} s={s}>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              {s.items.map((i) => (
                <span key={i.id} className="flex gap-2 text-xs font-medium">
                  <Link to={`/app/trace?code=${i.batch_code}`} className="text-brand-700 hover:underline">Xem nguồn gốc {i.batch_code}</Link>
                  {s.status === 'ACCEPTED' && <Link to={`/app/qr?code=${i.batch_code}`} className="inline-flex items-center gap-1 text-slate-600 hover:underline"><QrCode className="h-3.5 w-3.5" />Mã QR</Link>}
                </span>
              ))}
              {s.status === 'PENDING' && (
                <div className="ml-auto flex gap-2">
                  <Button variant="danger" onClick={() => setModal({ t: 'reject', s })}><X className="h-4 w-4" />Từ chối</Button>
                  <Button onClick={() => setModal({ t: 'accept', s })}><Check className="h-4 w-4" />Nhận hàng</Button>
                </div>
              )}
            </div>
          </ShipmentCard>
        ))}
      </div>
      {modal?.t === 'accept' && <AcceptModal s={modal.s} onClose={() => setModal(null)} onDone={reload} />}
      {modal?.t === 'reject' && <RejectModal s={modal.s} onClose={() => setModal(null)} onDone={reload} />}
    </>
  );
}
