import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, GitBranch, ListTree, Sprout, Truck } from 'lucide-react';
import { ENT_TYPES, date, qty } from '../services/format';
import { Badge, Button, StatusBadge, Tabs, Thumb, cn } from './ui';

// Các đơn vị trung gian mà lô đi qua trước khi tới đơn vị sử dụng (gần đơn vị sử dụng trước)
export function intermediaries(node) {
  if (!node.supplier) return [];
  const list = [];
  for (const leg of [...node.journey].reverse()) {
    if (leg.from !== node.producer.id && !list.some((l) => l.id === leg.from)) {
      list.push({ id: leg.from, name: leg.fromName, leg });
    }
  }
  return list;
}

function NodeCard({ node, color, root, open, onToggle, hasKids, compact }) {
  const recalled = node.status === 'RECALLED';
  return (
    <div
      className={cn('relative rounded-xl border-2 bg-white p-2.5 text-left shadow-sm transition', compact ? 'w-full' : 'w-52', recalled && 'border-red-400 bg-red-50')}
      style={recalled ? undefined : { borderColor: root ? '#0f766e' : color }}
    >
      <div className="flex items-start gap-2.5">
        <Thumb src={node.image} className="h-10 w-10" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-slate-900" title={node.product_name}>{node.product_name}</div>
          <div className="text-xs text-slate-500">
            {root ? qty(node.quantity, node.unit) : `Dùng ${qty(node.used, node.unit)}`} · <span className="font-mono font-semibold text-slate-700">{node.code}</span>
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-xs">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: ENT_TYPES[node.producer.type]?.color }} />
        <span className="truncate font-medium text-slate-700" title={node.producer.name}>{node.producer.name}</span>
      </div>
      <div className="truncate text-[11px] text-slate-400">{node.producer.address}</div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {root ? <Badge className="bg-teal-100 text-teal-800">Sản phẩm truy xuất</Badge>
          : node.kind === 'PRODUCTION' ? <Badge className="bg-green-100 text-green-800"><Sprout className="h-3 w-3" />Nguồn gốc ban đầu</Badge>
          : <Badge className="bg-orange-100 text-orange-800">{node.children.length} nguyên liệu</Badge>}
        {recalled && <StatusBadge status="RECALLED" />}
        {!root && (
          <Link to={`/trace/${node.code}`} title="Mở trang truy xuất lô này" className="ml-auto text-slate-400 hover:text-brand-600"><ExternalLink className="h-3.5 w-3.5" /></Link>
        )}
      </div>
      {hasKids && !root && (
        <button onClick={onToggle} className="mt-2 flex w-full items-center justify-center gap-1 rounded-md bg-slate-100 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200">
          {open ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          {open ? 'Thu gọn' : 'Xem nguồn gốc'}
        </button>
      )}
    </div>
  );
}

function Middle({ m }) {
  return (
    <div className="flex w-52 items-center gap-2 rounded-lg border border-dashed border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs text-sky-900">
      <Truck className="h-3.5 w-3.5 shrink-0" />
      <div className="min-w-0">
        <div className="truncate font-medium">{m.name}</div>
        <div className="text-[10px] text-sky-700">Đơn vị trung chuyển</div>
      </div>
    </div>
  );
}

const Stem = ({ color }) => <div className="h-0.5 w-4 shrink-0" style={{ background: color }} />;

function DiagramNode({ node, color, path, collapsed, toggle, colors, depth }) {
  const open = !collapsed.has(path);
  const kids = node.children;
  const mids = depth > 0 ? intermediaries(node) : [];
  return (
    <div className="flex items-center">
      <div className="flex shrink-0 flex-col items-center">
        {mids.map((m) => (
          <div key={m.id} className="flex flex-col items-center"><Middle m={m} /><div className="h-3 w-0.5" style={{ background: color }} /></div>
        ))}
        <NodeCard node={node} color={color} root={depth === 0} open={open} hasKids={kids.length > 0} onToggle={() => toggle(path)} />
        {depth === 0 && node.journey.map((j) => (
          <div key={j.shipment} className="flex flex-col items-center">
            <div className="h-3 w-0.5 bg-slate-400" />
            <div className="w-52 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
              <div className="text-[10px] text-slate-500">{j.status === 'ACCEPTED' ? 'Đã giao tới' : 'Đang giao tới'}</div>
              <div className="truncate font-medium text-slate-800">{j.toName}</div>
            </div>
          </div>
        ))}
      </div>
      {kids.length > 0 && open && (
        <>
          <Stem color={color} />
          <div className="flex flex-col">
            {kids.map((k, i) => {
              const c = depth === 0 ? colors[k.code] : color;
              const first = i === 0;
              const last = i === kids.length - 1;
              return (
                <div key={k.code} className="relative flex items-center py-1.5">
                  {kids.length > 1 && (
                    <div className="absolute left-0 w-0.5" style={{ top: first ? '50%' : 0, bottom: last ? '50%' : 0, background: color, opacity: 0.5 }} />
                  )}
                  <Stem color={c} />
                  <DiagramNode node={k} color={c} path={`${path}/${k.code}`} collapsed={collapsed} toggle={toggle} colors={colors} depth={depth + 1} />
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function ListNode({ node, color, path, collapsed, toggle, colors, depth }) {
  const open = !collapsed.has(path);
  const kids = node.children;
  const mids = depth > 0 ? intermediaries(node) : [];
  return (
    <div>
      <div className={cn('rounded-xl border bg-white', node.status === 'RECALLED' ? 'border-red-300 bg-red-50' : 'border-slate-200')} style={{ borderLeft: `4px solid ${color}` }}>
        <button onClick={() => kids.length && toggle(path)} className={cn('flex w-full items-center gap-3 p-3 text-left', !kids.length && 'cursor-default')}>
          {kids.length ? (open ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />) : <span className="w-4" />}
          <Thumb src={node.image} className="h-10 w-10" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900">{node.product_name}</span>
              <span className="font-mono text-xs text-slate-500">Lô {node.code}</span>
              {node.status === 'RECALLED' && <StatusBadge status="RECALLED" />}
            </div>
            <div className="text-xs text-slate-500">
              {depth === 0 ? qty(node.quantity, node.unit) : `Sử dụng ${qty(node.used, node.unit)}`} · {node.producer.name} · {date(node.production_date)}
            </div>
            {mids.length > 0 && (
              <div className="mt-1 flex items-center gap-1 text-xs text-sky-700"><Truck className="h-3 w-3" />Qua: {mids.map((m) => m.name).reverse().join(' → ')}</div>
            )}
          </div>
          {node.kind === 'PRODUCTION'
            ? <Badge className="hidden bg-green-100 text-green-800 sm:inline-flex"><Sprout className="h-3 w-3" />Nguồn gốc ban đầu</Badge>
            : <Badge className="hidden bg-orange-100 text-orange-800 sm:inline-flex">{kids.length} nguyên liệu</Badge>}
        </button>
      </div>
      {open && kids.length > 0 && (
        <div className="ml-4 mt-2 space-y-2 border-l-2 border-slate-200 pl-3 sm:ml-6 sm:pl-4">
          {kids.map((k) => (
            <ListNode key={k.code} node={k} color={depth === 0 ? colors[k.code] : color} path={`${path}/${k.code}`} collapsed={collapsed} toggle={toggle} colors={colors} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

function FitBox({ children }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const measure = () => {
      const avail = outer.current.clientWidth - 32;
      const w = inner.current.scrollWidth;
      setScale(Math.max(0.7, Math.min(1, avail / w)));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(outer.current);
    ro.observe(inner.current);
    measure();
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} className="overflow-x-auto rounded-xl bg-slate-50 p-4">
      <div ref={inner} className="w-max" style={{ zoom: scale }}>{children}</div>
    </div>
  );
}

function allPaths(node, path = node.code, out = []) {
  if (node.children.length) out.push(path);
  node.children.forEach((k) => allPaths(k, `${path}/${k.code}`, out));
  return out;
}

export default function TraceTree({ tree, colors }) {
  const [view, setView] = useState(() => (window.innerWidth < 768 ? 'list' : 'diagram'));
  const [collapsed, setCollapsed] = useState(() => new Set());
  const paths = useMemo(() => allPaths(tree).slice(1), [tree]);
  const toggle = (p) => setCollapsed((s) => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n; });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Tabs value={view} onChange={setView} tabs={[
          { value: 'diagram', label: <span className="flex items-center gap-1.5"><GitBranch className="h-4 w-4" />Sơ đồ cây</span> },
          { value: 'list', label: <span className="flex items-center gap-1.5"><ListTree className="h-4 w-4" />Danh sách</span> },
        ]} />
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setCollapsed(new Set())}>Mở tất cả</Button>
          <Button size="sm" variant="outline" onClick={() => setCollapsed(new Set(paths))}>Thu gọn</Button>
        </div>
      </div>
      <p className="mb-3 flex items-center gap-1.5 text-xs text-slate-500">
        {view === 'diagram' ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
        Đọc {view === 'diagram' ? 'từ trái sang phải' : 'từ trên xuống'}: từ sản phẩm cuối cùng ngược về nơi sản xuất nguyên liệu ban đầu.
      </p>
      {view === 'diagram' ? (
        <FitBox>
          <DiagramNode node={tree} color="#0f766e" path={tree.code} collapsed={collapsed} toggle={toggle} colors={colors} depth={0} />
        </FitBox>
      ) : (
        <ListNode node={tree} color="#0f766e" path={tree.code} collapsed={collapsed} toggle={toggle} colors={colors} depth={0} />
      )}
    </div>
  );
}
