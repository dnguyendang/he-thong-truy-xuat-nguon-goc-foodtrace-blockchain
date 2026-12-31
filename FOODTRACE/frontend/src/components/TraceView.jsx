import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Blocks, CalendarDays, ChevronDown, ChevronRight, Factory, GitBranch, History, MapPin, MapPinned, Package, ShieldCheck, Sprout, Utensils } from 'lucide-react';
import { BRANCH_COLORS, ENT_TYPES, date, dateTime, img, qty } from '../services/format';
import TraceTree, { intermediaries } from './TraceTree';
import VietnamMap from './VietnamMap';
import { Timeline, TxLink, VerifyPanel } from './Chain';
import { QrCard } from './Common';
import { useApi } from '../hooks/useApi';
import { Alert, Badge, Card, CardHeader, Modal, Select, StatusBadge, Thumb, cn } from './ui';

function Ingredient({ node, color, depth = 0 }) {
  const [open, setOpen] = useState(false);
  const kids = node.children;
  const mids = intermediaries(node);
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
        {open ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />}
        <Thumb src={node.image} className={depth ? 'h-10 w-10' : 'h-14 w-14'} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{node.product_name}
          </div>
          <div className="text-sm text-slate-500">{qty(node.used, node.unit)} · Lô <span className="font-mono">{node.code}</span></div>
          <div className="text-xs text-brand-700">Cung cấp bởi {node.supplier?.name || node.producer.name}</div>
        </div>
        {node.status === 'RECALLED' ? <StatusBadge status="RECALLED" /> : <Badge className="hidden bg-emerald-100 text-emerald-800 sm:inline-flex"><ShieldCheck className="h-3 w-3" />Truy xuất được</Badge>}
      </button>
      {open && (
        <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:pl-12">
          <div className="mb-2 grid gap-1 text-xs text-slate-600 sm:grid-cols-2">
            <div><b>{node.kind === 'PRODUCTION' ? 'Nơi sản xuất' : 'Nơi chế biến'}:</b> {node.producer.name} – {node.location}</div>
            <div><b>Ngày sản xuất:</b> {date(node.production_date)} · <b>HSD:</b> {date(node.expiry_date)}</div>
            {mids.length > 0 && <div className="sm:col-span-2"><b>Trung chuyển:</b> {mids.map((m) => m.name).reverse().join(' → ')}</div>}
            {node.note && <div className="sm:col-span-2"><b>Ghi chú:</b> {node.note}</div>}
          </div>
          {kids.length > 0 ? (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {kids.map((k) => <Ingredient key={k.code} node={k} color={color} depth={depth + 1} />)}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs font-medium text-green-700"><Sprout className="h-3.5 w-3.5" />Đây là nguồn gốc ban đầu của nguyên liệu.</div>
          )}
          <Link to={`/trace/${node.code}`} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">Xem riêng lô {node.code}<ArrowRight className="h-3 w-3" /></Link>
        </div>
      )}
    </div>
  );
}

function BatchQr({ code }) {
  const { data } = useApi(`/public/trace/${encodeURIComponent(code)}/qr`);
  const [open, setOpen] = useState(false);
  if (!data) return null;
  return (
    <div className="flex items-center gap-3 border-t border-slate-100 bg-white p-3">
      <button onClick={() => setOpen(true)} title="Phóng to mã QR"><img src={data.image} alt={`Mã QR lô ${code}`} className="h-24 w-24 rounded-lg border border-slate-200" /></button>
      <div className="text-xs text-slate-500">
        <div className="font-semibold text-slate-800">Mã QR lô {code}</div>
        <p className="mt-0.5">Quét bằng điện thoại để mở trang này.</p>
        <button onClick={() => setOpen(true)} className="mt-1 font-medium text-brand-700 hover:underline">Phóng to / tải về</button>
      </div>
      {open && <Modal open onClose={() => setOpen(false)} title={`Mã QR lô ${code}`}><QrCard code={code} /></Modal>}
    </div>
  );
}

const SECTIONS = [['info', 'Sản phẩm'], ['ingredients', 'Nguyên liệu'], ['tree', 'Cây nguồn gốc'], ['map', 'Bản đồ'], ['history', 'Lịch sử'], ['verify', 'Blockchain']];

