import { useMemo, useState } from 'react';
import { useApi } from '../../hooks/useApi';
import { ENT_TYPES } from '../../services/format';
import VietnamMap from '../../components/VietnamMap';
import { Alert, Card, Loading, PageHeader, cn } from '../../components/ui';

export default function EnterpriseMap() {
  const { data, error } = useApi('/map/enterprises');
  const [types, setTypes] = useState(() => new Set(Object.keys(ENT_TYPES)));
  const list = useMemo(() => (data || []).filter((e) => types.has(e.type)), [data, types]);
  const toggle = (t) => setTypes((s) => { const n = new Set(s); n.has(t) ? n.delete(t) : n.add(t); return n; });
  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loading />;
  return (
    <>
      <PageHeader title="Bản đồ doanh nghiệp" desc="Vị trí các đơn vị tham gia hệ thống. Bấm vào điểm đánh dấu để xem thông tin." />
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries(ENT_TYPES).map(([k, t]) => (
          <button key={k} onClick={() => toggle(k)} className={cn('flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition', types.has(k) ? 'border-transparent text-white' : 'border-slate-300 bg-white text-slate-500')}
            style={types.has(k) ? { background: t.color } : undefined}>
            {t.label} ({data.filter((e) => e.type === k).length})
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <VietnamMap enterprises={list} height={620} />
        <Card className="max-h-[620px] divide-y divide-slate-100 overflow-y-auto">
          {list.map((e) => (
            <div key={e.id} className="flex gap-3 p-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: ENT_TYPES[e.type].color }}>{e.code}</span>
              <div className="min-w-0 text-sm"><div className="font-medium text-slate-800">{e.name}</div><div className="text-xs text-slate-500">{e.address}</div></div>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}
