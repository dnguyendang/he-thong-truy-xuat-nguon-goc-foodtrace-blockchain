import { useSearchParams } from 'react-router-dom';
import { QrCode } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import { QrCard } from '../../components/Common';
import { QrLabel } from '../../components/QrGallery';
import { Alert, Card, Empty, Loading, Modal, PageHeader } from '../../components/ui';

export default function QrCodes() {
  const [params, setParams] = useSearchParams();
  const { data, error } = useApi('/enterprise/batches');
  const { data: catalog } = useApi('/public/qr');
  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!data || !catalog) return <Loading />;
  const current = data.find((b) => b.code === params.get('code'));
  return (
    <>
      <div className="no-print"><PageHeader title="QR Code" desc="Mỗi lô hàng có một mã QR duy nhất dẫn tới trang truy xuất công khai." /></div>
      {!data.length ? <Card><Empty icon={QrCode} title="Chưa có lô hàng nào" /></Card> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.map((b) => <QrLabel key={b.id} batch={b} baseUrl={catalog.baseUrl} />)}
        </div>
      )}
      {current && <Modal open onClose={() => setParams({})} title={`Mã QR lô ${current.code}`}><QrCard code={current.code} batch={current} /></Modal>}
    </>
  );
}
