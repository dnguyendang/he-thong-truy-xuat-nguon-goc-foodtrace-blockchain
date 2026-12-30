import QrGallery from '../../components/QrGallery';
import { PageHeader } from '../../components/ui';

export default function QrCodes() {
  return (
    <>
      <div className="no-print"><PageHeader title="Mã QR lô hàng" desc="Toàn bộ mã QR của các lô hàng trong hệ thống." /></div>
      <QrGallery />
    </>
  );
}
