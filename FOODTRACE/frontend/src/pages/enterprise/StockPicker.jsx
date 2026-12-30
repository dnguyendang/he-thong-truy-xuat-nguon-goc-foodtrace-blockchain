import { qty } from '../../services/format';
import { Empty, Input, Thumb, cn } from '../../components/ui';

export const usableStock = (inv) => (inv || []).filter((i) => i.stock > 0 && i.status !== 'RECALLED' && !i.expired);

export function pickerState(stock, sel) {
  const items = stock.filter((s) => sel[s.id] !== undefined).map((s) => ({ s, quantity: Number(sel[s.id]) }));
  const invalid = items.some(({ s, quantity }) => !(quantity > 0) || quantity > s.stock);
  return { items, invalid };
}

export default function StockPicker({ stock, value, onChange }) {
  if (!stock.length) return <Empty title="Không có lô hàng khả dụng trong kho" desc="Chỉ lô đã nhận vào kho, còn hạn và không bị thu hồi mới được sử dụng." />;
  const toggle = (s) => {
    const n = { ...value };
    if (n[s.id] !== undefined) delete n[s.id]; else n[s.id] = '';
    onChange(n);
  };
  return (
    <div className="max-h-[520px] divide-y divide-slate-100 overflow-y-auto">
      {stock.map((s) => {
        const on = value[s.id] !== undefined;
        const v = Number(value[s.id]);
        const bad = on && value[s.id] !== '' && (!(v > 0) || v > s.stock);
        return (
          <div key={s.id} className={cn('flex flex-wrap items-center gap-3 px-4 py-3', on && 'bg-brand-50/60')}>
            <label className="flex min-w-48 flex-1 cursor-pointer items-center gap-3">
              <input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={on} onChange={() => toggle(s)} />
              <Thumb src={s.display_image} className="h-10 w-10" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-900">{s.product_name}</span>
                <span className="block text-xs text-slate-500"><span className="font-mono">{s.code}</span> · Còn {qty(s.stock, s.unit)}</span>
              </span>
            </label>
            {on && (
              <div className="flex items-center gap-2">
                <Input autoFocus type="number" min="0" max={s.stock} step="any" aria-label={`Số lượng ${s.code}`} className={cn('h-9 w-24', bad && 'border-red-500')}
                  value={value[s.id]} onChange={(e) => onChange({ ...value, [s.id]: e.target.value })} />
                <span className="w-8 text-xs text-slate-500">{s.unit}</span>
                <button type="button" className="text-xs font-medium text-brand-700 hover:underline" onClick={() => onChange({ ...value, [s.id]: String(s.stock) })}>Tất cả</button>
              </div>
            )}
            {bad && <div className="w-full text-right text-xs text-red-600">Số lượng phải lớn hơn 0 và không vượt {qty(s.stock, s.unit)}</div>}
          </div>
        );
      })}
    </div>
  );
}
