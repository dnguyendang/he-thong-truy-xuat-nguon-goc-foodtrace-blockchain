import { Link } from 'react-router-dom';
import { Bell, Blocks, Factory, Package, PackageCheck, PackagePlus, Truck, Warehouse } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../hooks/useAuth';
import { qty } from '../../services/format';
import { ActivityChart, AlertList } from '../../components/Common';
import { Timeline } from '../../components/Chain';
import { Alert, Card, CardHeader, Empty, Loading, PageHeader, Stat, Thumb } from '../../components/ui';

export default function Dashboard() {
  const { user } = useAuth();
  const e = user.enterprise;
  const { data, error } = useApi('/enterprise/dashboard');
  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loading />;
  const c = data.counts;
  const actions = [
    e.can_produce && ['/app/production', 'Khai báo sản xuất', Factory],
    ['/app/receive', 'Nhận hàng', PackageCheck],
    e.type !== 'SCHOOL' && ['/app/process', 'Tạo lô hàng mới', PackagePlus],
    e.type !== 'SCHOOL' && ['/app/ship', 'Xuất hàng', Truck],
  ].filter(Boolean);
  return (
    <>
      <PageHeader title={`Xin chào, ${e.name}`} desc={e.description} />
      {c.incoming > 0 && (
        <Alert tone="warning" className="mb-4">Bạn có <b>{c.incoming}</b> phiếu hàng đang chờ xác nhận. <Link to="/app/receive" className="font-semibold underline">Xem ngay</Link></Alert>
      )}
      <div className="mb-6 flex flex-wrap gap-2">
        {actions.map(([to, l, Icon]) => (
          <Link key={to} to={to} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium shadow-sm hover:border-brand-400 hover:text-brand-700"><Icon className="h-4 w-4 text-brand-600" />{l}</Link>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Warehouse} label="Lô đang tồn kho" value={c.stockItems} />
        <Stat icon={Package} label="Lô đã tạo" value={c.produced} tone="bg-orange-50 text-orange-600" />
        <Stat icon={Truck} label="Đang chờ bên nhận" value={c.outgoing} tone="bg-sky-50 text-sky-600" />
        <Stat icon={Blocks} label="Giao dịch Blockchain" value={c.transactions} tone="bg-indigo-50 text-indigo-600" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="Hoạt động 14 ngày gần nhất" /><div className="p-4"><ActivityChart data={data.activity} /></div></Card>
        <Card><CardHeader icon={Bell} title="Cảnh báo" /><div className="p-4"><AlertList alerts={data.alerts} /></div></Card>
        <Card className="lg:col-span-2"><CardHeader title="Giao dịch gần đây" /><div className="p-5">{data.recent.length ? <Timeline events={data.recent} /> : <Empty title="Chưa có giao dịch" />}</div></Card>
        <Card className="h-fit">
          <CardHeader title="Tồn kho" action={<Link to="/app/inventory" className="text-sm text-brand-700 hover:underline">Xem kho</Link>} />
          <div className="divide-y divide-slate-100">
            {data.inventory.map((i) => (
              <div key={i.id} className="flex items-center gap-3 px-4 py-2.5">
                <Thumb src={i.display_image} className="h-9 w-9" />
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{i.product_name}</div><div className="font-mono text-xs text-slate-500">{i.code}</div></div>
                <div className="text-sm font-semibold">{qty(i.stock, i.unit)}</div>
              </div>
            ))}
            {!data.inventory.length && <Empty title="Kho trống" />}
          </div>
        </Card>
      </div>
    </>
  );
}
