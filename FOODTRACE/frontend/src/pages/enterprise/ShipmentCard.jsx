import { ArrowRight, Truck } from 'lucide-react';
import { dateTime, qty } from '../../services/format';
import { TxLink } from '../../components/Chain';
import { Alert, Card, ShipBadge, Thumb } from '../../components/ui';

export default function ShipmentCard({ s, children }) {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><span className="font-mono text-sm font-semibold text-slate-900">{s.code}</span><ShipBadge status={s.status} /></div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-slate-700">{s.from_name}<ArrowRight className="h-4 w-4 text-slate-400" />{s.to_name}</div>
          <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500">
            <span>Xuất: {dateTime(s.shipped_at)}</span>
            {s.closed_at && <span>Xử lý: {dateTime(s.closed_at)}</span>}
            {s.vehicle && <span className="flex items-center gap-1"><Truck className="h-3 w-3" />{s.vehicle}</span>}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1"><TxLink hash={s.tx_hash} />{s.receipt_tx_hash && <TxLink hash={s.receipt_tx_hash} />}</div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {s.items.map((i) => (
          <div key={i.id} className="flex items-center gap-2 rounded-lg bg-slate-50 py-1.5 pl-1.5 pr-3">
            <Thumb src={i.display_image} className="h-8 w-8" />
            <div className="text-xs"><div className="font-medium text-slate-800">{i.product_name} <span className="font-mono text-slate-500">{i.batch_code}</span></div>
              <div className="text-slate-500">{s.status === 'ACCEPTED' && i.received_quantity < i.quantity ? `Nhận ${qty(i.received_quantity, i.unit)} / ${qty(i.quantity, i.unit)}` : qty(i.quantity, i.unit)}</div></div>
          </div>
        ))}
      </div>
      {s.note && <p className="mt-2 text-sm text-slate-600">Ghi chú: {s.note}</p>}
      {s.has_discrepancy && <Alert tone="warning" className="mt-3" title="Biên bản chênh lệch">{s.receipt_note}</Alert>}
      {s.status === 'REJECTED' && <Alert tone="danger" className="mt-3" title="Lý do từ chối">{s.receipt_note}</Alert>}
      {children}
    </Card>
  );
}
