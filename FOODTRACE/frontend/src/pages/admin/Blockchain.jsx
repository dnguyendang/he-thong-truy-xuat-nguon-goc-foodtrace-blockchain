import { useState } from 'react';
import { Blocks, Box, Bug, FileCode2, Network } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { post } from '../../services/api';
import { METHOD_LABELS, dateTime } from '../../services/format';
import { CopyText, TxLink, VerifyPanel } from '../../components/Chain';
import { Alert, Button, Card, CardHeader, Input, Loading, PageHeader, Select, Stat, Table, Td, useToast } from '../../components/ui';

export default function Blockchain() {
  const { data: info } = useApi('/public/chain');
  const { data, error } = useApi('/chain/transactions');
  const [method, setMethod] = useState('');
  const [q, setQ] = useState('');
  const [code, setCode] = useState('B111');
  const [round, setRound] = useState(0);
  const toast = useToast();
  const tamper = async () => {
    try {
      const r = await post(`/admin/tamper/${encodeURIComponent(code.trim())}`);
      toast(r.tampered ? `Đã sửa lén dữ liệu lô ${r.code} trong CSDL` : `Đã khôi phục dữ liệu lô ${r.code}`);
      setRound((x) => x + 1);
    } catch (e) { toast(e.message, 'error'); }
  };
  const rows = (data || []).filter((t) => (!method || t.method === method) && `${t.ref_code} ${t.tx_hash} ${t.enterprise_name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader title="Lịch sử Blockchain" desc="Các giao dịch đã được ghi vào smart contract FoodTraceability." />
      {error && <Alert tone="danger">{error}</Alert>}
      {info && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat icon={Network} label={`Chain ID ${info.chainId}`} value="Hardhat" tone="bg-indigo-50 text-indigo-600" />
          <Stat icon={Box} label="Khối hiện tại" value={`#${info.blockNumber}`} />
          <Stat icon={Blocks} label="Lô trên chuỗi" value={info.batchCount} tone="bg-orange-50 text-orange-600" />
          <Card className="flex items-center gap-3 p-5"><FileCode2 className="h-6 w-6 shrink-0 text-slate-500" /><div className="min-w-0"><div className="text-sm text-slate-500">Smart contract</div><CopyText value={info.contractAddress} /></div></Card>
        </div>
      )}
      <Card className="mb-6">
        <CardHeader title="Kiểm chứng một lô hàng" action={<Input className="h-9 w-36 font-mono uppercase" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setRound(0); }} aria-label="Mã lô cần kiểm chứng" />} />
        <div className="space-y-4 p-5">
          {code.trim() && <VerifyPanel key={`${code}-${round}`} code={code.trim()} autoRun={round > 0} />}
          <div className="flex flex-wrap items-center gap-3 border-t border-dashed border-slate-200 pt-4 text-sm text-slate-500">
            <Button size="sm" variant="outline" onClick={tamper} disabled={!code.trim()}><Bug className="h-3.5 w-3.5" />Mô phỏng / hoàn tác sửa lén CSDL</Button>
            <span>Dùng để trình diễn: thay đổi ghi chú của lô trong PostgreSQL mà không qua Blockchain.</span>
          </div>
        </div>
      </Card>
      <Card>
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          <Input className="min-w-60 flex-1" placeholder="Tìm mã lô, mã phiếu, mã giao dịch..." value={q} onChange={(e) => setQ(e.target.value)} />
          <Select className="w-52" value={method} onChange={(e) => setMethod(e.target.value)}><option value="">Tất cả loại giao dịch</option>{Object.entries(METHOD_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </div>
        {!data ? <Loading /> : (
          <Table head={['Khối', 'Giao dịch', 'Loại', 'Đối tượng', 'Thực hiện bởi', 'Hash dữ liệu', 'Thời gian']}>
            {rows.map((t) => (
              <tr key={t.id} className="hover:bg-slate-50">
                <Td className="font-mono text-xs">#{t.block_number}</Td>
                <Td><TxLink hash={t.tx_hash} /></Td>
                <Td><div className="font-medium">{METHOD_LABELS[t.method]}</div><div className="font-mono text-[11px] text-slate-400">{t.method}()</div></Td>
                <Td className="font-mono text-xs">{t.ref_code}</Td>
                <Td>{t.method.startsWith('register') || t.method === 'setEnterpriseStatus' || !t.enterprise_name ? 'Quản trị viên' : t.enterprise_name}</Td>
                <Td>{t.data_hash ? <CopyText value={t.data_hash} /> : '—'}</Td>
                <Td className="whitespace-nowrap text-slate-500">{dateTime(t.created_at)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
