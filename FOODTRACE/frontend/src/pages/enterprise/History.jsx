import { useState } from 'react';
import { Link } from 'react-router-dom';
import { History as HistoryIcon } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { EVENT_TYPES, dateTime } from '../../services/format';
import { TxLink } from '../../components/Chain';
import { Alert, Card, Empty, Input, Loading, PageHeader, Select, Table, Td, cn } from '../../components/ui';

export default function History() {
  const { data, error } = useApi('/enterprise/history');
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data) return <Loading />;
  const rows = data.filter((e) => (!type || e.type === type) && `${e.batch_code} ${e.title} ${e.description}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader title="Lịch sử giao dịch" desc="Mọi hoạt động liên quan tới đơn vị của bạn đều được lưu trên Blockchain." />
      <Card>
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <Input className="min-w-60 flex-1" placeholder="Tìm kiếm..." value={q} onChange={(e) => setQ(e.target.value)} />
          <Select className="w-44" value={type} onChange={(e) => setType(e.target.value)}><option value="">Tất cả sự kiện</option>{Object.entries(EVENT_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
        </div>
        {!rows.length ? <Empty icon={HistoryIcon} title="Không có giao dịch" /> : (
          <Table head={['Thời gian', 'Sự kiện', 'Lô', 'Nội dung', 'Khối', 'Giao dịch']}>
            {rows.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50">
                <Td className="whitespace-nowrap text-slate-500">{dateTime(e.occurred_at)}</Td>
                <Td className="whitespace-nowrap"><span className={cn('mr-2 inline-block h-2 w-2 rounded-full', EVENT_TYPES[e.type].color)} />{EVENT_TYPES[e.type].label}</Td>
                <Td><Link to={`/app/trace?code=${e.batch_code}`} className="font-mono text-xs font-semibold text-brand-700 hover:underline">{e.batch_code}</Link></Td>
                <Td><div className="font-medium text-slate-800">{e.title}</div><div className="text-xs text-slate-500">{e.description}</div></Td>
                <Td className="font-mono text-xs">#{e.block_number}</Td>
                <Td><TxLink hash={e.tx_hash} /></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