export default function TraceView({ data }) {
  const { batch, tree, events, enterprises, routes, stats, adjustments } = data;
  const colors = useMemo(() => {
    const c = { [tree.code]: '#0f172a' };
    tree.children.forEach((k, i) => { c[k.code] = BRANCH_COLORS[i % BRANCH_COLORS.length]; });
    return c;
  }, [tree]);
  const [focus, setFocus] = useState(null);
  const [evFilter, setEvFilter] = useState('');
  const shownEvents = evFilter ? events.filter((e) => e.batch_code === evFilter) : events;
  const codes = [...new Set(events.map((e) => e.batch_code))];
  const receivers = tree.journey.filter((j) => j.status === 'ACCEPTED');

  const info = [
    [Factory, batch.kind === 'PRODUCTION' ? 'Đơn vị sản xuất' : 'Đơn vị chế biến', batch.enterprise_name],
    [CalendarDays, batch.kind === 'PRODUCTION' ? 'Ngày sản xuất' : 'Ngày chế biến', date(batch.production_date)],
    [Package, 'Số lượng', qty(batch.quantity, batch.unit)],
    [CalendarDays, 'Hạn sử dụng', date(batch.expiry_date)],
    [MapPin, 'Địa điểm', batch.location],
    [ShieldCheck, 'Đơn vị đã nhận', receivers.length ? [...new Set(receivers.map((r) => r.toName))].join(', ') : 'Chưa có'],
  ];

  return (
    <div className="space-y-6">
      {batch.recallSources.length > 0 && (
        <Alert tone="danger" title="CẢNH BÁO THU HỒI – Không sử dụng sản phẩm này">
          {batch.recallSources.map((s) => (
            <div key={s.id}>{s.code === batch.code ? `Lô ${s.code}` : `Nguyên liệu ${s.product_name} (lô ${s.code})`} đã bị thu hồi ngày {dateTime(s.recalled_at)}: {s.recall_reason}</div>
          ))}
        </Alert>
      )}
      {batch.expired && !batch.recallSources.length && <Alert tone="warning">Lô hàng đã quá hạn sử dụng ({date(batch.expiry_date)}).</Alert>}

      <nav className="no-print sticky top-0 z-10 -mx-1 flex gap-1 overflow-x-auto rounded-md border border-stone-200 bg-white/95 p-1 shadow-sm backdrop-blur">
        {SECTIONS.map(([id, l]) => (
          <a key={id} href={`#${id}`} className="whitespace-nowrap rounded px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-brand-50 hover:text-brand-800">{l}</a>
        ))}
      </nav>

      <Card id="info" className="scroll-mt-16 overflow-hidden border-t-4 border-t-brand-800">
        <div className="grid md:grid-cols-[280px_1fr]">
          <div className="flex flex-col bg-stone-50">
            <img src={img(batch.display_image)} alt={batch.product_name} className="h-44 w-full flex-1 object-cover" />
            <BatchQr code={batch.code} />
          </div>
          <div className="p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-700">Hồ sơ truy xuất lô hàng</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-sm bg-brand-950 px-2 py-0.5 font-mono text-sm font-semibold text-white">Lô {batch.code}</span>
              <StatusBadge status={batch.status} />
              {batch.status !== 'RECALLED' && <Badge className="border border-brand-200 bg-brand-50 text-brand-800"><ShieldCheck className="h-3 w-3" />Có hồ sơ nguồn gốc</Badge>}
            </div>
            <h1 className="mt-3 text-3xl font-semibold text-ink">{batch.product_name}</h1>
            {batch.note && <p className="mt-2 text-slate-600">{batch.note}</p>}
            <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {info.map(([Icon, k, v]) => (
                <div key={k} className="flex gap-2.5">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <div><dt className="text-xs text-slate-500">{k}</dt><dd className="text-sm font-medium text-slate-800">{v}</dd></div>
                </div>
              ))}
            </dl>
            {adjustments.map((a) => (
              <Alert key={a.id} className="mt-4" title={`Điều chỉnh ${a.payload.field}: ${a.payload.newValue}`}>{a.description} ({dateTime(a.occurred_at)})</Alert>
            ))}
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <span><b className="text-slate-900">{stats.batches}</b> lô liên quan</span>
              <span><b className="text-slate-900">{stats.enterprises}</b> đơn vị tham gia</span>
              <span><b className="text-slate-900">{stats.depth}</b> cấp nguyên liệu</span>
              <span className="flex items-center gap-1.5">Giao dịch gốc <TxLink hash={batch.tx_hash} /></span>
            </div>
          </div>
        </div>
      </Card>

      <Card id="ingredients" className="scroll-mt-16">
        <CardHeader icon={Utensils} title="Nguồn gốc nguyên liệu" desc="Bấm vào từng nguyên liệu để xem chi tiết và các lô cấu thành bên trong." />
        {tree.children.length ? (
          <div className="divide-y divide-slate-100">{tree.children.map((k) => <Ingredient key={k.code} node={k} color={colors[k.code]} />)}</div>
        ) : (
          <div className="flex items-center gap-2 p-5 text-sm text-green-800"><Sprout className="h-5 w-5" />Lô này được sản xuất trực tiếp tại {batch.enterprise_name} và là nguồn gốc ban đầu.</div>
        )}
      </Card>

      <Card id="tree" className="scroll-mt-16">
        <CardHeader icon={GitBranch} title="Cây truy xuất nguồn gốc" desc="Toàn bộ các nhánh nguyên liệu và doanh nghiệp tham gia tạo nên sản phẩm." />
        <div className="p-5"><TraceTree key={tree.code} tree={tree} colors={colors} /></div>
      </Card>

      <Card id="map" className="scroll-mt-16">
        <CardHeader icon={MapPinned} title="Bản đồ hành trình" desc="Mũi tên thể hiện chiều di chuyển của hàng hóa. Chọn một nguyên liệu để làm nổi bật hành trình của nó." />
        <div className="p-5">
          <div className="mb-3 flex flex-wrap gap-2">
            <button onClick={() => setFocus(null)} className={cn('rounded-full border px-3 py-1 text-xs font-medium', !focus ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 text-slate-600')}>Tất cả</button>
            {tree.children.map((k) => (
              <button key={k.code} onClick={() => setFocus(focus === k.code ? null : k.code)}
                className={cn('flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium', focus === k.code ? 'text-white' : 'border-slate-300 text-slate-700')}
                style={focus === k.code ? { background: colors[k.code], borderColor: colors[k.code] } : undefined}>
                <span className="h-2.5 w-2.5 rounded-full border border-white" style={{ background: colors[k.code] }} />{k.product_name}
              </button>
            ))}
            {tree.journey.length > 0 && (
              <button onClick={() => setFocus(focus === tree.code ? null : tree.code)}
                className={cn('flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium', focus === tree.code ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 text-slate-700')}>
                <span className="h-2.5 w-2.5 rounded-full border border-white bg-slate-900" />Giao {tree.product_name}
              </button>
            )}
          </div>
          <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
            <VietnamMap enterprises={enterprises} routes={routes} colors={colors} focus={focus} height={540} />
            <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
              <div className="flex flex-wrap gap-2 pb-1">
                {Object.entries(ENT_TYPES).map(([k, t]) => <span key={k} className="flex items-center gap-1 text-[11px] text-slate-500"><span className="h-2 w-2 rounded-full" style={{ background: t.color }} />{t.label}</span>)}
              </div>
              {routes.filter((r) => !focus || r.branch === focus).map((r) => {
                const a = enterprises.find((e) => e.id === r.from);
                const b = enterprises.find((e) => e.id === r.to);
                return (
                  <div key={r.id} className="rounded-lg border border-slate-200 p-2.5 text-xs" style={{ borderLeft: `4px solid ${colors[r.branch]}` }}>
                    <div className="font-semibold text-slate-800">{r.product} <span className="font-mono font-normal text-slate-500">{r.batch}</span></div>
                    <div className="mt-0.5 text-slate-600"><b>{a.code}</b> {a.address} <ArrowRight className="inline h-3 w-3" /> <b>{b.code}</b> {b.address}</div>
                    <div className="text-slate-400">{qty(r.quantity, r.unit)} · {dateTime(r.shippedAt)}{r.status === 'PENDING' && ' · Đang chuyển'}</div>
                  </div>
                );
              })}
              {!routes.length && <p className="text-sm text-slate-500">Lô hàng chưa có chặng vận chuyển nào.</p>}
            </div>
          </div>
        </div>
      </Card>

      <Card id="history" className="scroll-mt-16">
        <CardHeader icon={History} title="Lịch sử sự kiện" desc="Mỗi sự kiện gắn với một giao dịch Blockchain. Bấm vào mã giao dịch để xem chi tiết."
          action={<Select className="h-9 w-40" value={evFilter} onChange={(e) => setEvFilter(e.target.value)}><option value="">Tất cả lô</option>{codes.map((c) => <option key={c}>{c}</option>)}</Select>} />
        <div className="max-h-[560px] overflow-y-auto p-5"><Timeline events={shownEvents} /></div>
      </Card>

      <Card id="verify" className="scroll-mt-16">
        <CardHeader icon={Blocks} title="Kiểm chứng Blockchain" desc="Blockchain bảo đảm thông tin doanh nghiệp đã khai báo không bị sửa đổi." />
        <div className="p-5"><VerifyPanel key={batch.code} code={batch.code} /></div>
      </Card>
    </div>
  );
}
