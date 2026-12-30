import { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Link2, ShieldCheck, XCircle } from 'lucide-react';
import { get } from '../services/api';
import { EVENT_TYPES, METHOD_LABELS, dateTime, shortHash } from '../services/format';
import { Alert, Badge, Button, Loading, Modal, cn } from './ui';

export function CopyText({ value, className }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" title={value} onClick={() => { navigator.clipboard?.writeText(value); setOk(true); setTimeout(() => setOk(false), 1200); }}
      className={cn('inline-flex items-center gap-1 font-mono text-xs text-slate-500 hover:text-slate-800', className)}>
      {shortHash(value)} {ok ? <CheckCircle2 className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

export function TxLink({ hash }) {
  const [open, setOpen] = useState(false);
  if (!hash) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 hover:bg-brand-50 hover:text-brand-700">
        <Link2 className="h-3 w-3" />{shortHash(hash)}
      </button>
      {open && <TxModal hash={hash} onClose={() => setOpen(false)} />}
    </>
  );
}

export function TxModal({ hash, onClose }) {
  const [tx, setTx] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { get(`/public/chain/tx/${hash}`).then(setTx).catch((e) => setErr(e.message)); }, [hash]);
  const Row = ({ k, v }) => (
    <div className="grid grid-cols-3 gap-2 py-1.5 text-sm"><span className="text-slate-500">{k}</span><span className="col-span-2 break-all font-mono text-xs text-slate-800">{v}</span></div>
  );
  return (
    <Modal open onClose={onClose} title="Chi tiết giao dịch Blockchain" wide>
      {err && <Alert tone="danger">{err}</Alert>}
      {!tx && !err && <Loading />}
      {tx && (
        <div className="space-y-4">
          <div className="divide-y divide-slate-100">
            <Row k="Mã giao dịch" v={tx.hash} />
            <Row k="Trạng thái" v={<Badge className="bg-emerald-100 text-emerald-800">{tx.status}</Badge>} />
            <Row k="Hàm hợp đồng" v={`${tx.method}() · ${METHOD_LABELS[tx.method] || ''}`} />
            <Row k="Khối" v={`#${tx.blockNumber}`} />
            <Row k="Hash khối" v={tx.blockHash} />
            <Row k="Người gửi" v={tx.from} />
            <Row k="Smart contract" v={tx.to} />
            <Row k="Gas đã dùng" v={tx.gasUsed.toLocaleString('vi-VN')} />
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold">Sự kiện phát sinh ({tx.events.length})</h4>
            <div className="space-y-2">
              {tx.events.map((e, i) => (
                <div key={i} className="rounded-lg bg-slate-900 p-3 text-xs text-slate-200">
                  <div className="mb-1 font-semibold text-emerald-400">event {e.event}</div>
                  {Object.entries(e.args).map(([k, v]) => <div key={k} className="break-all font-mono"><span className="text-slate-400">{k}:</span> {v}</div>)}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function Timeline({ events, showBatch = true }) {
  return (
    <ol className="relative ml-2 border-l-2 border-slate-200">
      {events.map((e) => (
        <li key={e.id} className="relative mb-5 pl-6 last:mb-0">
          <span className={cn('absolute -left-[7px] top-1 h-3 w-3 rounded-full ring-4 ring-white', EVENT_TYPES[e.type]?.color)} />
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{dateTime(e.occurred_at)}</span>
            <span className="font-medium text-slate-700">{EVENT_TYPES[e.type]?.label}</span>
            {showBatch && <span className="rounded bg-slate-100 px-1.5 font-mono">{e.batch_code}</span>}
          </div>
          <div className="mt-0.5 text-sm font-medium text-slate-900">{e.title}</div>
          <div className="text-sm text-slate-600">{e.description}</div>
          {e.type === 'ADJUSTED' && <div className="text-sm text-violet-700">{e.payload.field}: {e.payload.newValue}</div>}
          <div className="mt-1"><TxLink hash={e.tx_hash} /></div>
        </li>
      ))}
    </ol>
  );
}

export function VerifyPanel({ code, autoRun }) {
  const [res, setRes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [showAll, setShowAll] = useState(false);
  const run = async () => {
    setLoading(true); setErr('');
    try { setRes(await get(`/public/trace/${encodeURIComponent(code)}/verify`)); } catch (e) { setErr(e.message); } finally { setLoading(false); }
  };
  useEffect(() => { if (autoRun) run(); }, []); // eslint-disable-line
  const list = res ? (showAll ? res.checks : res.checks.filter((c) => !c.ok).concat(res.checks.filter((c) => c.ok)).slice(0, 6)) : [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-slate-600">
          Hệ thống tính lại mã băm (keccak256) của lô hàng, toàn bộ nguyên liệu và các lần giao nhận trong cơ sở dữ liệu, rồi đối chiếu với dữ liệu đã lưu trên smart contract.
        </p>
        <Button onClick={run} loading={loading}><ShieldCheck className="h-4 w-4" />{res ? 'Kiểm tra lại' : 'Kiểm tra dữ liệu Blockchain'}</Button>
      </div>
      {err && <Alert tone="danger">{err}</Alert>}
      {res && (
        <>
          <Alert tone={res.valid ? 'success' : 'danger'} title={res.valid ? 'Dữ liệu toàn vẹn' : `Phát hiện ${res.failed} sai lệch`}>
            {res.valid ? `Cả ${res.total} bản ghi đều khớp với Blockchain.` : 'Có dữ liệu trong cơ sở dữ liệu đã bị thay đổi sau khi ghi lên Blockchain.'} Kiểm tra lúc {dateTime(res.checkedAt)}.
          </Alert>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {list.map((c, i) => (
              <div key={i} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                {c.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <XCircle className="h-4 w-4 text-red-500" />}
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-slate-800">{c.label}</div>
                  {c.detail && <div className="text-xs text-red-600">{c.detail}</div>}
                  <div className="flex flex-wrap gap-x-4 text-[11px] text-slate-400">
                    <span>CSDL: <CopyText value={c.computed} /></span>
                    <span>Chuỗi: <CopyText value={c.onChain} /></span>
                  </div>
                </div>
                <TxLink hash={c.txHash} />
              </div>
            ))}
          </div>
          {res.checks.length > 6 && (
            <Button variant="ghost" size="sm" onClick={() => setShowAll(!showAll)}>{showAll ? 'Thu gọn' : `Xem tất cả ${res.checks.length} bản ghi`}</Button>
          )}
        </>
      )}
    </div>
  );
}
