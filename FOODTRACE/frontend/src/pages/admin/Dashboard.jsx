import { Link } from 'react-router-dom';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { Bell, Blocks, Building2, Package, ShieldAlert, Truck } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { ENT_TYPES } from '../../services/format';
import { ActivityChart, AlertList } from '../../components/Common';
import { Timeline } from '../../components/Chain';
import { Alert, Card, CardHeader, Loading, PageHeader, Stat } from '../../components/ui';

export default function Dashboard() {
  const { data, error } = useApi('/admin/dashboard');
  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loading />;
  const c = data.counts;
  const types = data.byType.map((t) => ({ name: ENT_TYPES[t.type].label, value: t.count, color: ENT_TYPES[t.type].color }));
  return (
    <>
      <PageHeader title="Tổng quan hệ thống" desc="Tình hình hoạt động của toàn bộ chuỗi cung ứng." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat icon={Building2} label="Doanh nghiệp" value={c.enterprises} />
        <Stat icon={Package} label="Lô hàng" value={c.batches} tone="bg-orange-50 text-orange-600" />
        <Stat icon={Truck} label={`Phiếu xuất (${c.pending} chờ)`} value={c.shipments} tone="bg-sky-50 text-sky-600" />
        <Stat icon={Blocks} label="Giao dịch Blockchain" value={c.transactions} tone="bg-indigo-50 text-indigo-600" />
        <Stat icon={ShieldAlert} label="Lô bị thu hồi" value={c.recalled} tone="bg-red-50 text-red-600" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="Hoạt động 14 ngày gần nhất" /><div className="p-4"><ActivityChart data={data.activity} /></div></Card>
        <Card>
          <CardHeader title="Cơ cấu doanh nghiệp" />
          <ResponsiveContainer width="100%" height={290}>
            <PieChart>
              <Pie data={types} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>{types.map((t) => <Cell key={t.name} fill={t.color} />)}</Pie>
              <Tooltip /><Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Số lô theo nhóm sản phẩm" />
          <div className="p-4">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.byCategory} margin={{ left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Số lô" fill="#1f5c40" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card><CardHeader icon={Bell} title="Cảnh báo" /><div className="p-4"><AlertList alerts={data.alerts} showHolder /></div></Card>
        <Card className="lg:col-span-2"><CardHeader title="Sự kiện gần đây" /><div className="p-5"><Timeline events={data.recent} /></div></Card>
        <Card className="h-fit">
          <CardHeader icon={Blocks} title="Mạng Blockchain" />
          <dl className="space-y-2 p-5 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Mạng</dt><dd>{data.chain.network}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Chain ID</dt><dd>{data.chain.chainId}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Khối hiện tại</dt><dd>#{data.chain.blockNumber}</dd></div>
            <div><dt className="text-slate-500">Smart contract</dt><dd className="break-all font-mono text-xs">{data.chain.contractAddress}</dd></div>
            <Link to="/admin/blockchain" className="inline-block pt-2 font-medium text-brand-700 hover:underline">Xem lịch sử giao dịch →</Link>
          </dl>
        </Card>
      </div>
    </>
  );
}
